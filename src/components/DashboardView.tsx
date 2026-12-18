import { useState } from 'react';
import {
  ArrowRight,
  FileSpreadsheet,
  Link2,
  Plus,
  RefreshCw,
  Search,
  UserCheck,
} from 'lucide-react';
import type { AssessmentStage, ClientAssessment, TeamMember } from '../types/ekasa';
import { FormLinkGeneratorCard } from './FormLinkGeneratorCard';
import { GoogleSheetSyncCard } from './GoogleSheetSyncCard';

interface DashboardViewProps {
  assessments: ClientAssessment[];
  loading: boolean;
  currentUser: TeamMember;
  canOnboarding: boolean;
  canBatchUpload: boolean;
  canItWorkbench: boolean;
  canCounselling: boolean;
  canClientFormPreview: boolean;
  onRefreshAssessments: () => Promise<void>;
  onOpenBatchUpload: () => void;
  onOpenClientFormPreview: () => void;
  onOpenOnboardingDesk: (assessment?: ClientAssessment) => void;
  onOpenItWorkbench: (assessment: ClientAssessment) => void;
  onOpenCounselling: () => void;
}

const STAGE_LABEL: Record<AssessmentStage, string> = {
  client_submitted: 'Client Submitted',
  onboarding_verified: 'Ready for IT',
  intake: 'Intake',
  skill_verification: 'IT Processing',
  core_locked: 'Core Locked',
  finalized: 'Finalized',
};

export function DashboardView({
  assessments,
  loading,
  currentUser,
  canOnboarding,
  canBatchUpload,
  canItWorkbench,
  canCounselling,
  canClientFormPreview,
  onRefreshAssessments,
  onOpenBatchUpload,
  onOpenClientFormPreview,
  onOpenOnboardingDesk,
  onOpenItWorkbench,
  onOpenCounselling,
}: DashboardViewProps) {
  const [hubTab, setHubTab] = useState<'form_link' | 'google_sheet'>('form_link');
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const awaitingOnboarding = assessments.filter(
    (a) => a.stage === 'client_submitted' || !a.onboardingVerified
  ).length;
  const inProcessing = assessments.filter(
    (a) =>
      a.stage === 'onboarding_verified' ||
      a.stage === 'intake' ||
      a.stage === 'skill_verification'
  ).length;
  const finalizedCount = assessments.filter(
    (a) => a.stage === 'core_locked' || a.stage === 'finalized'
  ).length;

  const filtered = assessments
    .filter((a) => {
      const term = searchTerm.trim().toLowerCase();
      if (!term) return true;
      return (
        a.clientName.toLowerCase().includes(term) ||
        a.clientCode.toLowerCase().includes(term) ||
        (a.clientEmail || '').toLowerCase().includes(term) ||
        (a.clientPhone || '').toLowerCase().includes(term) ||
        a.birthPlace.toLowerCase().includes(term)
      );
    })
    .slice(0, 15);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshAssessments();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Clean Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Practice Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Client intake links, Google Sheet sync, and live assessment pipeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={refreshing}
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {canClientFormPreview && (
            <button
              type="button"
              onClick={onOpenClientFormPreview}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Client Form Page</span>
            </button>
          )}

          {canBatchUpload && (
            <button
              type="button"
              onClick={onOpenBatchUpload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Client Upload</span>
            </button>
          )}
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Total Clients</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {assessments.length}
          </div>
        </div>

        <button
          type="button"
          onClick={() => (canOnboarding ? onOpenOnboardingDesk() : undefined)}
          className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Needs Onboarding</div>
          <div className="mt-1 text-2xl font-semibold text-amber-700 tabular-nums">
            {awaitingOnboarding}
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            const target = assessments.find(
              (a) =>
                a.stage === 'onboarding_verified' ||
                a.stage === 'intake' ||
                a.stage === 'skill_verification'
            );
            if (canItWorkbench && target) onOpenItWorkbench(target);
          }}
          className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">In IT Processing</div>
          <div className="mt-1 text-2xl font-semibold text-[#1E3A5F] tabular-nums">
            {inProcessing}
          </div>
        </button>

        <button
          type="button"
          onClick={() => (canCounselling ? onOpenCounselling() : undefined)}
          className="text-left bg-white border border-slate-200 rounded-lg p-4 hover:border-slate-300 transition-colors"
        >
          <div className="text-xs font-medium text-slate-500">Reports Ready</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
            {finalizedCount}
          </div>
        </button>
      </div>

      {/* Unified Client Intake & Form Generation Hub */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
            <button
              type="button"
              onClick={() => setHubTab('form_link')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                hubTab === 'form_link'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Link2 className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>10-Min Form Link</span>
            </button>
            <button
              type="button"
              onClick={() => setHubTab('google_sheet')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                hubTab === 'google_sheet'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
              <span>Google Sheet Sync</span>
            </button>
          </div>
        </div>

        <div className={hubTab === 'form_link' ? '' : 'hidden'}>
          <FormLinkGeneratorCard
            currentUser={currentUser}
            onRefreshAssessments={onRefreshAssessments}
            onOpenClientFormPreview={canClientFormPreview ? onOpenClientFormPreview : undefined}
          />
        </div>

        <div className={hubTab === 'google_sheet' ? '' : 'hidden'}>
          <GoogleSheetSyncCard
            currentUser={currentUser}
            assessments={assessments}
            onRefreshAssessments={onRefreshAssessments}
          />
        </div>
      </div>

      {/* Live Client Pipeline Data Grid */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Client Data &amp; Pipeline
            </h2>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search name, ID, email, city..."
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
            <p className="text-sm font-medium text-slate-900">No client records yet</p>
            <p className="text-xs text-slate-500">
              Generate a 10-minute form link, sync a Google Sheet, or upload client inputs directly.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Client ID</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Birth &amp; Location</th>
                  <th className="py-2.5 px-4">Payment</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4 text-right">Next Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((item) => {
                  const needsOnboarding = item.stage === 'client_submitted' || !item.onboardingVerified;
                  return (
                    <tr
                      key={item.id}
                      onClick={() =>
                        needsOnboarding && canOnboarding
                          ? onOpenOnboardingDesk(item)
                          : canItWorkbench
                            ? onOpenItWorkbench(item)
                            : onOpenOnboardingDesk(item)
                      }
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {item.clientCode}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{item.clientName}</div>
                        <div className="text-xs text-slate-500">
                          {item.clientPhone || '—'} · {item.clientEmail || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                        {item.birthDate} · {item.birthTime} · {item.birthPlace}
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
                      <td className="py-2.5 px-4 text-xs text-slate-700 whitespace-nowrap">
                        {STAGE_LABEL[item.stage]}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {needsOnboarding && canOnboarding ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenOnboardingDesk(item);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:underline"
                          >
                            <span>Verify in CRM</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : canItWorkbench ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenItWorkbench(item);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline"
                          >
                            <span>Open Workbench</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenOnboardingDesk(item);
                            }}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:underline"
                          >
                            <span>View</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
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
  );
}
