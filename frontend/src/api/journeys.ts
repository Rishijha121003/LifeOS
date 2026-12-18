import './auth';
import { ApiAuthError, apiRequest } from './client';
import type {
  DayFinalizeResponse,
  DayPlanNoteUpdatePayload,
  ExecutionLogUpdatePayload,
  FinalizeOverdueResponse,
  JourneyCreatePayload,
  JourneyDayResponse,
  JourneyDetailResponse,
  JourneyOverviewItem,
  JourneyStatus,
  JourneyTemplate,
  JourneyTemplateCreatePayload,
  JourneyTemplateUpdatePayload,
  JourneyTimelineResponse,
  JourneyUpdatePayload,
  RescheduleCommitmentPayload,
  RescheduleCommitmentResponse,
  WeeklyIntelligenceResponse,
} from '../types/journey';

export class JourneyAuthError extends ApiAuthError {
  constructor(message = 'Authentication required to access Journeys.') {
    super(message);
    this.name = 'JourneyAuthError';
  }
}

async function journeyRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    signal?: AbortSignal;
    retryOn401?: boolean;
  } = {},
): Promise<T> {
  try {
    return await apiRequest<T>(`/api/v1/journeys${path}`, {
      ...options,
      requiresAuth: true,
    });
  } catch (err) {
    if (err instanceof ApiAuthError) {
      throw new JourneyAuthError(err.message);
    }
    throw err;
  }
}

export const fetchJourneys = async (
  options: { status?: JourneyStatus; includeArchived?: boolean; signal?: AbortSignal } = {},
): Promise<JourneyOverviewItem[]> => {
  const params = new URLSearchParams();
  if (options.status) params.set('status', options.status);
  if (options.includeArchived) params.set('include_archived', 'true');
  const qs = params.toString();
  return journeyRequest<JourneyOverviewItem[]>(qs ? `/?${qs}` : '/', { signal: options.signal });
};

export const createJourney = async (
  payload: JourneyCreatePayload,
): Promise<JourneyDetailResponse> =>
  journeyRequest<JourneyDetailResponse>('/', { method: 'POST', body: payload });

export const fetchJourneyDetail = async (
  journeyId: number,
  signal?: AbortSignal,
): Promise<JourneyDetailResponse> =>
  journeyRequest<JourneyDetailResponse>(`/${journeyId}`, { signal });

export const updateJourney = async (
  journeyId: number,
  payload: JourneyUpdatePayload,
): Promise<JourneyDetailResponse> =>
  journeyRequest<JourneyDetailResponse>(`/${journeyId}`, { method: 'PATCH', body: payload });

export const archiveJourney = async (journeyId: number): Promise<JourneyDetailResponse> =>
  journeyRequest<JourneyDetailResponse>(`/${journeyId}`, { method: 'DELETE' });

export const restoreJourney = async (
  journeyId: number,
  restoreStatus: 'active' | 'paused' = 'active',
): Promise<JourneyDetailResponse> =>
  journeyRequest<JourneyDetailResponse>(`/${journeyId}/restore`, {
    method: 'POST',
    body: { restore_status: restoreStatus },
  });

export const permanentlyDeleteJourney = async (
  journeyId: number,
  confirmTitle: string,
): Promise<{ deleted: boolean; journey_id: number }> =>
  journeyRequest<{ deleted: boolean; journey_id: number }>(`/${journeyId}/permanent`, {
    method: 'DELETE',
    body: { confirm_permanent: true, confirm_title: confirmTitle },
  });

export const pauseJourney = async (
  journeyId: number,
  reason?: string,
): Promise<JourneyDetailResponse> =>
  journeyRequest<JourneyDetailResponse>(`/${journeyId}/pause`, {
    method: 'POST',
    body: reason ? { reason } : undefined,
  });

export const resumeJourney = async (journeyId: number): Promise<JourneyDetailResponse> =>
  journeyRequest<JourneyDetailResponse>(`/${journeyId}/resume`, { method: 'POST' });

export const fetchTemplates = async (
  journeyId: number,
  includeRetired: boolean = false,
  signal?: AbortSignal,
): Promise<JourneyTemplate[]> => {
  const qs = includeRetired ? '?include_retired=true' : '';
  return journeyRequest<JourneyTemplate[]>(`/${journeyId}/templates${qs}`, { signal });
};

