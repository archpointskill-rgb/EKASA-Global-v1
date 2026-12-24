import { useEffect, useRef, useState } from 'react';
import {
  computeAgeYearsFromIso,
  formatDateDDMMYYYY,
  formatTime12Hour,
} from '../utils/dateTimeFormat';
import {
  CheckCircle2,
  CircleDot,
  Lock,
  Mic,
  Square,
  Upload,
  ScanSearch,
  FileCheck2,
  Calculator,
  FileText,
  AlertCircle,
  Image as ImageIcon,
  Eye,
  X,
  RotateCcw,
  RotateCw,
  SunMedium,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BIRD_ARCHETYPE_PROFILES,
  CORE_SKILL_IDS,
  DEFAULT_REPORT_PAGE_CONFIG,
  DEFAULT_SKILL_WEIGHTS,
  VOLUMETRIC_LIMITS,
  formatBirdName,
  formatBirdPairLabel,
  type AssessmentMediaId,
  type AssessmentMediaRecord,
  type AstrologyData,
  type BirdType,
  type ChakraData,
  type ClientAssessment,
  type CustomSkillInputData,
  type DynamicReportPageConfig,
  type FaceReadingData,
  type HandwritingData,
  type LockedCoreData,
  type LockedReportDocument,
  type PalmReadingData,
  type ReportVersionRecord,
  type SkillId,
  type SkillVerificationRecord,
  type SkillWeightConfig,
  type StaffDirectoryEntry,
  type TeamMember,
  type VoiceAcousticData,
} from '../types/ekasa';
import { ApiClient, type SkillDefinitionSummary } from '../services/ApiClient';
import { AudioAnalyzer } from '../services/AudioAnalyzer';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { compressImageFile } from '../utils/imageCompression';
import { ReportChecklistPanel } from './ReportChecklistPanel';
import {
  auditImageQuality,
  getDefaultRoiForSlot,
  type ImageQualityAudit,
  type NormalizedRoi,
  type QualityGateSlot,
} from '../utils/imageQualityGate';
import { InteractiveMediaInspector } from './InteractiveMediaInspector';
import { PaeiPersonalitySkillForm } from './PaeiPersonalitySkillForm';
import { AssessmentClientHub } from './AssessmentClientHub';
import { DynamicReportBuilderPanel } from './DynamicReportBuilderPanel';
import {
  createEmptyPaeiPersonalityData,
  evaluatePaeiAnswers,
  type PaeiPersonalityData,
} from '../../shared/paeiPersonalityModel';

interface SkillWorkbenchProps {
  assessment: ClientAssessment | null;
  assessments: ClientAssessment[];
  staffDirectory: StaffDirectoryEntry[];
  skills: Partial<Record<SkillId, SkillVerificationRecord>>;
  lockedReport: LockedReportDocument | null;
  currentUser: TeamMember;
  onSelectClient: (assessment: ClientAssessment) => void;
  onRefreshAssessments: () => Promise<void>;
  onReloadReport: () => Promise<void>;
  onSaveSkill: (
    skill: SkillVerificationRecord,
    confirmedCountAfter: number
  ) => Promise<void>;
  onLockCoreAndSave: (
    report: Omit<LockedReportDocument, 'createdAt' | 'updatedAt'>,
    isExisting: boolean
  ) => Promise<void>;
  onFinalizeReport: (phrasing: LockedReportDocument['phrasing']) => Promise<void>;
  onOpenReportPreview: () => void;
  onOpenSkillModels?: () => void;
  onOpenAddClient?: () => void;
}

const CORE_SKILLS: Array<{ id: SkillId; label: string; subtitle: string }> = [
  { id: 'face', label: '01. Face Reading', subtitle: 'Mianxiang three-zone' },
  { id: 'palm', label: '02. Palm Reading', subtitle: 'Chiromancy & mounts' },
  { id: 'handwriting', label: '03. Handwriting', subtitle: '7-feature graphology' },
  { id: 'astrology', label: '04. Astrology', subtitle: 'Ephemeris & 0–80 Dasha' },
  { id: 'chakra', label: '05. Chakra (Optional)', subtitle: 'Optional add-on · off by default' },
];

const DEFAULT_FACE: FaceReadingData = {
  upperZone: 'balanced_smooth',
  middleZone: 'harmonious_bridge',
  lowerZone: 'rounded_empathetic',
  eyeExpression: 'calm_receptive',
  foreheadClarity: 'clear_open',
  primaryTemperamentSignal: 'Dove',
};

const DEFAULT_PALM: PalmReadingData = {
  handElement: 'Water',
  heartLine: 'deep_curved_warm',
  headLine: 'long_sloping_creative',
  lifeLine: 'wide_sweeping_vital',
  fateLine: 'subtle_self_directed',
  dominantMount: 'Luna',
  primaryTemperamentSignal: 'Dove',
};

const DEFAULT_HANDWRITING: HandwritingData = {
  topMargin: 'balanced',
  penPressure: 'light',
  baselineAngle: 'level',
  letterSize: 'medium',
  lineSpacing: 'balanced',
  wordSpacing: 'balanced',
  slantAngle: 'right_inclined',
  graphologyTraits: ['Empathetic responsiveness', 'Calm relational poise'],
  primaryTemperamentSignal: 'Dove',
};

const DEFAULT_VOICE: VoiceAcousticData = {
  durationSeconds: 0,
  pitchHzMean: 185,
  pitchHzStd: 18.5,
  pitchHzMin: 145,
  pitchHzMax: 230,
  energyRms: 0.045,
  pauseRatio: 0.28,
  onsetRatePerSec: 3.1,
  spectralCentroidHz: 1420,
  vocalProfileLabel: 'Warm, Measured & Composed Cadence',
  primaryTemperamentSignal: 'Dove',
};

const DEFAULT_CHAKRA: ChakraData = {
  provided: false,
  notes: 'Awaiting Chakra energetic scan upload.',
  centers: [
    { name: 'Root (Muladhara)', balanceScore: 76, state: 'Balanced' },
    { name: 'Sacral (Svadhisthana)', balanceScore: 74, state: 'Balanced' },
    { name: 'Solar Plexus (Manipura)', balanceScore: 70, state: 'Balanced' },
    { name: 'Heart (Anahata)', balanceScore: 84, state: 'Balanced' },
    { name: 'Throat (Vishuddha)', balanceScore: 72, state: 'Balanced' },
    { name: 'Third Eye (Ajna)', balanceScore: 78, state: 'Balanced' },
    { name: 'Crown (Sahasrara)', balanceScore: 75, state: 'Balanced' },
  ],
};

export function SkillWorkbench(props: SkillWorkbenchProps) {
  if (!props.assessment) {
    return (
      <AssessmentClientHub
        assessments={props.assessments}
        selectedAssessment={null}
        staffDirectory={props.staffDirectory}
        currentUser={props.currentUser}
        mediaMap={{}}
        versionsCount={0}
        onSelectClient={props.onSelectClient}
        onRefreshAssessments={props.onRefreshAssessments}
        onOpenAddClient={props.onOpenAddClient}
      />
    );
  }
  return <SkillWorkbenchInner {...props} assessment={props.assessment} />;
}

interface SkillWorkbenchInnerProps extends Omit<SkillWorkbenchProps, 'assessment'> {
  assessment: ClientAssessment;
}

