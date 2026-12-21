import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Cake,
  ChevronDown,
  FileSpreadsheet,
  HeartHandshake,
  LayoutList,
  Link2,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
} from 'lucide-react';
import type { ClientAssessment, ClientLead, TeamMember } from '../types/ekasa';
import {
  buildOnboardingWhatsAppMessage,
  buildPaymentReminderWhatsAppMessage,
  buildReportReadyWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/clientMessaging';
import { FormLinkGeneratorCard } from './FormLinkGeneratorCard';
import { GoogleSheetSyncCard } from './GoogleSheetSyncCard';
import { ClientAnalyticsPanel } from './ClientAnalyticsPanel';

interface DashboardViewProps {
  assessments: ClientAssessment[];
  leads: ClientLead[];
  loading: boolean;
  currentUser: TeamMember;
  canOnboarding: boolean;
  canBatchUpload: boolean;
  canItWorkbench: boolean;
  canCounselling: boolean;
  canClientFormPreview: boolean;
  onRefreshAssessments: () => Promise<void>;
  onOpenLeadsDesk: () => void;
  onOpenBatchUpload: () => void;
  onOpenClientFormPreview: () => void;
  onOpenOnboardingDesk: (assessment?: ClientAssessment) => void;
  onOpenItWorkbench: (assessment: ClientAssessment) => void;
  onOpenReportPreview?: (assessment: ClientAssessment) => void;
  onOpenClient360?: (assessment: ClientAssessment) => void;
  onOpenCounselling: () => void;
  onOpenAlerts?: () => void;
}

type FlowStageFilter =
  | 'all'
  | 'intake'
  | 'onboarded'
  | 'report_ready'
  | 'counselled'
  | 'nurture';

function getFlowBucket(a: ClientAssessment): Exclude<FlowStageFilter, 'all'> {
  if (a.nurtureStep && a.nurtureStep !== 'not_started') return 'nurture';
  if (a.deliveryStatus === 'counselled' || a.deliveryStatus === 'emailed') return 'counselled';
  if (a.stage === 'core_locked' || a.stage === 'finalized') return 'report_ready';
  if (a.onboardingVerified || a.stage === 'onboarding_verified' || a.stage === 'intake' || a.stage === 'skill_verification') {
    return 'onboarded';
  }
  return 'intake';
}

function isUpcomingWithinDays(isoDate: string | undefined, maxDays: number): boolean {
  if (!isoDate) return false;
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return false;
  const [, month, day] = parts;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), month - 1, day);
  if (next < today) next = new Date(now.getFullYear() + 1, month - 1, day);
  const diffDays = Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  return diffDays <= maxDays;
}

const FLOW_STAGE_LABEL: Record<Exclude<FlowStageFilter, 'all'>, string> = {
  intake: 'New Intake',
  onboarded: 'In Analysis',
  report_ready: 'Report Ready',
  counselled: 'Delivered',
  nurture: 'PR & Nurture',
};

