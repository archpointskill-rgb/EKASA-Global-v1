import { useState } from 'react';
import {
  Layers,
  Plus,
  Trash2,
  History,
  CheckCircle2,
  Eye,
  FilePlus2,
  BookOpen,
} from 'lucide-react';
import {
  DEFAULT_REPORT_PAGE_CONFIG,
  formatBirdPairLabel,
  type DynamicCustomReportPage,
  type DynamicReportPageConfig,
  type LockedReportDocument,
  type ReportVersionRecord,
} from '../types/ekasa';
import { getEkasaReportOutline } from './EkasaSeedReportBook';

interface DynamicReportBuilderPanelProps {
  layout: DynamicReportPageConfig;
  onChangeLayout: (next: DynamicReportPageConfig) => void;
  hasPaeiProfile: boolean;
  hasCustomSkills: boolean;
  versions: ReportVersionRecord[];
  loadingVersions: boolean;
  activeReport: LockedReportDocument | null;
  versionLabel: string;
  onChangeVersionLabel: (label: string) => void;
  onBuildAndAddVersion: (finalizeImmediately: boolean) => Promise<void>;
  onActivateVersion: (version: ReportVersionRecord, openAfter: boolean) => Promise<void>;
  onDeleteVersion: (versionId: string) => Promise<void>;
  canBuild: boolean;
  busyAction: string | null;
}

const SECTION_TOGGLES: Array<{
  key: keyof Omit<DynamicReportPageConfig, 'customPages' | 'showAllTenCareers'>;
  label: string;
  pagesHint: string;
}> = [
  { key: 'includeBrandPages', label: 'Cover, Welcome & Founders', pagesHint: '5 pages (01–04 + Back)' },
  { key: 'includePersonality', label: 'Profile, Personality & 12 Traits', pagesHint: '3 pages (05–07)' },
  { key: 'includePaeiAddOn', label: 'Ichak Adizes PAEI Pages', pagesHint: '2 pages (07A–07B when filled)' },
  { key: 'includeBrainDominance', label: 'Brain Dominance Split', pagesHint: '1 page (08)' },
  { key: 'includeLearningAndVak', label: 'Learning Type & VAK', pagesHint: '2 pages (09–10)' },
  { key: 'includeLeadership', label: 'Leadership Style', pagesHint: '1 page (11)' },
  { key: 'includeHobbiesAndCareers', label: 'Hobbies & Career Skills', pagesHint: '2 pages (12–13)' },
  { key: 'includeIeacs', label: 'IEACS Quotients', pagesHint: '1 page (14)' },
  { key: 'includeHandwriting', label: 'Handwriting Analysis', pagesHint: '1 page (15)' },
  { key: 'includeAstrologyAndNumerology', label: 'Dasha, Phase & Numerology', pagesHint: '3 pages (16–18)' },
  { key: 'includeChakras', label: '7 Chakras Assessment', pagesHint: '1 page (optional)' },
  { key: 'includeGrowthAndLifeStory', label: 'Growth, Career & Word Picture', pagesHint: '3 pages (19–21)' },
  { key: 'includeNotes', label: 'Counsellor Notes Page', pagesHint: '1 page (22)' },
];

