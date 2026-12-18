import {
  API_ORIGIN,
  ApiAuthError,
  ApiHttpError,
  apiRequest,
  clearStoredAuthToken,
  getStoredAuthToken,
  registerAuthHandlers,
  setStoredAuthToken,
} from './client.ts';

export {
  API_ORIGIN,
  ApiHttpError as AuthHttpError,
  clearStoredAuthToken,
  getStoredAuthToken,
  setStoredAuthToken,
};

export interface AuthUserProfile {
  id: number;
  username: string;
  display_name: string;
  timezone: string;
  authoritative_today: string;
  is_active: boolean;
  created_at: string;
}

export interface LocalSessionPayload {
  token: string;
  token_id: number;
  expires_at: string | null;
  user: AuthUserProfile;
}

export type BootstrapResult =
  | { status: 'ok'; session: LocalSessionPayload }
  | { status: 'unavailable' }
  | { status: 'error'; message: string };

export type WorkspaceSessionResult =
  | { status: 'authenticated'; token: string; user: AuthUserProfile; bootstrapped: boolean }
  | { status: 'auth_required'; reason: 'missing' | 'expired' }
  | { status: 'error'; message: string };

let inFlightBootstrap: Promise<BootstrapResult> | null = null;

export function resetAuthClientStateForTests(): void {
  inFlightBootstrap = null;
}

export async function bootstrapLocalDevSessionWithStatus(): Promise<BootstrapResult> {
  if (inFlightBootstrap) {
    return inFlightBootstrap;
  }

  inFlightBootstrap = (async (): Promise<BootstrapResult> => {
    try {
      const existing = getStoredAuthToken()?.trim();
      const headers: Record<string, string> = {};
      if (existing) {
        headers.Authorization = `Bearer ${existing}`;
      }
      const res = await fetch(`${API_ORIGIN}/api/v1/auth/local-session`, {
        method: 'POST',
        headers,
      });
      if (res.status === 404 || res.status === 403) {
        return { status: 'unavailable' };
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const detail =
          typeof err?.detail === 'string'
            ? err.detail
            : `HTTP ${res.status}: Failed to bootstrap local session.`;
        return { status: 'error', message: detail };
      }
      const data: LocalSessionPayload = await res.json();
      setStoredAuthToken(data.token);
      return { status: 'ok', session: data };
    } catch {
      return { status: 'error', message: 'Unable to reach the LifeOS backend server.' };
    } finally {
      inFlightBootstrap = null;
    }
  })();

  return inFlightBootstrap;
}

export async function bootstrapLocalDevSession(): Promise<LocalSessionPayload | null> {
  const result = await bootstrapLocalDevSessionWithStatus();
  return result.status === 'ok' ? result.session : null;
}

export async function ensureAuthenticatedToken(): Promise<string | null> {
  const existing = getStoredAuthToken();
  if (existing && existing.trim()) {
    return existing.trim();
  }
  const bootstrapped = await bootstrapLocalDevSession();
  return bootstrapped ? bootstrapped.token : null;
}

registerAuthHandlers({
  ensureToken: ensureAuthenticatedToken,
  refreshDevSession: async () => {
    const refreshed = await bootstrapLocalDevSession();
    return refreshed?.token ?? null;
  },
});

export async function fetchAuthMe(
  tokenOverride?: string,
  signal?: AbortSignal,
): Promise<AuthUserProfile> {
  return apiRequest<AuthUserProfile>('/api/v1/auth/me', {
    method: 'GET',
    requiresAuth: true,
    tokenOverride,
    retryOn401: false,
    signal,
    errorPrefix: 'Failed to load user profile',
  });
}

export async function resolveWorkspaceSession(
  signal?: AbortSignal,
): Promise<WorkspaceSessionResult> {
  const existing = getStoredAuthToken()?.trim() || null;

  if (existing) {
    try {
      const profile = await fetchAuthMe(existing, signal);
      return {
        status: 'authenticated',
        token: existing,
        user: profile,
        bootstrapped: false,
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      if (
        (err instanceof ApiHttpError || err instanceof ApiAuthError) &&
        err.status === 401
      ) {
        clearStoredAuthToken();
        const boot = await bootstrapLocalDevSessionWithStatus();
        if (boot.status === 'ok') {
          return {
            status: 'authenticated',
            token: boot.session.token,
            user: boot.session.user,
            bootstrapped: true,
          };
        }
        if (boot.status === 'unavailable') {
          return { status: 'auth_required', reason: 'expired' };
        }
        return { status: 'error', message: boot.message };
      }
      return {
        status: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to verify session with LifeOS backend.',
      };
    }
  }

  const boot = await bootstrapLocalDevSessionWithStatus();
  if (boot.status === 'ok') {
    return {
      status: 'authenticated',
      token: boot.session.token,
      user: boot.session.user,
      bootstrapped: true,
    };
  }
  if (boot.status === 'unavailable') {
    return { status: 'auth_required', reason: 'missing' };
  }
  return { status: 'error', message: boot.message };
}

export async function updateUserTimezone(
  timezone: string,
  tokenOverride?: string,
): Promise<AuthUserProfile> {
  return apiRequest<AuthUserProfile>('/api/v1/auth/me/timezone', {
    method: 'PATCH',
    body: { timezone },
    requiresAuth: true,
    tokenOverride,
    errorPrefix: 'Failed to update timezone',
  });
}

export async function exportAccountData(): Promise<Record<string, unknown>> {
  return apiRequest<Record<string, unknown>>('/api/v1/auth/me/export', {
    requiresAuth: true,
    errorPrefix: 'Failed to export account data',
  });
}

export async function deactivateAccount(): Promise<{
  is_active: boolean;
  deactivated_at: string | null;
  revoked_tokens_count: number;
}> {
  return apiRequest('/api/v1/auth/me/deactivate', {
    method: 'POST',
    requiresAuth: true,
    errorPrefix: 'Failed to deactivate account',
  });
}
