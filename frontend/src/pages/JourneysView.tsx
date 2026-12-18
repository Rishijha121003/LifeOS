import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  KeyRound,
  Plus,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import type { GoalDetail } from '../types/goal';
import type {
  DailyCommitmentItem,
  DayPlanNoteUpdatePayload,
  ExecutionLogUpdatePayload,
  JourneyCreatePayload,
  JourneyDayResponse,
  JourneyOverviewItem,
  JourneyTemplate,
  JourneyTemplateCreatePayload,
  JourneyTemplateUpdatePayload,
  JourneyTimelineResponse,
  JourneyUpdatePayload,
  RescheduleCommitmentPayload,
  WeeklyIntelligenceResponse,
} from '../types/journey';
import {
  fetchAuthMe,
  resolveWorkspaceSession,
  setStoredAuthToken,
  updateUserTimezone,
} from '../api/auth';
import {
  JourneyAuthError,
  archiveJourney,
  createJourney,
  createTemplate,
  fetchJourneyDay,
  fetchJourneyTimeline,
  fetchJourneys,
  fetchTemplates,
  fetchWeeklyIntelligence,
  finalizeJourneyDay,
  materializeJourneyDay,
  pauseJourney,
  permanentlyDeleteJourney,
  rescheduleCommitment,
  restoreJourney,
  resumeJourney,
  retireTemplate,
  updateCommitmentExecution,
  updateDayNote,
  updateJourney,
  updateTemplate,
} from '../api/journeys';
import { formatLongDate, isFreshResponse } from '../utils/journeyHelpers';
import { JourneyOverviewSection } from '../components/journeys/JourneyOverviewSection';
import { TodaysRealitySection } from '../components/journeys/TodaysRealitySection';
import { PlanVsRealitySection } from '../components/journeys/PlanVsRealitySection';
import { DailyRealityReportSection } from '../components/journeys/DailyRealityReportSection';
import { WeeklyIntelligenceSection } from '../components/journeys/WeeklyIntelligenceSection';
import { JourneyTimelineSection } from '../components/journeys/JourneyTimelineSection';
import { JourneyFormModal } from '../components/journeys/JourneyFormModal';
import { CommitmentTemplateModal } from '../components/journeys/CommitmentTemplateModal';
import { RescheduleModal } from '../components/journeys/RescheduleModal';
import { DayNoteModal } from '../components/journeys/DayNoteModal';
import { PermanentDeleteModal } from '../components/journeys/PermanentDeleteModal';
import '../styles/journeys.css';

interface JourneysViewProps {
  showToast: (text: string, type?: 'success' | 'info') => void;
  goals?: GoalDetail[];
}

const ANCHOR_ITEMS = [
  { id: 'section-overview', label: 'Overview' },
  { id: 'section-reality', label: "Today's Reality" },
  { id: 'section-comparison', label: 'Plan vs Reality' },
  { id: 'section-report', label: 'Daily Report' },
  { id: 'section-weekly', label: 'Weekly Intelligence' },
  { id: 'section-timeline', label: 'Timeline' },
] as const;

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

