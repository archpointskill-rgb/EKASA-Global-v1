import { useEffect, useMemo, useState } from 'react';
import {
  Video,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  LayoutList,
  Mail,
  CheckCircle2,
  FileText,
  Save,
  ExternalLink,
  AlertCircle,
  Search,
  RefreshCw,
  MessageCircle,
} from 'lucide-react';
import type {
  ClientAssessment,
  LockedReportDocument,
  TeamMember,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { GoogleWorkspaceService } from '../services/GoogleWorkspaceService';
import { ReportExporter } from '../services/ReportExporter';
import { ApiClient } from '../services/ApiClient';
import { getCachedWorkspaceAccessToken } from '../services/firebase';
import {
  addDaysIsoDate,
  buildMeetInviteWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/clientMessaging';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { TimeInputAmPm } from './TimeInputAmPm';
import { formatDateDDMMYYYY, formatTime12Hour } from '../utils/dateTimeFormat';

interface CounsellingPortalViewProps {
  assessments: ClientAssessment[];
  currentUser: TeamMember;
  canExportOrEmail?: boolean;
  onRefreshAssessments: () => Promise<void>;
  onReconnectWorkspace: () => Promise<void>;
  onOpenFullA4Report: (assessment: ClientAssessment) => void;
}

type PendingConfirmationAction =
  | { type: 'schedule_meet' }
  | { type: 'send_report_email' };

export function CounsellingPortalView({
  assessments,
  currentUser,
  canExportOrEmail = true,
  onRefreshAssessments,
  onReconnectWorkspace,
  onOpenFullA4Report,
}: CounsellingPortalViewProps) {
  // Counselling portal only exposes clients whose report has been generated (finalized or core_locked)
  const readyClients = assessments.filter(
    (a) => a.stage === 'finalized' || a.stage === 'core_locked'
  );

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(readyClients[0]?.id || null);
  const selected = readyClients.find((c) => c.id === selectedId) || readyClients[0] || null;

  const scheduledSessionsByDay = useMemo(() => {
    const map: Record<string, ClientAssessment[]> = {};
    for (const c of readyClients) {
      const iso = c.counsellingSession?.scheduledStartIso;
      if (!iso) continue;
      const d = new Date(iso);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if (!map[key]) map[key] = [];
      map[key].push(c);
    }
    for (const key of Object.keys(map)) {
      map[key].sort((a, b) =>
        (a.counsellingSession?.scheduledStartIso || '').localeCompare(
          b.counsellingSession?.scheduledStartIso || ''
        )
      );
    }
    return map;
  }, [readyClients]);

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ dateKey: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ dateKey: null, dayNum: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ dateKey, dayNum: d });
    }
    while (cells.length % 7 !== 0) cells.push({ dateKey: null, dayNum: null });
    return cells;
  }, [calendarMonth]);

  const totalScheduledCount = useMemo(
    () => readyClients.filter((c) => Boolean(c.counsellingSession?.scheduledStartIso)).length,
    [readyClients]
  );

  const [loadedReport, setLoadedReport] = useState<LockedReportDocument | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Google Meet scheduler state
  const [meetTitle, setMeetTitle] = useState('');
  const [meetDate, setMeetDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [meetTime, setMeetTime] = useState('16:00');
  const [meetDurationMins, setMeetDurationMins] = useState(45);

  // Notes & Warm Email state
  const [reportNotes, setReportNotes] = useState('');
  const [counsellingNotes, setCounsellingNotes] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [warmMessage, setWarmMessage] = useState('');

  const [confirmAction, setConfirmAction] = useState<PendingConfirmationAction | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const hasWorkspaceToken = Boolean(getCachedWorkspaceAccessToken());

  useEffect(() => {
    if (!selected) {
      setLoadedReport(null);
      return;
    }

    setMeetTitle(`EKASA Global Counselling — ${selected.clientName} (${selected.clientCode})`);
    setReportNotes(selected.reportNotes || '');
    setCounsellingNotes(selected.counsellingNotes || '');
    setRecipientEmail(selected.clientEmail || '');
    setWarmMessage(
      `Dear ${selected.clientName},\n\nWarm greetings from Arch Point Wellness Pvt. Ltd. (EKASA)! Thank you for joining us for your personalized EKASA Global counselling session.\n\nPlease find your finalized EKASA Global Personality & Advisory Report attached to this email. Whenever you wish to revisit any career, Dasha, or personal wellness insights, feel free to reach out to us.\n\nWarm regards,\n${currentUser.displayName}\nTeam Arch Point Wellness Pvt. Ltd. (EKASA)`
    );

    setLoadingReport(true);
    AssessmentRepository.getLockedReport(selected.id)
      .then(setLoadedReport)
      .catch(() => setLoadedReport(null))
      .finally(() => setLoadingReport(false));
  }, [selected?.id, currentUser.displayName]);

  const filteredClients = readyClients.filter((c) => {
    const term = searchTerm.trim().toLowerCase();
    return (
      !term ||
      c.clientName.toLowerCase().includes(term) ||
      c.clientCode.toLowerCase().includes(term)
    );
  });

  const handleSaveNotes = async () => {
    if (!selected) return;
    setError(null);
    setFeedback(null);
    setBusyAction('save_notes');
    try {
      await AssessmentRepository.saveCounsellingSessionAndNotes(
        selected.id,
        {
          reportNotes,
          counsellingNotes,
        },
        currentUser,
        `Saved report & counselling notes for ${selected.clientCode}`
      );
      await onRefreshAssessments();
      setFeedback('Report notes and counselling notes saved to client dossier.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save counselling notes.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMarkCounsellingDone = async () => {
    if (!selected) return;
    setError(null);
    setFeedback(null);
    setBusyAction('mark_done');
    try {
      const updatedSession = selected.counsellingSession
        ? { ...selected.counsellingSession, status: 'completed' as const }
        : undefined;
      await AssessmentRepository.saveCounsellingSessionAndNotes(
        selected.id,
        {
          deliveryStatus: 'counselled',
          counsellingCompletedAt: new Date().toISOString(),
          counsellingNotes,
          reportNotes,
          ...(updatedSession ? { counsellingSession: updatedSession } : {}),
        },
        currentUser,
        `Marked counselling session completed for ${selected.clientCode}`
      );
      await onRefreshAssessments();
      try {
        await AssessmentRepository.updateClientPrNurture(
          selected.id,
          {
            prStatus: selected.prStatus || 'active_nurture',
            nurtureStep:
              selected.nurtureStep && selected.nurtureStep !== 'not_started'
                ? selected.nurtureStep
                : 'day_3_checkin',
            nextFollowUpDate: selected.nextFollowUpDate || addDaysIsoDate(3),
          },
          currentUser,
          `Auto-enrolled ${selected.clientCode} into Day 3 PR & Nurture cadence after counselling`
        );
      } catch {
        // Non-fatal PR nurture enrollment
      }
      try {
        await AssessmentRepository.ensureAndSyncClientStatusLink({
          ...selected,
          deliveryStatus: 'counselled',
          counsellingCompletedAt: new Date().toISOString(),
          ...(updatedSession ? { counsellingSession: updatedSession } : {}),
        });
      } catch {
        // Best-effort public tracker update
      }
      setFeedback(`Counselling marked complete for ${selected.clientName}. Enrolled into Day 3 PR & Nurture cadence.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark counselling done.');
    } finally {
      setBusyAction(null);
    }
  };

  const executeConfirmedMeetSchedule = async () => {
    if (!selected) return;
    setConfirmAction(null);
    setError(null);
    setFeedback(null);
    setBusyAction('meet');
    try {
      const startDt = new Date(`${meetDate}T${meetTime}:00`);
      const endDt = new Date(startDt.getTime() + meetDurationMins * 60_000);
      const result = await GoogleWorkspaceService.scheduleCounsellingMeetSession({
        clientName: selected.clientName,
        clientCode: selected.clientCode,
        clientEmail: recipientEmail.trim() || selected.clientEmail,
        title: meetTitle.trim(),
        startIso: startDt.toISOString(),
        endIso: endDt.toISOString(),
        notes: counsellingNotes,
      });

      await AssessmentRepository.saveCounsellingSessionAndNotes(
        selected.id,
        {
          counsellingSession: {
            title: meetTitle.trim(),
            scheduledStartIso: startDt.toISOString(),
            scheduledEndIso: endDt.toISOString(),
            meetLink: result.meetLink,
            calendarEventId: result.calendarEventId,
            scheduledByUid: currentUser.uid,
            scheduledByName: currentUser.displayName,
            status: 'scheduled',
          },
        },
        currentUser,
        `Scheduled Google Meet (${meetDate} ${meetTime}) for ${selected.clientCode}`
      );
      const nextSession = {
        title: meetTitle.trim(),
        scheduledStartIso: startDt.toISOString(),
        scheduledEndIso: endDt.toISOString(),
        meetLink: result.meetLink,
        calendarEventId: result.calendarEventId,
        scheduledByUid: currentUser.uid,
        scheduledByName: currentUser.displayName,
        status: 'scheduled' as const,
      };
      await onRefreshAssessments();
      try {
        await AssessmentRepository.ensureAndSyncClientStatusLink({
          ...selected,
          counsellingSession: nextSession,
        });
      } catch {
        // Best-effort public tracker update
      }
      setFeedback(`Google Meet session scheduled and linked to ${selected.clientName}'s calendar.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create Google Meet session.');
    } finally {
      setBusyAction(null);
    }
  };

  const executeConfirmedEmailShare = async () => {
    if (!selected || !loadedReport) return;
    setConfirmAction(null);
    setError(null);
    setFeedback(null);

    const toEmail = recipientEmail.trim();
    if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(toEmail)) {
      setError('Enter a valid client email address before sending.');
      return;
    }

    setBusyAction('email');
    try {
      const htmlReport = ReportExporter.buildStandaloneHtml(selected, loadedReport);
      const markdownReport = ReportExporter.buildMarkdownReport(selected, loadedReport);
      let deliveredVia = '';

      if (getCachedWorkspaceAccessToken()) {
        await GoogleWorkspaceService.sendGmailReport({
          toEmail,
          subject: `Your Finalized EKASA Global Report — ${selected.clientName} (${selected.clientCode})`,
          warmMessage,
          htmlReport,
          fileName: `EKASA_Global_${selected.clientName.replace(/[^a-zA-Z0-9]+/g, '_')}_Report.html`,
        });
        deliveredVia = 'Gmail';
      } else {
        const res = await ApiClient.sendReportEmail({
          toEmail,
          clientName: selected.clientName,
          clientCode: selected.clientCode,
          htmlContent: htmlReport,
          markdownContent: markdownReport,
          warmMessage,
        });
        if (!res.sent) {
          throw new Error(
            res.message ||
              'Connect Google Workspace (Gmail) above or configure SMTP secrets to send emails directly from the portal.'
          );
        }
        deliveredVia = 'Company SMTP';
      }

      await AssessmentRepository.saveCounsellingSessionAndNotes(
        selected.id,
        {
          deliveryStatus: 'emailed',
          clientEmail: toEmail,
        },
        currentUser,
        `Shared finalized EKASA Global Report to ${toEmail} via ${deliveredVia}`
      );
      try {
        await AssessmentRepository.updateClientPrNurture(
          selected.id,
          {
            prStatus: selected.prStatus || 'active_nurture',
            nurtureStep:
              selected.nurtureStep && selected.nurtureStep !== 'not_started'
                ? selected.nurtureStep
                : 'day_3_checkin',
            nextFollowUpDate: selected.nextFollowUpDate || addDaysIsoDate(3),
          },
          currentUser,
          `Scheduled Day 3 post-delivery PR check-in for ${selected.clientCode}`
        );
      } catch {
        // Non-fatal PR enrollment
      }
      await onRefreshAssessments();
      setFeedback(`Finalized EKASA Report delivered to ${toEmail} via ${deliveredVia}. Day 3 check-in scheduled.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to email finalized report.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#1F1F1F] tracking-tight">
            Counselling &amp; Report Delivery
          </h1>
          <p className="text-xs text-[#5F6368] mt-0.5">
            Schedule Google Meet, review finalized reports, record action plans, email PDF, and hand off to PR &amp; Nurture.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded ${
                viewMode === 'list'
                  ? 'bg-white text-[#1E3A5F] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="w-3.5 h-3.5" />
              <span>Workspace</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('calendar')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded ${
                viewMode === 'calendar'
                  ? 'bg-white text-[#1E3A5F] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar ({totalScheduledCount})</span>
            </button>
          </div>

          {!hasWorkspaceToken && (
            <button
              type="button"
              onClick={() => void onReconnectWorkspace()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Connect Google Meet &amp; Gmail</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
          {error.toLowerCase().includes('google') && (
            <button
              type="button"
              onClick={() => void onReconnectWorkspace()}
              className="px-2.5 py-1 bg-white border border-red-300 rounded text-red-800 font-medium shrink-0"
            >
              Reconnect Google
            </button>
          )}
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-md bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback}</span>
        </div>
      )}

      {readyClients.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
          <p className="text-sm font-medium text-slate-900">
            No Finalized EKASA Global Reports Ready for Counselling Yet
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Once IT completes processing and generates a client&apos;s EKASA Global Report, their dossier automatically appears here.
          </p>
        </div>
      ) : viewMode === 'calendar' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                {calendarMonth.toLocaleDateString([], { month: 'long', year: 'numeric' })} — Counselling Sessions Calendar
              </h2>
              <p className="text-xs text-slate-500">
                Click any scheduled Meet chip to open that client&apos;s dossier, or click any date to schedule a new Google Meet session.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                  )
                }
                className="p-1.5 text-slate-600 bg-white border border-slate-200 rounded hover:bg-slate-50"
                title="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setCalendarMonth(new Date(now.getFullYear(), now.getMonth(), 1));
                }}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-50"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  setCalendarMonth(
                    (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                  )
                }
                className="p-1.5 text-slate-600 bg-white border border-slate-200 rounded hover:bg-slate-50"
                title="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto ek-scroll">
          <div className="min-w-[700px]">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
              <div key={day} className="px-3 py-2 text-center border-r last:border-r-0 border-slate-200">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-200">
            {calendarCells.map((cell, idx) => {
              const nowLocal = new Date();
              const todayKey = `${nowLocal.getFullYear()}-${String(nowLocal.getMonth() + 1).padStart(2, '0')}-${String(nowLocal.getDate()).padStart(2, '0')}`;
              const isToday = cell.dateKey === todayKey;
              const daySessions = cell.dateKey ? scheduledSessionsByDay[cell.dateKey] || [] : [];
              return (
                <div
                  key={cell.dateKey || `blank_${idx}`}
                  onClick={() => {
                    if (!cell.dateKey) return;
                    setMeetDate(cell.dateKey);
                    setViewMode('list');
                    setFeedback(`Selected ${cell.dateKey} in the Google Meet scheduler.`);
                  }}
                  className={`min-h-[108px] p-2 transition-colors ${
                    cell.dateKey ? 'bg-white hover:bg-slate-50/80 cursor-pointer' : 'bg-slate-50/40'
                  }`}
                >
                  {cell.dayNum !== null && (
                    <div className="flex items-center justify-between mb-1.5">
                      <span
                        className={`text-xs font-mono font-semibold w-6 h-6 inline-flex items-center justify-center rounded-full ${
                          isToday ? 'bg-[#1E3A5F] text-white' : 'text-slate-700'
                        }`}
                      >
                        {cell.dayNum}
                      </span>
                      {daySessions.length > 0 && (
                        <span className="text-[10px] font-mono text-teal-700 font-semibold">
                          {daySessions.length} Meet
                        </span>
                      )}
                    </div>
                  )}

                  <div className="space-y-1">
                    {daySessions.map((client) => {
                      const timeLabel = client.counsellingSession?.scheduledStartIso
                        ? new Date(client.counsellingSession.scheduledStartIso).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '';
                      const isDone =
                        client.deliveryStatus === 'counselled' ||
                        client.deliveryStatus === 'emailed' ||
                        client.counsellingSession?.status === 'completed';
                      return (
                        <button
                          key={client.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedId(client.id);
                            setViewMode('list');
                          }}
                          className={`w-full text-left px-2 py-1 rounded text-[11px] border truncate block ${
                            isDone
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100'
                              : 'bg-[#EEF3F8] border-[#1E3A5F]/20 text-[#1E3A5F] hover:bg-[#dfe9f4]'
                          }`}
                          title={`${client.clientName} (${client.clientCode}) — ${timeLabel}`}
                        >
                          <span className="font-mono font-semibold mr-1">{timeLabel}</span>
                          <span className="font-medium">{client.clientName}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
          </div>
          </div>

          {/* Unscheduled Clients Quick Strip */}
          {readyClients.some((c) => !c.counsellingSession?.scheduledStartIso) && (
            <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50/70 space-y-2">
              <div className="text-xs font-semibold text-slate-700">
                Ready for Counselling — Not Yet Scheduled (
                {readyClients.filter((c) => !c.counsellingSession?.scheduledStartIso).length})
              </div>
              <div className="flex flex-wrap gap-2">
                {readyClients
                  .filter((c) => !c.counsellingSession?.scheduledStartIso)
                  .slice(0, 12)
                  .map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        setViewMode('list');
                      }}
                      className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:border-[#1E3A5F] hover:text-[#1E3A5F]"
                    >
                      {c.clientName} <span className="font-mono text-[10px] text-slate-400">({c.clientCode})</span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Client Ready List (Independently Scrollable) */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col lg:max-h-[calc(100dvh-230px)]">
            <div className="p-3.5 border-b border-slate-200 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search client or Client ID..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200 flex-1 min-h-0 max-h-[540px] lg:max-h-none overflow-y-auto ek-scroll">
              {filteredClients.map((client) => {
                const isSelected = client.id === selected?.id;
                return (
                  <button
                    key={client.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(client.id);
                      setFeedback(null);
                      setError(null);
                    }}
                    className={`w-full text-left p-4 transition-colors ${
                      isSelected ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-slate-900 truncate">
                        {client.clientName}
                      </span>
                      <span
                        className={`text-[11px] font-medium shrink-0 ${
                          client.deliveryStatus === 'emailed'
                            ? 'text-emerald-700'
                            : client.deliveryStatus === 'counselled'
                              ? 'text-[#1E3A5F]'
                              : 'text-amber-700'
                        }`}
                      >
                        {client.deliveryStatus === 'emailed'
                          ? 'Report Emailed'
                          : client.deliveryStatus === 'counselled'
                            ? 'Counselled'
                            : 'Ready'}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-500 mt-0.5">
                      {client.clientCode}
                    </div>
                    {client.counsellingSession?.meetLink && (
                      <div className="text-[11px] text-teal-700 mt-1">
                        Meet scheduled: {new Date(client.counsellingSession.scheduledStartIso).toLocaleString()}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Client Information + Finalized Report + Meet + Notes + Delivery (Independently Scrollable) */}
          {selected && (
            <div className="lg:col-span-8 space-y-5 lg:max-h-[calc(100dvh-230px)] lg:overflow-y-auto ek-scroll lg:pr-1">
              {/* 1. Client Information & Finalized Report Card */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
                  <div>
                    <div className="text-xs font-mono text-slate-500">
                      Client ID: {selected.clientCode}
                    </div>
                    <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
                      {selected.clientName}
                    </h2>
                    <p className="text-xs text-slate-600 mt-0.5">
                      DOB: {formatDateDDMMYYYY(selected.birthDate)} · TOB: {formatTime12Hour(selected.birthTime)} · POB: {selected.birthPlace}
                      {selected.clientPhone ? ` · Phone: ${selected.clientPhone}` : ''}
                    </p>
                  </div>

                  {loadedReport && canExportOrEmail && (
                    <button
                      type="button"
                      onClick={() => onOpenFullA4Report(selected)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap shrink-0"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>Open Full EKASA Report (A4 / PDF)</span>
                    </button>
                  )}
                </div>

                {loadingReport ? (
                  <div className="py-6 text-xs text-slate-500">Loading finalized report summary...</div>
                ) : loadedReport ? (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-slate-500">Personality Synthesis</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">
                        {loadedReport.coreData.birdCombinationLabel}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-slate-500">IACEQ Scores</div>
                      <div className="text-sm font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        IQ {loadedReport.coreData.iaceq.iq} · EQ {loadedReport.coreData.iaceq.eq}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-slate-500">Top Career Match</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5 truncate">
                        {loadedReport.coreData.careerDomains[0]?.domain || 'Advisory'}
                      </div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-slate-500">Delivery Status</div>
                      <div className="text-sm font-semibold text-emerald-700 mt-0.5">
                        {(selected.deliveryStatus || 'not_sent').toUpperCase()}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-amber-700">
                    Locked report document is loading or awaiting final sync.
                  </div>
                )}
              </div>

              {/* 2. Online Counselling via Google Meet */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4 text-[#1E3A5F]" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Google Calendar &amp; Google Meet Counselling Session
                    </h3>
                  </div>

                  {selected.counsellingSession?.meetLink && (
                    <div className="flex flex-wrap items-center gap-2">
                      <a
                        href={buildWhatsAppUrl(
                          selected.clientPhone,
                          buildMeetInviteWhatsAppMessage(selected)
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 whitespace-nowrap"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp Meet</span>
                      </a>
                      <a
                        href={selected.counsellingSession.meetLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <span>Join Google Meet</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  )}
                </div>

                {selected.counsellingSession?.meetLink && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                    <div>
                      <strong>Scheduled:</strong>{' '}
                      {new Date(selected.counsellingSession.scheduledStartIso).toLocaleString()} ·{' '}
                      <span className="font-mono">{selected.counsellingSession.meetLink}</span>
                    </div>
                    <span className="font-medium">
                      Host: {selected.counsellingSession.scheduledByName}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Session Title
                    </label>
                    <input
                      type="text"
                      value={meetTitle}
                      onChange={(e) => setMeetTitle(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Date (DD/MM/YYYY)
                    </label>
                    <DateInputDDMMYYYY
                      value={meetDate}
                      onChange={setMeetDate}
                      compact
                      showPreview={false}
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Time (AM/PM)
                    </label>
                    <TimeInputAmPm
                      value={meetTime}
                      onChange={setMeetTime}
                      compact
                      showPreview={false}
                    />
                  </div>
                  <div className="sm:col-span-1">
                    <label className="block text-xs font-medium text-slate-700 mb-1">Mins</label>
                    <select
                      value={meetDurationMins}
                      onChange={(e) => setMeetDurationMins(Number(e.target.value))}
                      className="w-full px-1.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                    >
                      <option value={30}>30m</option>
                      <option value={45}>45m</option>
                      <option value={60}>60m</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={busyAction === 'meet'}
                    onClick={() => setConfirmAction({ type: 'schedule_meet' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {busyAction === 'meet'
                        ? 'Scheduling...'
                        : 'Schedule Google Meet Counselling'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busyAction === 'mark_done'}
                    onClick={() => void handleMarkCounsellingDone()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {busyAction === 'mark_done' ? 'Saving...' : 'Mark Counselling Done'}
                    </span>
                  </button>
                </div>
              </div>

              {/* 3. Report Notes & Counselling Notes */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Report Notes &amp; Live Counselling Session Notes
                  </h3>
                  <button
                    type="button"
                    disabled={busyAction === 'save_notes'}
                    onClick={() => void handleSaveNotes()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{busyAction === 'save_notes' ? 'Saving...' : 'Save Notes'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  <div className="lg:col-span-7 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Report Notes (Key Highlights &amp; Context)
                      </label>
                      <textarea
                        rows={4}
                        value={reportNotes}
                        onChange={(e) => setReportNotes(e.target.value)}
                        placeholder="Key diagnostic nuances or report emphasis points..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Counselling Notes (Client Questions &amp; Action Plan)
                      </label>
                      <textarea
                        rows={5}
                        value={counsellingNotes}
                        onChange={(e) => setCounsellingNotes(e.target.value)}
                        placeholder="Record career commitments, guidance milestones, and follow-up plan..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                      />
                    </div>
                  </div>

                  <aside className="lg:col-span-5 p-4 bg-slate-50 border border-slate-200 rounded-md space-y-3 text-xs">
                    <div className="font-semibold text-slate-900 pb-2 border-b border-slate-200">
                      Session Quick-Reference Insights
                    </div>
                    {loadedReport ? (
                      <>
                        <div className="grid grid-cols-2 gap-2.5">
                          <div>
                            <div className="text-[11px] text-slate-500">Bird Profile</div>
                            <div className="font-semibold text-[#1E3A5F]">
                              {loadedReport.coreData.innerBird} / {loadedReport.coreData.outerBird}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Birth / Life Path</div>
                            <div className="font-mono font-semibold text-slate-900 tabular-nums">
                              #{loadedReport.coreData.numerology.birthNumber} · #{loadedReport.coreData.numerology.lifePathNumber}
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Avg IACEQ</div>
                            <div className="font-mono font-semibold text-slate-900 tabular-nums">
                              {Math.round(
                                (loadedReport.coreData.iaceq.iq +
                                  loadedReport.coreData.iaceq.aq +
                                  loadedReport.coreData.iaceq.cq +
                                  loadedReport.coreData.iaceq.eq) /
                                  4
                              )}
                              /100 (IQ {loadedReport.coreData.iaceq.iq} · EQ {loadedReport.coreData.iaceq.eq})
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-500">Voice Profile</div>
                            <div className="font-medium text-slate-800 truncate">
                              {loadedReport.coreData.voiceSummary.vocalProfileLabel}
                            </div>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-200">
                          <div className="text-[11px] text-slate-500 mb-0.5">Astrology Snapshot</div>
                          <div className="text-slate-800">
                            Sun: <strong>{loadedReport.coreData.astrologySummary.sunSign}</strong> · Moon:{' '}
                            <strong>{loadedReport.coreData.astrologySummary.moonSign}</strong> · Asc:{' '}
                            <strong>{loadedReport.coreData.astrologySummary.ascendantSign}</strong>
                            <div className="text-[11px] text-slate-600 mt-0.5">
                              Nakshatra: {loadedReport.coreData.astrologySummary.nakshatra}
                            </div>
                          </div>
                        </div>

                        {(() => {
                          const yr = new Date().getFullYear();
                          const activeDasha = loadedReport.coreData.dashaTimeline.find(
                            (d) => yr >= d.startYear && yr <= d.endYear
                          );
                          if (!activeDasha) return null;
                          return (
                            <div className="pt-2 border-t border-slate-200">
                              <div className="text-[11px] text-slate-500 mb-0.5">Current Dasha Cycle</div>
                              <div className="text-slate-900 font-medium">
                                {activeDasha.planet} ({activeDasha.startYear}–{activeDasha.endYear})
                              </div>
                              <div className="text-[11px] text-slate-600 mt-0.5">
                                {activeDasha.theme}
                              </div>
                            </div>
                          );
                        })()}

                        <div className="pt-2 border-t border-slate-200">
                          <div className="text-[11px] text-slate-500 mb-1">Top 3 Career Domains</div>
                          <ol className="list-decimal pl-4 space-y-0.5 text-slate-800">
                            {loadedReport.coreData.careerDomains.slice(0, 3).map((c) => (
                              <li key={c.domain} className="tabular-nums">
                                <span className="font-medium">{c.domain}</span>{' '}
                                <span className="font-mono text-emerald-700">({c.alignmentScore}%)</span>
                              </li>
                            ))}
                          </ol>
                        </div>
                      </>
                    ) : (
                      <div className="text-slate-500 py-4">
                        Finalized insights will appear here once the report loads.
                      </div>
                    )}
                  </aside>
                </div>
              </div>

              {/* 4. Direct Client Email Delivery with Warm Message */}
              <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <div className="pb-3 border-b border-slate-200">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Share Finalized Report to Client Email with Warm Message
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Sends directly via connected Google Gmail (or company SMTP) once counselling is complete.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Client Email Address
                  </label>
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Warm Closing Message
                  </label>
                  <textarea
                    rows={5}
                    value={warmMessage}
                    onChange={(e) => setWarmMessage(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md leading-relaxed"
                  />
                </div>

                {!canExportOrEmail && (
                  <div className="p-3 bg-slate-100 border border-slate-200 rounded text-xs text-slate-700">
                    Direct client email sharing requires the <strong>A4 Report Export, Canva Bundle &amp; Email Share</strong> permission allocated by the Super Admin.
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!canExportOrEmail || !loadedReport || busyAction === 'email'}
                    onClick={() => setConfirmAction({ type: 'send_report_email' })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>
                      {busyAction === 'email'
                        ? 'Sending Report...'
                        : 'Send Final Report to Client Email'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Confirmation Dialog for Workspace Mutations (Calendar/Meet & Gmail) */}
      {confirmAction && selected && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-6 space-y-4 shadow-xl">
            <h3 className="text-base font-semibold text-slate-900">
              {confirmAction.type === 'schedule_meet'
                ? 'Confirm Google Calendar & Meet Invitation'
                : 'Confirm Final Report Email Delivery'}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              {confirmAction.type === 'schedule_meet'
                ? `Create a Google Calendar event with a live Google Meet video link for "${selected.clientName}" on ${meetDate} at ${meetTime}? Calendar invites will be sent to ${recipientEmail || selected.clientEmail || 'the scheduled calendar'}.`
                : `Send "${selected.clientName}"'s finalized EKASA Global Report and your warm message directly to "${recipientEmail}"?`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() =>
                  void (confirmAction.type === 'schedule_meet'
                    ? executeConfirmedMeetSchedule()
                    : executeConfirmedEmailShare())
                }
                className="px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
              >
                {confirmAction.type === 'schedule_meet'
                  ? 'Confirm & Schedule Meet'
                  : 'Confirm & Send Email'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