function SkillWorkbenchInner({
  assessment,
  assessments,
  staffDirectory,
  skills,
  lockedReport,
  currentUser,
  onSelectClient,
  onRefreshAssessments,
  onReloadReport,
  onSaveSkill,
  onLockCoreAndSave,
  onFinalizeReport,
  onOpenReportPreview,
  onOpenSkillModels,
  onOpenAddClient,
}: SkillWorkbenchInnerProps) {
  const [activeSkill, setActiveSkill] = useState<SkillId>('face');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [reportLayout, setReportLayout] = useState<DynamicReportPageConfig>(
    () => lockedReport?.coreData.reportLayout || DEFAULT_REPORT_PAGE_CONFIG
  );
  const [reportVersions, setReportVersions] = useState<ReportVersionRecord[]>([]);
  const [loadingVersions, setLoadingVersions] = useState(false);
  const [versionLabel, setVersionLabel] = useState('');

  // Dynamic skill definitions (core + add-on models)
  const [skillDefinitions, setSkillDefinitions] = useState<Record<string, SkillDefinitionSummary>>({});
  const [customForms, setCustomForms] = useState<Record<string, CustomSkillInputData>>({});

  // Local editable form state per core skill
  const [paeiForm, setPaeiForm] = useState<PaeiPersonalityData>(() =>
    createEmptyPaeiPersonalityData('adult')
  );
  const [faceForm, setFaceForm] = useState<FaceReadingData>(DEFAULT_FACE);
  const [palmForm, setPalmForm] = useState<PalmReadingData>(DEFAULT_PALM);
  const [hwForm, setHwForm] = useState<HandwritingData>(DEFAULT_HANDWRITING);
  const [astroForm, setAstroForm] = useState<AstrologyData | null>(null);
  const [voiceForm, setVoiceForm] = useState<VoiceAcousticData>(DEFAULT_VOICE);
  const [chakraForm, setChakraForm] = useState<ChakraData>(DEFAULT_CHAKRA);
  const [notesBySkill, setNotesBySkill] = useState<Record<string, string>>({
    personality: '',
    face: '',
    palm: '',
    handwriting: '',
    astrology: '',
    voice: '',
    chakra: '',
  });

  // Stored CRM media + local previews (synced with /assessments/{id}/media)
  const [crmMedia, setCrmMedia] = useState<Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>>({});
  const [loadingMedia, setLoadingMedia] = useState(false);
  const [zoomedMedia, setZoomedMedia] = useState<AssessmentMediaRecord | null>(null);
  const [sideRotation, setSideRotation] = useState<number>(0);
  const [sideEnhance, setSideEnhance] = useState<boolean>(false);
  const [deletingMediaId, setDeletingMediaId] = useState<AssessmentMediaId | null>(null);
  const [palmViewSlot, setPalmViewSlot] = useState<'palm_front' | 'palm_secondary'>('palm_front');
  const [imageUploads, setImageUploads] = useState<
    Partial<Record<'face' | 'palm' | 'handwriting', { base64: string; mimeType: string; previewUrl: string }>>
  >({});
  const [mediaAudits, setMediaAudits] = useState<Partial<Record<QualityGateSlot, ImageQualityAudit>>>({});
  const [roiBySlot, setRoiBySlot] = useState<Record<QualityGateSlot, NormalizedRoi>>(() => ({
    face: getDefaultRoiForSlot('face'),
    palm: getDefaultRoiForSlot('palm'),
    handwriting: getDefaultRoiForSlot('handwriting'),
  }));

  // Configurable Skill Ratios & Live Pre-Report Attribution Preview (open by default before generating report)
  const [weightsOpen, setWeightsOpen] = useState<boolean>(true);
  const [skillWeights, setSkillWeights] = useState<SkillWeightConfig>(() => {
    try {
      const saved = localStorage.getItem('ekasa_skill_weights_v2');
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<SkillWeightConfig>;
        if (parsed.personality && parsed.brainDominance) {
          return {
            personality: { ...DEFAULT_SKILL_WEIGHTS.personality, ...parsed.personality },
            brainDominance: { ...DEFAULT_SKILL_WEIGHTS.brainDominance, ...parsed.brainDominance },
          };
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_SKILL_WEIGHTS;
  });

  const [livePreview, setLivePreview] = useState<LockedCoreData | null>(null);
  const [previewAstroPending, setPreviewAstroPending] = useState<boolean>(false);
  const [previewLoading, setPreviewLoading] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem('ekasa_skill_weights_v2', JSON.stringify(skillWeights));
    } catch {
      // ignore storage errors
    }
  }, [skillWeights]);

  useEffect(() => {
    setRoiBySlot({
      face: getDefaultRoiForSlot('face'),
      palm: getDefaultRoiForSlot('palm'),
      handwriting: getDefaultRoiForSlot('handwriting'),
    });
  }, [assessment.id]);

  // Run local pixel-level Subject & Quality Validation Gate inside the user's editable ROI box
  useEffect(() => {
    let cancelled = false;
    const activeFaceUrl = imageUploads.face?.previewUrl || crmMedia.face?.dataUrl || '';
    const activePalmUrl =
      imageUploads.palm?.previewUrl ||
      (palmViewSlot === 'palm_front'
        ? crmMedia.palm_front?.dataUrl || crmMedia.palm_secondary?.dataUrl
        : crmMedia.palm_secondary?.dataUrl || crmMedia.palm_front?.dataUrl) ||
      '';
    const activeHwUrl = imageUploads.handwriting?.previewUrl || crmMedia.handwriting?.dataUrl || '';

    const runAudits = async () => {
      const next: Partial<Record<QualityGateSlot, ImageQualityAudit>> = {};
      if (activeFaceUrl) next.face = await auditImageQuality(activeFaceUrl, 'face', roiBySlot.face);
      if (activePalmUrl) next.palm = await auditImageQuality(activePalmUrl, 'palm', roiBySlot.palm);
      if (activeHwUrl) next.handwriting = await auditImageQuality(activeHwUrl, 'handwriting', roiBySlot.handwriting);
      if (!cancelled) setMediaAudits(next);
    };
    const timer = window.setTimeout(() => {
      void runAudits();
    }, 120);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    imageUploads.face?.previewUrl,
    imageUploads.palm?.previewUrl,
    imageUploads.handwriting?.previewUrl,
    crmMedia.face?.dataUrl,
    crmMedia.palm_front?.dataUrl,
    crmMedia.palm_secondary?.dataUrl,
    crmMedia.handwriting?.dataUrl,
    palmViewSlot,
    roiBySlot,
  ]);

  const handleApplyCroppedMedia = async (
    mediaId: AssessmentMediaId,
    slotKey: QualityGateSlot,
    cropped: { dataUrl: string; base64: string; mimeType: string }
  ) => {
    setErrorBanner(null);
    const existingName = crmMedia[mediaId]?.fileName || `${mediaId}-cropped.jpg`;
    await AssessmentRepository.saveAssessmentMediaItem(assessment.id, {
      mediaId,
      fileName: existingName,
      mimeType: cropped.mimeType,
      dataUrl: cropped.dataUrl,
    });
    setCrmMedia((prev) => ({
      ...prev,
      [mediaId]: {
        mediaId,
        fileName: existingName,
        mimeType: cropped.mimeType,
        dataUrl: cropped.dataUrl,
        uploadedAt: new Date().toISOString(),
      },
    }));
    const uploadSlot: 'face' | 'palm' | 'handwriting' =
      mediaId === 'face' ? 'face' : mediaId === 'handwriting' ? 'handwriting' : 'palm';
    setImageUploads((prev) => ({
      ...prev,
      [uploadSlot]: {
        base64: cropped.base64,
        mimeType: cropped.mimeType,
        previewUrl: cropped.dataUrl,
      },
    }));
    setRoiBySlot((prev) => ({
      ...prev,
      [slotKey]: { x: 0.04, y: 0.04, width: 0.92, height: 0.92 },
    }));
    setStatusMessage(`Saved cropped ${slotKey} selection to client dossier & Final Report.`);
  };

  const handleDeleteJunkMedia = async (mediaId: AssessmentMediaId) => {
    setDeletingMediaId(mediaId);
    setErrorBanner(null);
    try {
      await AssessmentRepository.deleteAssessmentMediaItem(assessment.id, mediaId, currentUser);
      setCrmMedia((prev) => {
        const next = { ...prev };
        delete next[mediaId];
        return next;
      });
      if (mediaId === 'face' || mediaId === 'handwriting') {
        setImageUploads((prev) => {
          const next = { ...prev };
          delete next[mediaId];
          return next;
        });
      } else if (mediaId === 'palm_front' || mediaId === 'palm_secondary') {
        setImageUploads((prev) => {
          const next = { ...prev };
          delete next.palm;
          return next;
        });
      }
      if (zoomedMedia?.mediaId === mediaId) {
        setZoomedMedia(null);
      }
      setStatusMessage(`Deleted junk file (${mediaId.replace('_', ' ')}) from client dossier.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to delete photo.');
    } finally {
      setDeletingMediaId(null);
    }
  };

  const renderSideMediaPane = (params: {
    title: string;
    mediaId: AssessmentMediaId;
    url?: string;
    fileName: string;
    mimeType: string;
    showPalmToggle?: boolean;
  }) => {
    const slotKey: QualityGateSlot =
      params.mediaId === 'face'
        ? 'face'
        : params.mediaId === 'handwriting'
          ? 'handwriting'
          : 'palm';
    const hasAltPalm = Boolean(
      params.showPalmToggle && crmMedia.palm_front?.dataUrl && crmMedia.palm_secondary?.dataUrl
    );

    return (
      <InteractiveMediaInspector
        title={params.title}
        mediaId={params.mediaId}
        slotKey={slotKey}
        url={params.url}
        fileName={params.fileName}
        mimeType={params.mimeType}
        audit={mediaAudits[slotKey]}
        roi={roiBySlot[slotKey]}
        onRoiChange={(next) => setRoiBySlot((prev) => ({ ...prev, [slotKey]: next }))}
        onApplyCrop={
          !isLockedFinal
            ? (cropped) => handleApplyCroppedMedia(params.mediaId, slotKey, cropped)
            : undefined
        }
        onOpenFullscreen={() => {
          if (!params.url) return;
          setZoomedMedia({
            mediaId: params.mediaId,
            fileName: params.fileName,
            mimeType: params.mimeType,
            dataUrl: params.url,
            uploadedAt: crmMedia[params.mediaId]?.uploadedAt || '',
          });
        }}
        onDelete={
          !isLockedFinal ? () => void handleDeleteJunkMedia(params.mediaId) : undefined
        }
        deleting={deletingMediaId === params.mediaId}
        locked={isLockedFinal}
        showPalmToggle={hasAltPalm}
        palmViewSlot={palmViewSlot}
        onPalmSlotChange={(slot) => setPalmViewSlot(slot)}
      />
    );
  };

  // Audio recording state
  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  // Phrasing draft editing
  const [editablePhrasing, setEditablePhrasing] = useState<LockedReportDocument['phrasing'] | null>(
    lockedReport?.phrasing ?? null
  );

  // Load client media attachments from Firestore whenever assessment changes
  useEffect(() => {
    let cancelled = false;
    setLoadingMedia(true);
    AssessmentRepository.getAssessmentMedia(assessment.id)
      .then((records) => {
        if (cancelled) return;
        setCrmMedia(records);

        const toUploadEntry = (rec?: AssessmentMediaRecord) => {
          if (!rec || !rec.dataUrl.startsWith('data:image/')) return undefined;
          const commaIdx = rec.dataUrl.indexOf(',');
          if (commaIdx < 0) return undefined;
          return {
            base64: rec.dataUrl.slice(commaIdx + 1),
            mimeType: rec.mimeType || 'image/jpeg',
            previewUrl: rec.dataUrl,
          };
        };

        const nextUploads: Partial<
          Record<'face' | 'palm' | 'handwriting', { base64: string; mimeType: string; previewUrl: string }>
        > = {};
        const faceRec = toUploadEntry(records.face);
        const palmRec = toUploadEntry(records.palm_front || records.palm_secondary);
        const hwRec = toUploadEntry(records.handwriting);
        if (faceRec) nextUploads.face = faceRec;
        if (palmRec) nextUploads.palm = palmRec;
        if (hwRec) nextUploads.handwriting = hwRec;
        setImageUploads(nextUploads);
      })
      .catch(() => {
        if (!cancelled) {
          setCrmMedia({});
          setImageUploads({});
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMedia(false);
      });

    return () => {
      cancelled = true;
    };
  }, [assessment.id]);

  // Load active skill models (core + dynamic add-on skills)
  useEffect(() => {
    let cancelled = false;
    ApiClient.getSkillDefinitions()
      .then((defs) => {
        if (!cancelled) setSkillDefinitions(defs);
      })
      .catch(() => {
        // Non-blocking fallback to core skills
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const customSkillDefs = Object.values(skillDefinitions)
    .filter((d) => d.isCustom || !(CORE_SKILL_IDS as readonly string[]).includes(d.id))
    .sort((a, b) => a.title.localeCompare(b.title));

  // Sync Firestore skills into local form state when assessment or definitions change
  useEffect(() => {
    const paeiRec = skills.personality?.structuredData as unknown as PaeiPersonalityData | undefined;
    if (paeiRec && typeof paeiRec === 'object' && paeiRec.answers) {
      setPaeiForm({
        ...createEmptyPaeiPersonalityData(paeiRec.ageGroup || 'adult'),
        ...paeiRec,
      });
    } else {
      let defaultAgeGroup: 'adult' | 'student_under_18' = 'adult';
      const age = computeAgeYearsFromIso(assessment.birthDate);
      if (age !== null && age < 18) defaultAgeGroup = 'student_under_18';
      setPaeiForm(createEmptyPaeiPersonalityData(defaultAgeGroup));
    }

    const faceRec = skills.face?.structuredData as unknown as FaceReadingData | undefined;
    if (faceRec?.upperZone) setFaceForm(faceRec);
    else setFaceForm(DEFAULT_FACE);

    const palmRec = skills.palm?.structuredData as unknown as PalmReadingData | undefined;
    if (palmRec?.handElement) setPalmForm(palmRec);
    else setPalmForm(DEFAULT_PALM);

    const hwRec = skills.handwriting?.structuredData as unknown as HandwritingData | undefined;
    if (hwRec?.topMargin) setHwForm(hwRec);
    else setHwForm(DEFAULT_HANDWRITING);

    const astroRec = skills.astrology?.structuredData as unknown as AstrologyData | undefined;
    if (astroRec?.sunSign) setAstroForm(astroRec);
    else setAstroForm(null);

    const voiceRec = skills.voice?.structuredData as unknown as VoiceAcousticData | undefined;
    if (typeof voiceRec?.pitchHzMean === 'number') setVoiceForm(voiceRec);
    else setVoiceForm(DEFAULT_VOICE);

    const chakraRec = skills.chakra?.structuredData as unknown as ChakraData | undefined;
    if (typeof chakraRec?.provided === 'boolean') setChakraForm(chakraRec);
    else setChakraForm(DEFAULT_CHAKRA);

    const nextNotes: Record<string, string> = {
      personality: skills.personality?.verifiedNotes || '',
      face: skills.face?.verifiedNotes || '',
      palm: skills.palm?.verifiedNotes || '',
      handwriting: skills.handwriting?.verifiedNotes || '',
      astrology: skills.astrology?.verifiedNotes || '',
      voice: skills.voice?.verifiedNotes || '',
      chakra: skills.chakra?.verifiedNotes || '',
    };

    const nextCustom: Record<string, CustomSkillInputData> = {};
    for (const def of Object.values(skillDefinitions)) {
      if (!def.isCustom && (CORE_SKILL_IDS as readonly string[]).includes(def.id)) continue;
      const saved = skills[def.id]?.structuredData as unknown as CustomSkillInputData | undefined;
      const defaultFieldValues: Record<string, string | number> = {};
      for (const field of def.customFields || []) {
        if (field.type === 'scale') defaultFieldValues[field.key] = 75;
        else if (field.type === 'select') defaultFieldValues[field.key] = field.options?.[0] || 'Balanced';
        else defaultFieldValues[field.key] = '';
      }
      nextCustom[def.id] = {
        primaryTemperamentSignal: saved?.primaryTemperamentSignal || 'Dove',
        score: typeof saved?.score === 'number' ? saved.score : 78,
        leftBrainBias: typeof saved?.leftBrainBias === 'number' ? saved.leftBrainBias : 50,
        vakBias: saved?.vakBias || 'Balanced',
        learningBias: saved?.learningBias || 'Integrative',
        findings: saved?.findings || '',
        fieldValues: { ...defaultFieldValues, ...(saved?.fieldValues || {}) },
      };
      nextNotes[def.id] = skills[def.id]?.verifiedNotes || '';
    }

    setCustomForms(nextCustom);
    setNotesBySkill(nextNotes);
  }, [assessment.id, skills, skillDefinitions]);

  useEffect(() => {
    setEditablePhrasing(lockedReport?.phrasing ?? null);
    if (lockedReport?.coreData.reportLayout) {
      setReportLayout({
        ...DEFAULT_REPORT_PAGE_CONFIG,
        ...lockedReport.coreData.reportLayout,
      });
    } else {
      setReportLayout(DEFAULT_REPORT_PAGE_CONFIG);
    }
  }, [lockedReport]);

  useEffect(() => {
    let cancelled = false;
    setLoadingVersions(true);
    setVersionLabel('');
    AssessmentRepository.listReportVersions(assessment.id)
      .then((list) => {
        if (!cancelled) setReportVersions(list);
      })
      .catch(() => {
        if (!cancelled) setReportVersions([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingVersions(false);
      });
    return () => {
      cancelled = true;
    };
  }, [assessment.id, lockedReport?.integrityHash]);

  const paeiLiveEval = evaluatePaeiAnswers(paeiForm.answers || {}, {
    tieBreakerChoice: paeiForm.tieBreakerChoice,
    traitsKept: paeiForm.traitsKept,
  });
  // Authorized Assessment Portal staff can always edit skills & add new versions (prior editions are preserved in reportVersions)
  const isLockedFinal = false;
  const coreSkillIds: SkillId[] = ['face', 'palm', 'handwriting', 'astrology'];
  const confirmedCoreCount = coreSkillIds.filter(
    (id) => skills[id]?.status === 'confirmed'
  ).length;
  const confirmedCustomCount = customSkillDefs.filter(
    (def) => skills[def.id]?.status === 'confirmed'
  ).length;
  const confirmedAddOnCount =
    (skills.personality?.status === 'confirmed' ? 1 : 0) + confirmedCustomCount;
  const totalAddOnCount = 1 + customSkillDefs.length;
  const allCoreConfirmed = confirmedCoreCount === 4;

  // Live Pre-Report Synthesis Preview (runs server-side engine whenever skill inputs or ratio sliders change)
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const customPayload = customSkillDefs
          .filter((def) => skills[def.id]?.status === 'confirmed')
          .map((def) => {
            const current = customForms[def.id];
            return {
              skillId: def.id,
              title: def.title,
              version: def.version || '1.0.0',
              weight: def.weight ?? 12,
              reportSectionTitle: def.reportSectionTitle || def.title,
              data: {
                primaryTemperamentSignal: current?.primaryTemperamentSignal || 'Dove',
                score: current?.score ?? 78,
                leftBrainBias: current?.leftBrainBias ?? 50,
                vakBias: current?.vakBias || 'Balanced',
                learningBias: current?.learningBias || 'Integrative',
                findings: current?.findings || notesBySkill[def.id] || '',
                fieldValues: current?.fieldValues || {},
              } as CustomSkillInputData,
            };
          });
        const paeiReady = evaluatePaeiAnswers(paeiForm.answers || {}).isComplete;
        const result = await ApiClient.previewSynthesis({
          face: faceForm,
          palm: palmForm,
          handwriting: hwForm,
          astrology: astroForm || undefined,
          chakra: chakraForm,
          ...(paeiReady ? { personality: paeiForm } : {}),
          customSkills: customPayload,
          weights: skillWeights,
        });
        if (!cancelled) {
          setLivePreview(result.coreData);
          setPreviewAstroPending(Boolean(result.astrologyPending));
        }
      } catch {
        // Non-blocking preview error
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    }, 200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    faceForm,
    palmForm,
    hwForm,
    astroForm,
    voiceForm,
    chakraForm,
    paeiForm,
    skillWeights,
    customForms,
    skills,
    skillDefinitions,
  ]);

  const getStructuredDataForSkill = (id: SkillId): Record<string, unknown> => {
    switch (id) {
      case 'personality':
        return paeiForm as unknown as Record<string, unknown>;
      case 'face':
        return faceForm as unknown as Record<string, unknown>;
      case 'palm':
        return palmForm as unknown as Record<string, unknown>;
      case 'handwriting':
        return hwForm as unknown as Record<string, unknown>;
      case 'astrology':
        return (astroForm || {}) as unknown as Record<string, unknown>;
      case 'voice':
        return voiceForm as unknown as Record<string, unknown>;
      case 'chakra':
        return chakraForm as unknown as Record<string, unknown>;
      default: {
        const currentCustom = customForms[id];
        return {
          primaryTemperamentSignal: currentCustom?.primaryTemperamentSignal || 'Dove',
          score: currentCustom?.score ?? 78,
          leftBrainBias: currentCustom?.leftBrainBias ?? 50,
          vakBias: currentCustom?.vakBias || 'Balanced',
          learningBias: currentCustom?.learningBias || 'Integrative',
          findings: currentCustom?.findings || notesBySkill[id] || '',
          fieldValues: currentCustom?.fieldValues || {},
        };
      }
    }
  };

  const buildConfirmedCustomSkillsPayload = () => {
    return customSkillDefs
      .filter((def) => skills[def.id]?.status === 'confirmed')
      .map((def) => {
        const form = customForms[def.id];
        return {
          skillId: def.id,
          title: def.title,
          version: def.version || '1.0.0',
          weight: def.weight ?? 12,
          reportSectionTitle: def.reportSectionTitle || def.title,
          data: {
            primaryTemperamentSignal: form?.primaryTemperamentSignal || 'Dove',
            score: form?.score ?? 78,
            leftBrainBias: form?.leftBrainBias ?? 50,
            vakBias: form?.vakBias || 'Balanced',
            learningBias: form?.learningBias || 'Integrative',
            findings: form?.findings || notesBySkill[def.id] || '',
            fieldValues: form?.fieldValues || {},
          } as CustomSkillInputData,
        };
      });
  };

  const handleConfirmAllReviewed = async () => {
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction('confirm_all');
    try {
      let computedAstro = astroForm;
      if (!computedAstro) {
        computedAstro = await ApiClient.calculateAstrology({
          birthDate: assessment.birthDate,
          birthTime: assessment.birthTime,
          latitude: assessment.latitude,
          longitude: assessment.longitude,
          timezoneOffset: assessment.timezoneOffset,
        });
        setAstroForm(computedAstro);
      }

      const targets: SkillId[] = ['face', 'palm', 'handwriting', 'astrology'];
      const runningConfirmed = new Set<SkillId>(
        targets.filter((id) => skills[id]?.status === 'confirmed')
      );
      for (let i = 0; i < targets.length; i++) {
        const id = targets[i];
        runningConfirmed.add(id);
        const structuredData =
          id === 'astrology'
            ? (computedAstro as unknown as Record<string, unknown>)
            : getStructuredDataForSkill(id);
        await onSaveSkill(
          {
            skillId: id,
            status: 'confirmed',
            structuredData,
            verifiedNotes: notesBySkill[id] || '',
            confirmedByUid: currentUser.uid,
            confirmedByName: currentUser.displayName,
          },
          runningConfirmed.size
        );
      }
      setStatusMessage(
        `All 4 core skill models confirmed by ${currentUser.displayName}. You can now build a report or add a new version.`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to confirm all skill models.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveSkillStatus = async (
    skillId: SkillId,
    targetStatus: 'draft' | 'confirmed'
  ) => {
    setErrorBanner(null);
    setStatusMessage(null);

    if (skillId === 'astrology' && targetStatus === 'confirmed' && !astroForm) {
      setErrorBanner('Run the Astrology & Numerology model first before confirming.');
      return;
    }

    if (skillId === 'personality' && targetStatus === 'confirmed') {
      const paeiCheck = evaluatePaeiAnswers(paeiForm.answers || {}, {
        tieBreakerChoice: paeiForm.tieBreakerChoice,
        traitsKept: paeiForm.traitsKept,
      });
      if (!paeiForm.consentObtained) {
        setErrorBanner('Confirm Client Consent in Step 1 before locking the Personality (PAEI) skill.');
        return;
      }
      if (paeiForm.ageGroup === 'student_under_18' && !paeiForm.guardianConsentObtained) {
        setErrorBanner('Confirm Parent / Guardian Consent (Under 18) before locking the Personality (PAEI) skill.');
        return;
      }
      if (!paeiCheck.isComplete) {
        setErrorBanner(`Complete all 24 Natural (Inner) questions (${paeiCheck.answeredCount}/24 answered) before confirming.`);
        return;
      }
      if (paeiCheck.patternStatus === 'tie_breaker_needed') {
        setErrorBanner('Select the Counsellor Tie-Breaker choice (gap is 0 or 1 point) before confirming.');
        return;
      }
    }

    setBusyAction(`save_${skillId}`);
    try {
      const nextConfirmedCount = coreSkillIds.filter((id) =>
        id === skillId ? targetStatus === 'confirmed' : skills[id]?.status === 'confirmed'
      ).length;

      await onSaveSkill(
        {
          skillId,
          status: targetStatus,
          structuredData: getStructuredDataForSkill(skillId),
          verifiedNotes: notesBySkill[skillId] || '',
          confirmedByUid: targetStatus === 'confirmed' ? currentUser.uid : '',
          confirmedByName: targetStatus === 'confirmed' ? currentUser.displayName : '',
        },
        nextConfirmedCount
      );

      const label = skillDefinitions[skillId]?.title || skillId.toUpperCase();
      setStatusMessage(
        targetStatus === 'confirmed'
          ? `${label} confirmed and locked by ${currentUser.displayName}.`
          : `${label} draft saved.`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save skill model verification.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleImageFileSelect = async (
    skillId: 'face' | 'palm' | 'handwriting',
    file: File | undefined
  ) => {
    if (!file) return;
    setErrorBanner(null);
    try {
      const compressed = await compressImageFile(file, 960, 0.8);
      setImageUploads((prev) => ({
        ...prev,
        [skillId]: {
          base64: compressed.base64,
          mimeType: compressed.mimeType,
          previewUrl: compressed.dataUrl,
        },
      }));
      const mediaId: AssessmentMediaId = skillId === 'palm' ? 'palm_front' : skillId;
      await AssessmentRepository.saveAssessmentMediaItem(assessment.id, {
        mediaId,
        fileName: compressed.fileName,
        mimeType: compressed.mimeType,
        dataUrl: compressed.dataUrl,
      });
      setCrmMedia((prev) => ({
        ...prev,
        [mediaId]: {
          mediaId,
          fileName: compressed.fileName,
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
          uploadedAt: new Date().toISOString(),
        },
      }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to read or save image.');
    }
  };

  const handleBaselineAssistImage = async (skillId: 'face' | 'palm' | 'handwriting') => {
    const upload = imageUploads[skillId];
    if (!upload) {
      setErrorBanner('Upload a client photo first before requesting a draft observation.');
      return;
    }
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction(`assist_${skillId}`);
    try {
      const result = await ApiClient.extractSkillDraftFromImage({
        skillId,
        imageBase64: upload.base64,
        mimeType: upload.mimeType,
      });

      if (skillId === 'face') {
        setFaceForm(result.structuredDraft as unknown as FaceReadingData);
      } else if (skillId === 'palm') {
        setPalmForm(result.structuredDraft as unknown as PalmReadingData);
      } else {
        setHwForm(result.structuredDraft as unknown as HandwritingData);
      }

      if (result.practitionerNote) {
        setNotesBySkill((prev) => ({
          ...prev,
          [skillId]: `[Draft Observation — Counsellor Verification Required] ${result.practitionerNote}`,
        }));
      }
      setStatusMessage(
        `Draft observation populated from ${skillId} photo. Review every field carefully, then click "Confirm & Lock Skill".`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Draft observation assist failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunAstrology = async () => {
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction('astrology');
    try {
      const data = await ApiClient.calculateAstrology({
        birthDate: assessment.birthDate,
        birthTime: assessment.birthTime,
        latitude: assessment.latitude,
        longitude: assessment.longitude,
        timezoneOffset: assessment.timezoneOffset,
      });
      setAstroForm(data);
      setStatusMessage(
        `Deterministic chart computed: Sun ${data.sunSign}, Moon ${data.moonSign}, Ascendant ${data.ascendantSign} (${data.nakshatra}).`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Ephemeris computation failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAudioBlob = async (blob: Blob) => {
    setErrorBanner(null);
    setBusyAction('voice_analyze');
    try {
      const metrics = await AudioAnalyzer.analyzeAudioBlob(blob);
      setVoiceForm(metrics);
      setStatusMessage(
        `Extracted acoustic profile (${metrics.durationSeconds}s · ${metrics.pitchHzMean} Hz mean · ${metrics.vocalProfileLabel}).`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Unable to decode audio sample. Try WAV, MP3, or live microphone capture.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleRecording = async () => {
    setErrorBanner(null);
    if (isRecording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        void handleAudioBlob(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorBanner('Microphone permission was denied or unavailable. Upload an audio file instead.');
    }
  };

  const handleCompileLockedCore = async () => {
    if (!allCoreConfirmed || !astroForm) {
      setErrorBanner('Confirm all 4 core skills (Face, Palm, Handwriting, Horoscope) before locking the deterministic report core.');
      return;
    }
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction('compile_core');
    try {
      const customSkills = buildConfirmedCustomSkillsPayload();
      const paeiReady = evaluatePaeiAnswers(paeiForm.answers || {}).isComplete;
      const { coreData, integrityHash } = await ApiClient.compileLockedCore({
        face: faceForm,
        palm: palmForm,
        handwriting: hwForm,
        astrology: astroForm,
        chakra: chakraForm,
        ...(paeiReady ? { personality: paeiForm } : {}),
        customSkills,
        weights: skillWeights,
      });

      const canReusePhrasing = Boolean(
        lockedReport?.phrasing && lockedReport.integrityHash === integrityHash
      );
      const placeholderPhrasing: LockedReportDocument['phrasing'] = canReusePhrasing
        ? lockedReport!.phrasing
        : {
        leadershipSummary: `Leadership orientation is anchored at ${coreData.leadership.relationshipOriented}% Relationship-Oriented and ${coreData.leadership.conceptDriven}% Concept-Driven, supported by ${coreData.leadership.taskOriented}% Task-Oriented and ${coreData.leadership.objectDriven}% Object-Driven focus.`,
        iaceqExplanations: {
          iq: `${assessment.clientName} demonstrates an analytical IQ index of ${coreData.iaceq.iq}/100 aligned with a ${coreData.birdCombinationLabel} profile, structuring complex information clearly when given calm reflective time and supportive frameworks.`,
          aq: `${assessment.clientName} holds an adversity quotient of ${coreData.iaceq.aq}/100, navigating pressure with measured steadiness and quiet perseverance rooted in the verified ${coreData.birdCombinationLabel} disposition.`,
          cq: `${assessment.clientName} achieves a creative quotient of ${coreData.iaceq.cq}/100, synthesizing original perspectives through emotional resonance, thoughtful observation, and purposeful storytelling tailored to human needs.`,
          eq: `${assessment.clientName} scores ${coreData.iaceq.eq}/100 in emotional intelligence, demonstrating strong interpersonal attunement, empathetic listening, and dependable relational stewardship across personal and professional environments.`,
        },
        numerologyBehavior: `With Birth Number ${coreData.numerology.birthNumber} and Life Path Number ${coreData.numerology.lifePathNumber}, ${assessment.clientName} embodies ${coreData.numerology.coreArchetype.toLowerCase()}, balancing natural strengths with mindful growth around key challenges.`,
        handwritingParagraph: `${assessment.clientName}'s writing style harmonizes naturally with a ${coreData.birdCombinationLabel} temperament, reflecting ${coreData.handwritingSignalSummary.pressureStyle}, ${coreData.handwritingSignalSummary.socialSpacing}, and ${coreData.handwritingSignalSummary.emotionalOrientation}. Together, these verified signals highlight consistent personal integrity, thoughtful communication, and steady follow-through when aligned with clear purpose.`,
        careerRationales: coreData.careerDomains.map((c) => ({
          domain: c.domain,
          rationale: c.skillBasis,
        })),
        chakraNarrative: coreData.chakraProvided
          ? 'Chakra energetic measurements verified and attached to Section 10.'
          : 'Section 10 Placeholder: Chakra energetic scan measurements have not been submitted for this client dossier yet.',
        phrasedAtIso: new Date().toISOString(),
        modelUsed: 'deterministic-template-pending-phrasing',
      };

      const coreDataWithLayout: LockedCoreData = {
        ...coreData,
        reportLayout,
        ...(lockedReport?.coreData.visualOverrides
          ? { visualOverrides: lockedReport.coreData.visualOverrides }
          : {}),
      };

      await onLockCoreAndSave(
        {
          reportId: 'current',
          status: 'core_locked',
          integrityHash,
          coreData: coreDataWithLayout,
          phrasing: placeholderPhrasing,
          lockedByUid: currentUser.uid,
          lockedByName: currentUser.displayName,
        },
        Boolean(lockedReport)
      );

      setStatusMessage(
        `Deterministic Core locked (${formatBirdPairLabel(coreData.innerBird, coreData.outerBird)} · Hash ${integrityHash.slice(0, 12)}).`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Core compilation failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateNarrativePhrasing = async () => {
    if (!lockedReport) return;
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction('phrase_narrative');
    try {
      const phrasing = await ApiClient.phraseLockedReport({
        clientName: assessment.clientName,
        gender: assessment.gender,
        coreData: lockedReport.coreData,
      });

      setEditablePhrasing(phrasing);
      await onLockCoreAndSave(
        {
          reportId: 'current',
          status: 'core_locked',
          integrityHash: lockedReport.integrityHash,
          coreData: lockedReport.coreData,
          phrasing,
          lockedByUid: currentUser.uid,
          lockedByName: currentUser.displayName,
        },
        true
      );
      setStatusMessage(
        'Narrative phrasing generated strictly from locked core facts. Review the prose below and click "Approve & Finalize Report".'
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Narrative phrasing failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateEkasaGlobalReport = async () => {
    if (!allCoreConfirmed || !astroForm) {
      setErrorBanner('Confirm all 4 core skills (Face, Palm, Handwriting, Horoscope) before generating the EKASA Global Report.');
      return;
    }
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction('generate_ekasa_report');
    try {
      const customSkills = buildConfirmedCustomSkillsPayload();
      const paeiReady = evaluatePaeiAnswers(paeiForm.answers || {}).isComplete;
      const { coreData, integrityHash } = await ApiClient.compileLockedCore({
        face: faceForm,
        palm: palmForm,
        handwriting: hwForm,
        astrology: astroForm,
        chakra: chakraForm,
        ...(paeiReady ? { personality: paeiForm } : {}),
        customSkills,
        weights: skillWeights,
      });

      const phrasing = await ApiClient.phraseLockedReport({
        clientName: assessment.clientName,
        gender: assessment.gender,
        coreData,
      });

      const coreDataWithLayout: LockedCoreData = {
        ...coreData,
        reportLayout,
        ...(lockedReport?.coreData.visualOverrides
          ? { visualOverrides: lockedReport.coreData.visualOverrides }
          : {}),
      };

      setEditablePhrasing(phrasing);
      await onLockCoreAndSave(
        {
          reportId: 'current',
          status: 'core_locked',
          integrityHash,
          coreData: coreDataWithLayout,
          phrasing,
          lockedByUid: currentUser.uid,
          lockedByName: currentUser.displayName,
        },
        Boolean(lockedReport)
      );

      setStatusMessage(
        `EKASA Global Report generated (${formatBirdPairLabel(coreData.innerBird, coreData.outerBird)}). Review the prose below or open the A4 Report.`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Report generation failed.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleBuildAndAddVersion = async (finalizeImmediately: boolean) => {
    if (!allCoreConfirmed || !astroForm) {
      setErrorBanner('Confirm all 4 core skills first (use "Confirm All Reviewed (4/4)" above) before building a report version.');
      return;
    }
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction(finalizeImmediately ? 'add_version_final' : 'add_version_draft');
    try {
      const customSkills = buildConfirmedCustomSkillsPayload();
      const paeiReady = evaluatePaeiAnswers(paeiForm.answers || {}).isComplete;
      const { coreData, integrityHash } = await ApiClient.compileLockedCore({
        face: faceForm,
        palm: palmForm,
        handwriting: hwForm,
        astrology: astroForm,
        chakra: chakraForm,
        ...(paeiReady ? { personality: paeiForm } : {}),
        customSkills,
        weights: skillWeights,
      });

      const phrasing = await ApiClient.phraseLockedReport({
        clientName: assessment.clientName,
        gender: assessment.gender,
        coreData,
      });

      const coreDataWithLayout: LockedCoreData = {
        ...coreData,
        reportLayout,
        ...(lockedReport?.coreData.visualOverrides
          ? { visualOverrides: lockedReport.coreData.visualOverrides }
          : {}),
      };

      const { versionRecord, allVersions } =
        await AssessmentRepository.saveAndActivateNewReportVersion(
          assessment.id,
          {
            reportId: 'current',
            status: finalizeImmediately ? 'finalized' : 'core_locked',
            integrityHash,
            coreData: coreDataWithLayout,
            phrasing,
            lockedByUid: currentUser.uid,
            lockedByName: currentUser.displayName,
          },
          versionLabel,
          lockedReport,
          currentUser
        );

      setEditablePhrasing(phrasing);
      setReportVersions(allVersions);
      setVersionLabel('');

      if (finalizeImmediately) {
        try {
          await AssessmentRepository.ensureAndSyncClientStatusLink({
            ...assessment,
            stage: 'finalized',
          });
        } catch {
          // Non-fatal status link sync
        }
      }

      await Promise.all([onReloadReport(), onRefreshAssessments()]);
      setStatusMessage(
        `Saved & activated Report v${versionRecord.versionNumber} (${versionRecord.label}) · ${formatBirdPairLabel(coreData.innerBird, coreData.outerBird)}.`
      );
      if (finalizeImmediately) {
        onOpenReportPreview();
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to build and save report version.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleActivateVersion = async (version: ReportVersionRecord, openAfter: boolean) => {
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction(`activate_${version.versionId}`);
    try {
      await AssessmentRepository.restoreReportVersion(assessment.id, version, currentUser);
      await Promise.all([onReloadReport(), onRefreshAssessments()]);
      setStatusMessage(`Activated Report v${version.versionNumber} (${version.label}).`);
      if (openAfter) onOpenReportPreview();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to activate report version.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteVersion = async (versionId: string) => {
    setErrorBanner(null);
    setBusyAction(`delete_ver_${versionId}`);
    try {
      await AssessmentRepository.deleteReportVersion(assessment.id, versionId);
      setReportVersions((prev) => prev.filter((v) => v.versionId !== versionId));
      setStatusMessage('Report version removed.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to delete report version.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadGeniusInsights = async (file: File | undefined) => {
    if (!file) return;
    setErrorBanner(null);
    setStatusMessage(null);
    setBusyAction('parse_genius');
    try {
      let chakraParsed: ChakraData;
      if (file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name)) {
        const compressed = await compressImageFile(file, 960, 0.8);
        await AssessmentRepository.saveAssessmentMediaItem(assessment.id, {
          mediaId: 'genius_insights',
          fileName: compressed.fileName,
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
        });
        setCrmMedia((prev) => ({
          ...prev,
          genius_insights: {
            mediaId: 'genius_insights',
            fileName: compressed.fileName,
            mimeType: compressed.mimeType,
            dataUrl: compressed.dataUrl,
            uploadedAt: new Date().toISOString(),
          },
        }));
        chakraParsed = await ApiClient.parseGeniusInsightsReport({
          fileName: compressed.fileName,
          imageBase64: compressed.base64,
          mimeType: compressed.mimeType,
        });
      } else {
        const textContent = await file.text();
        chakraParsed = await ApiClient.parseGeniusInsightsReport({
          fileName: file.name,
          textContent: textContent.slice(0, 45000),
        });
      }
      setChakraForm(chakraParsed);
      setNotesBySkill((prev) => ({
        ...prev,
        chakra: chakraParsed.notes,
      }));
      await onSaveSkill(
        {
          skillId: 'chakra',
          status: 'confirmed',
          structuredData: chakraParsed as unknown as Record<string, unknown>,
          verifiedNotes: chakraParsed.notes,
          confirmedByUid: currentUser.uid,
          confirmedByName: currentUser.displayName,
        },
        confirmedCoreCount
      );
      setStatusMessage(
        `Genius Insights "${file.name}" saved & Chakra energy matrix updated.`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Unable to parse Genius Insights file.'
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleFinalize = async () => {
    if (!lockedReport || !editablePhrasing) return;
    setErrorBanner(null);
    setBusyAction('finalize');
    try {
      await onFinalizeReport(editablePhrasing);
      setStatusMessage('Report finalized and pushed to Client Information & Counselling Portal.');
      onOpenReportPreview();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Finalization failed.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Dynamic Client Picker & Full Client Information Hub */}
      <AssessmentClientHub
        assessments={assessments}
        selectedAssessment={assessment}
        staffDirectory={staffDirectory}
        currentUser={currentUser}
        mediaMap={crmMedia}
        versionsCount={reportVersions.length}
        onSelectClient={onSelectClient}
        onRefreshAssessments={onRefreshAssessments}
        onOpenAddClient={onOpenAddClient}
      />

      {/* Header & Stage Progress */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
              <span>{assessment.clientCode}</span>
              <span aria-hidden="true">·</span>
              <span>
                {formatDateDDMMYYYY(assessment.birthDate)} {formatTime12Hour(assessment.birthTime)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {assessment.birthPlace}
                {typeof assessment.altitude === 'number'
                  ? ` (${Math.round(assessment.altitude)}m)`
                  : ''}
              </span>
            </div>
            <h1 className="text-xl font-semibold text-slate-900 mt-1">
              {assessment.clientName} — Assessment &amp; Report Portal
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {!allCoreConfirmed && (
              <button
                type="button"
                disabled={busyAction === 'confirm_all'}
                onClick={() => void handleConfirmAllReviewed()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{busyAction === 'confirm_all' ? 'Confirming 4/4...' : 'Confirm All Reviewed (4/4)'}</span>
              </button>
            )}
            {lockedReport && (
              <button
                type="button"
                onClick={onOpenReportPreview}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Open A4 Report</span>
              </button>
            )}
            <div className="text-xs font-mono text-slate-600 tabular-nums">
              Confirmed: {confirmedCoreCount}/4
            </div>
          </div>
        </div>

        {/* 4-Stage Pipeline Indicator */}
        <div className="mt-5 pt-4 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="flex items-center gap-2 text-emerald-700 font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>1. Client Intake Logged</span>
          </div>
          <div
            className={`flex items-center gap-2 font-medium ${
              allCoreConfirmed ? 'text-emerald-700' : 'text-[#1E3A5F]'
            }`}
          >
            {allCoreConfirmed ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <CircleDot className="w-4 h-4 shrink-0" />
            )}
            <span>2. Four-Skill Verification ({confirmedCoreCount}/4)</span>
          </div>
          <div
            className={`flex items-center gap-2 font-medium ${
              lockedReport ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            {lockedReport ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <Lock className="w-4 h-4 shrink-0" />
            )}
            <span>3. Deterministic Core Lock</span>
          </div>
          <div
            className={`flex items-center gap-2 font-medium ${
              assessment.stage === 'finalized' ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            {assessment.stage === 'finalized' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <FileCheck2 className="w-4 h-4 shrink-0" />
            )}
            <span>4. Phrasing &amp; Final Sign-Off</span>
          </div>
        </div>
      </div>

      {errorBanner && (
        <div className="p-3.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorBanner}</span>
        </div>
      )}

      {statusMessage && (
        <div className="p-3.5 rounded-md bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Client Uploaded Photos & Diagnostic Scans Reference */}
      {(loadingMedia || Object.keys(crmMedia).length > 0) && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <ImageIcon className="w-4 h-4 text-[#1E3A5F]" />
              <span>
                Client Uploaded Photos &amp; Scans ({Object.keys(crmMedia).length})
              </span>
            </div>
            {loadingMedia && (
              <span className="text-[11px] text-slate-500">Loading client media...</span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {(
              [
                { id: 'face', label: 'Face Portrait' },
                { id: 'palm_front', label: 'Right / Front Palm' },
                { id: 'palm_secondary', label: 'Left / Secondary Palm' },
                { id: 'handwriting', label: 'Handwriting Sample' },
                { id: 'genius_insights', label: 'Genius Insights Scan' },
              ] as Array<{ id: AssessmentMediaId; label: string }>
            )
              .map((slot) => ({ ...slot, rec: crmMedia[slot.id] }))
              .filter((entry) => Boolean(entry.rec))
              .map(({ id, label, rec }) => {
                if (!rec) return null;
                const isImg = rec.dataUrl.startsWith('data:image/');
                return (
                  <div
                    key={id}
                    className="border border-slate-200 rounded-md overflow-hidden bg-slate-50 flex flex-col"
                  >
                    {isImg ? (
                      <button
                        type="button"
                        onClick={() => setZoomedMedia(rec)}
                        className="group relative aspect-video w-full bg-slate-100 overflow-hidden"
                      >
                        <img
                          src={rec.dataUrl}
                          alt={label}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                        <div className="absolute inset-0 bg-slate-900/0 group-hover:bg-slate-900/35 transition-colors flex items-center justify-center">
                          <Eye className="w-4 h-4 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </button>
                    ) : (
                      <div className="aspect-video w-full bg-slate-100 flex items-center justify-center text-[11px] font-mono text-slate-600">
                        Data File
                      </div>
                    )}
                    <div className="px-2.5 py-1.5 bg-white border-t border-slate-100">
                      <div className="text-[11px] font-semibold text-slate-800 truncate">
                        {label}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{rec.fileName}</div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Skill Selector & Active Module Editor (Independent Side-by-Side Scroll Panes) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Skill Rail */}
        <div className="lg:col-span-3 space-y-4 lg:sticky lg:top-0 lg:max-h-[calc(100dvh-140px)] lg:overflow-y-auto ek-scroll lg:pr-1">
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
              Core Skill Models ({confirmedCoreCount}/4)
            </div>
            <div className="divide-y divide-slate-200">
              {CORE_SKILLS.map((item) => {
                const rec = skills[item.id];
                const isConfirmed = rec?.status === 'confirmed';
                const isActive = activeSkill === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSkill(item.id)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-2 ${
                      isActive ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{item.label}</div>
                      <div className="text-xs text-slate-500 truncate">{item.subtitle}</div>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        isConfirmed
                          ? 'text-emerald-700'
                          : rec?.status === 'draft'
                            ? 'text-amber-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {isConfirmed ? 'Confirmed' : rec?.status === 'draft' ? 'Draft' : 'Pending'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Add-On Skill Models (Built-in Ichak Adizes PAEI + Custom Add-Ons) */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide">
                Add-On Models ({confirmedAddOnCount}/{totalAddOnCount})
              </span>
              {onOpenSkillModels && (
                <button
                  type="button"
                  onClick={onOpenSkillModels}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-200">
              {/* Built-in Ichak Adizes PAEI Four-Bird Add-On Skill */}
              {(() => {
                const rec = skills.personality;
                const isConfirmed = rec?.status === 'confirmed';
                const isActive = activeSkill === 'personality';
                const ratioVal = skillWeights.personality.adizesPaei;
                return (
                  <button
                    type="button"
                    onClick={() => setActiveSkill('personality')}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-2 ${
                      isActive ? 'bg-[#EEF3F8] text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
                        Ichak Adizes (PAEI)
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        {paeiLiveEval.isComplete
                          ? `${paeiLiveEval.letterCode} · ${paeiLiveEval.combinationSpec.label} · Ratio ${ratioVal}%`
                          : `24-Q Four-Bird Add-On (${paeiLiveEval.answeredCount}/24)`}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        isConfirmed
                          ? 'text-emerald-700'
                          : paeiLiveEval.answeredCount > 0 || rec?.status === 'draft'
                            ? 'text-amber-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {isConfirmed
                        ? 'Confirmed'
                        : paeiLiveEval.answeredCount > 0
                          ? `${paeiLiveEval.answeredCount}/24`
                          : 'Optional'}
                    </span>
                  </button>
                );
              })()}

              {/* Custom Admin-Created Add-On Skill Models */}
              {customSkillDefs.map((def, idx) => {
                const rec = skills[def.id];
                const isConfirmed = rec?.status === 'confirmed';
                const isActive = activeSkill === def.id;
                return (
                  <button
                    key={def.id}
                    type="button"
                    onClick={() => setActiveSkill(def.id)}
                    className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-2 ${
                      isActive ? 'bg-slate-100 text-slate-900' : 'hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
                        0{idx + 7}. {def.title}
                      </div>
                      <div className="text-xs text-slate-500 truncate">
                        Weight {def.weight ?? 12}% · {def.methodology}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        isConfirmed
                          ? 'text-emerald-700'
                          : rec?.status === 'draft'
                            ? 'text-amber-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {isConfirmed ? 'Confirmed' : rec?.status === 'draft' ? 'Draft' : 'Pending'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Active Skill Form (Independently Scrollable) */}
        <div className="lg:col-span-9 bg-white border border-slate-200 rounded-lg p-6 space-y-5 lg:max-h-[calc(100dvh-140px)] lg:overflow-y-auto ek-scroll">
          {isLockedFinal && (
            <div className="p-3 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-700">
              This dossier is finalized. Only a Practice Administrator can modify locked skill inputs.
            </div>
          )}

          {(() => {
            const activeAmbiguity =
              activeSkill === 'face'
                ? faceForm.ambiguityFlag
                : activeSkill === 'palm'
                  ? palmForm.ambiguityFlag
                  : activeSkill === 'handwriting'
                    ? hwForm.ambiguityFlag
                    : undefined;
            if (!activeAmbiguity) return null;
            return (
              <div className="p-3 rounded-md bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                <div>
                  <span className="font-semibold">Ambiguity Flag for Counsellor Review: </span>
                  <span>{activeAmbiguity}</span>
                </div>
              </div>
            );
          })()}

          {/* PERSONALITY (PAEI 24-QUESTION FOUR-BIRD ANALYSIS) */}
          {activeSkill === 'personality' && (
            <PaeiPersonalitySkillForm
              clientName={assessment.clientName}
              birthDate={assessment.birthDate}
              counsellorName={currentUser.displayName}
              value={paeiForm}
              disabled={isLockedFinal}
              onChange={setPaeiForm}
            />
          )}

          {/* FACE READING */}
          {activeSkill === 'face' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Face Reading (Mianxiang Physiognomy)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Verify Upper, Middle, and Lower facial zone proportions before locking.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleImageFileSelect('face', e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busyAction === 'assist_face' || !imageUploads.face || isLockedFinal}
                    onClick={() => void handleBaselineAssistImage('face')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap"
                  >
                    <ScanSearch className="w-3.5 h-3.5" />
                    <span>{busyAction === 'assist_face' ? 'Scoring...' : 'Fill Baseline'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-5">
                  {renderSideMediaPane({
                    title: 'Face Portrait',
                    mediaId: 'face',
                    url: imageUploads.face?.previewUrl,
                    fileName: crmMedia.face?.fileName || 'face-portrait.jpg',
                    mimeType: imageUploads.face?.mimeType || 'image/jpeg',
                  })}
                </div>
                <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Upper Zone (Forehead)</label>
                  <select
                    disabled={isLockedFinal}
                    value={faceForm.upperZone}
                    onChange={(e) => setFaceForm({ ...faceForm, upperZone: e.target.value as FaceReadingData['upperZone'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="broad_expansive">Broad &amp; Expansive (Conceptual)</option>
                    <option value="balanced_smooth">Balanced &amp; Smooth (Harmonious)</option>
                    <option value="compact_focused">Compact &amp; Focused (Tactical)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Middle Zone (Cheeks &amp; Bridge)</label>
                  <select
                    disabled={isLockedFinal}
                    value={faceForm.middleZone}
                    onChange={(e) => setFaceForm({ ...faceForm, middleZone: e.target.value as FaceReadingData['middleZone'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="prominent_cheekbones">Prominent Cheekbones (Executive Drive)</option>
                    <option value="harmonious_bridge">Harmonious Bridge (Relational Balance)</option>
                    <option value="refined_delicate">Refined &amp; Delicate (Observant)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Lower Zone (Jaw &amp; Chin)</label>
                  <select
                    disabled={isLockedFinal}
                    value={faceForm.lowerZone}
                    onChange={(e) => setFaceForm({ ...faceForm, lowerZone: e.target.value as FaceReadingData['lowerZone'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="strong_jawline">Strong Jawline (Execution Stamina)</option>
                    <option value="rounded_empathetic">Rounded Empathetic (Nurturing)</option>
                    <option value="tapered_expressive">Tapered Expressive (Communicative)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Eye Expression</label>
                  <select
                    disabled={isLockedFinal}
                    value={faceForm.eyeExpression}
                    onChange={(e) => setFaceForm({ ...faceForm, eyeExpression: e.target.value as FaceReadingData['eyeExpression'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="calm_receptive">Calm &amp; Receptive (Dove)</option>
                    <option value="piercing_analytical">Piercing &amp; Analytical (Eagle)</option>
                    <option value="warm_radiant">Warm &amp; Radiant (Peacock)</option>
                    <option value="steady_observant">Steady &amp; Observant (Kingfisher)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Forehead Clarity</label>
                  <select
                    disabled={isLockedFinal}
                    value={faceForm.foreheadClarity}
                    onChange={(e) => setFaceForm({ ...faceForm, foreheadClarity: e.target.value as FaceReadingData['foreheadClarity'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="clear_open">Clear &amp; Open</option>
                    <option value="lined_contemplative">Lined &amp; Contemplative</option>
                    <option value="high_imaginative">High &amp; Imaginative</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Verified Temperament Signal</label>
                  <select
                    disabled={isLockedFinal}
                    value={faceForm.primaryTemperamentSignal}
                    onChange={(e) => setFaceForm({ ...faceForm, primaryTemperamentSignal: e.target.value as BirdType })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-medium"
                  >
                    <option value="Dove">Dove</option>
                    <option value="Eagle">Eagle</option>
                    <option value="Owl">Kingfisher</option>
                    <option value="Peacock">Peacock</option>
                  </select>
                </div>
                </div>
              </div>
            </div>
          )}

          {/* PALM READING */}
          {activeSkill === 'palm' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Palm Reading (Chiromancy Ruleset)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Classify elemental hand shape, four major lines, and dominant planetary mount.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Palm</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleImageFileSelect('palm', e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busyAction === 'assist_palm' || !imageUploads.palm || isLockedFinal}
                    onClick={() => void handleBaselineAssistImage('palm')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap"
                  >
                    <ScanSearch className="w-3.5 h-3.5" />
                    <span>{busyAction === 'assist_palm' ? 'Scoring...' : 'Fill Baseline'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-5">
                  {(() => {
                    const activePalmRec =
                      palmViewSlot === 'palm_secondary'
                        ? crmMedia.palm_secondary || crmMedia.palm_front
                        : crmMedia.palm_front || crmMedia.palm_secondary;
                    const activePalmUrl =
                      activePalmRec?.dataUrl?.startsWith('data:image/')
                        ? activePalmRec.dataUrl
                        : imageUploads.palm?.previewUrl;
                    return renderSideMediaPane({
                      title: 'Palm Scan',
                      mediaId: activePalmRec?.mediaId || 'palm_front',
                      url: activePalmUrl,
                      fileName: activePalmRec?.fileName || 'palm-scan.jpg',
                      mimeType: activePalmRec?.mimeType || imageUploads.palm?.mimeType || 'image/jpeg',
                      showPalmToggle: true,
                    });
                  })()}
                </div>
                <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Hand Element</label>
                  <select
                    disabled={isLockedFinal}
                    value={palmForm.handElement}
                    onChange={(e) => setPalmForm({ ...palmForm, handElement: e.target.value as PalmReadingData['handElement'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="Water">Water (Intuitive / Relational)</option>
                    <option value="Earth">Earth (Grounded / Practical)</option>
                    <option value="Air">Air (Analytical / Communicative)</option>
                    <option value="Fire">Fire (Decisive / Visionary)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Heart Line</label>
                  <select
                    disabled={isLockedFinal}
                    value={palmForm.heartLine}
                    onChange={(e) => setPalmForm({ ...palmForm, heartLine: e.target.value as PalmReadingData['heartLine'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="deep_curved_warm">Deep &amp; Curved (Warm Empathy)</option>
                    <option value="straight_measured">Straight &amp; Measured (Objective)</option>
                    <option value="chained_sensitive">Chained / Fine (Sensitive)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Head Line</label>
                  <select
                    disabled={isLockedFinal}
                    value={palmForm.headLine}
                    onChange={(e) => setPalmForm({ ...palmForm, headLine: e.target.value as PalmReadingData['headLine'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="long_sloping_creative">Long &amp; Sloping (Imaginative)</option>
                    <option value="straight_practical">Straight &amp; Practical (Linear Logic)</option>
                    <option value="forked_versatile">Forked (Dual Analytical-Creative)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Life Line</label>
                  <select
                    disabled={isLockedFinal}
                    value={palmForm.lifeLine}
                    onChange={(e) => setPalmForm({ ...palmForm, lifeLine: e.target.value as PalmReadingData['lifeLine'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="wide_sweeping_vital">Wide &amp; Sweeping (Steady Vitality)</option>
                    <option value="close_steady_cautious">Close &amp; Steady (Cautious Pacing)</option>
                    <option value="chained_adaptive">Chained (Adaptive Transitions)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fate Line</label>
                  <select
                    disabled={isLockedFinal}
                    value={palmForm.fateLine}
                    onChange={(e) => setPalmForm({ ...palmForm, fateLine: e.target.value as PalmReadingData['fateLine'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="clear_anchored">Clear &amp; Anchored</option>
                    <option value="branching_multi_path">Branching Multi-Path</option>
                    <option value="subtle_self_directed">Subtle &amp; Self-Directed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Dominant Mount</label>
                  <select
                    disabled={isLockedFinal}
                    value={palmForm.dominantMount}
                    onChange={(e) => setPalmForm({ ...palmForm, dominantMount: e.target.value as PalmReadingData['dominantMount'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="Luna">Luna (Imagination &amp; Empathy)</option>
                    <option value="Venus">Venus (Warmth &amp; Harmony)</option>
                    <option value="Jupiter">Jupiter (Leadership &amp; Ambition)</option>
                    <option value="Saturn">Saturn (Discipline &amp; Structure)</option>
                    <option value="Apollo">Apollo (Expression &amp; Creativity)</option>
                    <option value="Mercury">Mercury (Communication &amp; Strategy)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Verified Temperament Signal</label>
                  <select
                    disabled={isLockedFinal}
                    value={palmForm.primaryTemperamentSignal}
                    onChange={(e) => setPalmForm({ ...palmForm, primaryTemperamentSignal: e.target.value as BirdType })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-medium"
                  >
                    <option value="Dove">Dove</option>
                    <option value="Eagle">Eagle</option>
                    <option value="Owl">Kingfisher</option>
                    <option value="Peacock">Peacock</option>
                  </select>
                </div>
                </div>
              </div>
            </div>
          )}

          {/* HANDWRITING ANALYSIS */}
          {activeSkill === 'handwriting' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Handwriting Analysis (7-Feature Graphology)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Capture all 7 structural features. Section 9 will render as a single cohesive paragraph.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Sample</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => void handleImageFileSelect('handwriting', e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    disabled={busyAction === 'assist_handwriting' || !imageUploads.handwriting || isLockedFinal}
                    onClick={() => void handleBaselineAssistImage('handwriting')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-slate-100 border border-slate-200 rounded-md hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap"
                  >
                    <ScanSearch className="w-3.5 h-3.5" />
                    <span>{busyAction === 'assist_handwriting' ? 'Scoring...' : 'Fill Baseline'}</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                <div className="xl:col-span-5">
                  {renderSideMediaPane({
                    title: 'Handwriting Sample',
                    mediaId: 'handwriting',
                    url: imageUploads.handwriting?.previewUrl,
                    fileName: crmMedia.handwriting?.fileName || 'handwriting-sample.jpg',
                    mimeType: imageUploads.handwriting?.mimeType || 'image/jpeg',
                  })}
                </div>
                <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">1. Top Margin</label>
                  <select
                    disabled={isLockedFinal}
                    value={hwForm.topMargin}
                    onChange={(e) => setHwForm({ ...hwForm, topMargin: e.target.value as HandwritingData['topMargin'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="narrow">Narrow</option>
                    <option value="balanced">Balanced</option>
                    <option value="wide">Wide</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">2. Pen Pressure</label>
                  <select
                    disabled={isLockedFinal}
                    value={hwForm.penPressure}
                    onChange={(e) => setHwForm({ ...hwForm, penPressure: e.target.value as HandwritingData['penPressure'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="light">Light</option>
                    <option value="medium">Medium</option>
                    <option value="heavy">Heavy</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">3. Baseline Angle</label>
                  <select
                    disabled={isLockedFinal}
                    value={hwForm.baselineAngle}
                    onChange={(e) => setHwForm({ ...hwForm, baselineAngle: e.target.value as HandwritingData['baselineAngle'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="ascending">Ascending</option>
                    <option value="level">Level</option>
                    <option value="descending">Descending</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">4. Letter Size</label>
                  <select
                    disabled={isLockedFinal}
                    value={hwForm.letterSize}
                    onChange={(e) => setHwForm({ ...hwForm, letterSize: e.target.value as HandwritingData['letterSize'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">5. Line Spacing</label>
                  <select
                    disabled={isLockedFinal}
                    value={hwForm.lineSpacing}
                    onChange={(e) => setHwForm({ ...hwForm, lineSpacing: e.target.value as HandwritingData['lineSpacing'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="tight">Tight</option>
                    <option value="balanced">Balanced</option>
                    <option value="wide">Wide</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">6. Word Spacing</label>
                  <select
                    disabled={isLockedFinal}
                    value={hwForm.wordSpacing}
                    onChange={(e) => setHwForm({ ...hwForm, wordSpacing: e.target.value as HandwritingData['wordSpacing'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="close">Close</option>
                    <option value="balanced">Balanced</option>
                    <option value="wide">Wide</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">7. Slant Angle</label>
                  <select
                    disabled={isLockedFinal}
                    value={hwForm.slantAngle}
                    onChange={(e) => setHwForm({ ...hwForm, slantAngle: e.target.value as HandwritingData['slantAngle'] })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  >
                    <option value="left_reclined">Left Reclined</option>
                    <option value="vertical">Vertical</option>
                    <option value="right_inclined">Right Inclined</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Verified Temperament Signal</label>
                  <select
                    disabled={isLockedFinal}
                    value={hwForm.primaryTemperamentSignal}
                    onChange={(e) => setHwForm({ ...hwForm, primaryTemperamentSignal: e.target.value as BirdType })}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-medium"
                  >
                    <option value="Dove">Dove</option>
                    <option value="Eagle">Eagle</option>
                    <option value="Owl">Kingfisher</option>
                    <option value="Peacock">Peacock</option>
                  </select>
                </div>
                </div>
              </div>
            </div>
          )}

          {/* ASTROLOGY & NUMEROLOGY */}
          {activeSkill === 'astrology' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Deterministic Astrology &amp; Numerology Engine
                  </h2>
                  <p className="text-xs text-slate-500 font-mono">
                    {formatDateDDMMYYYY(assessment.birthDate)} · {formatTime12Hour(assessment.birthTime)} · {assessment.birthPlace}
                    {typeof assessment.altitude === 'number'
                      ? ` · Alt ${Math.round(assessment.altitude)}m`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyAction === 'astrology' || isLockedFinal}
                  onClick={() => void handleRunAstrology()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>{busyAction === 'astrology' ? 'Computing...' : 'Compute Ephemeris & Dasha'}</span>
                </button>
              </div>

              {astroForm ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-xs text-slate-500">Sidereal Sun</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">{astroForm.sunSign}</div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-xs text-slate-500">Sidereal Moon</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">{astroForm.moonSign}</div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-xs text-slate-500">Ascendant</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">{astroForm.ascendantSign}</div>
                    </div>
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                      <div className="text-xs text-slate-500">Nakshatra</div>
                      <div className="text-sm font-semibold text-slate-900 mt-0.5">
                        {astroForm.nakshatra} (P{astroForm.nakshatraPada})
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="border border-slate-200 rounded-md overflow-hidden">
                      <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                        Planetary Degrees
                      </div>
                      <div className="divide-y divide-slate-200 text-xs">
                        {astroForm.planetaryPositions.map((p) => (
                          <div key={p.body} className="px-3 py-1.5 flex justify-between">
                            <span className="font-medium text-slate-700">{p.body}</span>
                            <span className="font-mono text-slate-600 tabular-nums">
                              {p.sign} {p.degree}°
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="border border-slate-200 rounded-md overflow-hidden">
                      <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-700">
                        Vimshottari Dasha (0–80 Years)
                      </div>
                      <div className="divide-y divide-slate-200 text-xs max-h-60 overflow-y-auto">
                        {astroForm.dashaTimeline.map((d) => (
                          <div key={`${d.planet}-${d.startAge}`} className="px-3 py-1.5 flex justify-between gap-2">
                            <span className="font-medium text-slate-800">{d.planet}</span>
                            <span className="font-mono text-slate-600 tabular-nums">
                              Age {d.startAge}–{d.endAge} ({d.startYear}–{d.endYear})
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-slate-700">
                      <span className="font-semibold">Numerology:</span> Birth #{astroForm.numerology.birthNumber} · Life Path #{astroForm.numerology.lifePathNumber} · Lucky Numbers {astroForm.numerology.luckyNumbers.join(', ')}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Verified Temperament Signal</label>
                      <select
                        disabled={isLockedFinal}
                        value={astroForm.primaryTemperamentSignal}
                        onChange={(e) => setAstroForm({ ...astroForm, primaryTemperamentSignal: e.target.value as BirdType })}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-medium"
                      >
                        <option value="Dove">Dove</option>
                        <option value="Eagle">Eagle</option>
                        <option value="Owl">Kingfisher</option>
                        <option value="Peacock">Peacock</option>
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-8 border border-dashed border-slate-300 rounded-md text-center text-xs text-slate-600">
                  Click &quot;Compute Ephemeris &amp; Dasha&quot; to run deterministic sidereal astrology and numerology calculations from the client&apos;s verified birth coordinates.
                </div>
              )}
            </div>
          )}

          {/* VOICE ACOUSTICS */}
          {activeSkill === 'voice' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Voice Acoustic Profiling
                  </h2>
                  <p className="text-xs text-slate-500">
                    Record a voice sample or upload audio (.wav / .mp3) to extract pitch, RMS, pause ratio, and onset rate.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isLockedFinal}
                    onClick={() => void handleToggleRecording()}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                      isRecording
                        ? 'bg-red-600 text-white hover:bg-red-700'
                        : 'bg-[#1E3A5F] text-white hover:bg-[#162C49]'
                    }`}
                  >
                    {isRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{isRecording ? 'Stop Recording' : 'Record Voice'}</span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer whitespace-nowrap">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Audio</span>
                    <input
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleAudioBlob(file);
                      }}
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Duration (sec)</label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={isLockedFinal}
                    value={voiceForm.durationSeconds}
                    onChange={(e) => setVoiceForm({ ...voiceForm, durationSeconds: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pitch Mean (Hz)</label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={isLockedFinal}
                    value={voiceForm.pitchHzMean}
                    onChange={(e) => setVoiceForm({ ...voiceForm, pitchHzMean: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pitch Std Dev (Hz)</label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={isLockedFinal}
                    value={voiceForm.pitchHzStd}
                    onChange={(e) => setVoiceForm({ ...voiceForm, pitchHzStd: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Energy RMS</label>
                  <input
                    type="number"
                    step="0.001"
                    disabled={isLockedFinal}
                    value={voiceForm.energyRms}
                    onChange={(e) => setVoiceForm({ ...voiceForm, energyRms: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Pause Ratio (0–1)</label>
                  <input
                    type="number"
                    step="0.01"
                    disabled={isLockedFinal}
                    value={voiceForm.pauseRatio}
                    onChange={(e) => setVoiceForm({ ...voiceForm, pauseRatio: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Onset Rate (/sec)</label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={isLockedFinal}
                    value={voiceForm.onsetRatePerSec}
                    onChange={(e) => setVoiceForm({ ...voiceForm, onsetRatePerSec: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Spectral Centroid (Hz)</label>
                  <input
                    type="number"
                    step="1"
                    disabled={isLockedFinal}
                    value={voiceForm.spectralCentroidHz}
                    onChange={(e) => setVoiceForm({ ...voiceForm, spectralCentroidHz: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Verified Temperament Signal</label>
                  <select
                    disabled={isLockedFinal}
                    value={voiceForm.primaryTemperamentSignal}
                    onChange={(e) => setVoiceForm({ ...voiceForm, primaryTemperamentSignal: e.target.value as BirdType })}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md font-medium"
                  >
                    <option value="Dove">Dove</option>
                    <option value="Eagle">Eagle</option>
                    <option value="Owl">Kingfisher</option>
                    <option value="Peacock">Peacock</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* CHAKRA (OPTIONAL / GENIUS INSIGHTS) */}
          {activeSkill === 'chakra' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Chakra Analysis (Genius Insights Bio-Scan &amp; Section 10)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Upload a Genius Insights voice/bio-scan export to populate Chakra balance scores automatically, or edit scores manually.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] cursor-pointer whitespace-nowrap shrink-0">
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {busyAction === 'parse_genius'
                      ? 'Analyzing Genius Insights...'
                      : 'Upload Genius Insights File'}
                  </span>
                  <input
                    type="file"
                    accept=".txt,.csv,.json,.md,image/jpeg,image/png,image/webp"
                    disabled={isLockedFinal || busyAction === 'parse_genius'}
                    className="hidden"
                    onChange={(e) => void handleUploadGeniusInsights(e.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={isLockedFinal}
                    checked={chakraForm.provided}
                    onChange={(e) => setChakraForm({ ...chakraForm, provided: e.target.checked })}
                    className="rounded border-slate-300 text-[#1E3A5F]"
                  />
                  <span>Include 7-Chakra numeric balance scores</span>
                </label>
                <span className="text-xs font-medium text-slate-600">
                  {chakraForm.provided || crmMedia.genius_insights?.dataUrl?.startsWith('data:image/')
                    ? 'Chakra input present — 7 Chakras page will be added automatically to the final report.'
                    : 'No Chakra screenshot or scores added — 7 Chakras page will be omitted.'}
                </span>
              </div>

              {(chakraForm.provided || crmMedia.genius_insights?.dataUrl?.startsWith('data:image/')) && (
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start pt-2">
                  {crmMedia.genius_insights?.dataUrl?.startsWith('data:image/') && (
                    <div className={chakraForm.provided ? 'xl:col-span-5' : 'xl:col-span-7'}>
                      {renderSideMediaPane({
                        title: 'Genius Insights Chakra Screenshot',
                        mediaId: 'genius_insights',
                        url: crmMedia.genius_insights.dataUrl,
                        fileName: crmMedia.genius_insights.fileName || 'genius-insights.png',
                        mimeType: crmMedia.genius_insights.mimeType || 'image/png',
                      })}
                    </div>
                  )}
                  {chakraForm.provided && chakraForm.centers && (
                    <div
                      className={`${
                        crmMedia.genius_insights?.dataUrl?.startsWith('data:image/')
                          ? 'xl:col-span-7'
                          : 'xl:col-span-12'
                      } grid grid-cols-1 sm:grid-cols-2 gap-3`}
                    >
                      {chakraForm.centers.map((center, idx) => (
                        <div key={center.name} className="p-3 border border-slate-200 rounded-md flex items-center justify-between gap-3">
                          <span className="text-xs font-medium text-slate-700">{center.name}</span>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            disabled={isLockedFinal}
                            value={center.balanceScore}
                            onChange={(e) => {
                              const score = Math.max(0, Math.min(100, Number(e.target.value)));
                              const next = [...(chakraForm.centers || [])];
                              next[idx] = {
                                ...center,
                                balanceScore: score,
                                state: score >= 65 ? 'Balanced' : score >= 45 ? 'Underactive' : 'Overactive',
                              };
                              setChakraForm({ ...chakraForm, centers: next });
                            }}
                            className="w-20 px-2 py-1 text-xs font-mono border border-slate-300 rounded text-right"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* DYNAMIC ADD-ON SKILL MODEL FORM */}
          {!(CORE_SKILL_IDS as readonly string[]).includes(activeSkill) &&
            skillDefinitions[activeSkill] && (() => {
              const def = skillDefinitions[activeSkill];
              const form: CustomSkillInputData = customForms[activeSkill] || {
                primaryTemperamentSignal: 'Dove',
                score: 78,
                leftBrainBias: 50,
                vakBias: 'Balanced',
                learningBias: 'Integrative',
                findings: '',
                fieldValues: {},
              };
              const updateCustomForm = (patch: Partial<CustomSkillInputData>) => {
                setCustomForms((prev) => ({
                  ...prev,
                  [activeSkill]: { ...form, ...patch },
                }));
              };
              const rightBrainBias = 100 - form.leftBrainBias;

              return (
                <div className="space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-200">
                    <div>
                      <h2 className="text-base font-semibold text-slate-900">
                        {def.title}
                      </h2>
                      <p className="text-xs text-slate-500">
                        Add-On Skill Model v{def.version} · {def.methodology} · Report Weight {def.weight ?? 12}%
                      </p>
                    </div>
                    <div className="text-xs font-mono text-[#1E3A5F] tabular-nums">
                      Report Section: {def.reportSectionTitle || def.title}
                    </div>
                  </div>

                  {/* Live Model Output Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-md p-3 text-xs">
                    <div>
                      <div className="text-slate-500">Bird Signal</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {BIRD_ARCHETYPE_PROFILES[form.primaryTemperamentSignal].displayName}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Model Score</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {form.score} / 100
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Brain Split</div>
                      <div className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        L {form.leftBrainBias}% · R {rightBrainBias}%
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">VAK / Learning</div>
                      <div className="font-semibold text-slate-900 mt-0.5">
                        {form.vakBias} · {form.learningBias}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Primary Four-Bird Signal
                      </label>
                      <select
                        disabled={isLockedFinal}
                        value={form.primaryTemperamentSignal}
                        onChange={(e) =>
                          updateCustomForm({
                            primaryTemperamentSignal: e.target.value as BirdType,
                          })
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                      >
                        <option value="Eagle">Eagle — D (Dominance)</option>
                        <option value="Peacock">Peacock — I (Influence)</option>
                        <option value="Dove">Dove — S (Steadiness)</option>
                        <option value="Owl">Kingfisher — C (Compliant)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Overall Skill Model Score (0–100)
                      </label>
                      <div className="flex items-center gap-3">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          disabled={isLockedFinal}
                          value={form.score}
                          onChange={(e) => updateCustomForm({ score: Number(e.target.value) })}
                          className="flex-1"
                        />
                        <input
                          type="number"
                          min={0}
                          max={100}
                          disabled={isLockedFinal}
                          value={form.score}
                          onChange={(e) =>
                            updateCustomForm({
                              score: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                            })
                          }
                          className="w-20 px-2.5 py-1.5 text-sm font-mono border border-slate-300 rounded-md text-right tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Brain Dominance Split (Left {form.leftBrainBias}% / Right {rightBrainBias}%)
                      </label>
                      <input
                        type="range"
                        min={15}
                        max={85}
                        disabled={isLockedFinal}
                        value={form.leftBrainBias}
                        onChange={(e) =>
                          updateCustomForm({ leftBrainBias: Number(e.target.value) })
                        }
                        className="w-full"
                      />
                      <div className="flex justify-between text-[11px] text-slate-500 mt-0.5">
                        <span>More Right-Brain</span>
                        <span>Balanced 50/50</span>
                        <span>More Left-Brain</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          VAK Channel Bias
                        </label>
                        <select
                          disabled={isLockedFinal}
                          value={form.vakBias}
                          onChange={(e) =>
                            updateCustomForm({
                              vakBias: e.target.value as CustomSkillInputData['vakBias'],
                            })
                          }
                          className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                        >
                          <option value="Balanced">Balanced</option>
                          <option value="Visual">Visual</option>
                          <option value="Auditory">Auditory</option>
                          <option value="Kinesthetic">Kinesthetic</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Learning Bias
                        </label>
                        <select
                          disabled={isLockedFinal}
                          value={form.learningBias}
                          onChange={(e) =>
                            updateCustomForm({
                              learningBias: e.target.value as CustomSkillInputData['learningBias'],
                            })
                          }
                          className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-md bg-white"
                        >
                          <option value="Cognitive">Cognitive</option>
                          <option value="Affective">Affective</option>
                          <option value="Reflective">Reflective</option>
                          <option value="Integrative">Integrative</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Custom Scoring Parameters */}
                  {def.customFields && def.customFields.length > 0 && (
                    <div className="border-t border-slate-200 pt-4 space-y-3">
                      <div className="text-xs font-semibold text-slate-800">
                        Model Parameters (Printed in Final Report)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {def.customFields.map((field) => {
                          const val = form.fieldValues?.[field.key] ?? (field.type === 'scale' ? 75 : '');
                          return (
                            <div key={field.key}>
                              <label className="block text-xs font-medium text-slate-700 mb-1">
                                {field.label}
                              </label>
                              {field.type === 'scale' ? (
                                <div className="flex items-center gap-2.5">
                                  <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    disabled={isLockedFinal}
                                    value={Number(val) || 0}
                                    onChange={(e) =>
                                      updateCustomForm({
                                        fieldValues: {
                                          ...(form.fieldValues || {}),
                                          [field.key]: Number(e.target.value),
                                        },
                                      })
                                    }
                                    className="flex-1"
                                  />
                                  <span className="w-12 text-right font-mono text-xs text-slate-800 tabular-nums">
                                    {Number(val) || 0}%
                                  </span>
                                </div>
                              ) : field.type === 'select' ? (
                                <select
                                  disabled={isLockedFinal}
                                  value={String(val)}
                                  onChange={(e) =>
                                    updateCustomForm({
                                      fieldValues: {
                                        ...(form.fieldValues || {}),
                                        [field.key]: e.target.value,
                                      },
                                    })
                                  }
                                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                                >
                                  {(field.options || ['Low', 'Moderate', 'High']).map((opt) => (
                                    <option key={opt} value={opt}>
                                      {opt}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <input
                                  type="text"
                                  disabled={isLockedFinal}
                                  value={String(val)}
                                  onChange={(e) =>
                                    updateCustomForm({
                                      fieldValues: {
                                        ...(form.fieldValues || {}),
                                        [field.key]: e.target.value,
                                      },
                                    })
                                  }
                                  placeholder="Enter observation..."
                                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                                />
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Model Output Findings (Included Directly in Final Report)
                    </label>
                    <textarea
                      rows={3}
                      disabled={isLockedFinal}
                      value={form.findings}
                      onChange={(e) => updateCustomForm({ findings: e.target.value })}
                      placeholder="Summarize what this skill model observed for the client..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                </div>
              );
            })()}

          {/* Practitioner Verified Notes & Save / Confirm Controls */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Counsellor Observation Notes
              </label>
              <textarea
                rows={2}
                disabled={isLockedFinal}
                maxLength={VOLUMETRIC_LIMITS.VERIFIED_NOTES_MAX}
                value={notesBySkill[activeSkill] || ''}
                onChange={(e) =>
                  setNotesBySkill((prev) => ({ ...prev, [activeSkill]: e.target.value }))
                }
                placeholder="Document specific structural observations or verification remarks..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-500">
                {skills[activeSkill]?.status === 'confirmed'
                  ? `Confirmed by ${skills[activeSkill]?.confirmedByName}`
                  : 'Counsellor confirmation is required before locking the core report.'}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(() => {
                  const orderedSkillIds: SkillId[] = [
                    ...CORE_SKILLS.map((c) => c.id),
                    'personality',
                    ...customSkillDefs.map((d) => d.id),
                  ];
                  const idx = orderedSkillIds.indexOf(activeSkill);
                  const prevId = idx > 0 ? orderedSkillIds[idx - 1] : null;
                  const nextId =
                    idx >= 0 && idx < orderedSkillIds.length - 1
                      ? orderedSkillIds[idx + 1]
                      : null;
                  return (
                    <div className="inline-flex items-center border border-slate-200 rounded-md overflow-hidden mr-1">
                      <button
                        type="button"
                        disabled={!prevId}
                        onClick={() => prevId && setActiveSkill(prevId)}
                        className="px-2 py-2 text-xs text-slate-600 bg-white hover:bg-slate-50 disabled:opacity-40"
                        title="Previous skill model"
                      >
                        <ChevronLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={!nextId}
                        onClick={() => nextId && setActiveSkill(nextId)}
                        className="px-2 py-2 text-xs text-slate-600 bg-white hover:bg-slate-50 border-l border-slate-200 disabled:opacity-40"
                        title="Next skill model"
                      >
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })()}
                <button
                  type="button"
                  disabled={isLockedFinal || busyAction === `save_${activeSkill}`}
                  onClick={() => void handleSaveSkillStatus(activeSkill, 'draft')}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap"
                >
                  Save Draft
                </button>
                <button
                  type="button"
                  disabled={isLockedFinal || busyAction === `save_${activeSkill}`}
                  onClick={() => void handleSaveSkillStatus(activeSkill, 'confirmed')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Confirm &amp; Lock Skill</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Stage 3 & 4: Pre-Report Skill Attribution, Editable Ratios & Final Report Synthesis */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Pre-Report Attribution &amp; Final Report Synthesis ({confirmedCoreCount}/4 Core · {confirmedAddOnCount}/{totalAddOnCount} Add-On)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Inspect exactly which result comes from which skill and at what ratio before building the report. Edit any ratio slider below to see the Four-Bird Personality Type and Brain Dominance recalculate live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setWeightsOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border whitespace-nowrap ${
                weightsOpen
                  ? 'bg-[#EEF3F8] text-[#1E3A5F] border-[#1E3A5F]/30'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{weightsOpen ? 'Hide Ratio Editor' : 'Show Ratio Editor'}</span>
            </button>
            <button
              type="button"
              disabled={!allCoreConfirmed || isLockedFinal || Boolean(busyAction)}
              onClick={() => void handleGenerateEkasaGlobalReport()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'generate_ekasa_report'
                  ? 'Building Final Report...'
                  : 'Build Final Report'}
              </span>
            </button>

            <button
              type="button"
              disabled={!allCoreConfirmed || isLockedFinal || Boolean(busyAction)}
              onClick={() => void handleCompileLockedCore()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>
                {busyAction === 'compile_core'
                  ? 'Locking Scores...'
                  : lockedReport
                    ? 'Recalculate Scores'
                    : 'Lock Model Scores'}
              </span>
            </button>

            {lockedReport && (
              <button
                type="button"
                disabled={isLockedFinal || Boolean(busyAction)}
                onClick={() => void handleGenerateNarrativePhrasing()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-slate-900 bg-slate-100 border border-slate-300 rounded-md hover:bg-slate-200 disabled:opacity-50 whitespace-nowrap"
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>
                  {busyAction === 'phrase_narrative' ? 'Updating Text...' : 'Rebuild Report Text'}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Live Pre-Report Skill Attribution & Editable Ratio Preview (Always Visible Before Report Generation) */}
        {weightsOpen && (() => {
          const p = skillWeights.personality;
          const b = skillWeights.brainDominance;
          const adizesActive = paeiLiveEval.isComplete;
          const pActiveTotal = Math.max(
            1,
            p.face + p.handwriting + p.astrology + (adizesActive ? p.adizesPaei : 0) + p.palm
          );
          const bTotal = Math.max(1, b.palm + b.handwriting + b.face + b.astrology);
          const norm = (v: number, t: number) => Math.round((v / t) * 100);

          const pSources = livePreview?.skillAttribution?.personalitySources ?? [];
          const bSources = livePreview?.skillAttribution?.brainSources ?? [];
          const sectionMap = livePreview?.skillAttribution?.sectionMap ?? [];

          const findPSource = (key: string) => pSources.find((s) => s.skillId === key);
          const findBSource = (key: string) => bSources.find((s) => s.skillId === key);

          const personalityRows: Array<{
            key: keyof SkillWeightConfig['personality'];
            label: string;
            hint: string;
            isAddOn?: boolean;
          }> = [
            { key: 'face', label: 'Face Reading (Mianxiang)', hint: 'Default 35% · Core Personality' },
            { key: 'handwriting', label: 'Handwriting (7-Feature)', hint: 'Default 35% · Core Personality' },
            { key: 'astrology', label: 'Horoscope (Sidereal / Dasha)', hint: 'Default 30% · Core Personality' },
            {
              key: 'adizesPaei',
              label: 'Ichak Adizes (PAEI Add-On)',
              hint: adizesActive
                ? `24-Q Complete · ${paeiLiveEval.letterCode} (${paeiLiveEval.combinationSpec.label})`
                : `Optional Add-On (${paeiLiveEval.answeredCount}/24 answered)`,
              isAddOn: true,
            },
            { key: 'palm', label: 'Palmistry (Lines & Mounts)', hint: 'Default 0% for Personality (100% Brain)' },
          ];

          const brainRows: Array<{
            key: keyof SkillWeightConfig['brainDominance'];
            label: string;
            hint: string;
          }> = [
            { key: 'palm', label: 'Palmistry (Lines & Mounts)', hint: 'Default 100% · Primary Brain Dominance' },
            { key: 'handwriting', label: 'Handwriting (7-Feature)', hint: 'Default 0% · Optional blend' },
            { key: 'face', label: 'Face Reading (Mianxiang)', hint: 'Default 0% · Optional blend' },
            { key: 'astrology', label: 'Horoscope (Sidereal / Dasha)', hint: 'Default 0% · Optional blend' },
          ];

          const birdBars: Array<{ bird: BirdType; label: string; pct: number; color: string }> = [
            { bird: 'Eagle', label: 'Eagle', pct: livePreview?.birdDistribution?.Eagle ?? 25, color: 'bg-[#1E3A5F]' },
            { bird: 'Owl', label: formatBirdName('Owl'), pct: livePreview?.birdDistribution?.Owl ?? 25, color: 'bg-[#0F766E]' },
            { bird: 'Peacock', label: 'Peacock', pct: livePreview?.birdDistribution?.Peacock ?? 25, color: 'bg-[#B45309]' },
            { bird: 'Dove', label: 'Dove', pct: livePreview?.birdDistribution?.Dove ?? 25, color: 'bg-[#475569]' },
          ];

          return (
            <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-4">
              {/* Live Pre-Report Result Banner */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-md p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#1E3A5F]">
                      Live Pre-Report Personality Type
                    </span>
                    {previewLoading && (
                      <span className="text-[10px] font-mono text-slate-400">Updating...</span>
                    )}
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <div className="text-lg font-semibold text-slate-900">
                      {livePreview
                        ? formatBirdPairLabel(livePreview.innerBird, livePreview.outerBird)
                        : 'Calculating...'}
                    </div>
                    {livePreview?.paeiProfile && (
                      <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-[#EEF3F8] text-[#1E3A5F] border border-[#1E3A5F]/20">
                        PAEI {livePreview.paeiProfile.letterCode}
                      </span>
                    )}
                  </div>
                  <div className="flex h-2 w-full rounded-full overflow-hidden bg-slate-100">
                    {birdBars.map((bar) => (
                      <div
                        key={bar.bird}
                        style={{ width: `${bar.pct}%` }}
                        className={`${bar.color} transition-all duration-200`}
                        title={`${bar.label}: ${bar.pct}%`}
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-[11px]">
                    {birdBars.map((bar) => (
                      <div key={`chip-${bar.bird}`} className="flex items-center justify-between px-1.5 py-1 rounded bg-slate-50 border border-slate-200">
                        <span className="text-slate-600 truncate">{bar.label}</span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums">{bar.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-4 bg-white border border-slate-200 rounded-md p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-[#0F766E]">
                      Live Pre-Report Brain Dominance
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      Palm {norm(b.palm, bTotal)}%
                    </span>
                  </div>
                  <div className="text-lg font-semibold text-slate-900">
                    {livePreview?.brainDominance?.dominantSide ?? 'Calculating...'}
                  </div>
                  <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-slate-100">
                    <div
                      style={{ width: `${livePreview?.brainDominance?.leftBrainPct ?? 50}%` }}
                      className="bg-[#0F766E] transition-all duration-200"
                    />
                    <div
                      style={{ width: `${livePreview?.brainDominance?.rightBrainPct ?? 50}%` }}
                      className="bg-[#D97706] transition-all duration-200"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs font-mono font-semibold tabular-nums">
                    <span className="text-[#0F766E]">
                      Left Brain: {livePreview?.brainDominance?.leftBrainPct ?? 50}%
                    </span>
                    <span className="text-[#B45309]">
                      Right Brain: {livePreview?.brainDominance?.rightBrainPct ?? 50}%
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-3 bg-white border border-slate-200 rounded-md p-3.5 flex flex-col justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                      Ichak Adizes (PAEI Add-On)
                    </div>
                    {adizesActive ? (
                      <div className="mt-1.5 space-y-0.5">
                        <div className="text-sm font-semibold text-slate-900">
                          {paeiLiveEval.combinationSpec.label} ({paeiLiveEval.letterCode})
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Blend ratio: <span className="font-mono font-semibold text-[#1E3A5F]">{norm(p.adizesPaei, pActiveTotal)}%</span> · Raw Pages 07A–07B attached
                        </div>
                      </div>
                    ) : (
                      <div className="mt-1.5 text-xs text-slate-500">
                        {paeiLiveEval.answeredCount}/24 answered. Complete the Add-On questionnaire to blend Ichak Adizes PAEI &amp; append raw Pages 07A–07B.
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveSkill('personality')}
                    className="w-full px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] border border-[#1E3A5F]/20 rounded hover:bg-[#E2ECF6]"
                  >
                    {adizesActive ? 'Review Ichak Adizes Add-On' : 'Open Ichak Adizes (PAEI Add-On)'}
                  </button>
                </div>
              </div>

              {previewAstroPending && (
                <div className="px-3 py-2 rounded-md bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center justify-between gap-2">
                  <span>
                    Horoscope (04. Astrology) has not been computed yet — preview is using a neutral baseline for Horoscope&apos;s {norm(p.astrology, pActiveTotal)}% share.
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveSkill('astrology')}
                    className="font-semibold underline whitespace-nowrap"
                  >
                    Compute 04. Astrology
                  </button>
                </div>
              )}

              {/* Quick Ratio Presets */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-semibold text-slate-600 uppercase tracking-wide mr-1">
                    Ratio Presets:
                  </span>
                  <button
                    type="button"
                    disabled={isLockedFinal}
                    onClick={() => setSkillWeights(DEFAULT_SKILL_WEIGHTS)}
                    className="px-2.5 py-1 text-[11px] font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-50"
                  >
                    EKASA Default (Face 35 / HW 35 / Astro 30 · Palm 100% Brain)
                  </button>
                  <button
                    type="button"
                    disabled={isLockedFinal}
                    onClick={() =>
                      setSkillWeights({
                        personality: { face: 25, handwriting: 25, astrology: 25, adizesPaei: 25, palm: 0, voice: 0 },
                        brainDominance: { palm: 100, handwriting: 0, face: 0, astrology: 0, voice: 0 },
                      })
                    }
                    className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-50"
                  >
                    Blend Ichak Adizes 25%
                  </button>
                  <button
                    type="button"
                    disabled={isLockedFinal}
                    onClick={() =>
                      setSkillWeights({
                        personality: { face: 20, handwriting: 15, astrology: 15, adizesPaei: 50, palm: 0, voice: 0 },
                        brainDominance: { palm: 100, handwriting: 0, face: 0, astrology: 0, voice: 0 },
                      })
                    }
                    className="px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-50"
                  >
                    Ichak Adizes 50%
                  </button>
                </div>
                <button
                  type="button"
                  disabled={isLockedFinal}
                  onClick={() => setSkillWeights(DEFAULT_SKILL_WEIGHTS)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-100 disabled:opacity-50"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Defaults</span>
                </button>
              </div>

              {/* Editable Skill Ratio Sliders (Personality Type + Brain Dominance) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Personality Type Editable Ratios */}
                <div className="bg-white border border-slate-200 rounded-md p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#1E3A5F]">
                    <span>Personality Type Skill Ratios (Normalized to 100%)</span>
                    <span className="font-mono text-[11px] text-slate-500">Total 100%</span>
                  </div>
                  {personalityRows.map((r) => {
                    const src = findPSource(r.key);
                    const effPct =
                      r.key === 'adizesPaei' && !adizesActive
                        ? 0
                        : src?.ratioPct ?? norm(p[r.key], pActiveTotal);
                    return (
                      <div key={`p-${r.key}`} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <span className="font-medium text-slate-800">{r.label}</span>
                            {r.isAddOn && (
                              <span className="ml-1.5 px-1.5 py-0.5 text-[10px] font-semibold rounded bg-[#EEF3F8] text-[#1E3A5F]">
                                Add-On
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] font-mono text-slate-600 shrink-0">
                            {src?.signalSummary || (r.isAddOn && !adizesActive ? 'Not filled' : '—')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 text-xs">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            disabled={isLockedFinal}
                            value={p[r.key]}
                            onChange={(e) =>
                              setSkillWeights((prev) => ({
                                ...prev,
                                personality: { ...prev.personality, [r.key]: Number(e.target.value) },
                              }))
                            }
                            className="flex-1 accent-[#1E3A5F]"
                          />
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={5}
                            disabled={isLockedFinal}
                            value={p[r.key]}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                              setSkillWeights((prev) => ({
                                ...prev,
                                personality: { ...prev.personality, [r.key]: nextVal },
                              }));
                            }}
                            aria-label={`${r.label} personality ratio weight`}
                            className="w-14 px-1.5 py-0.5 text-right text-xs font-mono border border-slate-300 rounded bg-white text-slate-900"
                          />
                          <span
                            className={`w-11 text-right font-mono font-semibold tabular-nums ${
                              effPct > 0 ? 'text-[#1E3A5F]' : 'text-slate-400'
                            }`}
                            title="Effective normalized ratio applied to final Personality Type"
                          >
                            {effPct}%
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">{r.hint}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Brain Dominance Editable Ratios */}
                <div className="bg-white border border-slate-200 rounded-md p-3.5 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#0F766E]">
                    <span>Brain Dominance Skill Ratios (Normalized to 100%)</span>
                    <span className="font-mono text-[11px] text-slate-500">Total 100%</span>
                  </div>
                  {brainRows.map((r) => {
                    const src = findBSource(r.key);
                    const effPct = src?.ratioPct ?? norm(b[r.key], bTotal);
                    return (
                      <div key={`b-${r.key}`} className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-slate-800">{r.label}</span>
                          <span className="text-[11px] font-mono text-slate-600 shrink-0">
                            {src?.signalSummary || '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 text-xs">
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            disabled={isLockedFinal}
                            value={b[r.key]}
                            onChange={(e) =>
                              setSkillWeights((prev) => ({
                                ...prev,
                                brainDominance: { ...prev.brainDominance, [r.key]: Number(e.target.value) },
                              }))
                            }
                            className="flex-1 accent-[#0F766E]"
                          />
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step={5}
                            disabled={isLockedFinal}
                            value={b[r.key]}
                            onChange={(e) => {
                              const nextVal = Math.max(0, Math.min(100, Number(e.target.value) || 0));
                              setSkillWeights((prev) => ({
                                ...prev,
                                brainDominance: { ...prev.brainDominance, [r.key]: nextVal },
                              }));
                            }}
                            aria-label={`${r.label} brain dominance ratio weight`}
                            className="w-14 px-1.5 py-0.5 text-right text-xs font-mono border border-slate-300 rounded bg-white text-slate-900"
                          />
                          <span
                            className={`w-11 text-right font-mono font-semibold tabular-nums ${
                              effPct > 0 ? 'text-[#0F766E]' : 'text-slate-400'
                            }`}
                            title="Effective normalized ratio applied to final Brain Dominance"
                          >
                            {effPct}%
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400">{r.hint}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Pre-Report Source Attribution Table: Which Result Comes From Which Skill & Ratio */}
              {sectionMap.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
                  <div className="px-3.5 py-2 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-700">
                      Pre-Report Attribution Map — Which Result Comes From Which Skills &amp; Ratio
                    </span>
                    <span className="text-[10px] font-mono text-slate-500">
                      Live before generating report
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[11px] text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-3.5 py-2 font-semibold">Report Result Section</th>
                          <th className="px-3.5 py-2 font-semibold">Source Skills &amp; Ratio</th>
                          <th className="px-3.5 py-2 font-semibold">Live Output Preview</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {sectionMap.map((row) => (
                          <tr key={row.resultArea} className="hover:bg-slate-50/70">
                            <td className="px-3.5 py-2 font-medium text-slate-900 whitespace-nowrap">
                              {row.resultArea}
                            </td>
                            <td className="px-3.5 py-2 font-mono text-[11px] text-slate-600">
                              {row.sources
                                .map((s) => `${s.skillLabel} ${s.ratioPct}%`)
                                .join(' + ')}
                            </td>
                            <td className="px-3.5 py-2 font-medium text-[#1E3A5F]">
                              {row.primaryOutput}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* Dynamic Report Pages Builder & Multi-Version Publisher */}
        <DynamicReportBuilderPanel
          layout={reportLayout}
          onChangeLayout={setReportLayout}
          hasPaeiProfile={paeiLiveEval.isComplete}
          hasCustomSkills={confirmedCustomCount > 0}
          versions={reportVersions}
          loadingVersions={loadingVersions}
          activeReport={lockedReport}
          versionLabel={versionLabel}
          onChangeVersionLabel={setVersionLabel}
          onBuildAndAddVersion={handleBuildAndAddVersion}
          onActivateVersion={handleActivateVersion}
          onDeleteVersion={handleDeleteVersion}
          canBuild={allCoreConfirmed && Boolean(astroForm)}
          busyAction={busyAction}
        />

        {/* Per-Report 5-Gate QA Checklist (Persisted to Firestore per client) */}
        <ReportChecklistPanel
          assessment={assessment}
          skills={skills}
          mediaMap={crmMedia}
          lockedReport={lockedReport}
          currentUser={currentUser}
          defaultExpanded={false}
          onChecklistSaved={() => {
            void onRefreshAssessments();
          }}
          onOpenSopGuide={onOpenSkillModels}
        />

        {lockedReport && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-500">
                  Four-Bird Type{lockedReport.coreData.paeiProfile ? ` · PAEI ${lockedReport.coreData.paeiProfile.letterCode}` : ''}
                </div>
                <div className="text-sm font-semibold text-slate-900 mt-0.5">
                  {formatBirdPairLabel(lockedReport.coreData.innerBird, lockedReport.coreData.outerBird)}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-500">Brain Dominance</div>
                <div className="text-sm font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {lockedReport.coreData.brainDominance
                    ? `L ${lockedReport.coreData.brainDominance.leftBrainPct}% · R ${lockedReport.coreData.brainDominance.rightBrainPct}%`
                    : 'Balanced'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-500">VAK Channel</div>
                <div className="text-xs font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                  {lockedReport.coreData.knowledgeAcquiring
                    ? `V:${lockedReport.coreData.knowledgeAcquiring.visualPct}% A:${lockedReport.coreData.knowledgeAcquiring.auditoryPct}% K:${lockedReport.coreData.knowledgeAcquiring.kinestheticPct}%`
                    : 'Pending'}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-500">Leadership (100%)</div>
                <div className="text-xs font-mono text-slate-800 mt-1 tabular-nums">
                  {lockedReport.coreData.leadershipPairs
                    ? `Rel:${lockedReport.coreData.leadershipPairs.relationshipPct}% / Task:${lockedReport.coreData.leadershipPairs.taskPct}%`
                    : `R:${lockedReport.coreData.leadership.relationshipOriented}% · T:${lockedReport.coreData.leadership.taskOriented}%`}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-500">IQ / AQ / CQ / EQ</div>
                <div className="text-xs font-mono font-semibold text-slate-900 mt-1 tabular-nums">
                  {lockedReport.coreData.iaceq.iq} / {lockedReport.coreData.iaceq.aq} / {lockedReport.coreData.iaceq.cq} / {lockedReport.coreData.iaceq.eq}
                </div>
              </div>
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
                <div className="text-xs text-slate-500">Models Included</div>
                <div className="text-sm font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {lockedReport.coreData.skillModelOutputs?.length ?? 6} Models
                </div>
              </div>
            </div>

            {lockedReport.coreData.parameterAudit && lockedReport.coreData.parameterAudit.length > 0 && (
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">
                    Parameter-by-Parameter Synthesis Audit (How Personality &amp; Brain Dominance Were Computed)
                  </span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {lockedReport.coreData.birdDistribution
                      ? `Eagle ${lockedReport.coreData.birdDistribution.Eagle}% · Peacock ${lockedReport.coreData.birdDistribution.Peacock}% · Dove ${lockedReport.coreData.birdDistribution.Dove}% · Kingfisher ${lockedReport.coreData.birdDistribution.Owl}%`
                      : ''}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50/60 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-3 py-2 font-semibold">Skill</th>
                        <th className="text-left px-3 py-2 font-semibold">Parameter</th>
                        <th className="text-left px-3 py-2 font-semibold">Observed Value</th>
                        <th className="text-left px-3 py-2 font-semibold">Personality Impact</th>
                        <th className="text-left px-3 py-2 font-semibold">Brain Dominance Impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {lockedReport.coreData.parameterAudit.map((row, idx) => (
                        <tr key={`${row.skill}-${row.parameter}-${idx}`} className="hover:bg-slate-50/60">
                          <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">{row.skill}</td>
                          <td className="px-3 py-2 text-slate-700 whitespace-nowrap">{row.parameter}</td>
                          <td className="px-3 py-2 text-slate-800">{row.observedValue}</td>
                          <td className="px-3 py-2 font-medium text-[#1E3A5F]">{row.birdImpact}</td>
                          <td className="px-3 py-2 font-medium text-[#0F766E]">{row.brainImpact}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {editablePhrasing && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Leadership Style Summary
                  </label>
                  <textarea
                    rows={2}
                    disabled={isLockedFinal}
                    value={editablePhrasing.leadershipSummary}
                    onChange={(e) =>
                      setEditablePhrasing({ ...editablePhrasing, leadershipSummary: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Handwriting Analysis Summary
                  </label>
                  <textarea
                    rows={3}
                    disabled={isLockedFinal}
                    value={editablePhrasing.handwritingParagraph}
                    onChange={(e) =>
                      setEditablePhrasing({ ...editablePhrasing, handwritingParagraph: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <div className="text-xs text-slate-500 font-mono">
                    Model Engine: {lockedReport.coreData.engineVersion} · Hash {lockedReport.integrityHash.slice(0, 12)}
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={onOpenReportPreview}
                      className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      Preview Final Report
                    </button>
                    {assessment.stage !== 'finalized' && (
                      <button
                        type="button"
                        disabled={busyAction === 'finalize'}
                        onClick={() => void handleFinalize()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {busyAction === 'finalize'
                            ? 'Finalizing...'
                            : 'Finalize & Send to Sessions'}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Lightbox Image Inspection Modal */}
      {zoomedMedia && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/75 flex items-center justify-center p-4"
          onClick={() => setZoomedMedia(null)}
        >
          <div
            className="bg-white rounded-lg max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-slate-900 font-mono truncate">
                {zoomedMedia.fileName}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSideRotation((r) => (r + 90) % 360)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded hover:bg-slate-100"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  <span>Rotate 90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSideEnhance((e) => !e)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border ${
                    sideEnhance
                      ? 'bg-amber-50 text-amber-800 border-amber-300'
                      : 'text-slate-700 bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <SunMedium className="w-3.5 h-3.5" />
                  <span>{sideEnhance ? 'Clarity ON' : 'Enhance'}</span>
                </button>
                {!isLockedFinal && (
                  <button
                    type="button"
                    disabled={deletingMediaId === zoomedMedia.mediaId}
                    onClick={() => void handleDeleteJunkMedia(zoomedMedia.mediaId)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100 disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Junk Photo</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setZoomedMedia(null)}
                  className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                  aria-label="Close image preview"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-4 bg-slate-50 flex-1 overflow-auto flex items-center justify-center">
              <img
                src={zoomedMedia.dataUrl}
                alt={zoomedMedia.fileName}
                style={{
                  transform: `rotate(${sideRotation}deg)`,
                  filter: sideEnhance ? 'contrast(1.24) brightness(1.08)' : 'none',
                  transition: 'transform 180ms ease, filter 150ms ease',
                }}
                className="max-w-full max-h-[74vh] object-contain rounded border border-slate-200 bg-white"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
