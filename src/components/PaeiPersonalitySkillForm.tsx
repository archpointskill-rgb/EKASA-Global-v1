import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  EyeOff,
  RefreshCw,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  evaluatePaeiAnswers,
  getPaeiQuestions,
  PAEI_ALL_COUNSELLOR_PROMPT,
  PAEI_ROLE_GUIDES,
  PAEI_ROLE_ORDER,
  PAEI_TIE_BREAKER_QUESTION,
  PAEI_TRAIT_BANK,
  type PaeiAgeGroup,
  type PaeiPersonalityData,
  type PaeiRawAnswers,
} from '../../shared/paeiPersonalityModel';
import type { BirdType } from '../types/ekasa';

interface PaeiPersonalitySkillFormProps {
  clientName: string;
  birthDate?: string;
  counsellorName: string;
  value: PaeiPersonalityData;
  disabled?: boolean;
  onChange: (next: PaeiPersonalityData) => void;
}

const LIKERT_OPTIONS: Array<{ score: number; label: string; short: string }> = [
  { score: 1, label: 'Never', short: '1' },
  { score: 2, label: 'Rarely', short: '2' },
  { score: 3, label: 'Sometimes', short: '3' },
  { score: 4, label: 'Often', short: '4' },
  { score: 5, label: 'Always', short: '5' },
];

function computeAgeFromDob(birthDate?: string): number | null {
  if (!birthDate) return null;
  const parsed = new Date(birthDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - parsed.getFullYear();
  const m = now.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < parsed.getDate())) age -= 1;
  return age;
}

/**
 * Worked example from Section 3.4 of the PDF:
 * Eagle = 26, Kingfisher = 17, Peacock = 24, Dove = 12 -> PaE-, Mixed Eagle-Peacock
 */
function buildWorkedExampleAnswers(): PaeiRawAnswers {
  return {
    P1: 5, P2: 4, P3: 5, P4: 4, P5: 4, P6: 4, // 26
    A1: 3, A2: 3, A3: 3, A4: 3, A5: 3, A6: 2, // 17
    E1: 4, E2: 4, E3: 4, E4: 4, E5: 4, E6: 4, // 24
    I1: 2, I2: 2, I3: 2, I4: 2, I5: 2, I6: 2, // 12
  };
}

