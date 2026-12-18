import { useState } from 'react';
import { Plus, Search, ArrowRight } from 'lucide-react';
import type { AssessmentStage, ClientAssessment, DeliveryStatus } from '../types/ekasa';

interface AssessmentsListViewProps {
  assessments: ClientAssessment[];
  loading: boolean;
  onSelectAssessment: (assessment: ClientAssessment) => void;
  onOpenBatchOnboarding: () => void;
}

const STAGE_LABEL: Record<AssessmentStage, string> = {
  client_submitted: 'Client Submitted',
  onboarding_verified: 'Ready for IT',
  intake: 'Intake',
  skill_verification: 'IT Processing',
  core_locked: 'Report Generated',
  finalized: 'Finalized',
};

const STAGE_STYLE: Record<AssessmentStage, string> = {
  client_submitted: 'text-amber-700',
  onboarding_verified: 'text-[#1E3A5F]',
  intake: 'text-slate-700',
  skill_verification: 'text-amber-700',
  core_locked: 'text-teal-700',
  finalized: 'text-emerald-700',
};

const DELIVERY_LABEL: Record<DeliveryStatus, string> = {
  not_sent: 'Pending Delivery',
  emailed: 'Emailed',
  counselled: 'Counselled',
};

export function AssessmentsListView({
  assessments,
  loading,
  onSelectAssessment,
  onOpenBatchOnboarding,
}: AssessmentsListViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | AssessmentStage>('all');

  const filtered = assessments.filter((a) => {
    const matchesStage = stageFilter === 'all' || a.stage === stageFilter;
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      a.clientName.toLowerCase().includes(term) ||
      a.clientCode.toLowerCase().includes(term) ||
      a.birthPlace.toLowerCase().includes(term);
    return matchesStage && matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            IT Dossiers &amp; Processing Queue
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Open any client dossier to verify the 6 modules and generate the EKASA Global Report.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenBatchOnboarding}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Client Upload</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Total Clients</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {assessments.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Ready for IT / Processing</div>
          <div className="mt-1 text-2xl font-semibold text-[#1E3A5F] tabular-nums">
            {
              assessments.filter(
                (a) =>
                  a.stage === 'onboarding_verified' ||
                  a.stage === 'intake' ||
                  a.stage === 'skill_verification'
              ).length
            }
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Reports Generated</div>
          <div className="mt-1 text-2xl font-semibold text-emerald-700 tabular-nums">
            {assessments.filter((a) => a.stage === 'core_locked' || a.stage === 'finalized').length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Delivered &amp; Counselled</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {assessments.filter((a) => a.deliveryStatus === 'emailed' || a.deliveryStatus === 'counselled').length}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative w-full lg:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search client name, ID, or city..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {(
              [
                'all',
                'client_submitted',
                'onboarding_verified',
                'skill_verification',
                'core_locked',
                'finalized',
              ] as const
            ).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStageFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  stageFilter === tab
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab === 'all' ? 'All Cases' : STAGE_LABEL[tab]}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No matching client dossiers
            </p>
            <p className="mt-1 text-xs text-slate-500">
              New client submissions appear here once registered or onboarded.
            </p>
            <button
              type="button"
              onClick={onOpenBatchOnboarding}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Onboard Client</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Client ID</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Birth Details</th>
                  <th className="py-2.5 px-4">Payment</th>
                  <th className="py-2.5 px-4 text-right">Confirmed</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4">Delivery</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onSelectAssessment(item)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.clientCode}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {item.clientName}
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
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {item.skillsConfirmedCount}/5
                    </td>
                    <td className={`py-2.5 px-4 text-xs font-medium whitespace-nowrap ${STAGE_STYLE[item.stage]}`}>
                      {STAGE_LABEL[item.stage]}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {DELIVERY_LABEL[item.deliveryStatus || 'not_sent']}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAssessment(item);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                      >
                        <span>Process</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
