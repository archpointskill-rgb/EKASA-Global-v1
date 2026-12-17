import { useEffect, useState } from 'react';
import { BookOpen, Layers } from 'lucide-react';
import { ApiClient, type SkillDefinitionSummary } from '../services/ApiClient';
import type { SkillId } from '../types/ekasa';

export function SkillsReferenceView() {
  const [definitions, setDefinitions] = useState<Record<SkillId, SkillDefinitionSummary> | null>(null);
  const [selectedId, setSelectedId] = useState<SkillId>('face');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ApiClient.getSkillDefinitions()
      .then(setDefinitions)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load skill rules.'));
  }, []);

  const current = definitions?.[selectedId];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
          Skill Rulebooks &amp; Commercial Architecture
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Inspectable SKILL.md rulesets, deterministic calculation boundaries, and multi-tenant licensing readiness.
        </p>
      </div>

      {/* Architecture Blueprint Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-semibold text-[#1E3A5F]">Layer 1 · Counsellor Verification</div>
          <h2 className="text-sm font-semibold text-slate-900 mt-1">Protected Stage Gate</h2>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            Every modality requires explicit practitioner sign-off before the synthesis core unlocks. AI photo assist produces unconfirmed drafts only.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-semibold text-[#1E3A5F]">Layer 2 · Deterministic Core</div>
          <h2 className="text-sm font-semibold text-slate-900 mt-1">Auditable Scoring &amp; Ephemeris</h2>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            Sidereal astrology, Vimshottari Dasha 0–80 yrs, Numerology, Leadership %, IACEQ, and Four-Bird isolation execute deterministically with SHA-256 locking.
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="text-xs font-semibold text-[#1E3A5F]">Layer 3 · Commercial Licensing</div>
          <h2 className="text-sm font-semibold text-slate-900 mt-1">White-Label &amp; Franchise Ready</h2>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            Modular SKILL.md contracts, strict RBAC isolation, and append-only audit logs allow future tenant partitioning or practitioner licensing.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
          {error}
        </div>
      )}

      {definitions && current && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
            {(Object.keys(definitions) as SkillId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setSelectedId(id)}
                className={`w-full text-left px-4 py-3 transition-colors ${
                  selectedId === id ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="text-sm font-medium">{definitions[id].title}</div>
                <div className="text-xs text-slate-500 mt-0.5">
                  v{definitions[id].version} · {definitions[id].methodology}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#1E3A5F]" />
                  <span>{current.title}</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {current.sourceFramework} · Version {current.version}
                </p>
              </div>
              <span className="text-xs font-mono text-slate-500">SKILL.md</span>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">
                Mandatory Verification Checks
              </h3>
              <ul className="list-disc pl-5 space-y-1 text-xs text-slate-700">
                {current.mandatoryChecks.map((chk) => (
                  <li key={chk}>{chk}</li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-slate-500" />
                <span>Unified JSON Output Contract</span>
              </h3>
              <div className="text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-md p-3">
                {current.outputContract.join(' · ')}
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-700 mb-2">
                Specification Rulebook
              </h3>
              <pre className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-md p-4 whitespace-pre-wrap leading-relaxed">
                {current.markdownRulebook}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
