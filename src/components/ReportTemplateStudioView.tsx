import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Layers,
  LayoutTemplate,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DEFAULT_REPORT_BRAND_CONFIG,
  DEFAULT_REPORT_TEMPLATE_CONFIG,
  resolveReportTemplateConfig,
  type ChakraPageMode,
  type ReportBrandConfig,
  type ReportCanvasElementType,
  type ReportTemplateConfig,
  type ReportVisualOverrides,
  type TeamMember,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { cacheReportBrand, loadCachedReportBrand } from '../services/ReportBrandStore';
import { compressImageFile } from '../utils/imageCompression';
import { EkasaSeedReportBook, getEkasaReportOutline } from './EkasaSeedReportBook';
import {
  createDefaultCanvasElement,
  ReportVisualEditorSidebar,
} from './ReportVisualEditorLayer';
import {
  SAMPLE_TEMPLATE_ASSESSMENT,
  SAMPLE_TEMPLATE_REPORT,
} from '../data/sampleTemplateReport';

interface ReportTemplateStudioViewProps {
  currentUser: TeamMember;
  onTemplateSaved?: (saved: ReportBrandConfig) => void;
}

type EditorTab = 'visual' | 'layout' | 'copy';

interface ToggleItem {
  key: keyof Pick<
    ReportTemplateConfig,
    | 'showCoverAndWelcome'
    | 'showFoundersPage'
    | 'showClientDobAndBirthPlace'
    | 'showProfileTagline'
    | 'showVisionBlock'
    | 'showDisclaimerBlock'
    | 'showHandwritingPage'
    | 'showAstrologyAndNumerology'
    | 'showNotesPage'
    | 'showBackCover'
    | 'showPageNumbers'
  >;
  label: string;
  description: string;
  pagesHint: string;
}

const PAGE_VISIBILITY_ITEMS: ToggleItem[] = [
  {
    key: 'showCoverAndWelcome',
    label: 'Cover, Welcome & Congratulations Pages',
    description: 'Crimson medallion cover, EKASA Flower introduction, and personal welcome note.',
    pagesHint: 'Pages 1–3',
  },
  {
    key: 'showFoundersPage',
    label: "Founder's Message Page",
    description: 'Messages from Ar. Amit Khandelwal and Ar. Poonam Jain.',
    pagesHint: 'Page 4',
  },
  {
    key: 'showClientDobAndBirthPlace',
    label: 'Client DOB & Birth Place on Profile Sheet',
    description: 'Displays formatted Date of Birth and Birth Place between the bird emblem and portrait.',
    pagesHint: 'Page 5',
  },
  {
    key: 'showProfileTagline',
    label: 'Warm Profile Tagline',
    description: 'Shows the uplifting line ("Smile brightly! Something fantastic is on its way").',
    pagesHint: 'Page 5',
  },
  {
    key: 'showVisionBlock',
    label: 'Vision Statement Block',
    description: 'Arch Point Wellness vision copy on the client profile sheet.',
    pagesHint: 'Page 5',
  },
  {
    key: 'showDisclaimerBlock',
    label: 'Confidentiality Disclaimer Block',
    description: 'EKASA framework confidentiality disclaimer at the bottom of Page 5.',
    pagesHint: 'Page 5',
  },
  {
    key: 'showHandwritingPage',
    label: 'Handwriting Analysis Page',
    description: 'Displays the client handwriting sample image and graphology narrative.',
    pagesHint: 'Page 15',
  },
  {
    key: 'showAstrologyAndNumerology',
    label: 'Astrology, Dasha & Numerology Pages',
    description: 'Vimshottari Mahadasha table, Current Astrological Phase, and Psychic/Destiny Numbers.',
    pagesHint: 'Pages 16–18',
  },
  {
    key: 'showNotesPage',
    label: 'Lined Notes Page',
    description: 'Blank lined counselling notes sheet (plus saved counsellor notes if present).',
    pagesHint: 'Near End',
  },
  {
    key: 'showBackCover',
    label: 'Maroon Back Cover & Contact Bar',
    description: 'Arch Point Wellness Jaipur address, QR code, website, email, and phone.',
    pagesHint: 'Last Page',
  },
  {
    key: 'showPageNumbers',
    label: 'Footer Page Numbers',
    description: 'Sequential page numbers centered at the bottom of every parchment sheet.',
    pagesHint: 'All Sheets',
  },
];

