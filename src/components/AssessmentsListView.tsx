import { useState } from 'react';
import {
  Plus,
  Search,
  ArrowRight,
  FileText,
  LayoutGrid,
  Table2,
  Download,
  Trash2,
  CheckSquare,
  Square,
  UserCheck,
  PanelRightOpen,
  AlertTriangle,
} from 'lucide-react';
import type {
  AssessmentStage,
  ClientAssessment,
  DeliveryStatus,
  StaffDirectoryEntry,
  TeamMember,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { formatDateDDMMYYYY, formatTime12Hour } from '../utils/dateTimeFormat';

interface AssessmentsListViewProps {
  assessments: ClientAssessment[];
  loading: boolean;
  currentUser: TeamMember;
  staffDirectory: StaffDirectoryEntry[];
  onSelectAssessment: (assessment: ClientAssessment) => void;
  onOpenClient360: (assessment: ClientAssessment) => void;
  onOpenReportPreview?: (assessment: ClientAssessment) => void;
  onOpenBatchOnboarding: () => void;
  onRefreshAssessments: () => Promise<void>;
}

type PipelineBucket = 'all' | 'intake' | 'verified' | 'analysis' | 'report_ready' | 'delivered';

const STAGE_LABEL: Record<AssessmentStage, string> = {
  client_submitted: '1. New Intake',
  onboarding_verified: '2. Verified',
  intake: '2. Verified',
  skill_verification: '3. Skill Analysis',
  core_locked: '4. Report Ready',
  finalized: '4. Report Ready',
};

const STAGE_STYLE: Record<AssessmentStage, string> = {
  client_submitted: 'text-amber-700',
  onboarding_verified: 'text-[#1E3A5F]',
  intake: 'text-[#1E3A5F]',
  skill_verification: 'text-teal-700',
  core_locked: 'text-emerald-700',
  finalized: 'text-emerald-700',
};

const DELIVERY_LABEL: Record<DeliveryStatus, string> = {
  not_sent: 'Not Sent',
  emailed: 'Emailed',
  counselled: 'Delivered',
};

function getPipelineBucket(a: ClientAssessment): Exclude<PipelineBucket, 'all'> {
  if (a.deliveryStatus === 'emailed' || a.deliveryStatus === 'counselled') return 'delivered';
  if (a.stage === 'core_locked' || a.stage === 'finalized') return 'report_ready';
  if (a.stage === 'skill_verification') return 'analysis';
  if (a.stage === 'onboarding_verified' || a.stage === 'intake') return 'verified';
  return 'intake';
}

const PIPELINE_STAGES: Array<{
  id: Exclude<PipelineBucket, 'all'>;
  step: string;
  label: string;
  hint: string;
  accent: string;
}> = [
  { id: 'intake', step: '01', label: 'New Intake', hint: 'Needs review', accent: 'bg-amber-600' },
  { id: 'verified', step: '02', label: 'Verified', hint: 'Ready to score', accent: 'bg-[#1E3A5F]' },
  { id: 'analysis', step: '03', label: 'Skill Analysis', hint: 'Models active', accent: 'bg-teal-700' },
  { id: 'report_ready', step: '04', label: 'Report Ready', hint: 'Awaiting delivery', accent: 'bg-emerald-700' },
  { id: 'delivered', step: '05', label: 'Delivered', hint: 'Completed', accent: 'bg-slate-700' },
];

function csvCell(val: string | number | boolean | undefined): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function AssessmentsListView({
  assessments,
  loading,
  currentUser,
  staffDirectory,
  onSelectAssessment,
  onOpenClient360,
  onOpenReportPreview,
  onOpenBatchOnboarding,
  onRefreshAssessments,
}: AssessmentsListViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [bucketFilter, setBucketFilter] = useState<PipelineBucket>('all');
  const [viewMode, setViewMode] = useState<'table' | 'kanban'>('table');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkCounsellorUid, setBulkCounsellorUid] = useState('');
  const [busyBulk, setBusyBulk] = useState(false);
  const [confirmBulkDelete, setConfirmBulkDelete] = useState(false);
  const [singleDeleteTarget, setSingleDeleteTarget] = useState<ClientAssessment | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [errorNote, setErrorNote] = useState<string | null>(null);

  const isAdmin = currentUser.role === 'super_admin' || currentUser.role === 'admin';
  const counsellors = staffDirectory.filter(
    (s) => s.status === 'active' && (s.role === 'counsellor' || s.role === 'admin' || s.role === 'super_admin')
  );

  const countsByBucket = PIPELINE_STAGES.reduce(
    (acc, stage) => {
      acc[stage.id] = assessments.filter((a) => getPipelineBucket(a) === stage.id).length;
      return acc;
    },
    {} as Record<Exclude<PipelineBucket, 'all'>, number>
  );

  const filtered = assessments.filter((a) => {
    const matchesBucket = bucketFilter === 'all' || getPipelineBucket(a) === bucketFilter;
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      a.clientName.toLowerCase().includes(term) ||
      a.clientCode.toLowerCase().includes(term) ||
      (a.clientEmail || '').toLowerCase().includes(term) ||
      (a.clientPhone || '').toLowerCase().includes(term) ||
      a.birthPlace.toLowerCase().includes(term);
    return matchesBucket && matchesSearch;
  });

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((a) => selectedIds.includes(a.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((a) => a.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleExportCsv = () => {
    const rowsToExport =
      selectedIds.length > 0
        ? assessments.filter((a) => selectedIds.includes(a.id))
        : filtered;
    const headers = [
      'Client Code',
      'Client Name',
      'Email',
      'Phone',
      'Gender',
      'Birth Date',
      'Birth Time',
      'Birth Place',
      'Stage',
      'Payment Status',
      'Payment Ref',
      'Models Confirmed',
      'Delivery Status',
      'Report Generated At',
    ];
    const lines = [
      headers.join(','),
      ...rowsToExport.map((a) =>
        [
          a.clientCode,
          a.clientName,
          a.clientEmail || '',
          a.clientPhone || '',
          a.gender,
          formatDateDDMMYYYY(a.birthDate),
          formatTime12Hour(a.birthTime),
          a.birthPlace,
          STAGE_LABEL[a.stage],
          a.paymentStatus || 'pending',
          a.paymentRef || '',
          `${Math.min(a.skillsConfirmedCount, 4)}/4`,
          DELIVERY_LABEL[a.deliveryStatus || 'not_sent'],
          a.reportGeneratedAt || '',
        ]
          .map(csvCell)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ekasa-clients-pipeline-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    setStatusNote(`Exported ${rowsToExport.length} client records to CSV.`);
  };

  const handleBulkAssignCounsellor = async () => {
    if (!bulkCounsellorUid || selectedIds.length === 0) return;
    setBusyBulk(true);
    setErrorNote(null);
    setStatusNote(null);
    try {
      const targetName =
        counsellors.find((c) => c.uid === bulkCounsellorUid)?.displayName || 'Counsellor';
      await AssessmentRepository.bulkUpdateAssessments(
        selectedIds,
        { assignedCounsellorUid: bulkCounsellorUid },
        currentUser,
        `Bulk assigned counsellor: ${targetName}`
      );
      await onRefreshAssessments();
      setStatusNote(`Assigned ${targetName} to ${selectedIds.length} clients.`);
      setSelectedIds([]);
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : 'Bulk assignment failed.');
    } finally {
      setBusyBulk(false);
    }
  };

  const handleBulkVerifyOnboarding = async () => {
    if (selectedIds.length === 0) return;
    setBusyBulk(true);
    setErrorNote(null);
    setStatusNote(null);
    try {
      await AssessmentRepository.bulkUpdateAssessments(
        selectedIds,
        { paymentStatus: 'verified', onboardingVerified: true, stage: 'onboarding_verified' },
        currentUser,
        'Bulk verified onboarding & payment'
      );
      await onRefreshAssessments();
      setStatusNote(`Marked ${selectedIds.length} clients as verified.`);
      setSelectedIds([]);
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : 'Bulk verification failed.');
    } finally {
      setBusyBulk(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0 || !isAdmin) return;
    setBusyBulk(true);
    setErrorNote(null);
    setStatusNote(null);
    try {
      const targets = assessments.filter((a) => selectedIds.includes(a.id));
      for (const t of targets) {
        await AssessmentRepository.deleteAssessmentCascade(t);
      }
      await onRefreshAssessments();
      setStatusNote(`Permanently deleted ${targets.length} junk/selected records.`);
      setSelectedIds([]);
      setConfirmBulkDelete(false);
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : 'Bulk delete failed.');
    } finally {
      setBusyBulk(false);
    }
  };

  const handleSingleDelete = async () => {
    if (!singleDeleteTarget || !isAdmin) return;
    setBusyBulk(true);
    setErrorNote(null);
    try {
      const deletedId = singleDeleteTarget.id;
      await AssessmentRepository.deleteAssessmentCascade(singleDeleteTarget);
      await onRefreshAssessments();
      setSelectedIds((prev) => prev.filter((id) => id !== deletedId));
      setStatusNote(`Deleted record "${singleDeleteTarget.clientName}".`);
      setSingleDeleteTarget(null);
    } catch (err) {
      setErrorNote(err instanceof Error ? err.message : 'Unable to delete record.');
    } finally {
      setBusyBulk(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="ek-display text-2xl font-bold text-slate-900">Client Pipeline</h1>
          <p className="text-sm text-slate-500">
            Track every client across 5 stages in Table or Kanban view, run bulk actions, and export CSV reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-md">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded ${
                viewMode === 'table'
                  ? 'bg-white text-[#1E3A5F] shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded ${
                viewMode === 'kanban'
                  ? 'bg-white text-[#1E3A5F] shadow-xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Kanban</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenBatchOnboarding}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Client</span>
          </button>
        </div>
      </div>

      {statusNote && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 flex items-center justify-between">
          <span>{statusNote}</span>
          <button type="button" onClick={() => setStatusNote(null)} className="text-emerald-700 font-semibold">
            Dismiss
          </button>
        </div>
      )}
      {errorNote && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
          {errorNote}
        </div>
      )}

      {/* 5-Step Clickable Visual Pipeline Stepper */}
      <div className="bg-white border border-slate-200 rounded-lg p-3.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <button
            type="button"
            onClick={() => setBucketFilter('all')}
            className={`text-left p-2.5 rounded-md border transition-colors ${
              bucketFilter === 'all'
                ? 'border-[#1E3A5F] bg-[#EEF3F8]'
                : 'border-slate-200 hover:bg-slate-50'
            }`}
          >
            <div className="text-[11px] font-medium text-slate-500 uppercase tracking-wide">
              All Clients
            </div>
            <div className="mt-1 text-xl font-semibold text-slate-900 font-mono tabular-nums">
              {assessments.length}
            </div>
          </button>

          {PIPELINE_STAGES.map((stage) => {
            const active = bucketFilter === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setBucketFilter(stage.id)}
                className={`text-left p-2.5 rounded-md border transition-colors ${
                  active
                    ? 'border-[#1E3A5F] bg-[#EEF3F8]'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[11px] font-semibold text-slate-700 truncate">
                    {stage.label}
                  </span>
                  <span className={`w-2 h-2 rounded-full ${stage.accent} shrink-0`} />
                </div>
                <div className="mt-1 flex items-baseline justify-between gap-1">
                  <span className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                    {countsByBucket[stage.id]}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate">{stage.hint}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bulk Action Bar (Appears whenever 1+ records selected) */}
      {selectedIds.length > 0 && (
        <div className="bg-[#EEF3F8] border border-[#1E3A5F]/25 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-[#1E3A5F]">
            {selectedIds.length} client{selectedIds.length > 1 ? 's' : ''} selected
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkCounsellorUid}
              onChange={(e) => setBulkCounsellorUid(e.target.value)}
              className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="">Assign Counsellor...</option>
              {counsellors.map((c) => (
                <option key={c.uid} value={c.uid}>
                  {c.displayName}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!bulkCounsellorUid || busyBulk}
              onClick={() => void handleBulkAssignCounsellor()}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Assign</span>
            </button>

            <button
              type="button"
              disabled={busyBulk}
              onClick={() => void handleBulkVerifyOnboarding()}
              className="px-3 py-1.5 text-xs font-medium text-teal-800 bg-white border border-teal-300 rounded-md hover:bg-teal-50 disabled:opacity-50"
            >
              Mark Verified
            </button>

            {isAdmin && (
              <button
                type="button"
                disabled={busyBulk}
                onClick={() => setConfirmBulkDelete(true)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Selected</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-slate-600 hover:text-slate-900 px-2"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by client name, code, phone, email, or city..."
          className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1E3A5F]"
        />
      </div>

      {/* VIEW MODE A: TABLE VIEW */}
      {viewMode === 'table' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Loading pipeline...</div>
          ) : filtered.length === 0 ? (
            <div className="p-10 text-center">
              <p className="text-sm font-medium text-slate-900">No clients match this filter</p>
              <p className="mt-1 text-xs text-slate-500">
                Try switching back to &quot;All Clients&quot; or add a new client record.
              </p>
            </div>
          ) : (
            <div className="max-h-[calc(100dvh-340px)] min-h-[320px] overflow-y-auto overflow-x-auto ek-scroll">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#E2E8F0]">
                  <tr className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="py-3 pl-4 pr-2 w-8">
                      <button
                        type="button"
                        onClick={toggleSelectAll}
                        className="text-slate-500 hover:text-[#1E3A5F]"
                        title="Select all visible"
                      >
                        {allFilteredSelected ? (
                          <CheckSquare className="w-4 h-4 text-[#1E3A5F]" />
                        ) : (
                          <Square className="w-4 h-4" />
                        )}
                      </button>
                    </th>
                    <th className="py-3 px-3">Client</th>
                    <th className="py-3 px-3">Birth Details</th>
                    <th className="py-3 px-3">Stage</th>
                    <th className="py-3 px-3">Models Done</th>
                    <th className="py-3 px-3">Delivery</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((item) => {
                    const hasReport = item.stage === 'core_locked' || item.stage === 'finalized';
                    const isChecked = selectedIds.includes(item.id);
                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          isChecked ? 'bg-[#EEF3F8]/50' : ''
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2">
                          <button
                            type="button"
                            onClick={() => toggleSelectOne(item.id)}
                            className="text-slate-400 hover:text-[#1E3A5F]"
                          >
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-[#1E3A5F]" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                        <td
                          className="py-3 px-3 cursor-pointer"
                          onClick={() => onOpenClient360(item)}
                        >
                          <div className="font-semibold text-slate-900 hover:text-[#1E3A5F]">
                            {item.clientName}
                          </div>
                          <div className="text-xs font-mono text-slate-500 tabular-nums">
                            {item.clientCode}
                            {item.clientPhone ? ` · ${item.clientPhone}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600">
                          <div className="font-mono tabular-nums">
                            {formatDateDDMMYYYY(item.birthDate)} {formatTime12Hour(item.birthTime)}
                          </div>
                          <div className="text-slate-500 truncate max-w-[180px]">
                            {item.birthPlace}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <span className={`text-xs font-semibold ${STAGE_STYLE[item.stage]}`}>
                            {STAGE_LABEL[item.stage]}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-xs font-mono text-slate-700 tabular-nums">
                          {Math.min(item.skillsConfirmedCount, 4)} / 4 Core
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-600">
                          {DELIVERY_LABEL[item.deliveryStatus || 'not_sent']}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenClient360(item)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-700 bg-slate-100 rounded hover:bg-slate-200"
                              title="Open Client 360 drawer"
                            >
                              <PanelRightOpen className="w-3.5 h-3.5" />
                              <span>360</span>
                            </button>
                            {hasReport && onOpenReportPreview && (
                              <button
                                type="button"
                                onClick={() => onOpenReportPreview(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                              >
                                <FileText className="w-3.5 h-3.5" />
                                <span>Report</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectAssessment(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] rounded hover:bg-slate-200"
                            >
                              <span>Score</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                            {isAdmin && (
                              <button
                                type="button"
                                onClick={() => setSingleDeleteTarget(item)}
                                className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded"
                                title="Delete junk client record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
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
      )}

      {/* VIEW MODE B: 5-COLUMN KANBAN BOARD */}
      {viewMode === 'kanban' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3.5">
          {PIPELINE_STAGES.map((stage) => {
            const cards = filtered.filter((a) => getPipelineBucket(a) === stage.id);
            return (
              <div
                key={stage.id}
                className="bg-slate-100/80 border border-slate-200 rounded-lg p-3 flex flex-col gap-2.5 max-h-[calc(100dvh-340px)] min-h-[340px] overflow-hidden"
              >
                <div className="flex items-center justify-between pb-2 border-b border-slate-200 shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full ${stage.accent} shrink-0`} />
                    <span className="text-xs font-bold text-slate-900 truncate">{stage.label}</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-600 bg-white px-2 py-0.5 rounded border border-slate-200 tabular-nums">
                    {cards.length}
                  </span>
                </div>

                {cards.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-[11px] text-slate-400 text-center px-2">
                    No clients in {stage.label}
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-y-auto ek-scroll space-y-2.5 pr-1">
                    {cards.map((item) => {
                      const hasReport = item.stage === 'core_locked' || item.stage === 'finalized';
                      const isChecked = selectedIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          className={`bg-white border rounded-md p-3 shadow-xs hover:border-[#1E3A5F]/50 transition-all space-y-2 ${
                            isChecked ? 'border-[#1E3A5F] ring-1 ring-[#1E3A5F]/20' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => onOpenClient360(item)}
                              className="text-left min-w-0"
                            >
                              <div className="text-xs font-bold text-slate-900 hover:text-[#1E3A5F] truncate">
                                {item.clientName}
                              </div>
                              <div className="text-[10.5px] font-mono text-slate-500">
                                {item.clientCode}
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleSelectOne(item.id)}
                              className="text-slate-400 hover:text-[#1E3A5F] shrink-0"
                            >
                              {isChecked ? (
                                <CheckSquare className="w-3.5 h-3.5 text-[#1E3A5F]" />
                              ) : (
                                <Square className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>

                          <div className="text-[11px] text-slate-500 flex items-center justify-between">
                            <span className="truncate">{item.birthPlace}</span>
                            <span className="font-mono text-slate-700 shrink-0 ml-2">
                              {Math.min(item.skillsConfirmedCount, 4)}/4
                            </span>
                          </div>

                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                            <button
                              type="button"
                              onClick={() => onOpenClient360(item)}
                              className="text-[11px] font-medium text-slate-600 hover:text-[#1E3A5F]"
                            >
                              360 Profile
                            </button>
                            <div className="flex items-center gap-1">
                              {hasReport && onOpenReportPreview ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenReportPreview(item)}
                                  className="px-2 py-0.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 rounded hover:bg-emerald-100"
                                >
                                  Report
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => onSelectAssessment(item)}
                                  className="px-2 py-0.5 text-[11px] font-semibold text-[#1E3A5F] bg-[#EEF3F8] rounded hover:bg-slate-200"
                                >
                                  Open
                                </button>
                              )}
                              {isAdmin && (
                                <button
                                  type="button"
                                  onClick={() => setSingleDeleteTarget(item)}
                                  className="p-1 text-slate-400 hover:text-red-700 rounded"
                                  title="Delete junk record"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal for Bulk / Single Junk Delete */}
      {(confirmBulkDelete || singleDeleteTarget) && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-full bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {singleDeleteTarget
                    ? `Delete "${singleDeleteTarget.clientName}"?`
                    : `Delete ${selectedIds.length} Selected Records?`}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  This permanently removes the selected client dossier(s), uploaded images, skill records, report snapshots, and client status tracking links.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmBulkDelete(false);
                  setSingleDeleteTarget(null);
                }}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyBulk}
                onClick={() =>
                  void (singleDeleteTarget ? handleSingleDelete() : handleBulkDelete())
                }
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800 disabled:opacity-60"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{busyBulk ? 'Deleting...' : 'Delete Permanently'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