export function DashboardView({
  assessments,
  leads,
  loading,
  currentUser,
  canOnboarding,
  canBatchUpload,
  canItWorkbench,
  canCounselling,
  canClientFormPreview,
  onRefreshAssessments,
  onOpenLeadsDesk,
  onOpenBatchUpload,
  onOpenClientFormPreview,
  onOpenOnboardingDesk,
  onOpenItWorkbench,
  onOpenReportPreview,
  onOpenClient360,
  onOpenCounselling,
  onOpenAlerts,
}: DashboardViewProps) {
  const [dashboardTab, setDashboardTab] = useState<'operations' | 'analytics'>('operations');
  const [intakeDrawerOpen, setIntakeDrawerOpen] = useState(false);
  const [hubTab, setHubTab] = useState<'google_sheet' | 'form_link'>('google_sheet');
  const [stageFilter, setStageFilter] = useState<FlowStageFilter>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const activeLeadsCount = useMemo(
    () => leads.filter((l) => l.status !== 'converted' && l.status !== 'lost').length,
    [leads]
  );

  const stageCounts = useMemo(
    () => ({
      intake: assessments.filter((a) => getFlowBucket(a) === 'intake').length,
      onboarded: assessments.filter((a) => getFlowBucket(a) === 'onboarded').length,
      report_ready: assessments.filter((a) => getFlowBucket(a) === 'report_ready').length,
      counselled: assessments.filter((a) => getFlowBucket(a) === 'counselled').length,
      nurture: assessments.filter((a) => getFlowBucket(a) === 'nurture').length,
    }),
    [assessments]
  );

  const nurtureDueCount = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return assessments.filter(
      (a) =>
        (a.deliveryStatus === 'emailed' || a.deliveryStatus === 'counselled') &&
        (!a.nurtureStep || a.nurtureStep === 'not_started' || (a.nextFollowUpDate && a.nextFollowUpDate <= todayIso))
    ).length;
  }, [assessments]);

  const upcomingMilestonesCount = useMemo(
    () =>
      assessments.filter(
        (a) => isUpcomingWithinDays(a.birthDate, 7) || isUpcomingWithinDays(a.anniversaryDate, 7)
      ).length,
    [assessments]
  );

  const allMatching = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return assessments.filter((a) => {
      if (stageFilter !== 'all' && getFlowBucket(a) !== stageFilter) return false;
      if (!term) return true;
      return (
        a.clientName.toLowerCase().includes(term) ||
        a.clientCode.toLowerCase().includes(term) ||
        (a.clientEmail || '').toLowerCase().includes(term) ||
        (a.clientPhone || '').toLowerCase().includes(term) ||
        a.birthPlace.toLowerCase().includes(term)
      );
    });
  }, [assessments, stageFilter, searchTerm]);

  const filtered = allMatching.slice(0, 100);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshAssessments();
    } finally {
      setRefreshing(false);
    }
  };

  const buildRowWhatsApp = (item: ClientAssessment): string => {
    if (item.stage === 'finalized' || item.stage === 'core_locked') {
      return buildWhatsAppUrl(item.clientPhone, buildReportReadyWhatsAppMessage(item));
    }
    if (!item.onboardingVerified && (item.paymentStatus || 'pending') === 'pending') {
      return buildWhatsAppUrl(item.clientPhone, buildPaymentReminderWhatsAppMessage(item));
    }
    return buildWhatsAppUrl(item.clientPhone, buildOnboardingWhatsAppMessage(item));
  };

  const getPrimaryNextAction = (item: ClientAssessment) => {
    const bucket = getFlowBucket(item);
    if (bucket === 'intake' && canOnboarding) {
      return {
        label: 'Verify & Onboard',
        tone: 'bg-amber-600 hover:bg-amber-700 text-white',
        onClick: () => onOpenOnboardingDesk(item),
      };
    }
    if (bucket === 'onboarded' && canItWorkbench) {
      return {
        label: 'Build Report',
        tone: 'bg-[#1E3A5F] hover:bg-[#162C49] text-white',
        onClick: () => onOpenItWorkbench(item),
      };
    }
    if (bucket === 'report_ready') {
      if (onOpenReportPreview) {
        return {
          label: 'Deliver Report',
          tone: 'bg-[#0F766E] hover:bg-[#0D5F59] text-white',
          onClick: () => onOpenReportPreview(item),
        };
      }
      if (canCounselling) {
        return {
          label: 'Schedule Meet',
          tone: 'bg-[#0F766E] hover:bg-[#0D5F59] text-white',
          onClick: () => onOpenCounselling(),
        };
      }
    }
    if (bucket === 'counselled' || bucket === 'nurture') {
      if (onOpenAlerts) {
        return {
          label: bucket === 'nurture' ? 'PR Check-In' : 'Start Nurture',
          tone: 'bg-slate-800 hover:bg-slate-900 text-white',
          onClick: () => onOpenAlerts(),
        };
      }
    }
    return {
      label: 'Open',
      tone: 'bg-[#1E3A5F] hover:bg-[#162C49] text-white',
      onClick: () => (canItWorkbench ? onOpenItWorkbench(item) : onOpenOnboardingDesk(item)),
    };
  };

  return (
    <div className="space-y-5">
      {/* Clean Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#1F1F1F] tracking-tight">
            Command Center
          </h1>
          <p className="text-xs text-[#5F6368] mt-0.5">
            Lead → Onboarding → Analysis → Report → Counselling → PR &amp; Nurture
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {canOnboarding && (
            <button
              type="button"
              onClick={onOpenLeadsDesk}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Lead</span>
            </button>
          )}

          {canBatchUpload && (
            <button
              type="button"
              onClick={onOpenBatchUpload}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Client</span>
            </button>
          )}
        </div>
      </div>

      {/* 6-Stage End-to-End Business Flow Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-[#1F1F1F]">
            End-to-End Client Flow ({activeLeadsCount} Active Leads · {assessments.length} Clients)
          </span>
          {stageFilter !== 'all' ? (
            <button
              type="button"
              onClick={() => setStageFilter('all')}
              className="text-[#1E3A5F] font-medium hover:underline"
            >
              Show All Stages
            </button>
          ) : (
            <span className="text-[#5F6368]">Click any stage to act</span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {/* Stage 01: Leads */}
          <button
            type="button"
            onClick={onOpenLeadsDesk}
            className="text-left p-3 rounded-md border border-slate-200 bg-slate-50/70 hover:border-[#1E3A5F] transition-colors space-y-1"
          >
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500">
              <span>01 · LEADS</span>
              <ArrowRight className="w-3 h-3" />
            </div>
            <div className="flex items-baseline justify-between gap-1">
              <span className="text-xs font-semibold text-slate-800 truncate">Prospects</span>
              <span className="text-xl font-bold font-mono tabular-nums text-[#1E3A5F]">
                {activeLeadsCount}
              </span>
            </div>
          </button>

          {(
            [
              { id: 'intake', step: '02', label: 'Intake', count: stageCounts.intake, text: 'text-amber-700' },
              { id: 'onboarded', step: '03', label: 'Analysis', count: stageCounts.onboarded, text: 'text-[#1E3A5F]' },
              { id: 'report_ready', step: '04', label: 'Report Ready', count: stageCounts.report_ready, text: 'text-[#0F766E]' },
              { id: 'counselled', step: '05', label: 'Delivered', count: stageCounts.counselled, text: 'text-emerald-700' },
              { id: 'nurture', step: '06', label: 'PR & Nurture', count: stageCounts.nurture, text: 'text-slate-800' },
            ] as const
          ).map((s) => {
            const active = stageFilter === s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setDashboardTab('operations');
                  setStageFilter(active ? 'all' : s.id);
                }}
                className={`text-left p-3 rounded-md border transition-colors space-y-1 ${
                  active
                    ? 'border-[#1E3A5F] bg-[#EEF3F8]/70 ring-1 ring-[#1E3A5F]'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="text-[10px] font-mono text-slate-400">STEP {s.step}</div>
                <div className="flex items-baseline justify-between gap-1">
                  <span className="text-xs font-semibold text-slate-800 truncate">{s.label}</span>
                  <span className={`text-xl font-bold font-mono tabular-nums ${s.text}`}>
                    {s.count}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Compact Actionable Callout Strip (only when PR/Nurture or Wishes need attention) */}
      {(nurtureDueCount > 0 || upcomingMilestonesCount > 0) && onOpenAlerts && (
        <div className="bg-[#F0FDFA] border border-teal-200 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-teal-900">
            {nurtureDueCount > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4 text-[#0F766E] shrink-0" />
                <span>
                  <strong className="tabular-nums">{nurtureDueCount}</strong> client(s) due for PR &amp; Nurture check-in
                </span>
              </span>
            )}
            {upcomingMilestonesCount > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <Cake className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  <strong className="tabular-nums">{upcomingMilestonesCount}</strong> birthday/anniversary wish(es) in 7 days
                </span>
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onOpenAlerts}
            className="font-semibold text-[#0F766E] hover:underline whitespace-nowrap"
          >
            Open PR &amp; Nurture Hub →
          </button>
        </div>
      )}

      {/* Clean View Switcher + Collapsible Automations Toggle */}
      <div className="border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setDashboardTab('operations')}
            className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              dashboardTab === 'operations'
                ? 'border-[#1E3A5F] text-[#1E3A5F]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <LayoutList className="w-4 h-4" />
            <span>Action Queue</span>
          </button>
          <button
            type="button"
            onClick={() => setDashboardTab('analytics')}
            className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
              dashboardTab === 'analytics'
                ? 'border-[#1E3A5F] text-[#1E3A5F]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Performance</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIntakeDrawerOpen((v) => !v)}
          className="mb-2 inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
        >
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
          <span>Sheet Sync &amp; 10-Min Form Link</span>
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${intakeDrawerOpen ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {dashboardTab === 'analytics' && (
        <ClientAnalyticsPanel
          assessments={assessments}
          canOnboarding={canOnboarding}
          canItWorkbench={canItWorkbench}
          onOpenOnboardingDesk={(item) => onOpenOnboardingDesk(item)}
          onOpenItWorkbench={(item) => onOpenItWorkbench(item)}
        />
      )}

      {/* Operations Queue (GoogleSheetSyncCard stays mounted so background auto-sync never pauses) */}
      <div className={dashboardTab === 'operations' ? 'space-y-5' : 'hidden'}>
        <div className={intakeDrawerOpen ? 'space-y-3 bg-slate-50/70 border border-slate-200 rounded-lg p-4' : 'hidden'}>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
            <button
              type="button"
              onClick={() => setHubTab('google_sheet')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                hubTab === 'google_sheet'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Google Sheet Sync</span>
            </button>
            <button
              type="button"
              onClick={() => setHubTab('form_link')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                hubTab === 'form_link'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>10-Min Form Link</span>
            </button>
          </div>

          <div className={hubTab === 'google_sheet' ? '' : 'hidden'}>
            <GoogleSheetSyncCard
              currentUser={currentUser}
              assessments={assessments}
              onRefreshAssessments={onRefreshAssessments}
            />
          </div>

          <div className={hubTab === 'form_link' ? '' : 'hidden'}>
            <FormLinkGeneratorCard
              currentUser={currentUser}
              onRefreshAssessments={onRefreshAssessments}
              onOpenClientFormPreview={canClientFormPreview ? onOpenClientFormPreview : undefined}
            />
          </div>
        </div>

        {/* Clean Single-Action Client Queue */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-[#1F1F1F]">
                {stageFilter === 'all' ? 'All Active Clients' : FLOW_STAGE_LABEL[stageFilter]}
              </h2>
              <span className="text-xs font-mono text-slate-500 tabular-nums">
                ({filtered.length})
              </span>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, ID, phone..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-6 space-y-2.5">
              {[1, 2, 3].map((row) => (
                <div key={row} className="h-9 bg-slate-100 rounded animate-pulse" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-900">No clients in this stage</p>
              <p className="text-xs text-slate-500">
                Add a lead, send a 10-minute intake link, or sync your Google Sheet.
              </p>
            </div>
          ) : (
            <div className="max-h-[480px] overflow-y-auto overflow-x-auto ek-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#E2E8F0]">
                  <tr className="text-xs font-medium text-slate-500">
                    <th className="py-2.5 px-4">Client</th>
                    <th className="py-2.5 px-4 hidden md:table-cell">Client ID</th>
                    <th className="py-2.5 px-4">Payment</th>
                    <th className="py-2.5 px-4">Current Stage</th>
                    <th className="py-2.5 px-4 text-right">Next Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((item) => {
                    const bucket = getFlowBucket(item);
                    const nextAction = getPrimaryNextAction(item);
                    return (
                      <tr
                        key={item.id}
                        onClick={nextAction.onClick}
                        className="hover:bg-slate-50 cursor-pointer transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-[#1F1F1F]">{item.clientName}</div>
                          <div className="text-xs text-[#5F6368]">
                            {item.clientPhone || item.clientEmail || item.birthPlace}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums hidden md:table-cell">
                          {item.clientCode}
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium whitespace-nowrap">
                          <span
                            className={
                              item.paymentStatus === 'verified'
                                ? 'text-emerald-700'
                                : item.paymentStatus === 'paid'
                                  ? 'text-[#1E3A5F]'
                                  : 'text-amber-700'
                            }
                          >
                            {(item.paymentStatus || 'pending').toUpperCase()}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-xs font-medium text-slate-700 whitespace-nowrap">
                          {FLOW_STAGE_LABEL[bucket]}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5 justify-end">
                            <a
                              href={buildRowWhatsApp(item)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title="Send WhatsApp update"
                              className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded border border-transparent hover:border-emerald-200"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                            {onOpenClient360 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenClient360(item);
                                }}
                                title="Open Client 360° Details"
                                className="px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200/80"
                              >
                                360°
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                nextAction.onClick();
                              }}
                              className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-semibold rounded transition-colors ${nextAction.tone}`}
                            >
                              <span>{nextAction.label}</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
