import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Bell,
  Cake,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Heart,
  HeartHandshake,
  Mail,
  MessageCircle,
  Save,
  Search,
  Send,
  Star,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  NURTURE_CADENCE_STEPS,
  type ClientAssessment,
  type NurtureStep,
  type PrRelationshipStatus,
  type TeamMember,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { GoogleWorkspaceService } from '../services/GoogleWorkspaceService';
import { getCachedWorkspaceAccessToken } from '../services/firebase';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { formatDateDDMMYYYY } from '../utils/dateTimeFormat';
import {
  addDaysIsoDate,
  buildDailySummaryWhatsAppText,
  buildNurtureWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/clientMessaging';

interface NotificationsViewProps {
  assessments: ClientAssessment[];
  currentUser: TeamMember;
  onSelectAssessment: (assessment: ClientAssessment) => void;
  onRefreshAssessments?: () => Promise<void>;
}

interface MilestoneEvent {
  id: string;
  assessment: ClientAssessment;
  kind: 'birthday' | 'anniversary';
  dateStr: string;
  daysUntil: number;
  labelDate: string;
  suggestedWish: string;
}

const PR_STATUS_OPTIONS: Array<{
  value: PrRelationshipStatus;
  label: string;
  badgeClass: string;
}> = [
  { value: 'onboarding', label: 'Onboarding', badgeClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  { value: 'active_nurture', label: 'Active Nurture', badgeClass: 'bg-teal-50 text-teal-800 border-teal-200' },
  { value: 'testimonial_asked', label: 'Testimonial Asked', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'vip_advocate', label: 'VIP Advocate', badgeClass: 'bg-[#EEF3F8] text-[#1E3A5F] border-[#1E3A5F]/25' },
  { value: 'referral_partner', label: 'Referral Partner', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { value: 'reactivate', label: 'Needs Re-Engagement', badgeClass: 'bg-rose-50 text-rose-800 border-rose-200' },
];

function computeDaysUntilAnnualDate(isoDate: string): { daysUntil: number; labelDate: string } | null {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
  const [, month, day] = parts;
  if (!month || !day) return null;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let nextOccurrence = new Date(now.getFullYear(), month - 1, day);
  if (nextOccurrence < today) {
    nextOccurrence = new Date(now.getFullYear() + 1, month - 1, day);
  }
  const diffMs = nextOccurrence.getTime() - today.getTime();
  const daysUntil = Math.round(diffMs / (1000 * 60 * 60 * 24));
  const labelDate = nextOccurrence.toLocaleDateString([], {
    day: 'numeric',
    month: 'short',
  });
  return { daysUntil, labelDate };
}

function getEffectiveNurtureStep(a: ClientAssessment): NurtureStep {
  if (a.nurtureStep && a.nurtureStep !== 'not_started') return a.nurtureStep;
  return 'day_3_checkin';
}

export function NotificationsView({
  assessments,
  currentUser,
  onSelectAssessment,
  onRefreshAssessments,
}: NotificationsViewProps) {
  const [activeTab, setActiveTab] = useState<'nurture' | 'pr' | 'milestones'>('nurture');
  const [searchTerm, setSearchTerm] = useState('');
  const [stepFilter, setStepFilter] = useState<NurtureStep | 'all'>('all');
  const [prFilter, setPrFilter] = useState<PrRelationshipStatus | 'all'>('all');

  // Nurture Composer & Action State
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [customMessage, setCustomMessage] = useState<string>('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  // PR inline editor draft state
  const [editingPrId, setEditingPrId] = useState<string | null>(null);
  const [prDraft, setPrDraft] = useState<{
    prStatus: PrRelationshipStatus;
    nurtureStep: NurtureStep;
    nextFollowUpDate: string;
    testimonialReceived: boolean;
    referralCount: number;
    prNotes: string;
  }>({
    prStatus: 'active_nurture',
    nurtureStep: 'day_3_checkin',
    nextFollowUpDate: addDaysIsoDate(3),
    testimonialReceived: false,
    referralCount: 0,
    prNotes: '',
  });

  // Milestone wish modal state
  const [sendingWishId, setSendingWishId] = useState<string | null>(null);
  const [wishComposer, setWishComposer] = useState<{
    event: MilestoneEvent;
    subject: string;
    body: string;
  } | null>(null);

  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  // Clients eligible for Nurture Cadence (report finalized, emailed, or counselled)
  const nurtureClients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return assessments
      .filter((a) => {
        const eligible =
          a.deliveryStatus === 'emailed' ||
          a.deliveryStatus === 'counselled' ||
          a.stage === 'finalized' ||
          (a.nurtureStep && a.nurtureStep !== 'not_started');
        if (!eligible) return false;
        if (stepFilter !== 'all' && getEffectiveNurtureStep(a) !== stepFilter) return false;
        if (!q) return true;
        return (
          a.clientName.toLowerCase().includes(q) ||
          a.clientCode.toLowerCase().includes(q) ||
          (a.clientPhone || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aDue = !a.nextFollowUpDate || a.nextFollowUpDate <= todayIso ? 0 : 1;
        const bDue = !b.nextFollowUpDate || b.nextFollowUpDate <= todayIso ? 0 : 1;
        if (aDue !== bDue) return aDue - bDue;
        return (a.nextFollowUpDate || '').localeCompare(b.nextFollowUpDate || '');
      });
  }, [assessments, searchTerm, stepFilter, todayIso]);

  const selectedNurtureClient = useMemo(
    () =>
      nurtureClients.find((c) => c.id === selectedClientId) || nurtureClients[0] || null,
    [nurtureClients, selectedClientId]
  );

  // PR & Advocacy Directory
  const prClients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return assessments.filter((a) => {
      const currentStatus: PrRelationshipStatus =
        a.prStatus ||
        (a.deliveryStatus === 'counselled' || a.deliveryStatus === 'emailed'
          ? 'active_nurture'
          : 'onboarding');
      if (prFilter !== 'all' && currentStatus !== prFilter) return false;
      if (!q) return true;
      return (
        a.clientName.toLowerCase().includes(q) ||
        a.clientCode.toLowerCase().includes(q) ||
        (a.prNotes || '').toLowerCase().includes(q)
      );
    });
  }, [assessments, prFilter, searchTerm]);

  // Metrics
  const prStats = useMemo(() => {
    const dueNow = assessments.filter(
      (a) =>
        (a.deliveryStatus === 'emailed' || a.deliveryStatus === 'counselled') &&
        (!a.nextFollowUpDate || a.nextFollowUpDate <= todayIso)
    ).length;
    const advocates = assessments.filter(
      (a) => a.prStatus === 'vip_advocate' || a.prStatus === 'referral_partner'
    ).length;
    const testimonials = assessments.filter((a) => a.testimonialReceived).length;
    const referrals = assessments.reduce((sum, a) => sum + (a.referralCount || 0), 0);
    return { dueNow, advocates, testimonials, referrals };
  }, [assessments, todayIso]);

  // Milestones (Birthdays & Anniversaries within 30 days)
  const milestones = useMemo<MilestoneEvent[]>(() => {
    const items: MilestoneEvent[] = [];
    for (const a of assessments) {
      if (a.birthDate) {
        const res = computeDaysUntilAnnualDate(a.birthDate);
        if (res && res.daysUntil <= 30) {
          items.push({
            id: `${a.id}_bday`,
            assessment: a,
            kind: 'birthday',
            dateStr: a.birthDate,
            daysUntil: res.daysUntil,
            labelDate: res.labelDate,
            suggestedWish: `Warm Birthday Wishes, ${a.clientName}!\n\nOn behalf of EKASA (Powered by Arch Point Wellness Pvt. Ltd.), we wish you an inspiring year filled with clarity, vibrant health, and fulfillment.\n\nWarm regards,\n${currentUser.displayName}`,
          });
        }
      }
      if (a.anniversaryDate) {
        const res = computeDaysUntilAnnualDate(a.anniversaryDate);
        if (res && res.daysUntil <= 30) {
          items.push({
            id: `${a.id}_anniv`,
            assessment: a,
            kind: 'anniversary',
            dateStr: a.anniversaryDate,
            daysUntil: res.daysUntil,
            labelDate: res.labelDate,
            suggestedWish: `Happy Anniversary, ${a.clientName}!\n\nWishing you continued harmony, joy, and shared milestones from everyone at EKASA (Powered by Arch Point Wellness Pvt. Ltd.).\n\nWarm regards,\n${currentUser.displayName}`,
          });
        }
      }
    }
    return items.sort((a, b) => a.daysUntil - b.daysUntil);
  }, [assessments, currentUser.displayName]);

  const overdueSlaClients = useMemo(() => {
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    return assessments.filter((a) => {
      if (a.stage === 'finalized' || a.deliveryStatus === 'emailed' || a.deliveryStatus === 'counselled') {
        return false;
      }
      const ts = a.createdAt as { toMillis?: () => number; seconds?: number } | string | undefined;
      const ms =
        typeof ts === 'string'
          ? Date.parse(ts)
          : typeof ts?.toMillis === 'function'
            ? ts.toMillis()
            : typeof ts?.seconds === 'number'
              ? ts.seconds * 1000
              : NaN;
      return !Number.isNaN(ms) && ms < cutoff;
    });
  }, [assessments]);

  const upcomingSessions = useMemo(
    () =>
      assessments
        .filter((a) => a.counsellingSession?.scheduledStartIso)
        .sort((a, b) =>
          (a.counsellingSession?.scheduledStartIso || '').localeCompare(
            b.counsellingSession?.scheduledStartIso || ''
          )
        ),
    [assessments]
  );

  const selectNurtureTarget = (client: ClientAssessment) => {
    setSelectedClientId(client.id);
    const step = getEffectiveNurtureStep(client);
    setCustomMessage(buildNurtureWhatsAppMessage(step, client, currentUser.displayName));
    setFeedback(null);
    setError(null);
  };

  const activeMessageText = useMemo(() => {
    if (!selectedNurtureClient) return '';
    if (customMessage.trim()) return customMessage;
    return buildNurtureWhatsAppMessage(
      getEffectiveNurtureStep(selectedNurtureClient),
      selectedNurtureClient,
      currentUser.displayName
    );
  }, [customMessage, selectedNurtureClient, currentUser.displayName]);

  const handleLogAndAdvanceNurture = async (client: ClientAssessment) => {
    setBusyId(client.id);
    setError(null);
    setFeedback(null);
    try {
      const currentStep = getEffectiveNurtureStep(client);
      const stepMeta =
        NURTURE_CADENCE_STEPS.find((s) => s.step === currentStep) || NURTURE_CADENCE_STEPS[0];
      const nextFollowUp = addDaysIsoDate(stepMeta.nextOffsetDays);
      const nextPrStatus: PrRelationshipStatus =
        currentStep === 'day_30_review'
          ? 'testimonial_asked'
          : client.prStatus || 'active_nurture';

      await AssessmentRepository.updateClientPrNurture(
        client.id,
        {
          prStatus: nextPrStatus,
          nurtureStep: stepMeta.nextStep,
          nextFollowUpDate: nextFollowUp,
          lastTouchpointAt: new Date().toISOString(),
        },
        currentUser,
        `Completed ${stepMeta.shortLabel} (${stepMeta.title}); next touchpoint scheduled for ${nextFollowUp}`
      );
      if (onRefreshAssessments) await onRefreshAssessments();
      setCustomMessage('');
      setFeedback(
        `Logged ${stepMeta.shortLabel} check-in for ${client.clientName}. Next touchpoint scheduled for ${nextFollowUp}.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to log nurture touchpoint.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendNurtureEmail = async (client: ClientAssessment, messageBody: string) => {
    if (!client.clientEmail) {
      setError('No email address on file for this client.');
      return;
    }
    setBusyId(client.id);
    setError(null);
    setFeedback(null);
    try {
      const step = getEffectiveNurtureStep(client);
      const meta = NURTURE_CADENCE_STEPS.find((s) => s.step === step);
      await GoogleWorkspaceService.sendGmailReport({
        toEmail: client.clientEmail,
        subject: `EKASA Follow-Up — ${meta?.title || 'Client Check-In'}`,
        warmMessage: messageBody,
      });
      await handleLogAndAdvanceNurture(client);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Connect Google Workspace (Gmail) to send direct emails, or use WhatsApp.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const openPrEditor = (client: ClientAssessment) => {
    setEditingPrId(client.id);
    setPrDraft({
      prStatus:
        client.prStatus ||
        (client.deliveryStatus === 'counselled' || client.deliveryStatus === 'emailed'
          ? 'active_nurture'
          : 'onboarding'),
      nurtureStep: client.nurtureStep || 'day_3_checkin',
      nextFollowUpDate: client.nextFollowUpDate || addDaysIsoDate(7),
      testimonialReceived: Boolean(client.testimonialReceived),
      referralCount: client.referralCount || 0,
      prNotes: client.prNotes || '',
    });
  };

  const handleSavePrProfile = async (client: ClientAssessment) => {
    setBusyId(client.id);
    setError(null);
    setFeedback(null);
    try {
      await AssessmentRepository.updateClientPrNurture(
        client.id,
        {
          prStatus: prDraft.prStatus,
          nurtureStep: prDraft.nurtureStep,
          nextFollowUpDate: prDraft.nextFollowUpDate,
          testimonialReceived: prDraft.testimonialReceived,
          referralCount: prDraft.referralCount,
          prNotes: prDraft.prNotes,
        },
        currentUser,
        `Updated PR tier to ${prDraft.prStatus} (referrals: ${prDraft.referralCount}, testimonial: ${prDraft.testimonialReceived})`
      );
      if (onRefreshAssessments) await onRefreshAssessments();
      setEditingPrId(null);
      setFeedback(`Saved PR & Advocacy profile for ${client.clientName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save PR profile.');
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyDailySummary = async () => {
    const todayMilestones = milestones
      .filter((m) => m.daysUntil === 0)
      .map((m) => `${m.assessment.clientName} (${m.kind === 'birthday' ? 'Birthday' : 'Anniversary'})`);
    const summary = buildDailySummaryWhatsAppText({
      pendingOnboarding: assessments.filter((a) => a.stage === 'client_submitted' || !a.onboardingVerified).length,
      pendingPayment: assessments.filter((a) => (a.paymentStatus || 'pending') === 'pending').length,
      readyForIt: assessments.filter((a) => a.onboardingVerified && a.stage !== 'finalized').length,
      readyForCounselling: assessments.filter(
        (a) => (a.stage === 'finalized' || a.stage === 'core_locked') && a.deliveryStatus !== 'counselled'
      ).length,
      overdue48h: overdueSlaClients.length,
      todayMilestones,
    });
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2400);
    } catch {
      setError('Clipboard copy failed.');
    }
  };

  const handleConfirmSendWish = async () => {
    if (!wishComposer) return;
    const { event, subject, body } = wishComposer;
    if (!event.assessment.clientEmail) {
      setError('This client has no email on file. Use WhatsApp instead.');
      return;
    }
    setSendingWishId(event.id);
    setError(null);
    setFeedback(null);
    try {
      await GoogleWorkspaceService.sendGmailReport({
        toEmail: event.assessment.clientEmail,
        subject,
        warmMessage: body,
      });
      setWishComposer(null);
      setFeedback(`Sent ${event.kind} wish email to ${event.assessment.clientName}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send email wish.');
    } finally {
      setSendingWishId(null);
    }
  };

  const hasWorkspaceToken = Boolean(getCachedWorkspaceAccessToken());

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#1F1F1F] tracking-tight">
            PR Management &amp; Client Nurture
          </h1>
          <p className="text-xs text-[#5F6368] mt-0.5">
            Day 3 → Day 14 → Day 30 → Day 90 → Annual retention cadence, testimonials, referrals &amp; milestone wishes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyDailySummary()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 self-start sm:self-auto whitespace-nowrap"
        >
          {copiedSummary ? (
            <Check className="w-3.5 h-3.5 text-emerald-700" />
          ) : (
            <ClipboardList className="w-3.5 h-3.5" />
          )}
          <span>{copiedSummary ? 'Daily Briefing Copied' : 'Copy Daily Briefing'}</span>
        </button>
      </div>

      {/* Compact PR & Nurture KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-[#5F6368]">Nurture Due Now</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
            {prStats.dueNow}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-[#5F6368]">VIP &amp; Referral Partners</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1E3A5F]">
            {prStats.advocates}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-[#5F6368]">Testimonials Collected</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {prStats.testimonials}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-[#5F6368]">Client Referrals</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-amber-700">
            {prStats.referrals}
          </div>
        </div>
      </div>

      {/* Primary Section Tabs */}
      <div className="border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setActiveTab('nurture')}
            className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'nurture'
                ? 'border-[#1E3A5F] text-[#1E3A5F]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <HeartHandshake className="w-4 h-4" />
            <span>Nurture Cadence ({nurtureClients.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('pr')}
            className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'pr'
                ? 'border-[#1E3A5F] text-[#1E3A5F]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>PR &amp; Advocacy ({assessments.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('milestones')}
            className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'milestones'
                ? 'border-[#1E3A5F] text-[#1E3A5F]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span>Wishes &amp; SLA ({milestones.length + overdueSlaClients.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-60 mb-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search client..."
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
          />
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError(null)} className="text-red-600">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {feedback && (
        <div className="p-3 rounded-md bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback}</span>
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="text-teal-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: STRUCTURED 5-STEP NURTURE CADENCE                            */}
      {/* =================================================================== */}
      {activeTab === 'nurture' && (
        <div className="space-y-4">
          {/* 5-Step Cadence Filter Bar */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setStepFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                stepFilter === 'all'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              All Steps
            </button>
            {NURTURE_CADENCE_STEPS.map((s) => (
              <button
                key={s.step}
                type="button"
                onClick={() => setStepFilter(s.step)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  stepFilter === s.step
                    ? 'bg-[#0F766E] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {s.shortLabel} · {s.title.split(' ')[0]}
              </button>
            ))}
          </div>

          {nurtureClients.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-1.5">
              <p className="text-sm font-medium text-slate-900">No clients in the Nurture Cadence yet</p>
              <p className="text-xs text-slate-500">
                Once a client&apos;s EKASA report is finalized or counselled, they automatically enter the Day 3 → Day 14 → Day 30 → Day 90 nurture pattern here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left Queue */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col lg:max-h-[540px]">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700 shrink-0">
                  Client Nurture Queue ({nurtureClients.length})
                </div>
                <div className="divide-y divide-slate-200 overflow-y-auto ek-scroll flex-1">
                  {nurtureClients.map((client) => {
                    const step = getEffectiveNurtureStep(client);
                    const meta = NURTURE_CADENCE_STEPS.find((s) => s.step === step) || NURTURE_CADENCE_STEPS[0];
                    const isSelected = selectedNurtureClient?.id === client.id;
                    const isDue = !client.nextFollowUpDate || client.nextFollowUpDate <= todayIso;
                    return (
                      <button
                        key={client.id}
                        type="button"
                        onClick={() => selectNurtureTarget(client)}
                        className={`w-full text-left p-3.5 transition-colors flex items-center justify-between gap-3 ${
                          isSelected ? 'bg-[#EEF3F8]' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#1F1F1F] truncate">
                            {client.clientName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {client.clientCode} · {meta.shortLabel}: {meta.title}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <span
                            className={`inline-block px-2 py-0.5 text-[10.5px] font-semibold rounded border ${
                              isDue
                                ? 'bg-amber-50 text-amber-800 border-amber-200'
                                : 'bg-slate-100 text-slate-600 border-slate-200'
                            }`}
                          >
                            {isDue ? 'Due Now' : client.nextFollowUpDate}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Touchpoint Workbench */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                {selectedNurtureClient && (() => {
                  const step = getEffectiveNurtureStep(selectedNurtureClient);
                  const meta = NURTURE_CADENCE_STEPS.find((s) => s.step === step) || NURTURE_CADENCE_STEPS[0];
                  const isBusy = busyId === selectedNurtureClient.id;
                  return (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
                        <div>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#0F766E]">
                            {meta.shortLabel} Touchpoint · {meta.title}
                          </div>
                          <h2 className="text-lg font-semibold text-[#1F1F1F] mt-0.5">
                            {selectedNurtureClient.clientName}
                          </h2>
                          <p className="text-xs text-[#5F6368] mt-0.5">{meta.objective}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectAssessment(selectedNurtureClient)}
                          className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                        >
                          Open Dossier →
                        </button>
                      </div>

                      {/* 5-Step Progress Indicator */}
                      <div className="grid grid-cols-5 gap-1.5">
                        {NURTURE_CADENCE_STEPS.map((s, idx) => {
                          const currentIdx = NURTURE_CADENCE_STEPS.findIndex((x) => x.step === step);
                          const isCurrent = s.step === step;
                          const isDone = idx < currentIdx;
                          return (
                            <div
                              key={s.step}
                              className={`p-2 rounded border text-center ${
                                isCurrent
                                  ? 'bg-[#EEF3F8] border-[#1E3A5F] text-[#1E3A5F]'
                                  : isDone
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                    : 'bg-slate-50 border-slate-200 text-slate-400'
                              }`}
                            >
                              <div className="text-[10.5px] font-bold">{s.shortLabel}</div>
                            </div>
                          );
                        })}
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Personalize Message (Ready for WhatsApp or Email)
                        </label>
                        <textarea
                          rows={6}
                          value={activeMessageText}
                          onChange={(e) => setCustomMessage(e.target.value)}
                          className="w-full px-3 py-2 text-xs text-[#1F1F1F] border border-slate-300 rounded-md leading-relaxed focus:outline-none focus:border-[#1E3A5F]"
                        />
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                        <div className="flex flex-wrap items-center gap-2">
                          <a
                            href={buildWhatsAppUrl(selectedNurtureClient.clientPhone, activeMessageText)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>Send WhatsApp</span>
                          </a>

                          {selectedNurtureClient.clientEmail && hasWorkspaceToken && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleSendNurtureEmail(selectedNurtureClient, activeMessageText)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] border border-slate-200 rounded-md hover:bg-slate-200/70 disabled:opacity-50"
                            >
                              <Mail className="w-3.5 h-3.5" />
                              <span>Email via Gmail</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={async () => {
                              await navigator.clipboard.writeText(activeMessageText);
                              setCopiedId(selectedNurtureClient.id);
                              setTimeout(() => setCopiedId(null), 2000);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                          >
                            {copiedId === selectedNurtureClient.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedId === selectedNurtureClient.id ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleLogAndAdvanceNurture(selectedNurtureClient)}
                          className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{isBusy ? 'Saving...' : 'Mark Sent & Advance Step'}</span>
                        </button>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: PR MANAGEMENT, ADVOCACY, TESTIMONIALS & REFERRALS            */}
      {/* =================================================================== */}
      {activeTab === 'pr' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPrFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                prFilter === 'all'
                  ? 'bg-[#1E3A5F] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              All Clients
            </button>
            {PR_STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPrFilter(opt.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  prFilter === opt.value
                    ? 'bg-[#1E3A5F] text-white'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="max-h-[520px] overflow-y-auto overflow-x-auto ek-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#E2E8F0]">
                  <tr className="text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Client</th>
                    <th className="py-2.5 px-4">PR Tier</th>
                    <th className="py-2.5 px-4">Testimonial</th>
                    <th className="py-2.5 px-4">Referrals</th>
                    <th className="py-2.5 px-4">Next Check-In</th>
                    <th className="py-2.5 px-4 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {prClients.map((client) => {
                    const statusVal: PrRelationshipStatus =
                      client.prStatus ||
                      (client.deliveryStatus === 'counselled' || client.deliveryStatus === 'emailed'
                        ? 'active_nurture'
                        : 'onboarding');
                    const statusMeta =
                      PR_STATUS_OPTIONS.find((o) => o.value === statusVal) || PR_STATUS_OPTIONS[0];
                    const isEditing = editingPrId === client.id;

                    return (
                      <tr key={client.id} className="hover:bg-slate-50/70 align-top">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#1F1F1F]">{client.clientName}</div>
                          <div className="text-[11px] font-mono text-slate-500">{client.clientCode}</div>
                          {client.prNotes && !isEditing && (
                            <div className="text-[11px] text-slate-600 mt-1 line-clamp-1">
                              {client.prNotes}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isEditing ? (
                            <select
                              value={prDraft.prStatus}
                              onChange={(e) =>
                                setPrDraft((d) => ({
                                  ...d,
                                  prStatus: e.target.value as PrRelationshipStatus,
                                }))
                              }
                              className="px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                            >
                              {PR_STATUS_OPTIONS.map((o) => (
                                <option key={o.value} value={o.value}>
                                  {o.label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded border ${statusMeta.badgeClass}`}>
                              {statusMeta.label}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isEditing ? (
                            <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={prDraft.testimonialReceived}
                                onChange={(e) =>
                                  setPrDraft((d) => ({ ...d, testimonialReceived: e.target.checked }))
                                }
                              />
                              <span>Received</span>
                            </label>
                          ) : client.testimonialReceived ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <Star className="w-3.5 h-3.5 fill-emerald-600" />
                              <span>Received</span>
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400">Pending</span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isEditing ? (
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={prDraft.referralCount}
                              onChange={(e) =>
                                setPrDraft((d) => ({
                                  ...d,
                                  referralCount: Math.max(0, Number(e.target.value) || 0),
                                }))
                              }
                              className="w-16 px-2 py-1 text-xs font-mono border border-slate-300 rounded"
                            />
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-mono font-semibold text-slate-700 tabular-nums">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {client.referralCount || 0}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <DateInputDDMMYYYY
                                value={prDraft.nextFollowUpDate}
                                onChange={(iso) =>
                                  setPrDraft((d) => ({ ...d, nextFollowUpDate: iso }))
                                }
                                compact
                                showPreview={false}
                              />
                              <input
                                type="text"
                                value={prDraft.prNotes}
                                onChange={(e) => setPrDraft((d) => ({ ...d, prNotes: e.target.value }))}
                                placeholder="PR notes / referral details..."
                                className="block w-48 px-2 py-1 text-xs border border-slate-300 rounded"
                              />
                            </div>
                          ) : (
                            <span className="text-xs font-mono text-slate-600 tabular-nums">
                              {client.nextFollowUpDate ? formatDateDDMMYYYY(client.nextFollowUpDate) : '—'}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={busyId === client.id}
                                onClick={() => void handleSavePrProfile(client)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#1E3A5F] rounded hover:bg-[#162C49]"
                              >
                                <Save className="w-3 h-3" />
                                <span>Save</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPrId(null)}
                                className="px-2 py-1 text-xs text-slate-600 border border-slate-300 rounded hover:bg-slate-50"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openPrEditor(client)}
                              className="px-2.5 py-1 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] rounded hover:bg-slate-200/70"
                            >
                              Update PR
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: BIRTHDAYS, ANNIVERSARIES, MEET SCHEDULE & SLA ALERTS         */}
      {/* =================================================================== */}
      {activeTab === 'milestones' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Birthdays & Anniversaries */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cake className="w-4 h-4 text-[#1E3A5F]" />
                <h2 className="text-sm font-semibold text-[#1F1F1F]">
                  Birthdays &amp; Anniversaries (Next 30 Days)
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-500">{milestones.length}</span>
            </div>

            {milestones.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No upcoming client birthdays or anniversaries within 30 days.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-[480px] overflow-y-auto ek-scroll">
                {milestones.map((ev) => (
                  <div key={ev.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {ev.kind === 'birthday' ? (
                        <Cake className="w-4 h-4 text-amber-600 shrink-0" />
                      ) : (
                        <Heart className="w-4 h-4 text-rose-600 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#1F1F1F] truncate">
                          {ev.assessment.clientName}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ev.kind === 'birthday' ? 'Birthday' : 'Anniversary'} · {ev.labelDate} (
                          {ev.daysUntil === 0 ? 'Today' : `In ${ev.daysUntil}d`})
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={buildWhatsAppUrl(ev.assessment.clientPhone, ev.suggestedWish)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                      {ev.assessment.clientEmail && hasWorkspaceToken && (
                        <button
                          type="button"
                          onClick={() =>
                            setWishComposer({
                              event: ev,
                              subject:
                                ev.kind === 'birthday'
                                  ? `Warm Birthday Wishes, ${ev.assessment.clientName}! — EKASA`
                                  : `Happy Anniversary, ${ev.assessment.clientName}! — EKASA`,
                              body: ev.suggestedWish,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-[#1E3A5F] rounded hover:bg-[#162C49]"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Email</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: SLA Alerts + Scheduled Meets */}
          <div className="lg:col-span-5 space-y-5">
            {overdueSlaClients.length > 0 && (
              <div className="bg-white border border-red-200 rounded-lg overflow-hidden">
                <div className="px-4 py-3 bg-red-50/70 border-b border-red-200 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-semibold text-red-900">
                    <AlertTriangle className="w-4 h-4 text-red-700" />
                    <span>Overdue Reports (&gt;48h)</span>
                  </div>
                  <span className="text-xs font-mono font-bold text-red-800">
                    {overdueSlaClients.length}
                  </span>
                </div>
                <div className="divide-y divide-red-100 max-h-56 overflow-y-auto ek-scroll">
                  {overdueSlaClients.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectAssessment(item)}
                      className="w-full text-left px-4 py-2.5 hover:bg-red-50/40 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-semibold text-slate-900 truncate">{item.clientName}</span>
                      <span className="font-mono text-red-700 shrink-0">{item.stage.replace('_', ' ')}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1F1F1F]">
                  <Calendar className="w-4 h-4 text-[#1E3A5F]" />
                  <span>Scheduled Counselling Meets</span>
                </div>
                <span className="text-xs font-mono text-slate-500">{upcomingSessions.length}</span>
              </div>
              {upcomingSessions.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  No Google Meet sessions scheduled yet.
                </div>
              ) : (
                <div className="divide-y divide-slate-200 max-h-64 overflow-y-auto ek-scroll">
                  {upcomingSessions.map((item) => (
                    <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-semibold text-slate-900 truncate">{item.clientName}</div>
                        <div className="text-slate-500 font-mono">
                          {item.counsellingSession?.scheduledStartIso
                            ? new Date(item.counsellingSession.scheduledStartIso).toLocaleString()
                            : 'Scheduled'}
                        </div>
                      </div>
                      {item.counsellingSession?.meetLink && (
                        <a
                          href={item.counsellingSession.meetLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded shrink-0"
                        >
                          <Video className="w-3 h-3" />
                          <span>Join</span>
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Email Wish Modal */}
      {wishComposer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-sm font-semibold text-slate-900">
                Send Milestone Wish to {wishComposer.event.assessment.clientName}
              </h3>
              <button
                type="button"
                onClick={() => setWishComposer(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Subject</label>
                <input
                  type="text"
                  value={wishComposer.subject}
                  onChange={(e) => setWishComposer({ ...wishComposer, subject: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Message</label>
                <textarea
                  rows={5}
                  value={wishComposer.body}
                  onChange={(e) => setWishComposer({ ...wishComposer, body: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md leading-relaxed"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setWishComposer(null)}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={sendingWishId !== null}
                onClick={() => void handleConfirmSendWish()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sendingWishId ? 'Sending...' : 'Send Email'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
