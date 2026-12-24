import { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  Square,
  Printer,
  Sparkles,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Save,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import type {
  AssessmentMediaId,
  AssessmentMediaRecord,
  ClientAssessment,
  CoreSkillId,
  LockedReportDocument,
  ReportChecklistState,
  SkillVerificationRecord,
  TeamMember,
} from '../types/ekasa';
import {
  EKASA_CHECKLIST_GATES,
  EKASA_REPORT_CHECKLIST_ITEMS,
  buildClientChecklistPrintHtml,
  computeChecklistProgress,
  printHtmlDocument,
  type ChecklistGateId,
} from '../data/ekasaSopAndChecklist';
import { AssessmentRepository } from '../services/AssessmentRepository';

interface ReportChecklistPanelProps {
  assessment: ClientAssessment;
  skills?: Partial<Record<CoreSkillId | string, SkillVerificationRecord>>;
  mediaMap?: Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>;
  lockedReport?: LockedReportDocument | null;
  currentUser: TeamMember;
  defaultExpanded?: boolean;
  compactHeader?: boolean;
  onChecklistSaved?: (updated: ReportChecklistState) => void;
  onOpenSopGuide?: () => void;
}

export function ReportChecklistPanel({
  assessment,
  skills,
  mediaMap,
  lockedReport,
  currentUser,
  defaultExpanded = false,
  compactHeader = false,
  onChecklistSaved,
  onOpenSopGuide,
}: ReportChecklistPanelProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [activeGateFilter, setActiveGateFilter] = useState<'all' | ChecklistGateId>('all');
  const [checklist, setChecklist] = useState<ReportChecklistState>(
    () =>
      assessment.reportChecklist || {
        items: {},
        qaNotes: '',
      }
  );
  const [notesDraft, setNotesDraft] = useState(assessment.reportChecklist?.qaNotes || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setChecklist(assessment.reportChecklist || { items: {}, qaNotes: '' });
    setNotesDraft(assessment.reportChecklist?.qaNotes || '');
    setFeedback(null);
    setError(null);
  }, [assessment.id, assessment.reportChecklist]);

  const evalCtx = useMemo(
    () => ({
      assessment,
      skills,
      mediaMap,
      lockedReport,
    }),
    [assessment, skills, mediaMap, lockedReport]
  );

  const progress = useMemo(
    () => computeChecklistProgress(checklist, evalCtx),
    [checklist, evalCtx]
  );

  const persistChecklist = async (next: ReportChecklistState, auditDetail?: string) => {
    setSaving(true);
    setError(null);
    try {
      const saved = await AssessmentRepository.saveReportChecklist(
        assessment.id,
        next,
        currentUser,
        auditDetail
      );
      setChecklist(saved);
      onChecklistSaved?.(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save checklist state.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleItem = async (itemId: string) => {
    const prevChecked = Boolean(checklist.items[itemId]?.checked);
    const nextChecked = !prevChecked;
    const nextState: ReportChecklistState = {
      ...checklist,
      qaNotes: notesDraft,
      items: {
        ...checklist.items,
        [itemId]: nextChecked
          ? {
              checked: true,
              checkedByUid: currentUser.uid,
              checkedByName: currentUser.displayName,
              checkedAtIso: new Date().toISOString(),
            }
          : {
              checked: false,
            },
      },
    };
    setChecklist(nextState);
    setFeedback(null);
    await persistChecklist(nextState);
  };

  const handleAutoCheckPassed = async () => {
    const nowIso = new Date().toISOString();
    const nextItems = { ...checklist.items };
    let added = 0;

    for (const item of EKASA_REPORT_CHECKLIST_ITEMS) {
      // Keep manual DOB day/month double-check explicit so operators always verify it by eye
      if (item.id === 'dob_dmy_double_check') continue;
      if (!item.autoCheck) continue;
      const result = item.autoCheck(evalCtx);
      if (result.passed && !nextItems[item.id]?.checked) {
        nextItems[item.id] = {
          checked: true,
          checkedByUid: currentUser.uid,
          checkedByName: currentUser.displayName,
          checkedAtIso: nowIso,
        };
        added += 1;
      }
    }

    if (added === 0) {
      setFeedback('All auto-verifiable data items are already checked.');
      return;
    }

    const nextState: ReportChecklistState = {
      ...checklist,
      qaNotes: notesDraft,
      items: nextItems,
    };
    setChecklist(nextState);
    await persistChecklist(
      nextState,
      `Auto-verified ${added} data-backed report QA checklist items for ${assessment.clientCode}.`
    );
    setFeedback(`Marked ${added} verified data item${added === 1 ? '' : 's'} complete.`);
  };

  const handleSaveNotes = async () => {
    const nextState: ReportChecklistState = {
      ...checklist,
      qaNotes: notesDraft,
    };
    await persistChecklist(nextState, `Updated QA checklist notes for ${assessment.clientCode}.`);
    setFeedback('QA reviewer notes saved.');
  };

  const handlePrintSheet = () => {
    const html = buildClientChecklistPrintHtml(assessment, { ...checklist, qaNotes: notesDraft }, lockedReport);
    printHtmlDocument(html);
  };

  const visibleGates =
    activeGateFilter === 'all'
      ? EKASA_CHECKLIST_GATES
      : EKASA_CHECKLIST_GATES.filter((g) => g.id === activeGateFilter);

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Header Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 px-5 ${
          compactHeader ? 'py-3' : 'py-4'
        } bg-slate-50/70 border-b border-slate-200`}
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-3 text-left min-w-0 flex-1"
        >
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                EKASA Global Report QA Checklist — {assessment.clientName}
              </h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {progress.checkedCount}/{progress.total} signed off ({progress.percent}%)
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span>
                Release Gates: {progress.requiredChecked}/{progress.requiredTotal} required checks
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  progress.readyForRelease
                    ? 'font-semibold text-emerald-700'
                    : 'font-medium text-amber-700'
                }
              >
                {progress.readyForRelease ? 'Ready for Client Release' : 'QA Sign-Off In Progress'}
              </span>
            </div>
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
          )}
        </button>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleAutoCheckPassed()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Auto-Check Data Items</span>
          </button>
          <button
            type="button"
            onClick={handlePrintSheet}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print QA Sheet</span>
          </button>
          {onOpenSopGuide && (
            <button
              type="button"
              onClick={onOpenSopGuide}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Full SOP</span>
            </button>
          )}
        </div>
      </div>

      {/* Slim Progress Meter */}
      <div className="h-1.5 w-full bg-slate-100">
        <div
          className={`h-full transition-all duration-200 ${
            progress.readyForRelease ? 'bg-emerald-600' : 'bg-[#1E3A5F]'
          }`}
          style={{ width: `${progress.percent}%` }}
        />
      </div>

      {expanded && (
        <div className="p-5 space-y-5">
          {/* Gate Filter Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setActiveGateFilter('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  activeGateFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                All Gates ({progress.checkedCount}/{progress.total})
              </button>
              {EKASA_CHECKLIST_GATES.map((gate) => {
                const gItems = EKASA_REPORT_CHECKLIST_ITEMS.filter((i) => i.gateId === gate.id);
                const gDone = gItems.filter((i) => checklist.items[i.id]?.checked).length;
                return (
                  <button
                    key={gate.id}
                    type="button"
                    onClick={() => setActiveGateFilter(gate.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap tabular-nums ${
                      activeGateFilter === gate.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {gate.stepNumber} ({gDone}/{gItems.length})
                  </button>
                );
              })}
            </div>

            {saving && <span className="text-xs text-slate-500">Saving sign-off...</span>}
          </div>

          {error && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {feedback && (
            <div className="p-3 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          {/* Gate Sections */}
          <div className="space-y-6">
            {visibleGates.map((gate) => {
              const gateItems = EKASA_REPORT_CHECKLIST_ITEMS.filter((i) => i.gateId === gate.id);
              const gateChecked = gateItems.filter((i) => checklist.items[i.id]?.checked).length;

              return (
                <section key={gate.id} className="space-y-2.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-slate-200">
                    <div>
                      <h4 className="text-sm font-semibold text-[#1E3A5F]">
                        {gate.stepNumber}. {gate.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">{gate.subtitle}</p>
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
                      {gate.ownerRole} · {gateChecked}/{gateItems.length}
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                    {gateItems.map((item) => {
                      const entry = checklist.items[item.id];
                      const isChecked = Boolean(entry?.checked);
                      const autoRes = item.autoCheck ? item.autoCheck(evalCtx) : null;

                      return (
                        <div
                          key={item.id}
                          className={`flex items-start gap-3 p-3.5 transition-colors ${
                            isChecked ? 'bg-emerald-50/35' : 'bg-white hover:bg-slate-50/70'
                          }`}
                        >
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleToggleItem(item.id)}
                            aria-label={`Toggle checklist item ${item.code}`}
                            className="mt-0.5 text-slate-600 hover:text-[#1E3A5F] shrink-0"
                          >
                            {isChecked ? (
                              <CheckSquare className="w-4 h-4 text-emerald-700" />
                            ) : (
                              <Square className="w-4 h-4 text-slate-400" />
                            )}
                          </button>

                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-baseline justify-between gap-2">
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => void handleToggleItem(item.id)}
                                className={`text-left text-xs sm:text-sm font-medium ${
                                  isChecked ? 'text-slate-700 line-through' : 'text-slate-900'
                                }`}
                              >
                                <span className="font-mono text-slate-400 mr-1.5">{item.code}</span>
                                {item.title}
                              </button>

                              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                                {item.ownerRole}
                                {item.requiredForRelease ? ' · Required' : ' · Post-Release'}
                              </span>
                            </div>

                            <p className="text-xs text-slate-600 leading-relaxed">
                              {item.description}
                            </p>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px]">
                              {autoRes && (
                                <span
                                  className={
                                    autoRes.passed
                                      ? 'text-emerald-700 font-medium'
                                      : 'text-amber-700 font-medium'
                                  }
                                >
                                  Live Check: {autoRes.detail}
                                </span>
                              )}
                              {isChecked && entry?.checkedByName && (
                                <span className="text-slate-500">
                                  Signed off by {entry.checkedByName}
                                  {entry.checkedAtIso ? ` · ${entry.checkedAtIso.slice(0, 10)}` : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* QA Notes Footer */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              Per-Report QA Reviewer Notes (optional exceptions, ratio rationale, or delivery remarks)
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <textarea
                rows={2}
                value={notesDraft}
                onChange={(e) => setNotesDraft(e.target.value)}
                placeholder="e.g., Verified DOB 06/03/1996 directly on WhatsApp; Portrait & Handwriting crisp on PDF export."
                className="flex-1 px-3 py-2 text-xs text-slate-900 border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveNotes()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 self-start whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                <span>Save QA Notes</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
