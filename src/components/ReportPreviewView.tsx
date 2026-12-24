import { useEffect, useRef, useState } from 'react';
import {
  Printer,
  Download,
  Copy,
  Check,
  ArrowLeft,
  Mail,
  FileCode2,
  CheckCircle2,
  MessageCircle,
  Share2,
  BookOpen,
  Palette,
  History,
  Trash2,
  RotateCcw,
  Save,
  X,
  Upload,
  Globe,
  SlidersHorizontal,
  ClipboardCheck,
  LayoutTemplate,
  Pencil,
  Layers,
} from 'lucide-react';
import {
  DEFAULT_REPORT_BRAND_CONFIG,
  mergeVisualOverrides,
  resolveReportTemplateConfig,
  type AssessmentMediaId,
  type AssessmentMediaRecord,
  type ClientAssessment,
  type DeliveryStatus,
  type LockedReportDocument,
  type ReportBrandConfig,
  type ReportCanvasElementType,
  type ReportVersionRecord,
  type ReportVisualOverrides,
  type TeamMember,
} from '../types/ekasa';
import { ReportExporter } from '../services/ReportExporter';
import { ApiClient } from '../services/ApiClient';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { cacheReportBrand, loadCachedReportBrand } from '../services/ReportBrandStore';
import { compressImageFile } from '../utils/imageCompression';
import {
  buildClientStatusUrl,
  buildReportReadyWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/clientMessaging';
import { EkasaSeedReportBook, getEkasaReportOutline } from './EkasaSeedReportBook';
import { ReportChecklistPanel } from './ReportChecklistPanel';
import { computeChecklistProgress } from '../data/ekasaSopAndChecklist';
import {
  createDefaultCanvasElement,
  ReportVisualEditorSidebar,
} from './ReportVisualEditorLayer';

interface ReportPreviewViewProps {
  assessment: ClientAssessment;
  report: LockedReportDocument | null;
  currentUser: TeamMember;
  onBackToWorkbench: () => void;
  onUpdateDeliveryStatus: (status: DeliveryStatus, clientEmail: string) => Promise<void>;
  onReportRestored?: () => Promise<void>;
  onOpenTemplateEditor?: () => void;
}

export function ReportPreviewView({
  assessment,
  report,
  currentUser,
  onBackToWorkbench,
  onUpdateDeliveryStatus,
  onReportRestored,
  onOpenTemplateEditor,
}: ReportPreviewViewProps) {
  const [copied, setCopied] = useState(false);
  const [copiedTracker, setCopiedTracker] = useState(false);
  const [emailInput, setEmailInput] = useState(assessment.clientEmail || '');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [deliveryFeedback, setDeliveryFeedback] = useState<string | null>(null);
  const [deliveryError, setDeliveryError] = useState<string | null>(null);
  const [includeBrandPages, setIncludeBrandPages] = useState(
    report?.coreData.reportLayout?.includeBrandPages ?? true
  );
  const [showAllTenCareers, setShowAllTenCareers] = useState(
    report?.coreData.reportLayout?.showAllTenCareers ?? true
  );
  const [showSkillLedger, setShowSkillLedger] = useState(true);
  const [composerOpen, setComposerOpen] = useState(false);
  const [guidanceDraft, setGuidanceDraft] = useState(
    assessment.counsellingNotes || assessment.reportNotes || ''
  );
  const [savingGuidance, setSavingGuidance] = useState(false);
  const [mediaMap, setMediaMap] = useState<Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>>({});
  const [loadingMedia, setLoadingMedia] = useState(false);

  // Brand Studio & Sign-off state
  const [brandConfig, setBrandConfig] = useState<ReportBrandConfig>(() => loadCachedReportBrand());
  const [brandStudioOpen, setBrandStudioOpen] = useState(false);
  const [savingBrand, setSavingBrand] = useState(false);

  // Report Version History & QA Checklist state
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [checklistOpen, setChecklistOpen] = useState(false);
  const [localChecklist, setLocalChecklist] = useState(assessment.reportChecklist);
  const [versions, setVersions] = useState<ReportVersionRecord[]>([]);
  const [busyVersion, setBusyVersion] = useState<string | null>(null);

  // Verified Client PDF Download toggle
  const [clientPdfEnabled, setClientPdfEnabled] = useState(false);
  const [togglingClientPdf, setTogglingClientPdf] = useState(false);
  const [activePageId, setActivePageId] = useState<string>('');

  // Optional Full-Report Visual Edit Mode (OFF by default — activated only if edits are required)
  const [visualEditMode, setVisualEditMode] = useState(false);
  const [visualDraft, setVisualDraft] = useState<ReportVisualOverrides>(
    () => report?.coreData.visualOverrides || {}
  );
  const [visualDirty, setVisualDirty] = useState(false);
  const [savingVisual, setSavingVisual] = useState(false);

  const bookContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVisualDraft(report?.coreData.visualOverrides || {});
    setVisualDirty(false);
  }, [assessment.id, report?.integrityHash, report?.coreData.visualOverrides]);

  useEffect(() => {
    setLocalChecklist(assessment.reportChecklist);
  }, [assessment.id, assessment.reportChecklist]);

  const checklistProgress = computeChecklistProgress(localChecklist, {
    assessment,
    mediaMap,
    lockedReport: report,
  });

  useEffect(() => {
    setEmailInput(assessment.clientEmail || '');
    setGuidanceDraft(assessment.counsellingNotes || assessment.reportNotes || '');
    if (bookContainerRef.current) {
      bookContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [assessment.clientEmail, assessment.counsellingNotes, assessment.reportNotes, assessment.id]);

  useEffect(() => {
    if (report?.coreData.reportLayout) {
      setIncludeBrandPages(report.coreData.reportLayout.includeBrandPages ?? true);
      setShowAllTenCareers(report.coreData.reportLayout.showAllTenCareers ?? true);
    }
  }, [report?.integrityHash, report?.coreData.reportLayout]);

  // Load shared Brand Studio config from Firestore
  useEffect(() => {
    let active = true;
    AssessmentRepository.getReportBrandConfig()
      .then((cfg) => {
        if (active) {
          setBrandConfig(cfg);
          cacheReportBrand(cfg);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Load client media, versions, and client PDF download flag
  useEffect(() => {
    let active = true;
    setLoadingMedia(true);
    Promise.all([
      AssessmentRepository.getAssessmentMedia(assessment.id).catch(() => ({})),
      AssessmentRepository.listReportVersions(assessment.id).catch(() => []),
      assessment.statusToken
        ? AssessmentRepository.getClientStatusLink(assessment.statusToken).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([records, vers, link]) => {
        if (!active) return;
        setMediaMap(records);
        setVersions(vers);
        setClientPdfEnabled(Boolean(link?.clientDownloadEnabled));
      })
      .finally(() => {
        if (active) setLoadingMedia(false);
      });
    return () => {
      active = false;
    };
  }, [assessment.id, assessment.statusToken]);

  const handleSaveBrandStudio = async () => {
    setSavingBrand(true);
    setDeliveryError(null);
    try {
      const saved = await AssessmentRepository.saveReportBrandConfig(brandConfig, currentUser);
      setBrandConfig(saved);
      cacheReportBrand(saved);
      setDeliveryFeedback('Brand Studio logo, pages, and counsellor sign-off saved for all reports.');
      setBrandStudioOpen(false);
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to save Brand Studio settings.');
    } finally {
      setSavingBrand(false);
    }
  };

  const handleUploadBrandAsset = async (
    field: 'logoDataUrl' | 'counsellorSignatureDataUrl',
    file: File
  ) => {
    try {
      const compressed = await compressImageFile(file, 540, 0.82);
      setBrandConfig((prev) => ({ ...prev, [field]: compressed.dataUrl }));
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleRestoreVersion = async (ver: ReportVersionRecord) => {
    setBusyVersion(ver.versionId);
    setDeliveryError(null);
    try {
      await AssessmentRepository.restoreReportVersion(assessment.id, ver, currentUser);
      if (onReportRestored) await onReportRestored();
      setDeliveryFeedback(`Restored report to v${ver.versionNumber} (${ver.label}).`);
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to restore version.');
    } finally {
      setBusyVersion(null);
    }
  };

  const handleDeleteVersion = async (versionId: string) => {
    setBusyVersion(`del_${versionId}`);
    setDeliveryError(null);
    try {
      await AssessmentRepository.deleteReportVersion(assessment.id, versionId);
      setVersions((prev) => prev.filter((v) => v.versionId !== versionId));
      setDeliveryFeedback('Deleted old report version snapshot.');
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to delete version.');
    } finally {
      setBusyVersion(null);
    }
  };

  const handleToggleClientPdf = async () => {
    if (!report) return;
    setTogglingClientPdf(true);
    setDeliveryError(null);
    try {
      const nextState = !clientPdfEnabled;
      const token = await AssessmentRepository.publishClientFinalReport(
        assessment,
        report,
        mediaMap,
        nextState,
        currentUser
      );
      setClientPdfEnabled(nextState);
      if (nextState) {
        const url = buildClientStatusUrl(token);
        await navigator.clipboard.writeText(url).catch(() => {});
        setDeliveryFeedback(
          'Client PDF Download ENABLED and tracking link copied! Verified client can now view & download their A4 PDF.'
        );
      } else {
        setDeliveryFeedback('Client PDF Download disabled on the tracking link.');
      }
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to update client PDF access.');
    } finally {
      setTogglingClientPdf(false);
    }
  };

  const handleSaveGuidanceNotes = async () => {
    setSavingGuidance(true);
    setDeliveryError(null);
    setDeliveryFeedback(null);
    try {
      await AssessmentRepository.saveCounsellingSessionAndNotes(
        assessment.id,
        {
          counsellingNotes: guidanceDraft,
          reportNotes: guidanceDraft,
        },
        currentUser,
        'Updated personalized counsellor guidance from Final Report Viewer'
      );
      if (onReportRestored) await onReportRestored();
      setDeliveryFeedback('Saved personalized guidance directly onto the final report.');
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to save guidance notes.');
    } finally {
      setSavingGuidance(false);
    }
  };

  const handleQuickUploadMedia = async (mediaId: 'face' | 'handwriting', file: File) => {
    setDeliveryError(null);
    try {
      const compressed = await compressImageFile(file, 900, 0.82);
      await AssessmentRepository.saveAssessmentMediaItem(assessment.id, {
        mediaId,
        fileName: file.name,
        mimeType: compressed.mimeType,
        dataUrl: compressed.dataUrl,
      });
      setMediaMap((prev) => ({
        ...prev,
        [mediaId]: {
          mediaId,
          fileName: file.name,
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
        },
      }));
      setDeliveryFeedback(
        mediaId === 'face'
          ? 'Updated client portrait photo directly on the report.'
          : 'Updated handwriting sample image directly on the report.'
      );
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to save uploaded image.');
    }
  };

  const handleVisualDraftChange = (next: ReportVisualOverrides) => {
    setVisualDraft(next);
    setVisualDirty(true);
  };

  const handleSaveVisualEdits = async () => {
    if (!report) return;
    setSavingVisual(true);
    setDeliveryError(null);
    setDeliveryFeedback(null);
    try {
      await AssessmentRepository.saveReportVisualEdits(
        assessment.id,
        report,
        visualDraft,
        currentUser
      );
      setVisualDirty(false);
      if (onReportRestored) await onReportRestored();
      setDeliveryFeedback(
        'Saved all inline content, image swaps, backgrounds, and drag-and-drop edits to this final report.'
      );
    } catch (err) {
      setDeliveryError(
        err instanceof Error ? err.message : 'Unable to save visual report edits.'
      );
    } finally {
      setSavingVisual(false);
    }
  };

  const handleApplyVisualToGlobalTemplate = async () => {
    setSavingVisual(true);
    setDeliveryError(null);
    setDeliveryFeedback(null);
    try {
      const currentTpl = resolveReportTemplateConfig(brandConfig);
      const nextGlobalVisual: ReportVisualOverrides = {
        pageBackgrounds: visualDraft.pageBackgrounds ?? currentTpl.visualOverrides?.pageBackgrounds,
        hideDefaultCorners:
          visualDraft.hideDefaultCorners ?? currentTpl.visualOverrides?.hideDefaultCorners,
        pageOrder: visualDraft.pageOrder ?? currentTpl.visualOverrides?.pageOrder,
        hiddenPageIds: visualDraft.hiddenPageIds ?? currentTpl.visualOverrides?.hiddenPageIds,
        canvasElements: visualDraft.canvasElements ?? currentTpl.visualOverrides?.canvasElements,
      };
      const payload: ReportBrandConfig = {
        ...brandConfig,
        templateConfig: {
          ...currentTpl,
          visualOverrides: nextGlobalVisual,
        },
      };
      const saved = await AssessmentRepository.saveReportBrandConfig(payload, currentUser);
      setBrandConfig(saved);
      cacheReportBrand(saved);
      setDeliveryFeedback(
        'Applied custom template backgrounds, drag-and-drop blocks, and page order globally for all reports.'
      );
    } catch (err) {
      setDeliveryError(
        err instanceof Error ? err.message : 'Unable to update global report template.'
      );
    } finally {
      setSavingVisual(false);
    }
  };

  if (!report) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
        <h2 className="text-lg font-semibold text-slate-900">Final Report Not Built Yet</h2>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          Confirm all four core skill models (Face, Palm, Handwriting, Horoscope) in the Assessment
          Workbench and click &quot;Build Final Report&quot; to generate the complete EKASA SEED
          report.
        </p>
        <button
          type="button"
          onClick={onBackToWorkbench}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Assessment Workbench</span>
        </button>
      </div>
    );
  }

  const handleCopyJson = async () => {
    const bundle = ReportExporter.buildCanvaMarkdownBundle(assessment, report);
    await navigator.clipboard.writeText(bundle);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadJson = () => {
    ReportExporter.downloadMarkdownReport(assessment, report);
  };

  const handleDownloadHtml = () => {
    const rendered = bookContainerRef.current?.innerHTML;
    if (rendered && typeof window !== 'undefined') {
      ReportExporter.downloadRenderedBookHtml(assessment, rendered, window.location.origin);
    } else {
      ReportExporter.downloadHtmlReport(assessment, report);
    }
  };

  const hasCustomSkills = (report?.coreData.skillModelOutputs || []).some((m) => m.isCustom);
  const hasChakraDetails = Boolean(
    report?.coreData.chakraProvided &&
      report?.coreData.chakraCenters &&
      report.coreData.chakraCenters.length === 7
  );
  const hasChakraScreenshot = Boolean(
    mediaMap.genius_insights?.dataUrl?.startsWith('data:image/')
  );
  const resolvedTpl = resolveReportTemplateConfig(brandConfig);
  const mergedVisualOverrides = mergeVisualOverrides(
    resolvedTpl.visualOverrides,
    visualEditMode ? visualDraft : report?.coreData.visualOverrides
  );
  const reportOutline = getEkasaReportOutline(
    includeBrandPages,
    Boolean(report?.coreData.paeiProfile),
    report?.coreData.reportLayout,
    hasCustomSkills,
    {
      templateConfig: resolvedTpl,
      chakraProvided: hasChakraDetails,
      hasChakraScreenshot,
      visualOverrides: mergedVisualOverrides,
    }
  );
  const sidebarOutline = getEkasaReportOutline(
    includeBrandPages,
    Boolean(report?.coreData.paeiProfile),
    report?.coreData.reportLayout,
    hasCustomSkills,
    {
      templateConfig: resolvedTpl,
      chakraProvided: hasChakraDetails,
      hasChakraScreenshot,
      visualOverrides: mergedVisualOverrides,
      includeHidden: true,
    }
  );

  const handleAddCanvasElementToActivePage = (
    type: ReportCanvasElementType,
    imageDataUrl?: string
  ) => {
    const targetPage =
      activePageId || reportOutline[0]?.anchorId || 'report-page-05';
    const newEl = createDefaultCanvasElement(targetPage, type, 18, 22, imageDataUrl);
    handleVisualDraftChange({
      ...mergedVisualOverrides,
      canvasElements: [...(mergedVisualOverrides.canvasElements || []), newEl],
    });
    handleJumpToPage(targetPage);
  };

  const handleJumpToPage = (anchorId: string) => {
    setActivePageId(anchorId);
    const container = bookContainerRef.current;
    const el = document.getElementById(anchorId);
    if (container && el) {
      const containerRect = container.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const targetTop = container.scrollTop + (elRect.top - containerRect.top) - 16;
      container.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' });
    } else if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleReportScroll = () => {
    const container = bookContainerRef.current;
    if (!container) return;
    const containerTop = container.getBoundingClientRect().top;
    let closestId = reportOutline[0]?.anchorId || '';
    let closestDist = Infinity;
    for (const item of reportOutline) {
      const el = document.getElementById(item.anchorId);
      if (!el) continue;
      const dist = Math.abs(el.getBoundingClientRect().top - containerTop - 24);
      if (dist < closestDist) {
        closestDist = dist;
        closestId = item.anchorId;
      }
    }
    if (closestId && closestId !== activePageId) {
      setActivePageId(closestId);
    }
  };

  const handleEmailReport = async () => {
    const recipient = emailInput.trim();
    if (!recipient) {
      setDeliveryError('Please enter a valid client email address.');
      return;
    }
    setSendingEmail(true);
    setDeliveryError(null);
    setDeliveryFeedback(null);
    try {
      const htmlContent = ReportExporter.buildStandaloneHtml(assessment, report);
      const markdownContent = ReportExporter.buildMarkdownReport(assessment, report);
      const result = await ApiClient.sendReportEmail({
        toEmail: recipient,
        clientName: assessment.clientName,
        clientCode: assessment.clientCode,
        htmlContent,
        markdownContent,
      });
      await onUpdateDeliveryStatus('emailed', recipient);
      setDeliveryFeedback(result.message || `Final report emailed to ${recipient}.`);
    } catch (err) {
      setDeliveryError(err instanceof Error ? err.message : 'Unable to send report email.');
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCopyTrackerLink = async () => {
    try {
      const token = await AssessmentRepository.ensureAndSyncClientStatusLink(assessment);
      const url = buildClientStatusUrl(token);
      await navigator.clipboard.writeText(url);
      setCopiedTracker(true);
      setTimeout(() => setCopiedTracker(false), 2000);
    } catch {
      setDeliveryError('Unable to generate client status tracker link.');
    }
  };

  const whatsappReadyHref = buildWhatsAppUrl(
    assessment.clientPhone,
    buildReportReadyWhatsAppMessage(assessment)
  );

  return (
    <div className="ekasa-report-shell h-full min-h-0 flex flex-col gap-3">
      {/* Pinned Top Action & Delivery Bar (Never Scrolls Away) */}
      <div className="no-print bg-white border border-slate-200 rounded-lg p-3.5 space-y-2.5 shrink-0 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToWorkbench}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] border border-slate-200 rounded-md hover:bg-slate-200/70 shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Edit / Add Version in Assessment Portal</span>
            </button>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                EKASA SEED Final Report — {assessment.clientName}
              </h1>
              <p className="text-[11px] text-slate-500 font-mono truncate">
                {assessment.clientCode} · {report.coreData.birdCombinationLabel} · Hash{' '}
                {report.integrityHash.slice(0, 12)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setVisualEditMode((prev) => {
                  const next = !prev;
                  if (next) {
                    setVisualDraft(
                      mergeVisualOverrides(
                        resolvedTpl.visualOverrides,
                        report?.coreData.visualOverrides
                      )
                    );
                    setComposerOpen(false);
                    setVersionsOpen(false);
                    setChecklistOpen(false);
                  }
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                visualEditMode
                  ? 'bg-[#111113] text-white border-[#111113] shadow-sm'
                  : 'bg-white text-[#111113] border-slate-300 hover:bg-slate-50'
              }`}
              title="Optional: Edit any text, swap any image, upload full-page template backgrounds, or drag-and-drop elements"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>{visualEditMode ? 'Exit Visual Edit' : 'Visual Edit Mode'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setComposerOpen((v) => !v);
                setVersionsOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
                composerOpen
                  ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                  : 'bg-white text-[#1E3A5F] border-slate-300 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Refine Report</span>
            </button>

            {onOpenTemplateEditor ? (
              <button
                type="button"
                onClick={onOpenTemplateEditor}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] border border-slate-200 rounded-md hover:bg-slate-200/70"
              >
                <LayoutTemplate className="w-3.5 h-3.5" />
                <span>Edit Report Template</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setBrandStudioOpen(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] border border-slate-200 rounded-md hover:bg-slate-200/70"
              >
                <Palette className="w-3.5 h-3.5" />
                <span>Brand Studio</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setChecklistOpen((v) => !v);
                setComposerOpen(false);
                setVersionsOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border tabular-nums ${
                checklistOpen
                  ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                  : checklistProgress.readyForRelease
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100/70'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span>
                QA Checklist ({checklistProgress.checkedCount}/{checklistProgress.total})
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setVersionsOpen((v) => !v);
                setComposerOpen(false);
                setChecklistOpen(false);
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
                versionsOpen
                  ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Versions ({versions.length})</span>
            </button>

            <button
              type="button"
              disabled={togglingClientPdf}
              onClick={() => void handleToggleClientPdf()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border ${
                clientPdfEnabled
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
              title="Allow verified client to view & download A4 PDF from their tracking link"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{clientPdfEnabled ? 'Client PDF: ON' : 'Enable Client PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save A4 PDF</span>
            </button>
          </div>
        </div>

        {/* Report Layout Toggles + Media Quick Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2.5 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIncludeBrandPages((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
                includeBrandPages
                  ? 'bg-[var(--ek-gold-soft)] text-[var(--ek-gold-ink)] border-[var(--ek-gold-border)]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>
                {includeBrandPages
                  ? `Cover & Welcome Included (${reportOutline.length} A4 Pages)`
                  : `Analysis Pages Only (${reportOutline.length} A4 Pages)`}
              </span>
            </button>

            <span className="text-[11px] text-slate-500">
              Portrait: <strong className={mediaMap.face ? 'text-emerald-700' : 'text-amber-700'}>{mediaMap.face ? 'Attached' : 'Missing'}</strong>
              {' · '}Handwriting: <strong className={mediaMap.handwriting ? 'text-emerald-700' : 'text-amber-700'}>{mediaMap.handwriting ? 'Attached' : 'Missing'}</strong>
              {' · '}Upload images &amp; build new versions in Assessment Portal
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadHtml}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>HTML</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyJson()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'JSON'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Bundle</span>
            </button>
          </div>
        </div>

        {/* Direct Email & WhatsApp Delivery Row */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <Mail className="w-4 h-4 text-[#1E3A5F] shrink-0" />
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="client@email.com"
              className="flex-1 min-w-[210px] max-w-sm px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
            />
            <button
              type="button"
              disabled={sendingEmail}
              onClick={() => void handleEmailReport()}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{sendingEmail ? 'Sending...' : 'Email Report'}</span>
            </button>
            <a
              href={whatsappReadyHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
            <button
              type="button"
              onClick={() => void handleCopyTrackerLink()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50"
            >
              {copiedTracker ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5" />}
              <span>{copiedTracker ? 'Copied Link' : 'Client Tracker'}</span>
            </button>
          </div>
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            {assessment.deliveryStatus === 'emailed' || assessment.deliveryStatus === 'counselled' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            ) : null}
            <span className="capitalize">
              Delivery: {(assessment.deliveryStatus || 'not_sent').replace('_', ' ')}
            </span>
          </div>
        </div>

        {/* Collapsible Per-Report QA Checklist Drawer */}
        {checklistOpen && (
          <div className="pt-3 border-t border-slate-200 max-h-[48vh] overflow-y-auto ek-scroll">
            <ReportChecklistPanel
              assessment={{ ...assessment, reportChecklist: localChecklist }}
              mediaMap={mediaMap}
              lockedReport={report}
              currentUser={currentUser}
              defaultExpanded={true}
              compactHeader={true}
              onChecklistSaved={(updated) => {
                setLocalChecklist(updated);
                if (onReportRestored) {
                  void onReportRestored();
                }
              }}
            />
          </div>
        )}

        {/* Collapsible Final Report Refinement & Composer Panel */}
        {composerOpen && (
          <div className="pt-3 border-t border-slate-200 space-y-3 bg-slate-50/70 -mx-3.5 px-3.5 pb-3 max-h-[34vh] overflow-y-auto ek-scroll">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#1F1F1F]">
                  Final Report Refinement &amp; Print Readiness
                </div>
                <div className="text-[11px] text-[#5F6368] mt-0.5">
                  Portrait: <strong className={mediaMap.face ? 'text-emerald-700' : 'text-amber-700'}>{mediaMap.face ? 'Attached' : 'Missing'}</strong>
                  {' · '}Handwriting: <strong className={mediaMap.handwriting ? 'text-emerald-700' : 'text-amber-700'}>{mediaMap.handwriting ? 'Attached' : 'Missing'}</strong>
                  {' · '}Signature: <strong className={brandConfig.counsellorSignatureDataUrl ? 'text-emerald-700' : 'text-[#5F6368]'}>{brandConfig.counsellorSignatureDataUrl ? 'Uploaded' : 'Blank Line'}</strong>
                  {' · '}A4 Pages: <strong className="font-mono text-[#1F1F1F]">{reportOutline.length}</strong>
                </div>
              </div>
              <button
                type="button"
                onClick={onBackToWorkbench}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded-md hover:bg-slate-50"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Edit Dynamic Pages &amp; Add Version</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-[#444746]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeBrandPages}
                  onChange={(e) => setIncludeBrandPages(e.target.checked)}
                  className="rounded border-slate-300 text-[#1E3A5F]"
                />
                <span>Cover &amp; Welcome Pages</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showAllTenCareers}
                  onChange={(e) => setShowAllTenCareers(e.target.checked)}
                  className="rounded border-slate-300 text-[#1E3A5F]"
                />
                <span>Include Ranks 6–10 Secondary Careers (Page 05)</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSkillLedger}
                  onChange={(e) => setShowSkillLedger(e.target.checked)}
                  className="rounded border-slate-300 text-[#1E3A5F]"
                />
                <span>Include Verified Skill Model Ledger (Page 06)</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#1F1F1F]">
                Counsellor Personalized Guidance (Prints on Page 09)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <textarea
                  rows={2}
                  maxLength={4000}
                  value={guidanceDraft}
                  onChange={(e) => setGuidanceDraft(e.target.value)}
                  placeholder="Write tailored career, study, or personal recommendations to print directly on Page 09..."
                  className="flex-1 px-3 py-2 text-xs text-[#1F1F1F] bg-white border border-slate-300 rounded-md"
                />
                <button
                  type="button"
                  disabled={savingGuidance}
                  onClick={() => void handleSaveGuidanceNotes()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 self-start whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingGuidance ? 'Saving...' : 'Save Guidance'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Collapsible Version History Panel */}
        {versionsOpen && (
          <div className="pt-3 border-t border-slate-200 space-y-3 max-h-[32vh] overflow-y-auto ek-scroll">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-900">Saved Report Versions</div>
                <p className="text-[11px] text-slate-500">
                  Switch between archived versions here, or build and add a new version in the Assessment Portal.
                </p>
              </div>
              <button
                type="button"
                onClick={onBackToWorkbench}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Build New Version in Assessment Portal</span>
              </button>
            </div>
            {versions.length === 0 ? (
              <p className="text-xs text-slate-500">
                No additional archived versions yet. Open the Assessment Portal to customize pages or add a new version.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {versions.map((v) => (
                  <div
                    key={v.versionId}
                    className="p-2.5 bg-slate-50 border border-slate-200 rounded-md flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        v{v.versionNumber} · {v.label}
                      </div>
                      <div className="text-[10.5px] font-mono text-slate-500 truncate">
                        {v.coreData.birdCombinationLabel} · {v.integrityHash.slice(0, 8)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={busyVersion === v.versionId}
                        onClick={() => void handleRestoreVersion(v)}
                        className="px-2 py-1 text-[11px] font-medium text-[#1E3A5F] bg-white border border-slate-200 rounded hover:bg-slate-100 inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyVersion === `del_${v.versionId}`}
                        onClick={() => void handleDeleteVersion(v.versionId)}
                        className="p-1 text-red-600 bg-white border border-red-200 rounded hover:bg-red-50"
                        title="Delete snapshot"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {deliveryFeedback && (
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800">
            {deliveryFeedback}
          </div>
        )}
        {deliveryError && (
          <div className="p-2.5 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
            {deliveryError}
          </div>
        )}
        {loadingMedia && (
          <div className="text-[11px] text-slate-400">Syncing client portrait &amp; handwriting images...</div>
        )}
        {/* Quick Print-Ready A4 Page Structure Navigator */}
        <div className="pt-2 border-t border-slate-100 flex items-center gap-1.5 overflow-x-auto ek-scroll">
          <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap mr-1">
            A4 Flow ({reportOutline.length}p):
          </span>
          {reportOutline.map((item) => {
            const isCurrent = (activePageId || reportOutline[0]?.anchorId) === item.anchorId;
            return (
              <button
                key={item.anchorId}
                type="button"
                onClick={() => handleJumpToPage(item.anchorId)}
                className={`px-2 py-1 text-[11px] font-medium border rounded whitespace-nowrap shrink-0 transition-colors ${
                  isCurrent
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                    : 'text-[var(--ek-charcoal)] bg-[var(--ek-ivory)] border-[var(--ek-border)] hover:border-[#1E3A5F] hover:text-[var(--ek-primary)]'
                }`}
              >
                <span className={`font-mono text-[10px] mr-1 ${isCurrent ? 'text-white/80' : 'text-[var(--ek-gold-ink)]'}`}>
                  P{item.pageNumber}
                </span>
                {item.shortLabel}
              </button>
            );
          })}
        </div>
        {/* Visual Edit Mode Live Save Bar (Shown ONLY when Visual Edit Mode is active) */}
        {visualEditMode && (
          <div className="pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#111113] text-white font-semibold text-[11px]">
                Visual Edit ON
              </span>
              <span>
                Click any text to edit inline, click or drop onto any image to swap, or drag blocks &amp; pages on the left.
              </span>
              {visualDirty && (
                <span className="text-[11px] font-semibold text-amber-700">
                  (Unsaved changes)
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={savingVisual}
                onClick={() => void handleApplyVisualToGlobalTemplate()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
                title="Apply current template backgrounds, drag-and-drop blocks, and page order globally to all client reports"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Save BG &amp; Order as Global Template</span>
              </button>
              <button
                type="button"
                disabled={savingVisual}
                onClick={() => void handleSaveVisualEdits()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#111113] rounded-md hover:opacity-90 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingVisual ? 'Saving...' : 'Save Edits to Report'}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Independently Scrollable A4 Report Document Canvas (+ Optional Left Drag-and-Drop Sidebar) */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row gap-3 overflow-hidden">
        {visualEditMode && (
          <ReportVisualEditorSidebar
            pages={sidebarOutline}
            activePageId={activePageId || reportOutline[0]?.anchorId || 'report-page-01'}
            overrides={mergedVisualOverrides}
            onChangeOverrides={handleVisualDraftChange}
            onJumpToPage={handleJumpToPage}
            onAddElementToActivePage={handleAddCanvasElementToActivePage}
            onResetAllEdits={() => {
              handleVisualDraftChange({});
              setDeliveryFeedback('Cleared per-report visual overrides (click Save Edits to persist).');
            }}
            onNotify={(msg) => setDeliveryFeedback(msg)}
          />
        )}

        <div
          ref={bookContainerRef}
          onScroll={handleReportScroll}
          className="ekasa-report-book flex-1 min-h-0 overflow-y-auto overflow-x-auto ek-scroll rounded-lg border border-slate-200 bg-slate-200/60 p-4 sm:p-6"
        >
          <EkasaSeedReportBook
            assessment={{
              ...assessment,
              counsellingNotes: guidanceDraft || assessment.counsellingNotes,
            }}
            report={report}
            mediaMap={mediaMap}
            includeBrandPages={includeBrandPages}
            showAllTenCareers={showAllTenCareers}
            showSkillLedger={showSkillLedger}
            brandConfig={brandConfig}
            onQuickUploadMedia={handleQuickUploadMedia}
            visualEditMode={visualEditMode}
            visualOverrides={visualEditMode ? visualDraft : report.coreData.visualOverrides}
            onChangeVisualOverrides={handleVisualDraftChange}
            onVisualNotify={(msg) => setDeliveryFeedback(msg)}
          />
        </div>
      </div>

      {/* Editable Report Brand & Sign-Off Studio Modal */}
      {brandStudioOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h2 className="ek-display text-xl font-bold text-slate-900">
                  EKASA Report Brand &amp; Sign-Off Studio
                </h2>
                <p className="text-xs text-slate-500">
                  Customize logo, cover title, founder message, testimonials, and counsellor signature across all exported PDFs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBrandStudioOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name</label>
                  <input
                    type="text"
                    value={brandConfig.companyName}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, companyName: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Cover Subtitle</label>
                  <input
                    type="text"
                    value={brandConfig.reportSubtitle}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, reportSubtitle: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline</label>
                  <input
                    type="text"
                    value={brandConfig.tagline}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, tagline: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              {/* Logo & Counsellor Signature Uploads */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">Company Logo</span>
                    {brandConfig.logoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setBrandConfig((p) => ({ ...p, logoDataUrl: undefined }))}
                        className="text-[11px] text-red-700 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Remove
                      </button>
                    )}
                  </div>
                  {brandConfig.logoDataUrl ? (
                    <img
                      src={brandConfig.logoDataUrl}
                      alt="Brand logo"
                      className="h-12 object-contain bg-white p-1.5 rounded border border-slate-200"
                    />
                  ) : (
                    <div className="text-xs text-slate-400">Using default EKASA cover emblem</div>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded cursor-pointer hover:bg-slate-100">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Logo Image</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUploadBrandAsset('logoDataUrl', f);
                      }}
                    />
                  </label>
                </div>

                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800">Counsellor Signature</span>
                    {brandConfig.counsellorSignatureDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setBrandConfig((p) => ({ ...p, counsellorSignatureDataUrl: undefined }))
                        }
                        className="text-[11px] text-red-700 hover:underline inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" /> Remove
                      </button>
                    )}
                  </div>
                  {brandConfig.counsellorSignatureDataUrl ? (
                    <img
                      src={brandConfig.counsellorSignatureDataUrl}
                      alt="Signature"
                      className="h-12 object-contain bg-white p-1.5 rounded border border-slate-200"
                    />
                  ) : (
                    <div className="text-xs text-slate-400">No signature uploaded (blank sign line)</div>
                  )}
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded cursor-pointer hover:bg-slate-100">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Signature PNG</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.target.value = '';
                        if (f) void handleUploadBrandAsset('counsellorSignatureDataUrl', f);
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Founder & Counsellor Copy */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Founder Name</label>
                  <input
                    type="text"
                    value={brandConfig.founderName}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, founderName: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Founder Role</label>
                  <input
                    type="text"
                    value={brandConfig.founderTitle}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, founderTitle: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Founder Message</label>
                  <textarea
                    rows={3}
                    value={brandConfig.founderMessage}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, founderMessage: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Counsellor Sign-Off Name</label>
                  <input
                    type="text"
                    value={brandConfig.counsellorName}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, counsellorName: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Counsellor Title</label>
                  <input
                    type="text"
                    value={brandConfig.counsellorTitle}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, counsellorTitle: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Page Footer Contact</label>
                  <input
                    type="text"
                    value={brandConfig.footerContact}
                    onChange={(e) => setBrandConfig((p) => ({ ...p, footerContact: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setBrandConfig(DEFAULT_REPORT_BRAND_CONFIG)}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                Reset Defaults
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBrandStudioOpen(false)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingBrand}
                  onClick={() => void handleSaveBrandStudio()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingBrand ? 'Saving...' : 'Save Brand Studio'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