export const JourneysView: React.FC<JourneysViewProps> = ({ showToast, goals = [] }) => {
  const [authRequired, setAuthRequired] = useState(false);
  const [authReason, setAuthReason] = useState<'missing' | 'expired'>('missing');
  const [manualTokenInput, setManualTokenInput] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [authoritativeToday, setAuthoritativeToday] = useState<string>(() => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  });

  const [journeys, setJourneys] = useState<JourneyOverviewItem[]>([]);
  const [showArchived, setShowArchived] = useState(false);
  const [selectedJourneyId, setSelectedJourneyId] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [dayData, setDayData] = useState<JourneyDayResponse | null>(null);
  const [weeklyData, setWeeklyData] = useState<WeeklyIntelligenceResponse | null>(null);
  const [timelineData, setTimelineData] = useState<JourneyTimelineResponse | null>(null);

  const [loadingInitial, setLoadingInitial] = useState(true);
  const [loadingDay, setLoadingDay] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeAnchor, setActiveAnchor] = useState<string>('section-overview');

  // Modals
  const [journeyModalOpen, setJourneyModalOpen] = useState(false);
  const [editingJourney, setEditingJourney] = useState<JourneyOverviewItem | null>(null);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [templateModalJourneyId, setTemplateModalJourneyId] = useState<number | null>(null);
  const [modalTemplates, setModalTemplates] = useState<JourneyTemplate[]>([]);
  const [rescheduleTarget, setRescheduleTarget] = useState<DailyCommitmentItem | null>(null);
  const [dayNoteModalOpen, setDayNoteModalOpen] = useState(false);
  const [permanentDeleteTarget, setPermanentDeleteTarget] =
    useState<JourneyOverviewItem | null>(null);

  // Race-condition & AbortController guards per independent channel
  const activeJourneyRef = useRef<number | null>(null);
  const activeDateRef = useRef<string | null>(null);
  const initSeqRef = useRef(0);
  const overviewSeqRef = useRef(0);
  const daySeqRef = useRef(0);
  const weeklySeqRef = useRef(0);
  const timelineSeqRef = useRef(0);

  const overviewAbortRef = useRef<AbortController | null>(null);
  const dayAbortRef = useRef<AbortController | null>(null);
  const weeklyAbortRef = useRef<AbortController | null>(null);
  const timelineAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    activeJourneyRef.current = selectedJourneyId;
  }, [selectedJourneyId]);

  useEffect(() => {
    activeDateRef.current = selectedDate;
  }, [selectedDate]);

  useEffect(() => {
    return () => {
      overviewAbortRef.current?.abort();
      dayAbortRef.current?.abort();
      weeklyAbortRef.current?.abort();
      timelineAbortRef.current?.abort();
    };
  }, []);

  const handleApiError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      if (isAbortError(err)) return;
      if (err instanceof JourneyAuthError) {
        setAuthRequired(true);
        return;
      }
      const msg = err instanceof Error ? err.message : fallbackMessage;
      showToast(msg, 'info');
    },
    [showToast],
  );

  const loadOverview = useCallback(
    async (includeArchived: boolean): Promise<JourneyOverviewItem[] | null> => {
      overviewAbortRef.current?.abort();
      const ctrl = new AbortController();
      overviewAbortRef.current = ctrl;
      const seq = ++overviewSeqRef.current;

      try {
        const list = await fetchJourneys({
          includeArchived,
          signal: ctrl.signal,
        });
        if (seq !== overviewSeqRef.current) return null;
        setJourneys(list);
        if (list[0]?.authoritative_today) {
          setAuthoritativeToday(list[0].authoritative_today);
        }
        return list;
      } catch (err) {
        if (isAbortError(err)) return null;
        if (err instanceof JourneyAuthError) {
          setAuthRequired(true);
          return null;
        }
        throw err;
      }
    },
    [],
  );

  const loadDay = useCallback(async (journeyId: number, targetDate?: string) => {
    dayAbortRef.current?.abort();
    const ctrl = new AbortController();
    dayAbortRef.current = ctrl;
    const seq = ++daySeqRef.current;
    const expectedDate = targetDate ?? activeDateRef.current ?? undefined;
    setLoadingDay(true);

    try {
      const res = await fetchJourneyDay(journeyId, targetDate, ctrl.signal);
      if (
        !isFreshResponse(
          seq,
          daySeqRef.current,
          journeyId,
          activeJourneyRef.current,
          expectedDate ?? res.target_date,
          activeDateRef.current ?? res.target_date,
        )
      ) {
        return;
      }
      setDayData(res);
      setAuthoritativeToday(res.authoritative_today);
    } catch (err) {
      handleApiError(err, 'Failed to load daily reality.');
    } finally {
      if (seq === daySeqRef.current) {
        setLoadingDay(false);
      }
    }
  }, [handleApiError]);

  const loadWeekly = useCallback(async (journeyId: number, endDate?: string) => {
    weeklyAbortRef.current?.abort();
    const ctrl = new AbortController();
    weeklyAbortRef.current = ctrl;
    const seq = ++weeklySeqRef.current;

    try {
      const res = await fetchWeeklyIntelligence(journeyId, endDate, ctrl.signal);
      if (
        !isFreshResponse(
          seq,
          weeklySeqRef.current,
          journeyId,
          activeJourneyRef.current,
        )
      ) {
        return;
      }
      setWeeklyData(res);
    } catch (err) {
      handleApiError(err, 'Failed to load weekly intelligence.');
    }
  }, [handleApiError]);

  const loadTimeline = useCallback(async (journeyId: number, anchorDate?: string) => {
    timelineAbortRef.current?.abort();
    const ctrl = new AbortController();
    timelineAbortRef.current = ctrl;
    const seq = ++timelineSeqRef.current;

    try {
      const res = await fetchJourneyTimeline(journeyId, {
        anchorDate,
        windowDays: 14,
        includeUpcoming: 1,
        signal: ctrl.signal,
      });
      if (
        !isFreshResponse(
          seq,
          timelineSeqRef.current,
          journeyId,
          activeJourneyRef.current,
        )
      ) {
        return;
      }
      setTimelineData(res);
    } catch (err) {
      handleApiError(err, 'Failed to load journey timeline.');
    }
  }, [handleApiError]);

  const loadAllForJourney = useCallback(
    async (journeyId: number, targetDate?: string) => {
      activeJourneyRef.current = journeyId;
      activeDateRef.current = targetDate ?? null;
      await Promise.all([
        loadDay(journeyId, targetDate),
        loadWeekly(journeyId, targetDate),
        loadTimeline(journeyId, targetDate),
      ]);
    },
    [loadDay, loadWeekly, loadTimeline],
  );

  const initializeWorkspace = useCallback(
    async (includeArchivedFlag = false) => {
      const initSeq = ++initSeqRef.current;
      setLoadingInitial(true);
      setLoadError(null);
      try {
        const session = await resolveWorkspaceSession();
        if (initSeq !== initSeqRef.current) return;

        if (session.status === 'auth_required') {
          setAuthReason(session.reason);
          setAuthRequired(true);
          return;
        }
        if (session.status === 'error') {
          setAuthRequired(false);
          setLoadError(session.message);
          return;
        }

        setAuthRequired(false);
        let profile = session.user;

        // Sync browser IANA timezone cleanly once when server profile is still default UTC
        try {
          const browserTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
          if (browserTz && profile.timezone === 'UTC' && browserTz !== 'UTC') {
            profile = await updateUserTimezone(browserTz, session.token);
            if (initSeq !== initSeqRef.current) return;
          }
        } catch {
          // Non-fatal; server retains valid stored timezone
        }

        setAuthoritativeToday(profile.authoritative_today);

        const list = await loadOverview(includeArchivedFlag);
        if (initSeq !== initSeqRef.current) return;

        if (list && list.length > 0) {
          const initialId = list.find((j) => j.status === 'active')?.id ?? list[0].id;
          setSelectedJourneyId(initialId);
          setSelectedDate(profile.authoritative_today);
          await loadAllForJourney(initialId, profile.authoritative_today);
        } else {
          setSelectedJourneyId(null);
          setSelectedDate(profile.authoritative_today);
          setDayData(null);
          setWeeklyData(null);
          setTimelineData(null);
        }
      } catch (err) {
        if (initSeq !== initSeqRef.current) return;
        if (!isAbortError(err)) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load Journeys workspace.');
        }
      } finally {
        if (initSeq === initSeqRef.current) {
          setLoadingInitial(false);
        }
      }
    },
    [loadAllForJourney, loadOverview],
  );

  useEffect(() => {
    void initializeWorkspace(false);
  }, [initializeWorkspace]);

  // Handlers following the exact fetch & race-prevention matrix
  const handleSelectJourney = async (journeyId: number) => {
    setSelectedJourneyId(journeyId);
    setSelectedDate(authoritativeToday);
    await loadAllForJourney(journeyId, authoritativeToday);
  };

  const handleSelectDate = async (newDate: string) => {
    if (selectedJourneyId === null) return;
    setSelectedDate(newDate);
    activeDateRef.current = newDate;

    const insideCurrentTimeline =
      timelineData &&
      timelineData.journey_id === selectedJourneyId &&
      newDate >= timelineData.window_start &&
      newDate <= timelineData.window_end;

    const promises: Promise<void>[] = [
      loadDay(selectedJourneyId, newDate),
      loadWeekly(selectedJourneyId, newDate),
    ];
    if (!insideCurrentTimeline) {
      promises.push(loadTimeline(selectedJourneyId, newDate));
    }
    await Promise.all(promises);
  };

  const handlePaginateTimeline = async (newAnchorDate: string) => {
    if (selectedJourneyId === null) return;
    await loadTimeline(selectedJourneyId, newAnchorDate);
  };

  const refreshAfterMutation = useCallback(
    async (journeyId: number, currentDate: string | null) => {
      await Promise.all([
        loadOverview(showArchived),
        loadWeekly(journeyId, currentDate ?? undefined),
        loadTimeline(journeyId, currentDate ?? undefined),
      ]);
    },
    [loadOverview, loadWeekly, loadTimeline, showArchived],
  );

  const handleCreateJourney = async (payload: JourneyCreatePayload) => {
    const created = await createJourney(payload);
    showToast(`Journey "${created.overview.title}" created.`, 'success');
    const list = await loadOverview(showArchived);
    const nextId = created.overview.id;
    setSelectedJourneyId(nextId);
    setSelectedDate(created.overview.authoritative_today);
    await loadAllForJourney(nextId, created.overview.authoritative_today);
    if (!list) {
      setJourneys([created.overview]);
    }
  };

  const handleUpdateJourney = async (journeyId: number, payload: JourneyUpdatePayload) => {
    const updated = await updateJourney(journeyId, payload);
    showToast(`Journey "${updated.overview.title}" updated.`, 'success');
    await loadOverview(showArchived);
    if (selectedJourneyId === journeyId) {
      await loadAllForJourney(journeyId, selectedDate ?? authoritativeToday);
    }
  };

  const handlePauseJourney = async (journeyId: number) => {
    setMutating(true);
    try {
      await pauseJourney(journeyId);
      showToast('Journey paused. Active day count frozen.', 'success');
      await refreshAfterMutation(journeyId, selectedDate);
      if (selectedJourneyId === journeyId) {
        await loadDay(journeyId, selectedDate ?? undefined);
      }
    } catch (err) {
      handleApiError(err, 'Failed to pause journey.');
    } finally {
      setMutating(false);
    }
  };

  const handleResumeJourney = async (journeyId: number) => {
    setMutating(true);
    try {
      await resumeJourney(journeyId);
      showToast('Journey resumed.', 'success');
      await refreshAfterMutation(journeyId, selectedDate);
      if (selectedJourneyId === journeyId) {
        await loadDay(journeyId, selectedDate ?? undefined);
      }
    } catch (err) {
      handleApiError(err, 'Failed to resume journey.');
    } finally {
      setMutating(false);
    }
  };

  const handleArchiveJourney = async (journey: JourneyOverviewItem) => {
    setMutating(true);
    try {
      await archiveJourney(journey.id);
      showToast(`Archived "${journey.title}" (history preserved).`, 'success');
      const list = await loadOverview(showArchived);
      if (list && list.length > 0) {
        const nextId = list.some((j) => j.id === selectedJourneyId)
          ? selectedJourneyId!
          : list[0].id;
        setSelectedJourneyId(nextId);
        await loadAllForJourney(nextId, selectedDate ?? authoritativeToday);
      } else {
        setSelectedJourneyId(null);
        setDayData(null);
        setWeeklyData(null);
        setTimelineData(null);
      }
    } catch (err) {
      handleApiError(err, 'Failed to archive journey.');
    } finally {
      setMutating(false);
    }
  };

  const handleRestoreJourney = async (journeyId: number) => {
    setMutating(true);
    try {
      await restoreJourney(journeyId, 'active');
      showToast('Journey restored.', 'success');
      await loadOverview(showArchived);
      setSelectedJourneyId(journeyId);
      await loadAllForJourney(journeyId, authoritativeToday);
    } catch (err) {
      handleApiError(err, 'Failed to restore journey.');
    } finally {
      setMutating(false);
    }
  };

  const handlePermanentDelete = async (journeyId: number, confirmTitle: string) => {
    await permanentlyDeleteJourney(journeyId, confirmTitle);
    showToast('Journey permanently deleted.', 'success');
    const list = await loadOverview(showArchived);
    if (list && list.length > 0) {
      const nextId = list[0].id;
      setSelectedJourneyId(nextId);
      await loadAllForJourney(nextId, authoritativeToday);
    } else {
      setSelectedJourneyId(null);
      setDayData(null);
      setWeeklyData(null);
      setTimelineData(null);
    }
  };

  const openManageTemplates = async (journeyId: number) => {
    try {
      const list = await fetchTemplates(journeyId, true);
      setTemplateModalJourneyId(journeyId);
      setModalTemplates(list);
      setTemplateModalOpen(true);
    } catch (err) {
      handleApiError(err, 'Failed to load commitment templates.');
    }
  };

  const handleCreateTemplate = async (payload: JourneyTemplateCreatePayload) => {
    if (templateModalJourneyId === null) return;
    await createTemplate(templateModalJourneyId, payload);
    const updatedList = await fetchTemplates(templateModalJourneyId, true);
    setModalTemplates(updatedList);
    showToast('Commitment template added.', 'success');
    await loadOverview(showArchived);
    if (selectedJourneyId === templateModalJourneyId) {
      await loadDay(templateModalJourneyId, selectedDate ?? authoritativeToday);
    }
  };

  const handleUpdateTemplate = async (
    templateId: number,
    payload: JourneyTemplateUpdatePayload,
  ) => {
    if (templateModalJourneyId === null) return;
    await updateTemplate(templateModalJourneyId, templateId, payload);
    const updatedList = await fetchTemplates(templateModalJourneyId, true);
    setModalTemplates(updatedList);
    showToast('Template updated for future days.', 'success');
    await loadOverview(showArchived);
    if (selectedJourneyId === templateModalJourneyId) {
      await loadDay(templateModalJourneyId, selectedDate ?? authoritativeToday);
    }
  };

  const handleRetireTemplate = async (templateId: number) => {
    if (templateModalJourneyId === null) return;
    await retireTemplate(templateModalJourneyId, templateId);
    const updatedList = await fetchTemplates(templateModalJourneyId, true);
    setModalTemplates(updatedList);
    showToast('Template retired (historical records preserved).', 'success');
    await loadOverview(showArchived);
  };

  const handleMaterializeToday = async () => {
    if (selectedJourneyId === null) return;
    setMutating(true);
    try {
      const res = await materializeJourneyDay(selectedJourneyId);
      setDayData(res);
      showToast("Today's plan materialized.", 'success');
      await refreshAfterMutation(selectedJourneyId, res.target_date);
    } catch (err) {
      handleApiError(err, "Failed to materialize today's plan.");
    } finally {
      setMutating(false);
    }
  };

  const handleUpdateExecution = async (
    commitmentId: number,
    payload: ExecutionLogUpdatePayload,
  ) => {
    if (selectedJourneyId === null) return;
    setMutating(true);
    try {
      const updatedDay = await updateCommitmentExecution(commitmentId, payload);
      setDayData(updatedDay);
      await refreshAfterMutation(selectedJourneyId, updatedDay.target_date);
    } catch (err) {
      handleApiError(err, 'Failed to record execution.');
    } finally {
      setMutating(false);
    }
  };

  const handleReschedule = async (
    commitmentId: number,
    payload: RescheduleCommitmentPayload,
  ) => {
    if (selectedJourneyId === null) return;
    const res = await rescheduleCommitment(commitmentId, payload);
    setDayData(res.source_day);
    showToast(`Commitment rescheduled to ${res.destination_date}.`, 'success');
    await refreshAfterMutation(selectedJourneyId, res.source_day.target_date);
  };

  const handleFinalizeDay = async (targetDate: string) => {
    if (selectedJourneyId === null) return;
    setMutating(true);
    try {
      const res = await finalizeJourneyDay(selectedJourneyId, targetDate);
      setDayData(res.day);
      showToast(
        `Day finalized (${res.marked_missed_count} unfinished marked missed).`,
        'success',
      );
      await refreshAfterMutation(selectedJourneyId, res.day.target_date);
    } catch (err) {
      handleApiError(err, 'Failed to finalize day.');
    } finally {
      setMutating(false);
    }
  };

  const handleSaveDayNote = async (
    targetDate: string,
    payload: DayPlanNoteUpdatePayload,
  ) => {
    if (selectedJourneyId === null) return;
    const updated = await updateDayNote(selectedJourneyId, payload, targetDate);
    setDayData(updated);
    showToast('Day note saved.', 'success');
    await loadTimeline(selectedJourneyId, selectedDate ?? authoritativeToday);
  };

  const handleSubmitManualToken = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = manualTokenInput.trim();
    if (!cleaned) return;
    setAuthSubmitting(true);
    try {
      await fetchAuthMe(cleaned);
      setStoredAuthToken(cleaned);
      setManualTokenInput('');
      setAuthRequired(false);
      await initializeWorkspace(showArchived);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid token.', 'info');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const scrollToSection = (sectionId: string) => {
    setActiveAnchor(sectionId);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (authRequired) {
    return (
      <div className="jrn-center-card">
        <span className="jrn-icon-badge tone-lavender">
          <KeyRound size={18} />
        </span>
        <h2 style={{ margin: 0, fontSize: 21, fontWeight: 800 }}>Connect Your Journey Session</h2>
        <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570', lineHeight: 1.5 }}>
          {authReason === 'expired'
            ? 'Your previous session expired or was revoked. Enter a valid Bearer API token from the LifeOS operator CLI to reconnect.'
            : 'Enter your Bearer API token generated via the LifeOS operator CLI to access your personal Journey & Reality records.'}
        </p>
        <form
          onSubmit={handleSubmitManualToken}
          style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6 }}
        >
          <input
            type="password"
            className="jrn-inline-input"
            placeholder="los_..."
            value={manualTokenInput}
            onChange={(e) => setManualTokenInput(e.target.value)}
            aria-label="Bearer API Token"
          />
          <button
            type="submit"
            className="jrn-btn-violet"
            disabled={authSubmitting || !manualTokenInput.trim()}
            style={{ justifyContent: 'center' }}
          >
            {authSubmitting ? 'Verifying...' : 'Sign In with Token'}
          </button>
        </form>
      </div>
    );
  }

  if (loadingInitial) {
    return (
      <div className="jrn-center-card">
        <RefreshCw size={24} color="#EA580C" />
        <p style={{ margin: 0, fontWeight: 650, color: '#4D4663' }}>
          Loading your Journey &amp; Reality workspace...
        </p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="jrn-center-card">
        <AlertCircle size={26} color="#DC2626" />
        <h3 style={{ margin: 0 }}>Could not load Journeys</h3>
        <p style={{ margin: 0, fontSize: 13.5, color: '#5C5570' }}>{loadError}</p>
        <button
          type="button"
          className="jrn-btn-violet"
          onClick={() => initializeWorkspace(showArchived)}
        >
          Retry
        </button>
      </div>
    );
  }

  const selectedJourney = journeys.find((j) => j.id === selectedJourneyId) ?? null;
  const isInspectingHistory =
    selectedDate !== null && selectedDate !== authoritativeToday;

  return (
    <div className="jrn-canvas">
      {/* Top Header */}
      <header className="jrn-header">
        <div>
          <span className="jrn-eyebrow-pill">
            <span className="jrn-eyebrow-dot" aria-hidden="true" />
            <span>
              Personal Execution &amp; Reality Engine · {formatLongDate(authoritativeToday)}
            </span>
          </span>

          <div className="jrn-title-row">
            <h1 className="jrn-title">My Journey</h1>
            <div className="jrn-subtitle-line">
              <span>Small commitments. Real progress. Better days.</span>
              <span className="jrn-quote">
                &ldquo;I planned my day. I lived my day. Now I can see the difference and improve
                tomorrow.&rdquo;
              </span>
            </div>
          </div>
        </div>

        <div className="jrn-header-actions">
          <button
            type="button"
            className="jrn-btn-create"
            onClick={() => {
              setEditingJourney(null);
              setJourneyModalOpen(true);
            }}
          >
            <Plus size={16} aria-hidden="true" />
            <span>Create New Journey</span>
          </button>
        </div>
      </header>

      {/* Historical Inspection Banner */}
      {isInspectingHistory && selectedJourney && (
        <div className="jrn-history-banner">
          <span>
            Inspecting historical snapshot for <strong>{selectedJourney.title}</strong> on{' '}
            <strong>{selectedDate}</strong>
          </span>
          <button
            type="button"
            className="jrn-btn-secondary"
            onClick={() => handleSelectDate(authoritativeToday)}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>Return to Today ({authoritativeToday})</span>
          </button>
        </div>
      )}

      {/* Compact Sticky Anchor Navigation */}
      <nav className="jrn-anchor-nav" aria-label="Journey Sections">
        <div className="jrn-anchor-list">
          {ANCHOR_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`jrn-anchor-pill ${activeAnchor === item.id ? 'is-active' : ''}`}
              onClick={() => scrollToSection(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Section 1: Journey Overview */}
      <JourneyOverviewSection
        journeys={journeys}
        selectedJourneyId={selectedJourneyId}
        showArchived={showArchived}
        onToggleShowArchived={async () => {
          const next = !showArchived;
          setShowArchived(next);
          await loadOverview(next);
        }}
        onSelectJourney={handleSelectJourney}
        onCreateJourney={() => {
          setEditingJourney(null);
          setJourneyModalOpen(true);
        }}
        onEditJourney={(j) => {
          setEditingJourney(j);
          setJourneyModalOpen(true);
        }}
        onManageTemplates={openManageTemplates}
        onPauseJourney={handlePauseJourney}
        onResumeJourney={handleResumeJourney}
        onCompleteJourney={(j) => handleUpdateJourney(j.id, { status: 'completed' })}
        onArchiveJourney={handleArchiveJourney}
        onRestoreJourney={handleRestoreJourney}
        onPermanentDelete={(j) => setPermanentDeleteTarget(j)}
      />

      {selectedJourney && (
        <>
          {/* Section 2: Today's Reality */}
          <TodaysRealitySection
            day={dayData}
            loading={loadingDay}
            mutating={mutating}
            onMaterializeToday={handleMaterializeToday}
            onManageTemplates={() => openManageTemplates(selectedJourney.id)}
            onFinalizeDay={handleFinalizeDay}
            onUpdateExecution={handleUpdateExecution}
            onOpenReschedule={(c) => setRescheduleTarget(c)}
          />

          {/* Section 3: Plan vs Reality Comparison */}
          <PlanVsRealitySection day={dayData} />

          {/* Section 4 & 5: Daily Reality Report + Weekly Reality Intelligence */}
          <div className="jrn-report-weekly-grid">
            <DailyRealityReportSection
              day={dayData}
              onEditNote={() => setDayNoteModalOpen(true)}
            />
            <WeeklyIntelligenceSection
              weekly={weeklyData}
              selectedDate={selectedDate}
              onSelectDate={handleSelectDate}
            />
          </div>

          {/* Section 6: Journey Timeline */}
          <JourneyTimelineSection
            journeyTitle={selectedJourney.title}
            timeline={timelineData}
            selectedDate={selectedDate}
            onSelectDate={handleSelectDate}
            onPaginateWindow={handlePaginateTimeline}
          />
        </>
      )}

      {/* Modals (All built on LifeOSFormModal) */}
      <JourneyFormModal
        isOpen={journeyModalOpen}
        onClose={() => {
          setJourneyModalOpen(false);
          setEditingJourney(null);
        }}
        editingJourney={editingJourney}
        authoritativeToday={authoritativeToday}
        goals={goals}
        onCreate={handleCreateJourney}
        onUpdate={handleUpdateJourney}
      />

      <CommitmentTemplateModal
        isOpen={templateModalOpen}
        onClose={() => setTemplateModalOpen(false)}
        journeyTitle={
          journeys.find((j) => j.id === templateModalJourneyId)?.title ?? 'Journey'
        }
        templates={modalTemplates}
        onCreateTemplate={handleCreateTemplate}
        onUpdateTemplate={handleUpdateTemplate}
        onRetireTemplate={handleRetireTemplate}
      />

      <RescheduleModal
        isOpen={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        commitment={rescheduleTarget}
        authoritativeToday={authoritativeToday}
        onSubmit={handleReschedule}
      />

      {dayData && (
        <DayNoteModal
          isOpen={dayNoteModalOpen}
          onClose={() => setDayNoteModalOpen(false)}
          targetDate={dayData.target_date}
          initialBiggestWin={dayData.report_summary.biggest_win}
          initialQuickNote={dayData.report_summary.quick_note}
          onSave={handleSaveDayNote}
        />
      )}

      <PermanentDeleteModal
        isOpen={Boolean(permanentDeleteTarget)}
        onClose={() => setPermanentDeleteTarget(null)}
        journey={permanentDeleteTarget}
        onConfirmDelete={handlePermanentDelete}
      />
    </div>
  );
};
