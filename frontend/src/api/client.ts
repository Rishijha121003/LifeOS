export interface ApiClientConfig {
  fetchImpl?: typeof fetch;
  originOverride?: string;
}

const TOKEN_STORAGE_KEY = 'lifeos_auth_token';

interface ViteMetaEnv {
  VITE_API_BASE_URL?: string;
  DEV?: boolean;
  MODE?: string;
}

/**
 * Resolves the backend API origin cleanly:
 * 1. Explicit `VITE_API_BASE_URL` (trailing slash stripped) when provided.
 * 2. Localhost fallback ONLY in development mode or loopback browser sessions.
 * 3. Same-origin (`''`) in production when `VITE_API_BASE_URL` is unset.
 */
export function resolveApiOrigin(): string {
  const configured =
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as { env?: ViteMetaEnv }).env?.VITE_API_BASE_URL?.trim()
      : undefined;
  if (configured) {
    return configured.replace(/\/+$/, '');
  }

  const isDev =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: ViteMetaEnv }).env?.DEV === true;
  const mode =
    typeof import.meta !== 'undefined'
      ? (import.meta as unknown as { env?: ViteMetaEnv }).env?.MODE
      : undefined;
  const isLoopbackBrowser =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

  if (isDev || mode === 'development' || mode === 'test' || isLoopbackBrowser) {
    return 'http://localhost:8000';
  }
  return '';
}

export const API_ORIGIN = resolveApiOrigin();

export class ApiHttpError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

export class ApiAuthError extends ApiHttpError {
  constructor(message = 'Authentication required') {
    super(401, message);
    this.name = 'ApiAuthError';
  }
}

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string): void {
  try {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function clearStoredAuthToken(): void {
  try {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /**
   * When true, ensures a Bearer token exists before issuing the request
   * (triggers local dev bootstrap or throws ApiAuthError if missing).
   * When false (default during Milestone 1.1), still attaches Authorization
   * whenever a stored token exists.
   */
  requiresAuth?: boolean;
  tokenOverride?: string;
  retryOn401?: boolean;
  errorPrefix?: string;
}

type TokenEnsurer = () => Promise<string | null>;
type DevSessionRefresher = () => Promise<string | null>;

let customFetchImpl: typeof fetch | null = null;
let customOriginOverride: string | null = null;
let tokenEnsurer: TokenEnsurer | null = null;
let devSessionRefresher: DevSessionRefresher | null = null;

export function registerAuthHandlers(handlers: {
  ensureToken: TokenEnsurer;
  refreshDevSession: DevSessionRefresher;
}): void {
  tokenEnsurer = handlers.ensureToken;
  devSessionRefresher = handlers.refreshDevSession;
}

export function configureApiClientForTests(config: ApiClientConfig | null): void {
  customFetchImpl = config?.fetchImpl ?? null;
  customOriginOverride = config?.originOverride ?? null;
}

function extractErrorMessage(errBody: unknown, status: number, fallbackPrefix?: string): string {
  if (errBody && typeof errBody === 'object') {
    const record = errBody as { detail?: unknown };
    if (typeof record.detail === 'string' && record.detail.trim()) {
      return record.detail;
    }
    if (Array.isArray(record.detail) && record.detail[0] && typeof record.detail[0] === 'object') {
      const msg = (record.detail[0] as { msg?: unknown }).msg;
      if (typeof msg === 'string' && msg.trim()) {
        return msg;
      }
    }
  }
  return fallbackPrefix ? `HTTP ${status}: ${fallbackPrefix}` : `HTTP ${status}: Request failed`;
}

/**
 * Shared HTTP client for all LifeOS frontend API modules.
 * Attaches Authorization Bearer headers when a token is available, handles
 * single-shot 401 refresh without infinite retry loops, and standardizes errors.
 */
export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    method = 'GET',
    body,
    signal,
    headers: extraHeaders = {},
    requiresAuth = false,
    tokenOverride,
    retryOn401 = true,
    errorPrefix,
  } = options;

  let token = tokenOverride?.trim() || getStoredAuthToken()?.trim() || null;
  if (!token && requiresAuth) {
    token = tokenEnsurer ? await tokenEnsurer() : null;
    if (!token) {
      throw new ApiAuthError('Authentication required');
    }
  }

  const headers: Record<string, string> = { ...extraHeaders };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const base = customOriginOverride !== null ? customOriginOverride : API_ORIGIN;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const fetchFn = customFetchImpl ?? fetch;

  const res = await fetchFn(`${base}${normalizedPath}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  if (res.status === 401) {
    const currentStored = getStoredAuthToken()?.trim() || null;
    if (currentStored && token && currentStored !== token) {
      if (retryOn401 && !tokenOverride) {
        return apiRequest<T>(path, {
          ...options,
          tokenOverride: currentStored,
          retryOn401: false,
        });
      }
    } else {
      if (!token || currentStored === token) {
        clearStoredAuthToken();
      }
      if (retryOn401 && !tokenOverride && devSessionRefresher) {
        const refreshedToken = await devSessionRefresher();
        if (refreshedToken && refreshedToken.trim()) {
          return apiRequest<T>(path, {
            ...options,
            tokenOverride: refreshedToken.trim(),
            retryOn401: false,
          });
        }
      }
    }
    const errBody = await res.json().catch(() => ({}));
    throw new ApiAuthError(
      extractErrorMessage(errBody, 401, 'Session expired or token rejected.'),
    );
  }

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new ApiHttpError(res.status, extractErrorMessage(errBody, res.status, errorPrefix));
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as T;
  }

  const text = await res.text();
  if (!text) {
    return undefined as T;
  }
  return JSON.parse(text) as T;
}
