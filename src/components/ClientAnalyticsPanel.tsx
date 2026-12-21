import { useMemo, useState } from 'react';
import { ArrowRight, Download, Clock, CheckCircle2, CreditCard, BarChart3, AlertTriangle } from 'lucide-react';
import type { AssessmentStage, ClientAssessment, DeliveryStatus, PaymentStatus } from '../types/ekasa';

const OVERDUE_THRESHOLD_MS = 48 * 60 * 60 * 1000;

function isAssessmentOverdue48h(a: ClientAssessment, nowMs: number): boolean {
  if (a.stage === 'finalized' || a.stage === 'core_locked') return false;
  const created = toEpochMs(a.createdAt);
  if (created === null) return false;
  return nowMs - created > OVERDUE_THRESHOLD_MS;
}

interface ClientAnalyticsPanelProps {
  assessments: ClientAssessment[];
  canOnboarding: boolean;
  canItWorkbench: boolean;
  onOpenOnboardingDesk: (assessment: ClientAssessment) => void;
  onOpenItWorkbench: (assessment: ClientAssessment) => void;
}

type TimeRangeKey = 'all' | '7d' | '30d' | '90d';

const STAGE_ORDER: Array<{ key: AssessmentStage; label: string; color: string }> = [
  { key: 'client_submitted', label: 'Client Submitted', color: '#D97706' },
  { key: 'onboarding_verified', label: 'Ready for IT', color: '#1E3A5F' },
  { key: 'intake', label: 'Intake Review', color: '#475569' },
  { key: 'skill_verification', label: 'IT Processing', color: '#0369A1' },
  { key: 'core_locked', label: 'Core Locked', color: '#0F766E' },
  { key: 'finalized', label: 'Finalized', color: '#047857' },
];

const DELIVERY_META: Array<{ key: DeliveryStatus; label: string; color: string }> = [
  { key: 'not_sent', label: 'Pending Delivery', color: '#94A3B8' },
  { key: 'emailed', label: 'Emailed to Client', color: '#1E3A5F' },
  { key: 'counselled', label: 'Counselled', color: '#047857' },
];

const PAYMENT_META: Array<{ key: PaymentStatus; label: string; color: string }> = [
  { key: 'verified', label: 'Verified', color: '#047857' },
  { key: 'paid', label: 'Paid (Unverified)', color: '#1E3A5F' },
  { key: 'pending', label: 'Pending Payment', color: '#D97706' },
];

const TURNAROUND_BUCKETS = [
  { key: 'lt2h', label: '< 2 hrs', minHrs: 0, maxHrs: 2 },
  { key: '2to24h', label: '2–24 hrs', minHrs: 2, maxHrs: 24 },
  { key: '1to3d', label: '1–3 days', minHrs: 24, maxHrs: 72 },
  { key: '3to7d', label: '3–7 days', minHrs: 72, maxHrs: 168 },
  { key: 'gt7d', label: '> 7 days', minHrs: 168, maxHrs: Infinity },
] as const;

function toEpochMs(value: unknown): number | null {
  if (!value) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isNaN(t) ? null : t;
  }
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? null : t;
  }
  if (typeof value === 'object') {
    const obj = value as { toMillis?: () => number; seconds?: number; _seconds?: number };
    if (typeof obj.toMillis === 'function') {
      const t = obj.toMillis();
      return Number.isFinite(t) ? t : null;
    }
    if (typeof obj.seconds === 'number') return obj.seconds * 1000;
    if (typeof obj._seconds === 'number') return obj._seconds * 1000;
  }
  return null;
}

function formatDurationMs(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms) || ms < 0) return '—';
  const totalMins = Math.round(ms / 60000);
  if (totalMins < 60) return `${Math.max(1, totalMins)}m`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs < 48) return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
  const days = ms / (1000 * 60 * 60 * 24);
  return `${days.toFixed(1)}d`;
}