export function DynamicReportBuilderPanel({
  layout,
  onChangeLayout,
  hasPaeiProfile,
  hasCustomSkills,
  versions,
  loadingVersions,
  activeReport,
  versionLabel,
  onChangeVersionLabel,
  onBuildAndAddVersion,
  onActivateVersion,
  onDeleteVersion,
  canBuild,
  busyAction,
}: DynamicReportBuilderPanelProps) {
  const [newPageTitle, setNewPageTitle] = useState('');
  const [newPageSubtitle, setNewPageSubtitle] = useState('');
  const [newPageBody, setNewPageBody] = useState('');
  const [addingCustomPage, setAddingCustomPage] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const outline = getEkasaReportOutline(
    layout.includeBrandPages,
    hasPaeiProfile,
    layout,
    hasCustomSkills
  );

  const nextVersionNumber =
    versions.reduce((max, v) => Math.max(max, v.versionNumber || 0), 0) +
    (activeReport && versions.length === 0 ? 2 : 1);

  const toggleSection = (
    key: keyof Omit<DynamicReportPageConfig, 'customPages' | 'showAllTenCareers'>
  ) => {
    onChangeLayout({
      ...layout,
      [key]: !layout[key],
    });
  };

  const applyPreset = (preset: 'full' | 'concise' | 'student') => {
    if (preset === 'full') {
      onChangeLayout({
        ...DEFAULT_REPORT_PAGE_CONFIG,
        customPages: layout.customPages || [],
      });
    } else if (preset === 'concise') {
      onChangeLayout({
        ...DEFAULT_REPORT_PAGE_CONFIG,
        includeBrandPages: true,
        includePersonality: true,
        includePaeiAddOn: true,
        includeBrainDominance: true,
        includeLearningAndVak: false,
        includeLeadership: true,
        includeHobbiesAndCareers: true,
        showAllTenCareers: false,
        includeIeacs: true,
        includeHandwriting: false,
        includeAstrologyAndNumerology: false,
        includeChakras: false,
        includeGrowthAndLifeStory: true,
        includeNotes: true,
        customPages: layout.customPages || [],
      });
    } else {
      onChangeLayout({
        ...DEFAULT_REPORT_PAGE_CONFIG,
        includeBrandPages: true,
        includePersonality: true,
        includePaeiAddOn: true,
        includeBrainDominance: true,
        includeLearningAndVak: true,
        includeLeadership: false,
        includeHobbiesAndCareers: true,
        showAllTenCareers: false,
        includeIeacs: true,
        includeHandwriting: true,
        includeAstrologyAndNumerology: false,
        includeChakras: false,
        includeGrowthAndLifeStory: true,
        includeNotes: true,
        customPages: layout.customPages || [],
      });
    }
  };

  const handleAddCustomPage = () => {
    const title = newPageTitle.trim();
    const body = newPageBody.trim();
    if (!title || !body) return;
    const customPages = layout.customPages || [];
    if (customPages.length >= 5) return;
    const item: DynamicCustomReportPage = {
      id: `cp_${Date.now().toString(36)}`,
      title: title.slice(0, 100),
      subtitle: newPageSubtitle.trim().slice(0, 140),
      body: body.slice(0, 3500),
    };
    onChangeLayout({
      ...layout,
      customPages: [...customPages, item],
    });
    setNewPageTitle('');
    setNewPageSubtitle('');
    setNewPageBody('');
    setAddingCustomPage(false);
  };

  const handleRemoveCustomPage = (id: string) => {
    onChangeLayout({
      ...layout,
      customPages: (layout.customPages || []).filter((p) => p.id !== id),
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. Dynamic Pages & Custom A4 Page Builder */}
      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Layers className="w-4 h-4 text-[#1E3A5F]" />
              <span>Dynamic Report Pages Builder</span>
              <span className="px-2 py-0.5 text-[11px] font-mono font-semibold bg-[#EEF3F8] text-[#1E3A5F] border border-[#1E3A5F]/20 rounded">
                {outline.length} A4 Pages Selected
              </span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Choose exactly which sections appear in this report version and add custom A4 pages. Page numbers update automatically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset('full')}
              className="px-2.5 py-1 text-[11px] font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              Full EKASA Book
            </button>
            <button
              type="button"
              onClick={() => applyPreset('concise')}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              Executive Concise
            </button>
            <button
              type="button"
              onClick={() => applyPreset('student')}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100"
            >
              Student Seed Focus
            </button>
          </div>
        </div>

        {/* Section Checkboxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {SECTION_TOGGLES.map((sec) => {
            const enabled = layout[sec.key];
            const disabledPaei = sec.key === 'includePaeiAddOn' && !hasPaeiProfile;
            return (
              <label
                key={sec.key}
                className={`flex items-start gap-2.5 p-2.5 rounded-md border text-xs cursor-pointer transition-colors ${
                  enabled && !disabledPaei
                    ? 'bg-white border-[#1E3A5F]/35 text-slate-900'
                    : 'bg-slate-100/70 border-slate-200 text-slate-500'
                }`}
              >
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={() => toggleSection(sec.key)}
                  className="mt-0.5 rounded border-slate-300 text-[#1E3A5F]"
                />
                <div className="min-w-0">
                  <div className="font-medium leading-tight">{sec.label}</div>
                  <div className="text-[10.5px] text-slate-500 mt-0.5">
                    {disabledPaei ? 'Complete Ichak Adizes Add-On to include' : sec.pagesHint}
                  </div>
                </div>
              </label>
            );
          })}

          {layout.includeHobbiesAndCareers && (
            <label className="flex items-start gap-2.5 p-2.5 rounded-md border border-slate-200 bg-white text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={layout.showAllTenCareers}
                onChange={(e) =>
                  onChangeLayout({ ...layout, showAllTenCareers: e.target.checked })
                }
                className="mt-0.5 rounded border-slate-300 text-[#0F766E]"
              />
              <div className="min-w-0">
                <div className="font-medium text-slate-900 leading-tight">
                  Show All 10 Career Skills
                </div>
                <div className="text-[10.5px] text-slate-500 mt-0.5">
                  Uncheck for Top 6 careers on Skills page
                </div>
              </div>
            </label>
          )}
        </div>

        {/* Dynamic Custom Pages Builder */}
        <div className="pt-3 border-t border-slate-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-[#0F766E]" />
              <span>Custom Dynamic A4 Pages ({(layout.customPages || []).length}/5)</span>
            </div>
            {(layout.customPages || []).length < 5 && (
              <button
                type="button"
                onClick={() => setAddingCustomPage((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#1E3A5F] bg-white border border-[#1E3A5F]/30 rounded hover:bg-[#EEF3F8]"
              >
                <Plus className="w-3 h-3" />
                <span>{addingCustomPage ? 'Close Editor' : 'Add Custom Page'}</span>
              </button>
            )}
          </div>

          {(layout.customPages || []).length > 0 && (
            <div className="space-y-2">
              {(layout.customPages || []).map((cp, idx) => (
                <div
                  key={cp.id}
                  className="p-3 bg-white border border-slate-200 rounded-md flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900">
                      Custom Page {idx + 1}: {cp.title}
                      {cp.subtitle ? ` — ${cp.subtitle}` : ''}
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2 whitespace-pre-line">
                      {cp.body}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomPage(cp.id)}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded shrink-0"
                    title="Remove custom page"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {addingCustomPage && (
            <div className="p-3.5 bg-white border border-[#1E3A5F]/25 rounded-md space-y-2.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Page Title *
                  </label>
                  <input
                    type="text"
                    value={newPageTitle}
                    onChange={(e) => setNewPageTitle(e.target.value)}
                    placeholder="e.g., 90-Day Counsellor Action Plan"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Subtitle (Optional)
                  </label>
                  <input
                    type="text"
                    value={newPageSubtitle}
                    onChange={(e) => setNewPageSubtitle(e.target.value)}
                    placeholder="e.g., Personalized Coaching Roadmap"
                    className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Page Content *
                </label>
                <textarea
                  rows={4}
                  value={newPageBody}
                  onChange={(e) => setNewPageBody(e.target.value)}
                  placeholder="Write custom guidance, milestones, parent recommendations, or executive goals to render on its own numbered EKASA parchment page..."
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddingCustomPage(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 bg-slate-100 rounded hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!newPageTitle.trim() || !newPageBody.trim()}
                  onClick={handleAddCustomPage}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded hover:bg-[#162C49] disabled:opacity-50"
                >
                  Add Page to Report
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2. Version Publisher & Saved Report Versions Manager */}
      <div className="p-4 rounded-lg bg-white border border-[#1E3A5F]/25 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div className="flex-1 space-y-1.5">
            <label className="block text-xs font-semibold text-slate-900">
              {activeReport
                ? `Add Another Report Version (v${nextVersionNumber}) — Existing Editions Stay Preserved`
                : 'Build First Report Version (v1)'}
            </label>
            <input
              type="text"
              value={versionLabel}
              onChange={(e) => onChangeVersionLabel(e.target.value)}
              placeholder={
                activeReport
                  ? `e.g., v${nextVersionNumber} · Ichak Adizes Blend / Concise Edition`
                  : 'e.g., v1 · Full EKASA Seed Report'
              }
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canBuild || Boolean(busyAction)}
              onClick={() => void onBuildAndAddVersion(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'add_version_draft'
                  ? 'Building Version...'
                  : activeReport
                    ? `Build & Add v${nextVersionNumber} (Draft)`
                    : 'Build Report v1 (Draft)'}
              </span>
            </button>

            <button
              type="button"
              disabled={!canBuild || Boolean(busyAction)}
              onClick={() => void onBuildAndAddVersion(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'add_version_final'
                  ? 'Publishing Final...'
                  : activeReport
                    ? `Build, Add v${nextVersionNumber} & Open`
                    : 'Build Final Report v1 & Open'}
              </span>
            </button>
          </div>
        </div>

        {/* Saved Versions History List */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>Saved Report Versions for This Client ({versions.length})</span>
            </span>
            {loadingVersions && <span className="text-[11px] text-slate-400">Loading...</span>}
          </div>

          {versions.length === 0 ? (
            <div className="p-3 rounded bg-slate-50 border border-slate-200 text-xs text-slate-500">
              {activeReport
                ? 'Active report is ready. Building a new version will automatically archive the current report as v1 and save your new edition as v2.'
                : 'No report versions generated for this client yet. Confirm the 5 core skills and click Build Report above.'}
            </div>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto ek-scroll pr-1">
              {versions.map((ver) => {
                const isActive =
                  activeReport &&
                  activeReport.integrityHash === ver.integrityHash &&
                  activeReport.coreData.calculatedAtIso === ver.coreData.calculatedAtIso;
                const verOutline = getEkasaReportOutline(
                  ver.coreData.reportLayout?.includeBrandPages ?? true,
                  Boolean(ver.coreData.paeiProfile),
                  ver.coreData.reportLayout,
                  (ver.coreData.skillModelOutputs || []).some((m) => m.isCustom)
                );
                return (
                  <div
                    key={ver.versionId}
                    className={`p-3 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs ${
                      isActive
                        ? 'bg-emerald-50/60 border-emerald-300'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-[#1E3A5F]">
                          v{ver.versionNumber}
                        </span>
                        <span className="font-semibold text-slate-900 truncate">{ver.label}</span>
                        {isActive && (
                          <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-emerald-700 text-white rounded">
                            Active
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 text-[10px] font-mono bg-white border border-slate-200 rounded text-slate-600">
                          {verOutline.length} pages
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        {formatBirdPairLabel(ver.coreData.innerBird, ver.coreData.outerBird)}
                        {ver.coreData.brainDominance
                          ? ` · Brain L ${ver.coreData.brainDominance.leftBrainPct}% / R ${ver.coreData.brainDominance.rightBrainPct}%`
                          : ''}
                        {` · By ${ver.lockedByName}`}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={Boolean(busyAction)}
                        onClick={() => void onActivateVersion(ver, true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#1E3A5F] bg-white border border-[#1E3A5F]/30 rounded hover:bg-[#EEF3F8] disabled:opacity-50"
                      >
                        <Eye className="w-3 h-3" />
                        <span>{isActive ? 'Open Report' : 'Activate & Open'}</span>
                      </button>

                      {confirmDeleteId === ver.versionId ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded text-slate-700"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(busyAction)}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              void onDeleteVersion(ver.versionId);
                            }}
                            className="px-2 py-1 text-[11px] font-semibold bg-red-700 text-white rounded"
                          >
                            Delete
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(ver.versionId)}
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded"
                          title="Delete version"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