export function PaeiPersonalitySkillForm({
  clientName,
  birthDate,
  counsellorName,
  value,
  disabled = false,
  onChange,
}: PaeiPersonalitySkillFormProps) {
  const [blindMode, setBlindMode] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<'inner' | 'outer'>('inner');

  const estimatedAge = useMemo(() => computeAgeFromDob(birthDate), [birthDate]);
  const isUnder18 = value.ageGroup === 'student_under_18';

  const questions = useMemo(
    () => getPaeiQuestions(value.questionSetVersion, blindMode),
    [value.questionSetVersion, blindMode]
  );

  const innerEval = useMemo(
    () =>
      evaluatePaeiAnswers(value.answers || {}, {
        tieBreakerChoice: value.tieBreakerChoice,
        traitsKept: value.traitsKept,
      }),
    [value.answers, value.tieBreakerChoice, value.traitsKept]
  );

  const outerEval = useMemo(
    () => evaluatePaeiAnswers(value.outerAnswers || {}),
    [value.outerAnswers]
  );

  const activeAnswers = activeView === 'inner' ? value.answers || {} : value.outerAnswers || {};

  const update = (patch: Partial<PaeiPersonalityData>) => {
    onChange({
      ...value,
      counsellorName: value.counsellorName || counsellorName,
      assessedDate: value.assessedDate || new Date().toISOString().slice(0, 10),
      ...patch,
    });
  };

  const handleAgeGroupChange = (ageGroup: PaeiAgeGroup) => {
    update({
      ageGroup,
      questionSetVersion: ageGroup === 'student_under_18' ? 'students_v1' : 'adults_v1',
      outerRaterRole: ageGroup === 'student_under_18' ? 'parent' : value.outerRaterRole || 'manager',
    });
  };

  const handleSetAnswer = (questionId: string, score: number) => {
    if (disabled) return;
    if (activeView === 'inner') {
      const nextAnswers = { ...(value.answers || {}), [questionId]: score };
      // Reset custom traitsKept if primary/secondary bird changes so default 12 stay accurate
      const prevPair = `${innerEval.primaryBird}-${innerEval.secondaryBird}`;
      const nextEval = evaluatePaeiAnswers(nextAnswers, {
        tieBreakerChoice: value.tieBreakerChoice,
      });
      const nextPair = `${nextEval.primaryBird}-${nextEval.secondaryBird}`;
      update({
        answers: nextAnswers,
        ...(prevPair !== nextPair ? { traitsKept: [] } : {}),
      });
    } else {
      update({
        outerEnabled: true,
        outerAnswers: { ...(value.outerAnswers || {}), [questionId]: score },
      });
    }
  };

  const handleTraitSwap = (slotIdx: number, newTraitName: string) => {
    if (disabled) return;
    const baseNames =
      value.traitsKept && value.traitsKept.length === 12
        ? [...value.traitsKept]
        : innerEval.defaultTraits.map((t) => t.trait);
    baseNames[slotIdx] = newTraitName;
    update({ traitsKept: baseNames });
  };

  const handleLoadWorkedExample = () => {
    if (disabled) return;
    update({
      consentObtained: true,
      guardianConsentObtained: isUnder18 ? true : value.guardianConsentObtained,
      answers: buildWorkedExampleAnswers(),
      tieBreakerChoice: '',
      traitsKept: [],
      realLifeExamples: {
        eagle: 'Led an urgent delivery sprint when two peers stalled and closed the milestone ahead of schedule.',
        peacock: 'Proposed and piloted a new client onboarding format that boosted engagement.',
        kingfisher: 'Spotted a pricing mismatch in a proposal sheet before dispatch.',
        dove: 'Helped two teammates align on shared priorities during a tense handover.',
        leastLikeMe: 'Patient — tends to move quickly once direction feels clear.',
      },
    });
  };

  const handleClearAnswers = () => {
    if (disabled) return;
    if (activeView === 'inner') {
      update({ answers: {}, tieBreakerChoice: '', traitsKept: [] });
    } else {
      update({ outerAnswers: {} });
    }
  };

  const tierBadgeClass = (tier: 'strong' | 'adequate' | 'gap') => {
    if (tier === 'strong') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (tier === 'adequate') return 'bg-sky-50 text-sky-800 border-sky-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-3 border-b border-slate-200">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Add-On Skill · Ichak Adizes (PAEI Four-Bird)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Optional 24-question behavioural add-on (Eagle = P Producer · Kingfisher = A Administrator · Peacock = E Entrepreneur · Dove = I Integrator). Appends raw PAEI Scorecard &amp; Style Guide pages (07A–07B) and can be blended into the Four-Bird Personality Type using the editable Skill Ratio slider below.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setBlindMode((b) => !b)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            title="Blind Mode shuffles all 24 items and hides bird names while the client answers"
          >
            {blindMode ? <EyeOff className="w-3.5 h-3.5 text-[#0F766E]" /> : <Eye className="w-3.5 h-3.5 text-slate-500" />}
            <span>{blindMode ? 'Blind Mode (Shuffled)' : 'Grouped by Bird'}</span>
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={handleLoadWorkedExample}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] border border-[#1E3A5F]/20 rounded-md hover:bg-[#E1EBF4] disabled:opacity-50 whitespace-nowrap"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Load Sample (PaE-)</span>
          </button>
        </div>
      </div>

      {/* Step 1: Age Group, Question Set & DPDP Consent */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
            <span>Step 1 · Question Set &amp; Consent</span>
          </div>
          {estimatedAge !== null && (
            <span className="text-[11px] font-mono text-slate-500">
              Client DOB Age: {estimatedAge} yrs
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Question Set Version
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={disabled}
                onClick={() => handleAgeGroupChange('adult')}
                className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                  value.ageGroup === 'adult'
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div>Adults &amp; Professionals</div>
                <div className={`text-[10px] ${value.ageGroup === 'adult' ? 'text-slate-200' : 'text-slate-500'}`}>
                  Set: adults_v1 (24 items)
                </div>
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => handleAgeGroupChange('student_under_18')}
                className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors ${
                  value.ageGroup === 'student_under_18'
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div>Students (EKASA Seed)</div>
                <div className={`text-[10px] ${value.ageGroup === 'student_under_18' ? 'text-slate-200' : 'text-slate-500'}`}>
                  Set: students_v1 (Under 18)
                </div>
              </button>
            </div>
          </div>

          <div className="space-y-2 pt-0.5">
            <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                disabled={disabled}
                checked={Boolean(value.consentObtained)}
                onChange={(e) => update({ consentObtained: e.target.checked })}
                className="mt-0.5 rounded border-slate-300 text-[#0F766E] focus:ring-[#0F766E]"
              />
              <span>
                <span className="font-semibold text-slate-900">Client Consent Confirmed:</span> Purpose explained and {clientName} consented to the 24-question behavioural reflection.
              </span>
            </label>

            {isUnder18 && (
              <label className="flex items-start gap-2.5 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-md p-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={disabled}
                  checked={Boolean(value.guardianConsentObtained)}
                  onChange={(e) => update({ guardianConsentObtained: e.target.checked })}
                  className="mt-0.5 rounded border-amber-400 text-amber-700 focus:ring-amber-600"
                />
                <span>
                  <span className="font-semibold">Verifiable Parent / Guardian Consent (Under 18 — DPDP Rules 2025):</span> Required for EKASA Seed students. Treat results strictly as present preferences, never to stream or rank a child.
                </span>
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Step 2: 24-Question Questionnaire (Inner Self + Optional Outer Observer) */}
      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <div className="bg-slate-50 px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('inner')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border ${
                activeView === 'inner'
                  ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Natural (Inner — Self) · {innerEval.answeredCount}/24
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveView('outer');
                if (!value.outerEnabled) update({ outerEnabled: true });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border ${
                activeView === 'outer'
                  ? 'bg-[#0F766E] text-white border-[#0F766E]'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Current (Outer — Observer) · {outerEval.answeredCount}/24</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {activeView === 'outer' && (
              <select
                disabled={disabled}
                value={value.outerRaterRole || 'manager'}
                onChange={(e) =>
                  update({
                    outerEnabled: true,
                    outerRaterRole: e.target.value as PaeiPersonalityData['outerRaterRole'],
                  })
                }
                className="px-2 py-1 text-xs border border-slate-300 rounded bg-white text-slate-700"
              >
                <option value="parent">Parent</option>
                <option value="teacher">Teacher</option>
                <option value="manager">Manager</option>
                <option value="peer">Peer / Partner</option>
              </select>
            )}
            <button
              type="button"
              disabled={disabled}
              onClick={handleClearAnswers}
              className="inline-flex items-center gap-1 px-2 py-1 text-xs text-slate-600 hover:text-slate-900 border border-slate-300 bg-white rounded disabled:opacity-40"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        {/* Scale Legend */}
        <div className="px-4 py-2 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <span>
            {activeView === 'inner'
              ? 'Rate each statement honestly on how you naturally like to act (~7 minutes):'
              : 'Optional check — rated by a parent, teacher, or manager on how behaviour looks from outside:'}
          </span>
          <span className="font-mono text-slate-500">
            1 Never · 2 Rarely · 3 Sometimes · 4 Often · 5 Always
          </span>
        </div>

        {/* Questions Table */}
        <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto ek-scroll">
          {questions.map((q, idx) => {
            const selected = activeAnswers[q.id];
            const guide = PAEI_ROLE_GUIDES[q.bird];
            return (
              <div
                key={q.id}
                className="px-4 py-2.5 flex flex-col md:flex-row md:items-center md:justify-between gap-2 hover:bg-slate-50/70"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="text-[11px] font-mono text-slate-400 w-6 shrink-0 pt-0.5 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}.
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm text-slate-900">{q.text}</div>
                    {!blindMode && (
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                        {guide.letter} · {guide.displayName} ({guide.roleName}) · {q.id}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 pl-8 md:pl-0">
                  {LIKERT_OPTIONS.map((opt) => {
                    const isPicked = selected === opt.score;
                    return (
                      <button
                        key={opt.score}
                        type="button"
                        disabled={disabled}
                        title={`${opt.score} — ${opt.label}`}
                        onClick={() => handleSetAnswer(q.id, opt.score)}
                        className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                          isPicked
                            ? activeView === 'inner'
                              ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                              : 'bg-[#0F766E] text-white border-[#0F766E]'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                      >
                        <span className="font-mono">{opt.short}</span>
                        <span className="hidden xl:inline ml-1 text-[10px] font-normal">
                          {opt.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Step 3 & 4: Live PAEI Scoreboard & Pattern Determination */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <div className="text-xs font-semibold text-slate-900">
              Step 3 &amp; 4 · Live PAEI Scoreboard &amp; Bird Pattern
            </div>
            <div className="text-[11px] text-slate-500">
              23–30 = Capital (Strong) · 14–22 = Small (Adequate) · 6–13 = Dash (Gap) · Written in P, A, E, I order
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] uppercase tracking-wide text-slate-500 font-semibold">
              PAEI Code
            </span>
            <span className="px-3 py-1 rounded-md bg-[#1E3A5F] text-white font-mono text-sm font-bold tracking-wider">
              {innerEval.isComplete ? innerEval.letterCode : '----'}
            </span>
          </div>
        </div>

        {/* 4-Role Score Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PAEI_ROLE_ORDER.map((bird) => {
            const guide = PAEI_ROLE_GUIDES[bird];
            const score = innerEval.scores[bird];
            const tier = innerEval.tiers[bird];
            const pct = Math.min(100, Math.round((score / 30) * 100));
            const isPrimary = innerEval.isComplete && innerEval.primaryBird === bird;
            const isSecondary =
              innerEval.isComplete &&
              innerEval.secondaryBird === bird &&
              innerEval.primaryBird !== innerEval.secondaryBird;

            return (
              <div
                key={bird}
                className={`rounded-md border p-3 space-y-2 ${
                  isPrimary
                    ? 'border-[#1E3A5F] bg-[#F4F7FB]'
                    : isSecondary
                      ? 'border-[#0F766E]/60 bg-teal-50/40'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div className="text-xs font-semibold text-slate-900">
                    ({guide.letter}) {guide.displayName}
                  </div>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border uppercase ${tierBadgeClass(
                      tier
                    )}`}
                  >
                    {tier}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500">
                  {guide.roleName} · {guide.job}
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-lg font-bold font-mono text-slate-900 tabular-nums">
                    {score}
                    <span className="text-xs font-normal text-slate-400"> / 30</span>
                  </span>
                  {isPrimary && (
                    <span className="text-[10px] font-semibold text-[#1E3A5F]">Primary</span>
                  )}
                  {isSecondary && (
                    <span className="text-[10px] font-semibold text-[#0F766E]">Secondary</span>
                  )}
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#1E3A5F]"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Pattern Outcome Banner */}
        {innerEval.isComplete ? (
          <div className="space-y-3">
            {innerEval.allHighWarning && (
              <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <span className="font-semibold">All four scores are 23 or higher:</span> The client may be answering to look good across every role. Ask for specific real-life examples below before locking traits.
                </div>
              </div>
            )}

            {innerEval.patternStatus === 'no_clear_preference' ? (
              <div className="p-3.5 rounded-md bg-amber-50 border border-amber-300 text-xs text-amber-900">
                <div className="font-semibold">No Clear Preference Yet (All four scores below 14)</div>
                <div className="mt-1">
                  Per EKASA PAEI Section 3.2: do not assign a fixed bird label yet. Counsel gently, clarify statements, and invite the client to retake when ready.
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-md bg-[#EEF3F8] border border-[#1E3A5F]/20 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                    Resulting Combination
                  </div>
                  <div className="text-sm font-bold text-[#1E3A5F] mt-0.5">
                    {innerEval.combinationSpec.label}
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    {innerEval.patternStatus === 'single'
                      ? `Single Bird (lead of ${innerEval.gap} pts ≥ 6 → all 12 traits)`
                      : innerEval.patternStatus === 'mixed'
                        ? `Mixed Bird (lead of ${innerEval.gap} pts → 6 primary + 6 secondary)`
                        : innerEval.patternStatus === 'tie_breaker_resolved'
                          ? `Resolved via Counsellor Tie-Breaker (gap ${innerEval.gap} pt)`
                          : `Near Tie (gap ${innerEval.gap} pt — select tie-breaker below)`}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                    Core Strength
                  </div>
                  <div className="text-slate-900 font-medium mt-0.5">
                    {innerEval.combinationSpec.strength}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">
                    Grows Further By
                  </div>
                  <div className="text-slate-900 font-medium mt-0.5">
                    {innerEval.combinationSpec.growsFurtherBy}
                  </div>
                </div>
              </div>
            )}

            {/* Tie-Breaker Picker (shown whenever gap <= 1 and max >= 14) */}
            {(innerEval.patternStatus === 'tie_breaker_needed' ||
              innerEval.patternStatus === 'tie_breaker_resolved') && (
              <div className="p-3.5 rounded-md bg-amber-50 border border-amber-200 space-y-2.5">
                <div className="text-xs font-semibold text-amber-900">
                  Near Tie Detected (Gap of {innerEval.gap} point) — Ask Counsellor Tie-Breaker Question:
                </div>
                <p className="text-xs text-amber-900 italic">
                  &ldquo;{PAEI_TIE_BREAKER_QUESTION}&rdquo;
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PAEI_ROLE_ORDER.map((bird) => {
                    const g = PAEI_ROLE_GUIDES[bird];
                    const chosen = value.tieBreakerChoice === bird;
                    return (
                      <button
                        key={bird}
                        type="button"
                        disabled={disabled}
                        onClick={() => update({ tieBreakerChoice: bird, traitsKept: [] })}
                        className={`px-2.5 py-2 text-xs font-medium rounded border text-left ${
                          chosen
                            ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                            : 'bg-white text-slate-800 border-amber-300 hover:bg-amber-100/50'
                        }`}
                      >
                        <div>{g.displayName} ({g.letter})</div>
                        <div className={`text-[10px] ${chosen ? 'text-slate-200' : 'text-slate-500'}`}>
                          {bird === 'Eagle'
                            ? 'Start immediately'
                            : bird === 'Owl'
                              ? 'Plan the steps'
                              : bird === 'Peacock'
                                ? 'Imagine possibilities'
                                : 'Ask who is involved'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Optional Outer Observer Summary */}
            {value.outerEnabled && outerEval.isComplete && (
              <div className="p-3 rounded-md bg-teal-50 border border-teal-200 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-semibold text-teal-900">
                    Current (Outer — {value.outerRaterRole || 'Observer'}) Comparison:
                  </span>{' '}
                  <span className="text-teal-800">
                    {outerEval.combinationSpec.label} ({outerEval.letterCode}) · P:{outerEval.scores.Eagle} · A:{outerEval.scores.Owl} · E:{outerEval.scores.Peacock} · I:{outerEval.scores.Dove}
                  </span>
                </div>
                <span className="text-[11px] text-teal-700 font-medium">
                  Included in Raw PAEI Report Page
                </span>
              </div>
            )}
          </div>
        ) : (
          <div className="p-3 rounded-md bg-slate-50 border border-slate-200 text-xs text-slate-600">
            Answer all 24 Natural (Inner) questions above ({innerEval.answeredCount}/24 completed) to compute the live PAEI Letter Code, Bird Combination, and 12 Confirmed Traits.
          </div>
        )}
      </div>

      {/* Step 5: 12 Confirmed Traits (Counsellor Swap) & Real-Life Verification Examples */}
      {innerEval.isComplete && innerEval.patternStatus !== 'no_clear_preference' && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Step 5 · Confirm 12 Traits &amp; Capture Real-Life Examples
              </div>
              <div className="text-[11px] text-slate-500">
                A trait without a real-life example is only a label. Swap any trait within the same bird&apos;s 12-trait bank if a different word fits the client&apos;s story better.
              </div>
            </div>
            {value.traitsKept && value.traitsKept.length === 12 && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => update({ traitsKept: [] })}
                className="text-xs text-[#1E3A5F] hover:underline font-medium shrink-0"
              >
                Reset to Default 12
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {innerEval.confirmedTraits.map((item, idx) => {
              const slotBird: BirdType =
                innerEval.primaryBird === innerEval.secondaryBird
                  ? innerEval.primaryBird
                  : idx < 6
                    ? innerEval.primaryBird
                    : innerEval.secondaryBird;
              const bank = PAEI_TRAIT_BANK[slotBird];
              const guide = PAEI_ROLE_GUIDES[slotBird];
              return (
                <div
                  key={`${slotBird}-${idx}`}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-md border border-slate-200 bg-slate-50/60"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-mono text-slate-400">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <select
                        disabled={disabled}
                        value={item.trait}
                        onChange={(e) => handleTraitSwap(idx, e.target.value)}
                        className="text-xs font-semibold text-slate-900 bg-white border border-slate-300 rounded px-2 py-1"
                      >
                        {bank.map((opt) => (
                          <option key={opt.trait} value={opt.trait}>
                            {opt.trait}
                          </option>
                        ))}
                      </select>
                      <span className="text-[10px] font-mono text-slate-500">
                        {guide.displayName} ({guide.letter})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 mt-1 pl-5">
                      What you should see: <span className="italic">{item.cue}</span>
                    </div>
                  </div>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                </div>
              );
            })}
          </div>

          {/* 5 Counsellor Verification Prompts (PDF Section 3.5) */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="text-xs font-semibold text-slate-900">
              Counsellor Real-Life Example Prompts (Printed Raw in PAEI Report Page)
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Eagle (P): {PAEI_ROLE_GUIDES.Eagle.counsellorPrompt}
                </label>
                <textarea
                  rows={2}
                  disabled={disabled}
                  value={value.realLifeExamples?.eagle || ''}
                  onChange={(e) =>
                    update({
                      realLifeExamples: {
                        ...(value.realLifeExamples || {}),
                        eagle: e.target.value,
                      },
                    })
                  }
                  placeholder="Record one real-life example..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Kingfisher (A): {PAEI_ROLE_GUIDES.Owl.counsellorPrompt}
                </label>
                <textarea
                  rows={2}
                  disabled={disabled}
                  value={value.realLifeExamples?.kingfisher || ''}
                  onChange={(e) =>
                    update({
                      realLifeExamples: {
                        ...(value.realLifeExamples || {}),
                        kingfisher: e.target.value,
                      },
                    })
                  }
                  placeholder="Record one real-life example..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Peacock (E): {PAEI_ROLE_GUIDES.Peacock.counsellorPrompt}
                </label>
                <textarea
                  rows={2}
                  disabled={disabled}
                  value={value.realLifeExamples?.peacock || ''}
                  onChange={(e) =>
                    update({
                      realLifeExamples: {
                        ...(value.realLifeExamples || {}),
                        peacock: e.target.value,
                      },
                    })
                  }
                  placeholder="Record one real-life example..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Dove (I): {PAEI_ROLE_GUIDES.Dove.counsellorPrompt}
                </label>
                <textarea
                  rows={2}
                  disabled={disabled}
                  value={value.realLifeExamples?.dove || ''}
                  onChange={(e) =>
                    update({
                      realLifeExamples: {
                        ...(value.realLifeExamples || {}),
                        dove: e.target.value,
                      },
                    })
                  }
                  placeholder="Record one real-life example..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  All Roles Check: {PAEI_ALL_COUNSELLOR_PROMPT}
                </label>
                <input
                  type="text"
                  disabled={disabled}
                  value={value.realLifeExamples?.leastLikeMe || ''}
                  onChange={(e) =>
                    update({
                      realLifeExamples: {
                        ...(value.realLifeExamples || {}),
                        leastLikeMe: e.target.value,
                      },
                    })
                  }
                  placeholder="Note any trait the client pushed back on and why..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