export const createTemplate = async (
  journeyId: number,
  payload: JourneyTemplateCreatePayload,
): Promise<JourneyTemplate> =>
  journeyRequest<JourneyTemplate>(`/${journeyId}/templates`, {
    method: 'POST',
    body: payload,
  });

export const updateTemplate = async (
  journeyId: number,
  templateId: number,
  payload: JourneyTemplateUpdatePayload,
): Promise<JourneyTemplate> =>
  journeyRequest<JourneyTemplate>(`/${journeyId}/templates/${templateId}`, {
    method: 'PATCH',
    body: payload,
  });

export const retireTemplate = async (
  journeyId: number,
  templateId: number,
): Promise<JourneyTemplate> =>
  journeyRequest<JourneyTemplate>(`/${journeyId}/templates/${templateId}`, {
    method: 'DELETE',
  });

export const fetchJourneyDay = async (
  journeyId: number,
  targetDate?: string,
  signal?: AbortSignal,
): Promise<JourneyDayResponse> => {
  const qs = targetDate ? `?target_date=${encodeURIComponent(targetDate)}` : '';
  return journeyRequest<JourneyDayResponse>(`/${journeyId}/day${qs}`, { signal });
};

export const materializeJourneyDay = async (
  journeyId: number,
): Promise<JourneyDayResponse> =>
  journeyRequest<JourneyDayResponse>(`/${journeyId}/day/materialize`, { method: 'POST' });

export const updateDayNote = async (
  journeyId: number,
  payload: DayPlanNoteUpdatePayload,
  targetDate?: string,
): Promise<JourneyDayResponse> => {
  const qs = targetDate ? `?target_date=${encodeURIComponent(targetDate)}` : '';
  return journeyRequest<JourneyDayResponse>(`/${journeyId}/day/note${qs}`, {
    method: 'PATCH',
    body: payload,
  });
};

export const finalizeJourneyDay = async (
  journeyId: number,
  targetDate?: string,
): Promise<DayFinalizeResponse> =>
  journeyRequest<DayFinalizeResponse>(`/${journeyId}/day/finalize`, {
    method: 'POST',
    body: targetDate ? { target_date: targetDate } : undefined,
  });

export const finalizeOverduePlans = async (
  journeyId?: number,
): Promise<FinalizeOverdueResponse> => {
  const qs = journeyId !== undefined ? `?journey_id=${journeyId}` : '';
  return journeyRequest<FinalizeOverdueResponse>(`/finalize-overdue${qs}`, { method: 'POST' });
};

export const updateCommitmentExecution = async (
  commitmentId: number,
  payload: ExecutionLogUpdatePayload,
): Promise<JourneyDayResponse> =>
  journeyRequest<JourneyDayResponse>(`/commitments/${commitmentId}/execution`, {
    method: 'PUT',
    body: payload,
  });

export const rescheduleCommitment = async (
  commitmentId: number,
  payload: RescheduleCommitmentPayload,
): Promise<RescheduleCommitmentResponse> =>
  journeyRequest<RescheduleCommitmentResponse>(`/commitments/${commitmentId}/reschedule`, {
    method: 'POST',
    body: payload,
  });

export const fetchWeeklyIntelligence = async (
  journeyId: number,
  endDate?: string,
  signal?: AbortSignal,
): Promise<WeeklyIntelligenceResponse> => {
  const qs = endDate ? `?end_date=${encodeURIComponent(endDate)}` : '';
  return journeyRequest<WeeklyIntelligenceResponse>(
    `/${journeyId}/intelligence/weekly${qs}`,
    { signal },
  );
};

export const fetchJourneyTimeline = async (
  journeyId: number,
  options: {
    anchorDate?: string;
    windowDays?: number;
    includeUpcoming?: number;
    signal?: AbortSignal;
  } = {},
): Promise<JourneyTimelineResponse> => {
  const params = new URLSearchParams();
  if (options.anchorDate) params.set('anchor_date', options.anchorDate);
  if (options.windowDays !== undefined) params.set('window_days', String(options.windowDays));
  if (options.includeUpcoming !== undefined) {
    params.set('include_upcoming', String(options.includeUpcoming));
  }
  const qs = params.toString();
  return journeyRequest<JourneyTimelineResponse>(
    qs ? `/${journeyId}/timeline?${qs}` : `/${journeyId}/timeline`,
    { signal: options.signal },
  );
};
