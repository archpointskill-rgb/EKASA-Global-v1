import { useState } from 'react';
import { Printer, Download, Copy, Check, ArrowLeft } from 'lucide-react';
import type { ClientAssessment, LockedReportDocument } from '../types/ekasa';
import { ReportExporter } from '../services/ReportExporter';

interface ReportPreviewViewProps {
  assessment: ClientAssessment;
  report: LockedReportDocument | null;
  onBackToWorkbench: () => void;
}

export function ReportPreviewView({
  assessment,
  report,
  onBackToWorkbench,
}: ReportPreviewViewProps) {
  const [copied, setCopied] = useState(false);

  if (!report) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">
          Report Not Compiled Yet
        </h2>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          Confirm all five core skills in the Verification Workbench and click
          &quot;Compile &amp; Lock Core&quot; to generate the 10-section A4 advisory report.
        </p>
        <button
          type="button"
          onClick={onBackToWorkbench}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Workbench</span>
        </button>
      </div>
    );
  }

  const { coreData, phrasing } = report;

  const handleCopyCanvaBundle = async () => {
    const bundle = ReportExporter.buildCanvaMarkdownBundle(assessment, report);
    await navigator.clipboard.writeText(bundle);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Action Bar (hidden during print) */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToWorkbench}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Workbench</span>
          </button>
          <div className="text-xs text-slate-500 font-mono truncate">
            {assessment.clientCode} · Hash {report.integrityHash.slice(0, 14)} · {report.status === 'finalized' ? 'Finalized' : 'Core Locked'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyCanvaBundle()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied for Canva' : 'Copy Canva Bundle'}</span>
          </button>
          <button
            type="button"
            onClick={() => ReportExporter.downloadHtmlReport(assessment, report)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download A4 HTML</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print / Save PDF</span>
          </button>
        </div>
      </div>

      {/* A4 Print-Ready Document Sheet */}
      <article className="print-sheet mx-auto max-w-[210mm] bg-white border border-slate-200 rounded-lg p-8 sm:p-12 space-y-7 text-slate-900">
        {/* Document Masthead */}
        <header className="border-b-2 border-[#1E3A5F] pb-5 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="text-xs font-semibold tracking-wider text-[#1E3A5F] uppercase">
              EKASA Global · Advisory Report
            </div>
            <h1 className="text-2xl font-bold text-slate-900 mt-1">
              {assessment.clientName}
            </h1>
            <p className="text-xs text-slate-600 mt-1 font-mono tabular-nums">
              Birth: {assessment.birthDate} · {assessment.birthTime} · {assessment.birthPlace}
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono sm:text-right tabular-nums">
            <div>Dossier: {assessment.clientCode}</div>
            <div>Core: {coreData.engineVersion}</div>
            <div>Integrity: {report.integrityHash.slice(0, 12)}</div>
          </div>
        </header>

        {/* 01. Personality Type */}
        <section className="print-break-inside-avoid space-y-3">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            01. Personality Type (Four-Bird Framework)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-xs text-slate-500">Primary (Inner Personality)</div>
              <div className="text-xl font-semibold text-slate-900 mt-1">
                {coreData.innerBird}
              </div>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-xs text-slate-500">Secondary (Outer Personality)</div>
              <div className="text-xl font-semibold text-slate-900 mt-1">
                {coreData.outerBird}
              </div>
            </div>
          </div>
        </section>

        {/* 02. Personality Traits */}
        <section className="print-break-inside-avoid space-y-3">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            02. Personality Traits ({coreData.personalityTraits.length} Verified Signals)
          </h2>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-sm text-slate-700 list-disc pl-5">
            {coreData.personalityTraits.map((trait) => (
              <li key={trait}>{trait}</li>
            ))}
          </ul>
        </section>

        {/* 03. Leadership Style */}
        <section className="print-break-inside-avoid space-y-3">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            03. Leadership Style Distribution
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-xs text-slate-500">Relationship-Oriented</div>
              <div className="text-xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                {coreData.leadership.relationshipOriented}%
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-xs text-slate-500">Concept-Driven</div>
              <div className="text-xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                {coreData.leadership.conceptDriven}%
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-xs text-slate-500">Task-Oriented</div>
              <div className="text-xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                {coreData.leadership.taskOriented}%
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-xs text-slate-500">Object-Driven</div>
              <div className="text-xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                {coreData.leadership.objectDriven}%
              </div>
            </div>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            {phrasing.leadershipSummary}
          </p>
        </section>

        {/* 04. IACEQ Score */}
        <section className="print-break-inside-avoid space-y-3">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            04. IACEQ Intelligence Quotients
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { label: 'IQ — Analytical Quotient', score: coreData.iaceq.iq, text: phrasing.iaceqExplanations.iq },
              { label: 'AQ — Adversity Quotient', score: coreData.iaceq.aq, text: phrasing.iaceqExplanations.aq },
              { label: 'CQ — Creative Quotient', score: coreData.iaceq.cq, text: phrasing.iaceqExplanations.cq },
              { label: 'EQ — Emotional Quotient', score: coreData.iaceq.eq, text: phrasing.iaceqExplanations.eq },
            ].map((q) => (
              <div key={q.label} className="p-4 bg-slate-50 border border-slate-200 rounded-md">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-slate-700">{q.label}</span>
                  <span className="text-lg font-mono font-semibold text-[#1E3A5F] tabular-nums">
                    {q.score}/100
                  </span>
                </div>
                <p className="mt-2 text-xs text-slate-700 leading-relaxed">
                  {q.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* 05. Dasha Awareness */}
        <section className="print-break-inside-avoid space-y-3">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            05. Dasha Awareness (Birth to 80 Years Timeline)
          </h2>
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-3 font-semibold">Planetary Period</th>
                  <th className="py-2 px-3 font-semibold">Age Window</th>
                  <th className="py-2 px-3 font-semibold">Calendar Span</th>
                  <th className="py-2 px-3 font-semibold">Theme &amp; Advisory Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {coreData.dashaTimeline.map((d) => (
                  <tr key={`${d.planet}-${d.startAge}`}>
                    <td className="py-2 px-3 font-medium text-slate-900">{d.planet}</td>
                    <td className="py-2 px-3 font-mono text-slate-700 tabular-nums">
                      {d.startAge}–{d.endAge} yrs
                    </td>
                    <td className="py-2 px-3 font-mono text-slate-700 tabular-nums">
                      {d.startYear}–{d.endYear}
                    </td>
                    <td className="py-2 px-3 text-slate-700">
                      <span className="font-medium text-slate-900">{d.theme}</span> — {d.focusGuidance}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 06. Numerology */}
        <section className="print-break-inside-avoid space-y-3">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            06. Numerology Profile
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md">
              <div className="text-xs text-slate-500">Birth Number · Life Path Number</div>
              <div className="text-xl font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                #{coreData.numerology.birthNumber} / #{coreData.numerology.lifePathNumber}
              </div>
              <div className="text-xs text-slate-600 mt-1">{coreData.numerology.coreArchetype}</div>
            </div>
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700 space-y-1">
              <div><strong>Lucky Numbers:</strong> {coreData.numerology.luckyNumbers.join(', ')}</div>
              <div><strong>Lucky Alphabets:</strong> {coreData.numerology.luckyAlphabets.join(', ')}</div>
              <div><strong>Lucky Colors:</strong> {coreData.numerology.luckyColors.join(', ')}</div>
              <div><strong>Lucky Days:</strong> {coreData.numerology.luckyDays.join(', ')}</div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-700">
            <div>
              <strong className="text-slate-900">Key Strengths:</strong>{' '}
              {coreData.numerology.strengths.join('; ')}
            </div>
            <div>
              <strong className="text-slate-900">Growth Challenges:</strong>{' '}
              {coreData.numerology.challenges.join('; ')}
            </div>
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            {phrasing.numerologyBehavior}
          </p>
        </section>

        {/* 07. Top 5 Hobby Skills */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            07. Top 5 Hobby &amp; Enrichment Skills
          </h2>
          <ol className="list-decimal pl-5 space-y-1 text-sm text-slate-700">
            {coreData.hobbySkills.map((hobby) => (
              <li key={hobby}>{hobby}</li>
            ))}
          </ol>
        </section>

        {/* 08. 10 Subjective Career Domains */}
        <section className="print-break-inside-avoid space-y-3">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            08. Subjective Skills &amp; Career Domains (Top 10)
          </h2>
          <div className="border border-slate-200 rounded-md overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <th className="py-2 px-3 font-semibold w-10">#</th>
                  <th className="py-2 px-3 font-semibold">Career Domain</th>
                  <th className="py-2 px-3 font-semibold text-right">Alignment</th>
                  <th className="py-2 px-3 font-semibold">Advisory Rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {coreData.careerDomains.map((c, idx) => (
                  <tr key={c.domain}>
                    <td className="py-2 px-3 font-mono text-slate-500 tabular-nums">{idx + 1}</td>
                    <td className="py-2 px-3 font-medium text-slate-900">{c.domain}</td>
                    <td className="py-2 px-3 font-mono text-right text-slate-700 tabular-nums">
                      {c.alignmentScore}%
                    </td>
                    <td className="py-2 px-3 text-slate-700">
                      {phrasing.careerRationales[idx]?.rationale || c.skillBasis}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* 09. Handwriting Analysis (Single Cohesive Paragraph Rule) */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            09. Handwriting Analysis
          </h2>
          <p className="text-sm text-slate-700 leading-relaxed">
            {phrasing.handwritingParagraph}
          </p>
        </section>

        {/* 10. Chakra Analysis */}
        <section className="print-break-inside-avoid space-y-2.5">
          <h2 className="text-base font-semibold text-[#1E3A5F] border-b border-slate-200 pb-1.5">
            10. Chakra Analysis
          </h2>
          {coreData.chakraProvided && coreData.chakraCenters ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {coreData.chakraCenters.map((c) => (
                  <div key={c.name} className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs">
                    <div className="font-medium text-slate-800">{c.name}</div>
                    <div className="font-mono text-slate-600 mt-0.5 tabular-nums">
                      {c.balanceScore}/100 · {c.state}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-sm text-slate-700">{phrasing.chakraNarrative}</p>
            </div>
          ) : (
            <div className="p-4 bg-slate-50 border border-dashed border-slate-300 rounded-md text-xs text-slate-600">
              {phrasing.chakraNarrative}
            </div>
          )}
        </section>

        <footer className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:justify-between gap-2 text-xs text-slate-500">
          <span>EKASA Global Practice System · {coreData.engineVersion}</span>
          <span>Verified &amp; Locked by {report.lockedByName}</span>
        </footer>
      </article>
    </div>
  );
}