function pct(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

function escapeCsvCell(raw: string | number): string {
  const s = String(raw);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function ClientAnalyticsPanel({
  assessments,
  canOnboarding,
  canItWorkbench,
  onOpenOnboardingDesk,
  onOpenItWorkbench,
}: ClientAnalyticsPanelProps) {
  const [range, setRange] = useState<TimeRangeKey>('all');
  const [stageFilter, setStageFilter] = useState<'all' | 'overdue' | AssessmentStage>('all');

  const nowMs = useMemo(() => Date.now(), [assessments]);

  const filteredByRange = useMemo(() => {
    if (range === 'all') return assessments;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const cutoffMs = nowMs - days * 24 * 60 * 60 * 1000;
    return assessments.filter((a) => {
      const created = toEpochMs(a.createdAt) ?? toEpochMs(a.updatedAt);
      return created === null ? true : created >= cutoffMs;
    });
  }, [assessments, range, nowMs]);

  const stats = useMemo(() => {
    const total = filteredByRange.length;

    const stageCounts: Record<AssessmentStage, number> = {
      client_submitted: 0,
      onboarding_verified: 0,
      intake: 0,
      skill_verification: 0,
      core_locked: 0,
      finalized: 0,
    };

    const deliveryCounts: Record<DeliveryStatus, number> = {
      not_sent: 0,
      emailed: 0,
      counselled: 0,
    };

    const paymentCounts: Record<PaymentStatus, number> = {
      pending: 0,
      paid: 0,
      verified: 0,
    };

    const reportTurnaroundsMs: number[] = [];
    const counsellingCyclesMs: number[] = [];
    const bucketCounts: Record<string, number> = {
      lt2h: 0,
      '2to24h': 0,
      '1to3d': 0,
      '3to7d': 0,
      gt7d: 0,
    };

    let formLinkCount = 0;
    let totalSkillsConfirmed = 0;
    let overdue48hCount = 0;

    for (const a of filteredByRange) {
      if (isAssessmentOverdue48h(a, nowMs)) overdue48hCount += 1;
      stageCounts[a.stage] = (stageCounts[a.stage] || 0) + 1;
      const dStatus: DeliveryStatus = a.deliveryStatus || 'not_sent';
      deliveryCounts[dStatus] = (deliveryCounts[dStatus] || 0) + 1;
      const pStatus: PaymentStatus = a.paymentStatus || 'pending';
      paymentCounts[pStatus] = (paymentCounts[pStatus] || 0) + 1;

      if (a.inviteToken) formLinkCount += 1;
      totalSkillsConfirmed += Number(a.skillsConfirmedCount || 0);

      const createdMs = toEpochMs(a.createdAt);
      const reportMs = toEpochMs(a.reportGeneratedAt);
      const counselMs = toEpochMs(a.counsellingCompletedAt);

      if (createdMs !== null && reportMs !== null && reportMs >= createdMs) {
        const diffMs = reportMs - createdMs;
        reportTurnaroundsMs.push(diffMs);
        const diffHrs = diffMs / (1000 * 60 * 60);
        const bucket = TURNAROUND_BUCKETS.find((b) => diffHrs >= b.minHrs && diffHrs < b.maxHrs);
        if (bucket) bucketCounts[bucket.key] += 1;
      }

      if (reportMs !== null && counselMs !== null && counselMs >= reportMs) {
        counsellingCyclesMs.push(counselMs - reportMs);
      }
    }

    const avgTurnaroundMs =
      reportTurnaroundsMs.length > 0
        ? reportTurnaroundsMs.reduce((s, n) => s + n, 0) / reportTurnaroundsMs.length
        : null;
    const minTurnaroundMs =
      reportTurnaroundsMs.length > 0 ? Math.min(...reportTurnaroundsMs) : null;
    const maxTurnaroundMs =
      reportTurnaroundsMs.length > 0 ? Math.max(...reportTurnaroundsMs) : null;

    const avgCounsellingMs =
      counsellingCyclesMs.length > 0
        ? counsellingCyclesMs.reduce((s, n) => s + n, 0) / counsellingCyclesMs.length
        : null;

    const reportsCompleted = stageCounts.core_locked + stageCounts.finalized;
    const completionPct = pct(reportsCompleted, total);
    const paymentVerifiedPct = pct(paymentCounts.verified, total);
    const avgSkills = total > 0 ? (totalSkillsConfirmed / total).toFixed(1) : '0.0';

    const maxBucketCount = Math.max(1, ...Object.values(bucketCounts));

    return {
      total,
      stageCounts,
      deliveryCounts,
      paymentCounts,
      reportTurnaroundsCount: reportTurnaroundsMs.length,
      avgTurnaroundMs,
      minTurnaroundMs,
      maxTurnaroundMs,
      counsellingCyclesCount: counsellingCyclesMs.length,
      avgCounsellingMs,
      reportsCompleted,
      completionPct,
      paymentVerifiedPct,
      formLinkCount,
      otherSourceCount: Math.max(0, total - formLinkCount),
      avgSkills,
      overdue48hCount,
      bucketCounts,
      maxBucketCount,
    };
  }, [filteredByRange, nowMs]);

  const ledgerRows = useMemo(() => {
    const base =
      stageFilter === 'all'
        ? filteredByRange
        : stageFilter === 'overdue'
          ? filteredByRange.filter((a) => isAssessmentOverdue48h(a, nowMs))
          : filteredByRange.filter((a) => a.stage === stageFilter);
    return base
      .map((a) => {
        const createdMs = toEpochMs(a.createdAt);
        const reportMs = toEpochMs(a.reportGeneratedAt);
        const turnaroundMs =
          createdMs !== null && reportMs !== null && reportMs >= createdMs
            ? reportMs - createdMs
            : null;
        const elapsedMs = createdMs !== null ? Math.max(0, nowMs - createdMs) : null;
        const overdue = isAssessmentOverdue48h(a, nowMs);
        return { assessment: a, turnaroundMs, elapsedMs, createdMs, overdue };
      })
      .sort((x, y) => {
        if (x.overdue !== y.overdue) return x.overdue ? -1 : 1;
        return (y.createdMs ?? 0) - (x.createdMs ?? 0);
      })
      .slice(0, 25);
  }, [filteredByRange, stageFilter, nowMs]);

  const handleExportCsv = () => {
    const headers = [
      'Client ID',
      'Client Name',
      'Stage',
      'Payment Status',
      'Delivery Status',
      'Skills Confirmed',
      'Intake Source',
      'Created At',
      'Report Generated At',
      'Turnaround Hours',
    ];
    const rows = filteredByRange.map((a) => {
      const createdMs = toEpochMs(a.createdAt);
      const reportMs = toEpochMs(a.reportGeneratedAt);
      const hrs =
        createdMs !== null && reportMs !== null && reportMs >= createdMs
          ? ((reportMs - createdMs) / (1000 * 60 * 60)).toFixed(2)
          : '';
      return [
        a.clientCode,
        a.clientName,
        a.stage,
        a.paymentStatus || 'pending',
        a.deliveryStatus || 'not_sent',
        `${a.skillsConfirmedCount || 0}/6`,
        a.inviteToken ? '10-Min Form Link' : 'Sheet / Direct',
        createdMs !== null ? new Date(createdMs).toISOString() : '',
        reportMs !== null ? new Date(reportMs).toISOString() : '',
        hrs,
      ]
        .map(escapeCsvCell)
        .join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ekasa-client-analytics-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar: Timeframe Selector & CSV Export */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-[#1E3A5F] shrink-0" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Client Pipeline Analytics &amp; Turnaround Metrics
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              Live summary across {stats.total} client dossier{stats.total === 1 ? '' : 's'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-0.5 p-1 bg-slate-100 rounded-md">
            {(
              [
                { key: '7d', label: '7D' },
                { key: '30d', label: '30D' },
                { key: '90d', label: '90D' },
                { key: 'all', label: 'All' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setRange(opt.key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  range === opt.key
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={filteredByRange.length === 0}
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 48-Hour SLA Overdue Alert Banner */}
      {stats.overdue48hCount > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-start sm:items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
            <span>
              <strong>{stats.overdue48hCount} report{stats.overdue48hCount === 1 ? '' : 's'}</strong> pending longer than 48 hours. Prioritize verification and IT processing to meet turnaround SLA.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setStageFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))}
            className="inline-flex items-center gap-1 px-3 py-1 font-semibold text-amber-900 bg-white border border-amber-300 rounded hover:bg-amber-100 whitespace-nowrap self-start sm:self-auto"
          >
            <span>{stageFilter === 'overdue' ? 'Show All Cases' : 'View Overdue Only'}</span>
          </button>
        </div>
      )}

      {/* 4 Key Turnaround & Funnel KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Avg Report Turnaround</span>
            <Clock className="w-3.5 h-3.5 text-[#1E3A5F]" />
          </div>
          <div className="text-2xl font-semibold text-[#1E3A5F] tabular-nums">
            {formatDurationMs(stats.avgTurnaroundMs)}
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {stats.reportTurnaroundsCount > 0
              ? `Best ${formatDurationMs(stats.minTurnaroundMs)} · Max ${formatDurationMs(stats.maxTurnaroundMs)}`
              : 'No completed reports yet'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Avg Counselling Cycle</span>
            <Clock className="w-3.5 h-3.5 text-teal-700" />
          </div>
          <div className="text-2xl font-semibold text-teal-700 tabular-nums">
            {formatDurationMs(stats.avgCounsellingMs)}
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {stats.counsellingCyclesCount > 0
              ? `Across ${stats.counsellingCyclesCount} counselled case${stats.counsellingCyclesCount === 1 ? '' : 's'}`
              : 'Report ready → counselled'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Report Completion</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
          </div>
          <div className="text-2xl font-semibold text-emerald-700 tabular-nums">
            {stats.completionPct}%
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {stats.reportsCompleted} of {stats.total} reports generated
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Payment Verified</span>
            <CreditCard className="w-3.5 h-3.5 text-slate-600" />
          </div>
          <div className="text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.paymentVerifiedPct}%
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {stats.paymentCounts.pending} pending · {stats.paymentCounts.paid} paid
          </div>
        </div>
      </div>

      {/* Stage Pipeline Breakdown + Turnaround Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">
              Assessment Stage Breakdown
            </h3>
            {stageFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline"
              >
                Clear Filter
              </button>
            )}
          </div>

          <div className="space-y-3">
            {STAGE_ORDER.map((stage) => {
              const count = stats.stageCounts[stage.key];
              const share = pct(count, stats.total);
              const isActive = stageFilter === stage.key;
              return (
                <button
                  key={stage.key}
                  type="button"
                  onClick={() =>
                    setStageFilter((prev) => (prev === stage.key ? 'all' : stage.key))
                  }
                  className={`w-full text-left rounded-md px-2 py-1.5 transition-colors ${
                    isActive ? 'bg-slate-100' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-800">{stage.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {count} · {share}%
                    </span>
                  </div>
                  <svg
                    className="w-full h-2.5 rounded overflow-hidden"
                    viewBox="0 0 100 4"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <rect x="0" y="0" width="100" height="4" fill="#E2E8F0" />
                    <rect x="0" y="0" width={Math.max(0, share)} height="4" fill={stage.color} />
                  </svg>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-slate-500">
            Click any stage bar to filter the turnaround ledger below.
          </p>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Turnaround Distribution
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Time from client submission to report generation
            </p>
          </div>

          {stats.reportTurnaroundsCount === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md bg-slate-50/50">
              Turnaround bars appear automatically once reports are generated.
            </div>
          ) : (
            <div className="grid grid-cols-5 gap-2.5 items-end h-40 pt-2">
              {TURNAROUND_BUCKETS.map((b) => {
                const count = stats.bucketCounts[b.key] || 0;
                const heightPct = count === 0 ? 4 : Math.max(12, Math.round((count / stats.maxBucketCount) * 100));
                return (
                  <div key={b.key} className="flex flex-col items-center justify-end h-full gap-1.5">
                    <span className="text-xs font-mono font-semibold text-slate-700 tabular-nums">
                      {count}
                    </span>
                    <div className="w-full flex-1 flex items-end bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="w-full bg-[#1E3A5F] rounded-sm transition-all"
                        style={{ height: `${heightPct}%`, opacity: count === 0 ? 0.15 : 1 }}
                      />
                    </div>
                    <span className="text-[10px] font-medium text-slate-500 whitespace-nowrap">
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600 tabular-nums">
            <span>Avg Skills Verified</span>
            <span className="font-mono font-semibold text-slate-900">{stats.avgSkills} / 6</span>
          </div>
        </div>
      </div>

      {/* Delivery Status, Payment Mix & Intake Source */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Report Delivery Status</h3>
          <div className="space-y-2.5">
            {DELIVERY_META.map((item) => {
              const count = stats.deliveryCounts[item.key];
              const share = pct(count, stats.total);
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">{item.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {count} ({share}%)
                    </span>
                  </div>
                  <svg className="w-full h-2 rounded overflow-hidden" viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
                    <rect x="0" y="0" width="100" height="3" fill="#E2E8F0" />
                    <rect x="0" y="0" width={share} height="3" fill={item.color} />
                  </svg>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Payment Verification Mix</h3>
          <div className="space-y-2.5">
            {PAYMENT_META.map((item) => {
              const count = stats.paymentCounts[item.key];
              const share = pct(count, stats.total);
              return (
                <div key={item.key} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-700">{item.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {count} ({share}%)
                    </span>
                  </div>
                  <svg className="w-full h-2 rounded overflow-hidden" viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
                    <rect x="0" y="0" width="100" height="3" fill="#E2E8F0" />
                    <rect x="0" y="0" width={share} height="3" fill={item.color} />
                  </svg>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Intake Channels</h3>
          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700">10-Min Form Link</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {stats.formLinkCount} ({pct(stats.formLinkCount, stats.total)}%)
                </span>
              </div>
              <svg className="w-full h-2 rounded overflow-hidden" viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
                <rect x="0" y="0" width="100" height="3" fill="#E2E8F0" />
                <rect x="0" y="0" width={pct(stats.formLinkCount, stats.total)} height="3" fill="#0F766E" />
              </svg>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-slate-700">Google Sheet / Direct</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {stats.otherSourceCount} ({pct(stats.otherSourceCount, stats.total)}%)
                </span>
              </div>
              <svg className="w-full h-2 rounded overflow-hidden" viewBox="0 0 100 3" preserveAspectRatio="none" aria-hidden="true">
                <rect x="0" y="0" width="100" height="3" fill="#E2E8F0" />
                <rect x="0" y="0" width={pct(stats.otherSourceCount, stats.total)} height="3" fill="#1E3A5F" />
              </svg>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-500">
            Includes CSV imports, manual uploads, and live synced rows.
          </div>
        </div>
      </div>

      {/* Turnaround Ledger Table */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Client Turnaround Ledger
            {stageFilter !== 'all' && (
              <span className="ml-2 text-xs font-normal text-slate-500">
                (
                {stageFilter === 'overdue'
                  ? 'Overdue > 48h'
                  : STAGE_ORDER.find((s) => s.key === stageFilter)?.label}
                )
              </span>
            )}
          </h3>
          <div className="flex items-center gap-3">
            {stats.overdue48hCount > 0 && (
              <button
                type="button"
                onClick={() => setStageFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))}
                className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap ${
                  stageFilter === 'overdue'
                    ? 'bg-red-700 text-white border-red-700'
                    : 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                }`}
              >
                Overdue (&gt;48h): {stats.overdue48hCount}
              </button>
            )}
            <span className="text-xs text-slate-500 tabular-nums">
              Showing {ledgerRows.length} record{ledgerRows.length === 1 ? '' : 's'}
            </span>
          </div>
        </div>

        {ledgerRows.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No client assessments match the selected timeframe and stage.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 font-medium">
                  <th className="py-2.5 px-4">Client ID</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4">Skills</th>
                  <th className="py-2.5 px-4">Turnaround / Age</th>
                  <th className="py-2.5 px-4">Delivery</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {ledgerRows.map(({ assessment: a, turnaroundMs, elapsedMs, overdue }) => {
                  const stageMeta = STAGE_ORDER.find((s) => s.key === a.stage);
                  const needsOnboarding = a.stage === 'client_submitted' || !a.onboardingVerified;
                  return (
                    <tr
                      key={a.id}
                      className={`transition-colors ${
                        overdue ? 'bg-amber-50/60 hover:bg-amber-50' : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap tabular-nums">
                        {a.clientCode}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">
                        {a.clientName}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap text-slate-700">
                        {stageMeta?.label || a.stage}
                      </td>
                      <td className="py-2.5 px-4 font-mono text-slate-700 whitespace-nowrap tabular-nums">
                        {a.skillsConfirmedCount || 0}/6
                      </td>
                      <td className="py-2.5 px-4 font-mono whitespace-nowrap tabular-nums">
                        {turnaroundMs !== null ? (
                          <span className="text-emerald-700 font-medium">
                            {formatDurationMs(turnaroundMs)}
                          </span>
                        ) : overdue ? (
                          <span className="text-red-700 font-semibold">
                            Overdue · {formatDurationMs(elapsedMs)}
                          </span>
                        ) : (
                          <span className="text-slate-500">
                            In queue · {formatDurationMs(elapsedMs)}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 capitalize whitespace-nowrap">
                        {(a.deliveryStatus || 'not_sent').replace('_', ' ')}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() =>
                            needsOnboarding && canOnboarding
                              ? onOpenOnboardingDesk(a)
                              : canItWorkbench
                                ? onOpenItWorkbench(a)
                                : onOpenOnboardingDesk(a)
                          }
                          className="inline-flex items-center gap-1 font-medium text-[#1E3A5F] hover:underline"
                        >
                          <span>{needsOnboarding && canOnboarding ? 'Verify' : 'Open'}</span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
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
