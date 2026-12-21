import type { AssessmentStage, ClientAssessment } from '../types/ekasa';

export function toClientSafeBaseUrl(rawUrl: string): string {
  const cleaned = rawUrl.trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  return cleaned.replace(/^(https?:\/\/)ais-dev-/i, '$1ais-pre-');
}

export function getPublicAppOrigin(): string {
  if (typeof window === 'undefined') return '';
  const saved = window.localStorage.getItem('ekasa_public_form_base_url')?.trim();
  if (saved && !saved.includes('ais-dev-')) {
    return saved.replace(/\/+$/, '');
  }
  return toClientSafeBaseUrl(window.location.origin);
}

export function buildClientStatusUrl(statusToken: string): string {
  const origin = getPublicAppOrigin();
  return `${origin}/?track=${encodeURIComponent(statusToken)}`;
}

export function formatWhatsAppDigits(phone: string | undefined): string {
  const digits = (phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export function buildWhatsAppUrl(phone: string | undefined, message: string): string {
  const digits = formatWhatsAppDigits(phone);
  const encoded = encodeURIComponent(message);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

export function friendlyStageLabel(stage: AssessmentStage): string {
  switch (stage) {
    case 'client_submitted':
      return 'Submitted — Pending Verification';
    case 'onboarding_verified':
      return 'Verified — Preparing Analysis';
    case 'intake':
      return 'Intake in Review';
    case 'skill_verification':
      return 'Assessment Processing';
    case 'core_locked':
      return 'Report Draft Ready';
    case 'finalized':
      return 'Report Finalized & Ready';
    default:
      return stage;
  }
}

export function buildOnboardingWhatsAppMessage(
  assessment: Pick<ClientAssessment, 'clientName' | 'clientCode' | 'paymentStatus' | 'statusToken'>
): string {
  const statusLine = assessment.statusToken
    ? `\n\nTrack your live report progress anytime here:\n${buildClientStatusUrl(assessment.statusToken)}`
    : '';
  const payText =
    assessment.paymentStatus === 'verified'
      ? 'Payment Verified'
      : assessment.paymentStatus === 'paid'
        ? 'Payment Received (under final check)'
        : 'Pending Payment Confirmation';
  return `Namaste ${assessment.clientName},\n\nThank you for registering with Arch Point Wellness Pvt. Ltd. (EKASA Global).\n• Official Client ID: ${assessment.clientCode}\n• Status: ${payText}\n\nOur team has started preparing your personalized EKASA assessment.${statusLine}`;
}

export function buildPaymentReminderWhatsAppMessage(
  assessment: Pick<ClientAssessment, 'clientName' | 'clientCode'>
): string {
  return `Namaste ${assessment.clientName},\n\nWe received your EKASA Global registration details (${assessment.clientCode}). Please share your payment confirmation / UTR reference so we can immediately verify your onboarding and start report generation.\n\nWarm regards,\nTeam Arch Point Wellness Pvt. Ltd.`;
}

export function buildReportReadyWhatsAppMessage(
  assessment: Pick<ClientAssessment, 'clientName' | 'clientCode' | 'statusToken' | 'counsellingSession'>
): string {
  const meetLine = assessment.counsellingSession?.scheduledStartIso
    ? `\n• Counselling Session: ${new Date(assessment.counsellingSession.scheduledStartIso).toLocaleString()}`
    : '';
  const statusLine = assessment.statusToken
    ? `\n\nView your report status here:\n${buildClientStatusUrl(assessment.statusToken)}`
    : '';
  return `Namaste ${assessment.clientName},\n\nGreat news! Your personalized EKASA Global Personality & Advisory Report (${assessment.clientCode}) is finalized and ready.${meetLine}${statusLine}\n\nWarm regards,\nTeam Arch Point Wellness Pvt. Ltd.`;
}

export function buildMeetInviteWhatsAppMessage(
  assessment: Pick<ClientAssessment, 'clientName' | 'clientCode' | 'counsellingSession'>
): string {
  const sess = assessment.counsellingSession;
  const when = sess?.scheduledStartIso
    ? new Date(sess.scheduledStartIso).toLocaleString([], {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'your scheduled slot';
  const meetLine = sess?.meetLink ? `\n• Google Meet Link: ${sess.meetLink}` : '';
  return `Namaste ${assessment.clientName},\n\nYour EKASA Global Counselling Session (${assessment.clientCode}) is confirmed for ${when}.${meetLine}\n\nPlease join 5 minutes early from a quiet space. We look forward to guiding you!\n\nWarm regards,\nTeam Arch Point Wellness Pvt. Ltd.`;
}

export function buildDailySummaryWhatsAppText(stats: {
  pendingOnboarding: number;
  pendingPayment: number;
  readyForIt: number;
  readyForCounselling: number;
  overdue48h?: number;
  todayMilestones: string[];
}): string {
  const dateStr = new Date().toLocaleDateString([], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const lines = [
    `EKASA Daily Summary — ${dateStr}`,
    `• New / Needs Onboarding: ${stats.pendingOnboarding}`,
    `• Payment Pending: ${stats.pendingPayment}`,
    `• In IT Processing: ${stats.readyForIt}`,
    `• Ready for Counselling: ${stats.readyForCounselling}`,
  ];
  if (typeof stats.overdue48h === 'number' && stats.overdue48h > 0) {
    lines.push(`• SLA Alert (>48h Pending): ${stats.overdue48h}`);
  }
  if (stats.todayMilestones.length > 0) {
    lines.push(`• Today's Birthdays / Anniversaries: ${stats.todayMilestones.join(', ')}`);
  }
  return lines.join('\n');
}

export function buildLeadIntroWhatsAppMessage(lead: {
  fullName: string;
  interestPackage?: string;
}): string {
  const pkg = lead.interestPackage?.trim() || 'EKASA Personal Discovery & Advisory Report';
  return `Namaste ${lead.fullName},\n\nThank you for connecting with EKASA (Powered by Arch Point Wellness Pvt. Ltd.).\n\nWe would love to help you explore your ${pkg}—combining structured multi-modal assessment with a dedicated 1-on-1 counselling session.\n\nWhen is a convenient 10-minute slot today to walk you through how it works?`;
}

export function buildLeadIntakeLinkWhatsAppMessage(lead: {
  fullName: string;
  intakeUrl: string;
}): string {
  return `Namaste ${lead.fullName},\n\nWelcome to EKASA (Powered by Arch Point Wellness Pvt. Ltd.)! Here is your private 10-minute client intake link to submit your birth details and photos:\n\n${lead.intakeUrl}\n\nPlease complete it within 10 minutes. Once received, our onboarding team will confirm your Client ID immediately.`;
}

export function buildNurtureWhatsAppMessage(
  step: import('../types/ekasa').NurtureStep,
  client: Pick<ClientAssessment, 'clientName' | 'clientCode'>,
  senderName: string
): string {
  const name = client.clientName;
  switch (step) {
    case 'day_3_checkin':
      return `Namaste ${name},\n\nChecking in from EKASA (Powered by Arch Point Wellness Pvt. Ltd.)—we hope you have had a chance to read through your EKASA Report (${client.clientCode}).\n\nDo you have any quick questions or any section you would like us to clarify? Happy to help anytime.\n\nWarm regards,\n${senderName}`;
    case 'day_14_progress':
      return `Namaste ${name},\n\nIt has been two weeks since your EKASA counselling session! How are the first 30-day action steps feeling in your daily work and decision-making?\n\nIf you want to fine-tune any priority or habit, just reply here—we are cheering for your progress.\n\nWarm regards,\n${senderName}\nTeam EKASA`;
    case 'day_30_review':
      return `Namaste ${name},\n\nHappy 30-day milestone since receiving your EKASA Blueprint! We truly value your journey and would be grateful for 2 lines of honest feedback on what helped you most.\n\nYour reflection helps other families and professionals discover EKASA with confidence.\n\nWith gratitude,\n${senderName}\nEKASA · Arch Point Wellness Pvt. Ltd.`;
    case 'day_90_referral':
      return `Namaste ${name},\n\nWarm greetings from EKASA (Powered by Arch Point Wellness Pvt. Ltd.)! As you move into your next quarter, many of our clients invite a spouse, child, or close colleague to experience their own EKASA clarity session.\n\nIf someone in your circle would benefit, simply share their name or forward our contact—we will take personal care of them.\n\nWarm regards,\n${senderName}`;
    case 'annual_care':
    default:
      return `Namaste ${name},\n\nWarm wishes from EKASA (Powered by Arch Point Wellness Pvt. Ltd.)! As a new year and life cycle unfolds for you, we are always here whenever you would like an annual Dasha & career alignment review.\n\nWishing you clarity, health, and steady growth.\n\nWarm regards,\n${senderName}`;
  }
}

export function addDaysIsoDate(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