const CHAKRA_MODES: Array<{
  mode: ChakraPageMode;
  title: string;
  description: string;
}> = [
  {
    mode: 'auto_when_provided',
    title: 'Auto when Chakra input is added (Recommended)',
    description:
      'Adds the 7 Chakras page automatically only if a Chakra screenshot or 7-Chakra details exist for the client; omits it otherwise.',
  },
  {
    mode: 'always_off',
    title: 'Always Hide Chakra Page',
    description: 'Excludes the 7 Chakras page from all final reports even if Chakra data exists.',
  },
  {
    mode: 'always_on',
    title: 'Always Show Chakra Page',
    description: 'Includes the 7 Chakras sheet on every report regardless of Chakra inputs.',
  },
];

export function ReportTemplateStudioView({
  currentUser,
  onTemplateSaved,
}: ReportTemplateStudioViewProps) {
  const [brandConfig, setBrandConfig] = useState<ReportBrandConfig>(() => loadCachedReportBrand());
  const [activeTab, setActiveTab] = useState<EditorTab>('visual');
  const [activeVisualPageId, setActiveVisualPageId] = useState<string>('report-page-01');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const visualCanvasRef = useRef<HTMLDivElement | null>(null);

  const tpl = resolveReportTemplateConfig(brandConfig);
  const visualOverrides: ReportVisualOverrides = tpl.visualOverrides || {};

  const templateOutlineAll = getEkasaReportOutline(true, false, undefined, false, {
    templateConfig: tpl,
    chakraProvided: false,
    hasChakraScreenshot: false,
    visualOverrides,
    includeHidden: true,
  });

  const handleJumpVisualPage = (anchorId: string) => {
    setActiveVisualPageId(anchorId);
    const container = visualCanvasRef.current;
    const el = container?.querySelector<HTMLElement>(`#${CSS.escape(anchorId)}`);
    if (container && el) {
      const cRect = container.getBoundingClientRect();
      const eRect = el.getBoundingClientRect();
      const targetTop = container.scrollTop + (eRect.top - cRect.top) - 16;
      container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    }
  };

  const handleAddVisualBlock = (type: ReportCanvasElementType, imageDataUrl?: string) => {
    const firstVisible =
      templateOutlineAll.find((p) => !p.hidden)?.anchorId || 'report-page-05';
    const targetPage = activeVisualPageId || firstVisible;
    const newEl = createDefaultCanvasElement(targetPage, type, 18, 22, imageDataUrl);
    updateTemplate('visualOverrides', {
      ...visualOverrides,
      canvasElements: [...(visualOverrides.canvasElements || []), newEl],
    });
    handleJumpVisualPage(targetPage);
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    AssessmentRepository.getReportBrandConfig()
      .then((cfg) => {
        if (!cancelled) {
          setBrandConfig(cfg);
          cacheReportBrand(cfg);
        }
      })
      .catch(() => {
        // Keep cached defaults on network fallback
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateTemplate = <K extends keyof ReportTemplateConfig>(
    key: K,
    value: ReportTemplateConfig[K]
  ) => {
    setFeedback(null);
    setError(null);
    setBrandConfig((prev) => ({
      ...prev,
      templateConfig: {
        ...resolveReportTemplateConfig(prev),
        [key]: value,
      },
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    setError(null);
    try {
      const payload: ReportBrandConfig = {
        ...brandConfig,
        templateConfig: tpl,
      };
      const saved = await AssessmentRepository.saveReportBrandConfig(payload, currentUser);
      setBrandConfig(saved);
      cacheReportBrand(saved);
      onTemplateSaved?.(saved);
      setFeedback('Report template saved. Every final report across the portal now uses this layout.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save report template. Please verify your permissions and try again.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefaults = () => {
    setFeedback(null);
    setError(null);
    setBrandConfig((prev) => ({
      ...DEFAULT_REPORT_BRAND_CONFIG,
      logoDataUrl: prev.logoDataUrl,
      counsellorSignatureDataUrl: prev.counsellorSignatureDataUrl,
      templateConfig: { ...DEFAULT_REPORT_TEMPLATE_CONFIG },
    }));
  };

  const handleUploadImage = async (field: 'logoDataUrl' | 'counsellorSignatureDataUrl', file: File) => {
    try {
      const compressed = await compressImageFile(file, 480, 0.8);
      setBrandConfig((prev) => ({ ...prev, [field]: compressed.dataUrl }));
      setFeedback(null);
      setError(null);
    } catch {
      setError('Could not process that image. Please upload a PNG or JPG under 4 MB.');
    }
  };

  const enabledBlocksCount = PAGE_VISIBILITY_ITEMS.filter((i) => tpl[i.key]).length;

  return (
    <div className="space-y-6 pb-8">
      {/* Header Bar */}
      <div className="ek-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-[#8A1219]" />
            <h1 className="ek-display text-xl font-bold text-[#1E3A5F]">
              EKASA Final Report Template Editor
            </h1>
          </div>
          <p className="text-xs text-slate-600 max-w-2xl">
            Control which blocks, pages, Chakra rules, and standard text appear on every client&apos;s
            final EKASA Global A4 report. Changes sync globally across the portal and client download links.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleResetDefaults}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset EKASA Default</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'Saving Template...' : 'Save Template for All Reports'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 px-4 py-3 text-xs font-medium text-red-900 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Top Studio Mode Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-[var(--ek-border)]">
        <button
          type="button"
          onClick={() => setActiveTab('visual')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'visual'
              ? 'border-[var(--ek-primary)] text-[var(--ek-primary)]'
              : 'border-transparent text-[var(--ek-muted)] hover:text-[var(--ek-charcoal)]'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Full-Report Visual Canvas &amp; Drag-Drop</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('layout')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'layout'
              ? 'border-[var(--ek-primary)] text-[var(--ek-primary)]'
              : 'border-transparent text-[var(--ek-muted)] hover:text-[var(--ek-charcoal)]'
          }`}
        >
          <LayoutTemplate className="w-3.5 h-3.5" />
          <span>Pages, Sections &amp; Chakra Rule</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('copy')}
          className={`px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors flex items-center gap-1.5 ${
            activeTab === 'copy'
              ? 'border-[var(--ek-primary)] text-[var(--ek-primary)]'
              : 'border-transparent text-[var(--ek-muted)] hover:text-[var(--ek-charcoal)]'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Report Text, Branding &amp; Contact</span>
        </button>
      </div>

      {activeTab === 'visual' ? (
        <div className="flex flex-col lg:flex-row gap-4 h-[76vh] min-h-[620px]">
          <ReportVisualEditorSidebar
            pages={templateOutlineAll}
            activePageId={activeVisualPageId}
            overrides={visualOverrides}
            onChangeOverrides={(next) => updateTemplate('visualOverrides', next)}
            onJumpToPage={handleJumpVisualPage}
            onAddElementToActivePage={handleAddVisualBlock}
            onResetAllEdits={() => {
              updateTemplate('visualOverrides', {});
              setFeedback(
                'Reset custom template backgrounds, drag-and-drop blocks, and page order (click Save Template to apply globally).'
              );
            }}
            onNotify={(msg) => setFeedback(msg)}
          />

          <div
            ref={visualCanvasRef}
            className="flex-1 min-h-0 overflow-y-auto overflow-x-auto ek-scroll rounded-xl border border-[var(--ek-border)] bg-neutral-200/70 dark:bg-neutral-900/70 p-4 sm:p-6"
          >
            <EkasaSeedReportBook
              assessment={SAMPLE_TEMPLATE_ASSESSMENT}
              report={SAMPLE_TEMPLATE_REPORT}
              mediaMap={{}}
              includeBrandPages={true}
              showAllTenCareers={true}
              brandConfig={brandConfig}
              visualEditMode={true}
              visualOverrides={visualOverrides}
              onChangeVisualOverrides={(next) => updateTemplate('visualOverrides', next)}
              onVisualNotify={(msg) => setFeedback(msg)}
            />
          </div>
        </div>
      ) : (
      /* Main 2-Column Layout for Structured Toggles & Copy */
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Controls & Editable Copy */}
        <div className="xl:col-span-7 space-y-5">
          {activeTab === 'layout' ? (
            <div className="space-y-5">
              {/* Highlighted Primary Control 1: Date & Place of Assessment */}
              <div className="ek-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#1E3A5F]">
                      Date &amp; Place of Assessment Header &amp; Data
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Controls the &ldquo;Date &amp; Place of Assessment&rdquo; title and its
                      date/city value on the Client Profile sheet (Page 5) and exports. Kept OFF by
                      default so assessment dates and cities are removed from all report sheets.
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={tpl.showAssessmentDatePlace}
                    onClick={() =>
                      updateTemplate('showAssessmentDatePlace', !tpl.showAssessmentDatePlace)
                    }
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                      tpl.showAssessmentDatePlace ? 'bg-[#1E3A5F]' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                        tpl.showAssessmentDatePlace ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-xs">
                  {tpl.showAssessmentDatePlace ? (
                    <>
                      <Eye className="w-3.5 h-3.5 text-[#1E3A5F]" />
                      <span className="font-semibold text-[#1E3A5F]">
                        Currently VISIBLE on Page 5
                      </span>
                    </>
                  ) : (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-emerald-700" />
                      <span className="font-semibold text-emerald-800">
                        Currently REMOVED from all sheets (Recommended)
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Highlighted Primary Control 2: Smart 7 Chakras Auto-Inclusion */}
              <div className="ek-card p-5 space-y-3.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#8A1219]" />
                  <h2 className="text-sm font-bold text-[#1E3A5F]">
                    7 Chakras Assessment Page Rule
                  </h2>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Decide when the 7 Chakras page should be included in a client&apos;s final PDF. In
                  Auto mode, uploading a Genius Insights Chakra screenshot or entering 7-Chakra
                  readings in the Assessment Portal automatically adds the page — and omits it cleanly
                  when no Chakra data is added.
                </p>

                <div className="space-y-2 pt-1">
                  {CHAKRA_MODES.map((opt) => {
                    const selected = tpl.chakraPageMode === opt.mode;
                    return (
                      <label
                        key={opt.mode}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#1E3A5F] bg-[#EEF3F8]/60'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="chakraPageMode"
                          checked={selected}
                          onChange={() => updateTemplate('chakraPageMode', opt.mode)}
                          className="mt-0.5 accent-[#1E3A5F]"
                        />
                        <div className="space-y-0.5">
                          <div className="text-xs font-semibold text-slate-900">{opt.title}</div>
                          <div className="text-[11px] text-slate-600 leading-relaxed">
                            {opt.description}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Section & Page Visibility Switches */}
              <div className="ek-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
                  <div>
                    <h2 className="text-sm font-bold text-[#1E3A5F]">
                      Global Sheet &amp; Block Visibility
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Turn individual pages or profile elements ON or OFF across all client reports.
                    </p>
                  </div>
                  <span className="text-xs font-mono font-semibold text-slate-600 tabular-nums">
                    {enabledBlocksCount}/{PAGE_VISIBILITY_ITEMS.length} ON
                  </span>
                </div>

                <div className="divide-y divide-slate-100">
                  {PAGE_VISIBILITY_ITEMS.map((item) => {
                    const isOn = tpl[item.key];
                    return (
                      <div
                        key={item.key}
                        className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/50"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-900">
                              {item.label}
                            </span>
                            <span className="text-[11px] font-mono text-slate-500">
                              · {item.pagesHint}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">{item.description}</p>
                        </div>

                        <button
                          type="button"
                          role="switch"
                          aria-checked={isOn}
                          onClick={() => updateTemplate(item.key, !isOn)}
                          className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                            isOn ? 'bg-[#1E3A5F]' : 'bg-slate-300'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                              isOn ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Brand Identity & Logos */}
              <div className="ek-card p-5 space-y-4">
                <h2 className="text-sm font-bold text-[#1E3A5F]">Brand Identity &amp; Assets</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Company Name
                    </label>
                    <input
                      type="text"
                      value={brandConfig.companyName}
                      onChange={(e) =>
                        setBrandConfig((p) => ({ ...p, companyName: e.target.value }))
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Welcome Logo Tagline
                    </label>
                    <input
                      type="text"
                      value={brandConfig.tagline}
                      onChange={(e) => setBrandConfig((p) => ({ ...p, tagline: e.target.value }))}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="text-xs font-semibold text-slate-800">
                      Page 2 Header Logo (Optional Override)
                    </div>
                    {brandConfig.logoDataUrl ? (
                      <div className="flex items-center justify-between gap-2 bg-white p-2 rounded border border-slate-200">
                        <img
                          src={brandConfig.logoDataUrl}
                          alt="Custom Header Logo"
                          className="h-10 w-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBrandConfig((p) => ({ ...p, logoDataUrl: undefined }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-red-700 hover:underline"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Use Default</span>
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        Using official Arch Point Wellness vector logo.
                      </p>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md cursor-pointer hover:bg-slate-100">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Custom Logo</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImage('logoDataUrl', f);
                        }}
                      />
                    </label>
                  </div>

                  <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                    <div className="text-xs font-semibold text-slate-800">
                      Counsellor Signature (Optional)
                    </div>
                    {brandConfig.counsellorSignatureDataUrl ? (
                      <div className="flex items-center justify-between gap-2 bg-white p-2 rounded border border-slate-200">
                        <img
                          src={brandConfig.counsellorSignatureDataUrl}
                          alt="Counsellor Signature"
                          className="h-10 w-auto object-contain"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setBrandConfig((p) => ({
                              ...p,
                              counsellorSignatureDataUrl: undefined,
                            }))
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-red-700 hover:underline"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Remove</span>
                        </button>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        No signature image uploaded yet.
                      </p>
                    )}
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md cursor-pointer hover:bg-slate-100">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Signature</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadImage('counsellorSignatureDataUrl', f);
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Page 5 Profile, Vision & Disclaimer Copy */}
              <div className="ek-card p-5 space-y-4">
                <h2 className="text-sm font-bold text-[#1E3A5F]">
                  Profile Sheet Copy (Page 5)
                </h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Warm Profile Tagline
                  </label>
                  <input
                    type="text"
                    value={tpl.profileTagline}
                    onChange={(e) => updateTemplate('profileTagline', e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Vision Heading
                    </label>
                    <input
                      type="text"
                      value={tpl.visionTitle}
                      onChange={(e) => updateTemplate('visionTitle', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Disclaimer Heading
                    </label>
                    <input
                      type="text"
                      value={tpl.disclaimerTitle}
                      onChange={(e) => updateTemplate('disclaimerTitle', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Vision Statement Body
                  </label>
                  <textarea
                    rows={3}
                    value={tpl.visionBody}
                    onChange={(e) => updateTemplate('visionBody', e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md leading-relaxed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Disclaimer Body
                  </label>
                  <textarea
                    rows={2}
                    value={tpl.disclaimerBody}
                    onChange={(e) => updateTemplate('disclaimerBody', e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md leading-relaxed"
                  />
                </div>
              </div>

              {/* Welcome & Congratulations Copy (Pages 2-3) */}
              <div className="ek-card p-5 space-y-4">
                <h2 className="text-sm font-bold text-[#1E3A5F]">
                  Welcome &amp; Congratulations Copy (Pages 2–3)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Page 2 Welcome Heading
                    </label>
                    <input
                      type="text"
                      value={tpl.welcomeHeading}
                      onChange={(e) => updateTemplate('welcomeHeading', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Page 2 EKASA Subtitle
                    </label>
                    <input
                      type="text"
                      value={tpl.welcomeSubtitle}
                      onChange={(e) => updateTemplate('welcomeSubtitle', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Page 2 Introduction Paragraph
                  </label>
                  <textarea
                    rows={3}
                    value={tpl.welcomeIntro}
                    onChange={(e) => updateTemplate('welcomeIntro', e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md leading-relaxed"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Page 3 Top Subtitle
                    </label>
                    <input
                      type="text"
                      value={tpl.congratsSubtitle}
                      onChange={(e) => updateTemplate('congratsSubtitle', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Page 3 Inspiring Quote
                    </label>
                    <input
                      type="text"
                      value={tpl.congratsQuote}
                      onChange={(e) => updateTemplate('congratsQuote', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Page 3 Congratulations Message
                  </label>
                  <textarea
                    rows={2}
                    value={tpl.congratsLead}
                    onChange={(e) => updateTemplate('congratsLead', e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md leading-relaxed"
                  />
                </div>
              </div>

              {/* Gratitude & Back Cover Contact Details */}
              <div className="ek-card p-5 space-y-4">
                <h2 className="text-sm font-bold text-[#1E3A5F]">
                  Closing Gratitude &amp; Back Cover Contact Details
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Gratitude Box Heading
                    </label>
                    <input
                      type="text"
                      value={tpl.gratitudeTitle}
                      onChange={(e) => updateTemplate('gratitudeTitle', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Closing Tagline (Hindi / Regional)
                    </label>
                    <input
                      type="text"
                      value={tpl.closingHindiLine}
                      onChange={(e) => updateTemplate('closingHindiLine', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Gratitude Message Body
                  </label>
                  <textarea
                    rows={2}
                    value={tpl.gratitudeBody}
                    onChange={(e) => updateTemplate('gratitudeBody', e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md leading-relaxed"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Back Cover Office Address
                  </label>
                  <input
                    type="text"
                    value={tpl.backCoverAddress}
                    onChange={(e) => updateTemplate('backCoverAddress', e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Website
                    </label>
                    <input
                      type="text"
                      value={tpl.backCoverWebsite}
                      onChange={(e) => updateTemplate('backCoverWebsite', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Contact Email
                    </label>
                    <input
                      type="text"
                      value={tpl.backCoverEmail}
                      onChange={(e) => updateTemplate('backCoverEmail', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number
                    </label>
                    <input
                      type="text"
                      value={tpl.backCoverPhone}
                      onChange={(e) => updateTemplate('backCoverPhone', e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right: Sticky Live Visual Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-4 space-y-4">
          {/* Live Page 5 Mini-Sheet Preview */}
          <div className="ek-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="text-xs font-bold text-[#1E3A5F]">
                Live Sheet Preview — Client Profile (Page 5)
              </div>
              <span className="text-[11px] font-mono text-slate-500">
                {tpl.showAssessmentDatePlace ? 'Date/Place: ON' : 'Date/Place: REMOVED'}
              </span>
            </div>

            <div className="p-4 bg-slate-100/70">
              <div
                className="mx-auto max-w-[380px] rounded border border-[#D8B665] px-5 py-6 shadow-sm flex flex-col justify-between min-h-[470px]"
                style={{ backgroundColor: '#FDF8EE', color: '#221C1B', fontFamily: 'Georgia, serif' }}
              >
                <div>
                  {tpl.showAssessmentDatePlace && (
                    <div className="text-center mb-4">
                      <div className="text-[14px] font-semibold" style={{ color: '#8A1219' }}>
                        Date &amp; Place of Assessment
                      </div>
                      <div className="text-[10.5px] text-[#221C1B] mt-0.5">
                        24 December 2026 - Jaipur
                      </div>
                    </div>
                  )}

                  <div
                    className={`grid grid-cols-12 items-center gap-2 ${
                      tpl.showAssessmentDatePlace ? 'mt-2' : 'mt-4'
                    }`}
                  >
                    <div className="col-span-4 flex justify-center">
                      <div className="w-[78px] h-[78px] rounded-full border-2 border-[#C9A24B] bg-[#F7EED8] flex items-center justify-center text-[10px] font-sans font-semibold text-[#8A1219]">
                        Bird Emblem
                      </div>
                    </div>
                    <div className="col-span-4 text-center space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wide text-[#141110]">
                        ARJUN AGARWAL
                      </div>
                      {tpl.showClientDobAndBirthPlace && (
                        <div className="text-[9.5px] text-[#2B2422] leading-snug">
                          <div>DOB: 6 March 1996</div>
                          <div>Birth Place : Shahjahanpur</div>
                        </div>
                      )}
                    </div>
                    <div className="col-span-4 flex justify-center">
                      <div className="w-[78px] h-[78px] rounded-full border-2 border-[#C9A24B] bg-slate-200/80 flex items-center justify-center text-[10px] font-sans text-slate-600">
                        Portrait
                      </div>
                    </div>
                  </div>

                  {tpl.showProfileTagline && tpl.profileTagline.trim().length > 0 && (
                    <div className="text-center text-[12.5px] text-[#1D1816] mt-5">
                      {tpl.profileTagline}
                    </div>
                  )}
                </div>

                <div className="space-y-2.5 mt-4">
                  {(tpl.showVisionBlock || tpl.showDisclaimerBlock) && (
                    <div className="flex items-center gap-2 px-3">
                      <div className="flex-1 h-px bg-[#2C2422]/60" />
                      <span className="text-[8px]">★ ★ ★</span>
                      <div className="flex-1 h-px bg-[#2C2422]/60" />
                    </div>
                  )}

                  {tpl.showVisionBlock && (
                    <div className="text-center px-2">
                      <div className="text-[13px]" style={{ color: '#8A1219' }}>
                        {tpl.visionTitle}
                      </div>
                      <p className="mt-1 text-[9px] font-semibold leading-relaxed text-[#1D1816] line-clamp-4">
                        {tpl.visionBody}
                      </p>
                    </div>
                  )}

                  {tpl.showVisionBlock && tpl.showDisclaimerBlock && (
                    <div className="flex items-center gap-2 px-3">
                      <div className="flex-1 h-px bg-[#2C2422]/60" />
                      <span className="text-[8px]">★ ★ ★</span>
                      <div className="flex-1 h-px bg-[#2C2422]/60" />
                    </div>
                  )}

                  {tpl.showDisclaimerBlock && (
                    <div className="text-center px-3">
                      <div className="text-[13px]" style={{ color: '#8A1219' }}>
                        {tpl.disclaimerTitle}
                      </div>
                      <p className="mt-1 text-[9px] font-semibold leading-relaxed text-[#1D1816] line-clamp-3">
                        {tpl.disclaimerBody}
                      </p>
                    </div>
                  )}

                  {tpl.showPageNumbers && (
                    <div className="text-center text-[9px] text-[#2C2422] pt-1 font-serif">
                      5
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Live Chakra Inclusion Behavior Summary */}
          <div className="ek-card p-4 space-y-2.5">
            <div className="text-xs font-bold text-[#1E3A5F]">
              How the 7 Chakras Page Will Behave
            </div>
            <div className="space-y-1.5 text-xs text-slate-700">
              <div className="flex items-start justify-between gap-3 py-1 border-b border-slate-100">
                <span>Client has Chakra screenshot + 7-Chakra readings</span>
                <span
                  className={`font-semibold shrink-0 ${
                    tpl.chakraPageMode === 'always_off' ? 'text-slate-500' : 'text-emerald-700'
                  }`}
                >
                  {tpl.chakraPageMode === 'always_off' ? 'Hidden' : 'Included (Scan + Details)'}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3 py-1 border-b border-slate-100">
                <span>Client has Chakra screenshot only</span>
                <span
                  className={`font-semibold shrink-0 ${
                    tpl.chakraPageMode === 'always_off' ? 'text-slate-500' : 'text-emerald-700'
                  }`}
                >
                  {tpl.chakraPageMode === 'always_off' ? 'Hidden' : 'Included (Full Scan)'}
                </span>
              </div>
              <div className="flex items-start justify-between gap-3 py-1">
                <span>Client has no Chakra input</span>
                <span
                  className={`font-semibold shrink-0 ${
                    tpl.chakraPageMode === 'always_on' ? 'text-amber-700' : 'text-slate-600'
                  }`}
                >
                  {tpl.chakraPageMode === 'always_on' ? 'Included' : 'Omitted (Not Added)'}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
}
