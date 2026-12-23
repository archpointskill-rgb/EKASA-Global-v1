import { useEffect, useRef, useState } from 'react';
import {
  Upload,
  Mic,
  Square,
  CheckCircle2,
  AlertCircle,
  FileAudio,
  Image as ImageIcon,
  ArrowLeft,
  Activity,
  Clock,
} from 'lucide-react';
import {
  VOLUMETRIC_LIMITS,
  type AssessmentMediaRecord,
  type BirdType,
  type ChakraData,
  type FaceReadingData,
  type HandwritingData,
  type PalmReadingData,
  type SkillVerificationRecord,
  type VoiceAcousticData,
} from '../types/ekasa';
import { ApiClient } from '../services/ApiClient';
import { AudioAnalyzer } from '../services/AudioAnalyzer';
import { compressImageFile } from '../utils/imageCompression';
import { BirthPlacePicker, type ResolvedBirthLocation } from './BirthPlacePicker';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { TimeInputAmPm } from './TimeInputAmPm';

export interface BatchIntakePrefill {
  clientName?: string;
  clientEmail?: string;
  clientPhone?: string;
  gender?: 'female' | 'male' | 'other';
  birthDate?: string;
  anniversaryDate?: string;
  birthTime?: string;
  birthPlace?: string;
  latitude?: string;
  longitude?: string;
  altitude?: string;
  timezoneOffset?: string;
  sourcePlan?: string;
}

interface BatchIntakeViewProps {
  mode?: 'staff' | 'client';
  expiresAtMs?: number;
  initialPrefill?: BatchIntakePrefill;
  onCancel?: () => void;
  onCompleteBatchOnboarding: (payload: {
    intake: {
      clientName: string;
      clientEmail: string;
      clientPhone: string;
      gender: 'female' | 'male' | 'other';
      birthDate: string;
      anniversaryDate?: string;
      birthTime: string;
      birthPlace: string;
      latitude: number;
      longitude: number;
      altitude?: number;
      timezoneOffset: number;
    };
    drafts: SkillVerificationRecord[];
    mediaAttachments: Omit<AssessmentMediaRecord, 'uploadedAt'>[];
  }) => Promise<void>;
}

interface EncodedImage {
  fileName: string;
  base64: string;
  mimeType: string;
  previewUrl: string;
}

async function encodeImage(file: File): Promise<EncodedImage> {
  const compressed = await compressImageFile(file, 960, 0.8);
  return {
    fileName: compressed.fileName,
    base64: compressed.base64,
    mimeType: compressed.mimeType,
    previewUrl: compressed.dataUrl,
  };
}

export function BatchIntakeView({
  mode = 'staff',
  expiresAtMs,
  initialPrefill,
  onCancel,
  onCompleteBatchOnboarding,
}: BatchIntakeViewProps) {
  const isClientMode = mode === 'client';
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!expiresAtMs) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAtMs]);

  const inviteRemainingMs = expiresAtMs ? Math.max(0, expiresAtMs - nowMs) : null;
  const isInviteExpired = expiresAtMs !== undefined && nowMs > expiresAtMs;

  // M1-M4 Personal & Birth Inputs (no visible Lat/Lon/UTC inputs)
  const [clientName, setClientName] = useState(initialPrefill?.clientName || '');
  const [clientEmail, setClientEmail] = useState(initialPrefill?.clientEmail || '');
  const [clientPhone, setClientPhone] = useState(initialPrefill?.clientPhone || '');
  const [gender, setGender] = useState<'female' | 'male' | 'other'>(initialPrefill?.gender || 'female');
  const [birthDate, setBirthDate] = useState(initialPrefill?.birthDate || '2006-03-01');
  const [anniversaryDate, setAnniversaryDate] = useState(initialPrefill?.anniversaryDate || '');
  const [birthTime, setBirthTime] = useState(initialPrefill?.birthTime || '12:52');
  const [location, setLocation] = useState<ResolvedBirthLocation>({
    birthPlace: initialPrefill?.birthPlace || 'Jaipur, India',
    latitude: initialPrefill?.latitude ? Number(initialPrefill.latitude) : 26.9124,
    longitude: initialPrefill?.longitude ? Number(initialPrefill.longitude) : 75.7873,
    altitude: initialPrefill?.altitude
      ? Number(initialPrefill.altitude)
      : !initialPrefill?.birthPlace
        ? 431
        : undefined,
    timezoneOffset: initialPrefill?.timezoneOffset ? Number(initialPrefill.timezoneOffset) : 5.5,
  });

  // M6-M9 Media Inputs uploaded all at once
  const [faceImg, setFaceImg] = useState<EncodedImage | null>(null);
  const [palmFrontImg, setPalmFrontImg] = useState<EncodedImage | null>(null);
  const [palmSecondaryImg, setPalmSecondaryImg] = useState<EncodedImage | null>(null);
  const [handwritingImg, setHandwritingImg] = useState<EncodedImage | null>(null);
  const [voiceFile, setVoiceFile] = useState<{ name: string; blob: Blob } | null>(null);
  const [geniusInsightsFile, setGeniusInsightsFile] = useState<{
    fileName: string;
    textContent?: string;
    imageBase64?: string;
    mimeType?: string;
  } | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const [processingStep, setProcessingStep] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const handleGeniusInsightsSelect = async (file: File | undefined) => {
    if (!file) return;
    setErrorBanner(null);
    if (file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(file.name)) {
      const encoded = await encodeImage(file);
      setGeniusInsightsFile({
        fileName: file.name,
        imageBase64: encoded.base64,
        mimeType: encoded.mimeType,
      });
    } else {
      const textContent = await file.text();
      setGeniusInsightsFile({
        fileName: file.name,
        textContent: textContent.slice(0, 45000),
      });
    }
  };

  // Multi-file smart auto-router: select all client files at once
  const handleSelectAllFilesAtOnce = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setErrorBanner(null);

    const files = Array.from(fileList);
    for (const file of files) {
      const lower = file.name.toLowerCase();
      if (file.type.startsWith('audio/') || /\.(wav|mp3|m4a|ogg|webm)$/i.test(lower)) {
        setVoiceFile({ name: file.name, blob: file });
        continue;
      }

      if (lower.includes('genius') || lower.includes('chakra') || /\.(txt|csv|json|md)$/i.test(lower)) {
        await handleGeniusInsightsSelect(file);
        continue;
      }

      if (file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(lower)) {
        const encoded = await encodeImage(file);
        if (lower.includes('face') || lower.includes('photo') || lower.includes('portrait')) {
          setFaceImg(encoded);
        } else if (lower.includes('handwriting') || lower.includes('writing') || lower.includes('hw')) {
          setHandwritingImg(encoded);
        } else if (lower.includes('right') || lower.includes('palm') || lower.includes('front') || lower.includes('left')) {
          if (!palmFrontImg && !lower.includes('left')) {
            setPalmFrontImg(encoded);
          } else {
            setPalmSecondaryImg(encoded);
          }
        } else {
          if (!faceImg) setFaceImg(encoded);
          else if (!palmFrontImg) setPalmFrontImg(encoded);
          else if (!handwritingImg) setHandwritingImg(encoded);
          else setPalmSecondaryImg(encoded);
        }
      }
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
        setVoiceFile({ name: 'live-voice-capture.webm', blob });
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setErrorBanner('Microphone access unavailable. Please select an audio file instead.');
    }
  };

  const handleRunBatchPipeline = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);

    if (isInviteExpired) {
      setErrorBanner('This 10-minute form session has expired. Please request a fresh link from Arch Point Wellness.');
      return;
    }

    if (!clientName.trim()) {
      setErrorBanner('Full name is required.');
      return;
    }
    if (isClientMode && (!clientEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail.trim()))) {
      setErrorBanner('A valid email address is required so we can send your confirmation and EKASA report.');
      return;
    }
    if (!location.birthPlace.trim()) {
      setErrorBanner('Place of Birth is required.');
      return;
    }

    try {
      // Preserve Google Maps resolved coordinates/altitude; only run fallback lookup if coordinates are missing or altitude is not yet populated
      let resolvedLoc = location;
      setProcessingStep('Verifying Place of Birth, altitude & regional timezone...');
      try {
        if (!Number.isFinite(resolvedLoc.latitude) || !Number.isFinite(resolvedLoc.longitude)) {
          const lookup = await ApiClient.resolveBirthPlace(location.birthPlace, birthDate);
          if (lookup.primary) {
            resolvedLoc = {
              birthPlace: lookup.primary.placeLabel,
              latitude: lookup.primary.latitude,
              longitude: lookup.primary.longitude,
              altitude: lookup.primary.altitude ?? resolvedLoc.altitude,
              timezoneOffset: lookup.primary.timezoneOffset,
            };
          }
        } else if (typeof resolvedLoc.altitude !== 'number') {
          const enriched = await ApiClient.enrichBirthCoordinates(
            resolvedLoc.latitude,
            resolvedLoc.longitude,
            birthDate
          );
          resolvedLoc = {
            ...resolvedLoc,
            altitude: enriched.altitude ?? resolvedLoc.altitude,
            timezoneOffset:
              typeof enriched.timezoneOffset === 'number'
                ? enriched.timezoneOffset
                : resolvedLoc.timezoneOffset,
          };
        }
      } catch {
        // Keep current location coords if enrichment endpoint unavailable
      }

      // Step 1: Deterministic M2-M5 Astrology & Numerology
      setProcessingStep('Running M2–M5 horoscope & numerology calculation...');
      const astrologyData = await ApiClient.calculateAstrology({
        birthDate,
        birthTime,
        latitude: resolvedLoc.latitude,
        longitude: resolvedLoc.longitude,
        timezoneOffset: resolvedLoc.timezoneOffset,
      });

      // Step 2: M9 Voice Acoustic Signal Extraction (if audio provided)
      let voiceData: VoiceAcousticData = {
        durationSeconds: 0,
        pitchHzMean: 185,
        pitchHzStd: 18.5,
        pitchHzMin: 145,
        pitchHzMax: 230,
        energyRms: 0.045,
        pauseRatio: 0.28,
        onsetRatePerSec: 3.1,
        spectralCentroidHz: 1420,
        vocalProfileLabel: 'Pending audio sample verification',
        primaryTemperamentSignal: astrologyData.primaryTemperamentSignal,
        ...(geniusInsightsFile ? { geniusInsightsFileName: geniusInsightsFile.fileName } : {}),
      };
      let voiceNote = 'No audio sample uploaded; baseline placeholder metrics awaiting IT verification.';

      if (voiceFile) {
        setProcessingStep('Extracting M9 voice acoustic parameters...');
        voiceData = await AudioAnalyzer.analyzeAudioBlob(voiceFile.blob);
        if (geniusInsightsFile) {
          voiceData.geniusInsightsFileName = geniusInsightsFile.fileName;
        }
        voiceNote = `Extracted from "${voiceFile.name}" (${voiceData.durationSeconds}s, ${voiceData.pitchHzMean} Hz).`;
      }

      // Step 3: M6-M8 Batch Image Draft Extraction
      const imagePayload: Partial<
        Record<'face' | 'palm' | 'handwriting', { imageBase64: string; mimeType: string }>
      > = {};
      if (faceImg) imagePayload.face = { imageBase64: faceImg.base64, mimeType: faceImg.mimeType };
      if (palmFrontImg || palmSecondaryImg) {
        const chosenPalm = palmFrontImg || palmSecondaryImg!;
        imagePayload.palm = { imageBase64: chosenPalm.base64, mimeType: chosenPalm.mimeType };
      }
      if (handwritingImg) {
        imagePayload.handwriting = {
          imageBase64: handwritingImg.base64,
          mimeType: handwritingImg.mimeType,
        };
      }

      let batchImageResults: Record<
        string,
        { structuredDraft?: Record<string, unknown>; practitionerNote?: string; error?: string }
      > = {};

      if (Object.keys(imagePayload).length > 0) {
        setProcessingStep('Inspecting Face, Palm & Handwriting uploads...');
        batchImageResults = await ApiClient.extractBatchSkillDrafts(imagePayload);
      }

      // Step 4: Parse Genius Insights report for Chakra Matrix (if uploaded)
      let chakraDraft: ChakraData = {
        provided: false,
        notes: 'Awaiting Genius Insights Chakra scan report upload (Section 10 placeholder).',
      };
      if (geniusInsightsFile) {
        setProcessingStep('Parsing Genius Insights Chakra report...');
        try {
          chakraDraft = await ApiClient.parseGeniusInsightsReport(geniusInsightsFile);
        } catch {
          chakraDraft = {
            provided: false,
            sourceFileName: geniusInsightsFile.fileName,
            notes: `Uploaded "${geniusInsightsFile.fileName}". Review and enter Chakra scores in Workbench.`,
          };
        }
      }

      const defaultBird: BirdType = astrologyData.primaryTemperamentSignal;

      const faceDraft: FaceReadingData =
        (batchImageResults.face?.structuredDraft as unknown as FaceReadingData) || {
          upperZone: 'balanced_smooth',
          middleZone: 'harmonious_bridge',
          lowerZone: 'rounded_empathetic',
          eyeExpression: 'calm_receptive',
          foreheadClarity: 'clear_open',
          primaryTemperamentSignal: defaultBird,
          ambiguityFlag: faceImg
            ? batchImageResults.face?.error || 'Verify photo lighting and facial proportions.'
            : 'No face photo uploaded yet.',
        };

      const palmDraft: PalmReadingData =
        (batchImageResults.palm?.structuredDraft as unknown as PalmReadingData) || {
          handElement: 'Water',
          heartLine: 'deep_curved_warm',
          headLine: 'long_sloping_creative',
          lifeLine: 'wide_sweeping_vital',
          fateLine: 'subtle_self_directed',
          dominantMount: 'Luna',
          primaryTemperamentSignal: defaultBird,
          ambiguityFlag:
            palmFrontImg || palmSecondaryImg
              ? batchImageResults.palm?.error || 'Confirm left/right palm mount dominance.'
              : 'No palm photo uploaded yet.',
        };

      const hwDraft: HandwritingData =
        (batchImageResults.handwriting?.structuredDraft as unknown as HandwritingData) || {
          topMargin: 'balanced',
          penPressure: 'light',
          baselineAngle: 'level',
          letterSize: 'medium',
          lineSpacing: 'balanced',
          wordSpacing: 'balanced',
          slantAngle: 'right_inclined',
          graphologyTraits: ['Empathetic responsiveness', 'Calm relational poise'],
          primaryTemperamentSignal: defaultBird,
          ambiguityFlag: handwritingImg
            ? batchImageResults.handwriting?.error || 'Verify baseline slant and pressure manually.'
            : 'No handwriting sample uploaded yet.',
        };

      const signals = [
        faceDraft.primaryTemperamentSignal,
        palmDraft.primaryTemperamentSignal,
        hwDraft.primaryTemperamentSignal,
        astrologyData.primaryTemperamentSignal,
        voiceData.primaryTemperamentSignal,
      ];
      if (new Set(signals).size >= 3) {
        faceDraft.ambiguityFlag = `Divergent signals detected across modalities (${Array.from(new Set(signals)).join(', ')}). Review before locking.`;
      }

      const drafts: SkillVerificationRecord[] = [
        {
          skillId: 'face',
          status: 'draft',
          structuredData: faceDraft as unknown as Record<string, unknown>,
          verifiedNotes: batchImageResults.face?.practitionerNote
            ? `[Draft Observation — Verification Required] ${batchImageResults.face.practitionerNote}`
            : faceDraft.ambiguityFlag || '',
          confirmedByUid: '',
          confirmedByName: '',
        },
        {
          skillId: 'palm',
          status: 'draft',
          structuredData: palmDraft as unknown as Record<string, unknown>,
          verifiedNotes: batchImageResults.palm?.practitionerNote
            ? `[Draft Observation — Verification Required] ${batchImageResults.palm.practitionerNote}`
            : palmDraft.ambiguityFlag || '',
          confirmedByUid: '',
          confirmedByName: '',
        },
        {
          skillId: 'handwriting',
          status: 'draft',
          structuredData: hwDraft as unknown as Record<string, unknown>,
          verifiedNotes: batchImageResults.handwriting?.practitionerNote
            ? `[Draft Observation — Verification Required] ${batchImageResults.handwriting.practitionerNote}`
            : hwDraft.ambiguityFlag || '',
          confirmedByUid: '',
          confirmedByName: '',
        },
        {
          skillId: 'astrology',
          status: 'draft',
          structuredData: astrologyData as unknown as Record<string, unknown>,
          verifiedNotes: `Computed M2–M5 chart: Sun ${astrologyData.sunSign}, Moon ${astrologyData.moonSign}, Ascendant ${astrologyData.ascendantSign} (${astrologyData.nakshatra}).`,
          confirmedByUid: '',
          confirmedByName: '',
        },
        {
          skillId: 'voice',
          status: 'draft',
          structuredData: voiceData as unknown as Record<string, unknown>,
          verifiedNotes: voiceNote,
          confirmedByUid: '',
          confirmedByName: '',
        },
        {
          skillId: 'chakra',
          status: 'draft',
          structuredData: chakraDraft as unknown as Record<string, unknown>,
          verifiedNotes: chakraDraft.notes,
          confirmedByUid: '',
          confirmedByName: '',
        },
      ];

      const mediaAttachments: Omit<AssessmentMediaRecord, 'uploadedAt'>[] = [];
      if (faceImg) {
        mediaAttachments.push({
          mediaId: 'face',
          fileName: faceImg.fileName,
          mimeType: faceImg.mimeType,
          dataUrl: faceImg.previewUrl,
        });
      }
      if (palmFrontImg) {
        mediaAttachments.push({
          mediaId: 'palm_front',
          fileName: palmFrontImg.fileName,
          mimeType: palmFrontImg.mimeType,
          dataUrl: palmFrontImg.previewUrl,
        });
      }
      if (palmSecondaryImg) {
        mediaAttachments.push({
          mediaId: 'palm_secondary',
          fileName: palmSecondaryImg.fileName,
          mimeType: palmSecondaryImg.mimeType,
          dataUrl: palmSecondaryImg.previewUrl,
        });
      }
      if (handwritingImg) {
        mediaAttachments.push({
          mediaId: 'handwriting',
          fileName: handwritingImg.fileName,
          mimeType: handwritingImg.mimeType,
          dataUrl: handwritingImg.previewUrl,
        });
      }
      if (geniusInsightsFile?.imageBase64 && geniusInsightsFile.mimeType) {
        mediaAttachments.push({
          mediaId: 'genius_insights',
          fileName: geniusInsightsFile.fileName,
          mimeType: geniusInsightsFile.mimeType,
          dataUrl: `data:${geniusInsightsFile.mimeType};base64,${geniusInsightsFile.imageBase64}`,
        });
      }

      setProcessingStep(
        isClientMode
          ? 'Submitting your EKASA registration securely...'
          : 'Saving client dossier and M1–M9 module drafts...'
      );

      await onCompleteBatchOnboarding({
        intake: {
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientPhone: clientPhone.trim(),
          gender,
          birthDate,
          ...(anniversaryDate.trim() ? { anniversaryDate: anniversaryDate.trim() } : {}),
          birthTime,
          birthPlace: resolvedLoc.birthPlace.trim(),
          latitude: resolvedLoc.latitude,
          longitude: resolvedLoc.longitude,
          ...(typeof resolvedLoc.altitude === 'number' && Number.isFinite(resolvedLoc.altitude)
            ? { altitude: Math.round(resolvedLoc.altitude) }
            : {}),
          timezoneOffset: resolvedLoc.timezoneOffset,
        },
        drafts,
        mediaAttachments,
      });
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setProcessingStep(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          {!isClientMode && onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </button>
          )}
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            {isClientMode
              ? 'EKASA Client Intake Form'
              : 'New Client Intake & Input Upload'}
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isClientMode
              ? 'Complete your birth details and upload your photos, handwriting, and voice clip.'
              : 'Enter client details and upload all diagnostic inputs in one step.'}
          </p>
        </div>
      </div>

      {inviteRemainingMs !== null && (
        <div
          className={`p-3.5 rounded-md border text-xs flex items-center justify-between gap-3 ${
            isInviteExpired
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            <Clock className="w-4 h-4 shrink-0" />
            <span>
              {isInviteExpired
                ? 'This 10-minute client intake form link has expired.'
                : 'Time-Limited Client Form Access — Complete & submit before the timer expires.'}
            </span>
          </div>
          <span className="font-mono font-bold text-sm tabular-nums shrink-0">
            {`${String(Math.floor(inviteRemainingMs / 60000)).padStart(2, '0')}:${String(
              Math.floor((inviteRemainingMs % 60000) / 1000)
            ).padStart(2, '0')}`}
          </span>
        </div>
      )}

      {initialPrefill?.sourcePlan && (
        <div className="p-3.5 rounded-md bg-slate-100 border border-slate-300 text-xs text-slate-800">
          Client details pre-filled from <strong className="font-semibold">{initialPrefill.sourcePlan}</strong>. Attach the remaining inputs below to complete onboarding.
        </div>
      )}

      {errorBanner && (
        <div className="p-3.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorBanner}</span>
        </div>
      )}

      <form
        onSubmit={(e) => void handleRunBatchPipeline(e)}
        className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col max-h-[calc(100dvh-230px)] min-h-[420px]"
      >
        <div className="flex-1 min-h-0 overflow-y-auto ek-scroll p-6 space-y-6">
        {/* Section 1: Personal & Birth Details */}
        <div className="space-y-4">
          <div className="pb-3 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              01. Personal Details &amp; Birth Information
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Your Place of Birth automatically computes regional timezone and astrological coordinates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                maxLength={VOLUMETRIC_LIMITS.CLIENT_NAME_MAX}
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Divya Sharma"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Email Address {isClientMode ? '*' : '(Report Delivery)'}
              </label>
              <input
                type="email"
                required={isClientMode}
                maxLength={VOLUMETRIC_LIMITS.CLIENT_EMAIL_MAX}
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="client@example.com"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone / WhatsApp Number
              </label>
              <input
                type="tel"
                maxLength={VOLUMETRIC_LIMITS.CLIENT_PHONE_MAX}
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Gender
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'female' | 'male' | 'other')}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 items-start">
            <div>
              <DateInputDDMMYYYY
                label="Date of Birth"
                required
                value={birthDate}
                onChange={setBirthDate}
              />
            </div>
            <div>
              <TimeInputAmPm
                label="Time of Birth"
                required
                value={birthTime}
                onChange={setBirthTime}
              />
            </div>
            <div>
              <DateInputDDMMYYYY
                label="Anniversary Date (Optional)"
                value={anniversaryDate}
                onChange={setAnniversaryDate}
              />
            </div>
          </div>

          <div className="pt-1">
            {/* Place of Birth via Google Maps Platform (Auto Latitude, Longitude, Altitude & Timezone) */}
            <BirthPlacePicker
              value={location}
              birthDate={birthDate}
              onChange={setLocation}
            />
          </div>
        </div>

        {/* Section 2: Upload All Diagnostic Inputs At Once */}
        <div className="pt-5 border-t border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                02. Upload All Multi-Modal Inputs At Once
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Select multiple files together or upload each input slot individually (Face, Palms, Handwriting, Voice &amp; Genius Insights).
              </p>
            </div>
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] cursor-pointer whitespace-nowrap shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Select All Files Together</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,audio/*,.txt,.csv,.json,.md"
                className="hidden"
                onChange={(e) => {
                  void handleSelectAllFilesAtOnce(e.target.files);
                  e.target.value = '';
                }}
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Slot 1: Face Photo */}
            <div className="p-4 border border-slate-200 rounded-md bg-slate-50/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Face Photo (Portrait)</span>
                {faceImg && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
              </div>
              {faceImg ? (
                <div className="flex items-center gap-3">
                  <img
                    src={faceImg.previewUrl}
                    alt="Client face preview"
                    className="w-12 h-12 object-cover rounded border border-slate-200"
                  />
                  <span className="text-xs text-slate-600 truncate">{faceImg.fileName}</span>
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Front-facing portrait (.jpg / .png)</span>
                </div>
              )}
              <label className="inline-block px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer hover:bg-slate-50">
                <span>{faceImg ? 'Replace Photo' : 'Choose Face Photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      setFaceImg(await encodeImage(f));
                    } catch (err) {
                      setErrorBanner(err instanceof Error ? err.message : 'Unable to read image.');
                    }
                  }}
                />
              </label>
            </div>

            {/* Slot 2: Palm Front */}
            <div className="p-4 border border-slate-200 rounded-md bg-slate-50/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Right / Dominant Palm</span>
                {palmFrontImg && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
              </div>
              {palmFrontImg ? (
                <div className="flex items-center gap-3">
                  <img
                    src={palmFrontImg.previewUrl}
                    alt="Primary palm preview"
                    className="w-12 h-12 object-cover rounded border border-slate-200"
                  />
                  <span className="text-xs text-slate-600 truncate">{palmFrontImg.fileName}</span>
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Clear open palm photo (.jpg / .png)</span>
                </div>
              )}
              <label className="inline-block px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer hover:bg-slate-50">
                <span>{palmFrontImg ? 'Replace Palm' : 'Choose Palm Photo'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      setPalmFrontImg(await encodeImage(f));
                    } catch (err) {
                      setErrorBanner(err instanceof Error ? err.message : 'Unable to read image.');
                    }
                  }}
                />
              </label>
            </div>

            {/* Slot 3: Left Palm */}
            <div className="p-4 border border-slate-200 rounded-md bg-slate-50/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Left / Secondary Palm</span>
                {palmSecondaryImg && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
              </div>
              {palmSecondaryImg ? (
                <div className="flex items-center gap-3">
                  <img
                    src={palmSecondaryImg.previewUrl}
                    alt="Secondary palm preview"
                    className="w-12 h-12 object-cover rounded border border-slate-200"
                  />
                  <span className="text-xs text-slate-600 truncate">{palmSecondaryImg.fileName}</span>
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Secondary hand reference</span>
                </div>
              )}
              <label className="inline-block px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer hover:bg-slate-50">
                <span>{palmSecondaryImg ? 'Replace Image' : 'Choose Secondary Palm'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      setPalmSecondaryImg(await encodeImage(f));
                    } catch (err) {
                      setErrorBanner(err instanceof Error ? err.message : 'Unable to read image.');
                    }
                  }}
                />
              </label>
            </div>

            {/* Slot 4: Handwriting Sample */}
            <div className="p-4 border border-slate-200 rounded-md bg-slate-50/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Handwriting Sample</span>
                {handwritingImg && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
              </div>
              {handwritingImg ? (
                <div className="flex items-center gap-3">
                  <img
                    src={handwritingImg.previewUrl}
                    alt="Handwriting preview"
                    className="w-12 h-12 object-cover rounded border border-slate-200"
                  />
                  <span className="text-xs text-slate-600 truncate">{handwritingImg.fileName}</span>
                </div>
              ) : (
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>Unlined page sample (.jpg / .png)</span>
                </div>
              )}
              <label className="inline-block px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer hover:bg-slate-50">
                <span>{handwritingImg ? 'Replace Sample' : 'Choose Handwriting'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    try {
                      setHandwritingImg(await encodeImage(f));
                    } catch (err) {
                      setErrorBanner(err instanceof Error ? err.message : 'Unable to read image.');
                    }
                  }}
                />
              </label>
            </div>

            {/* Slot 5: Voice Audio */}
            <div className="p-4 border border-slate-200 rounded-md bg-slate-50/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">Voice Sample (Acoustics)</span>
                {voiceFile && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
              </div>
              <div className="text-xs text-slate-600 flex items-center gap-1.5">
                <FileAudio className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">
                  {voiceFile ? `Loaded: ${voiceFile.name}` : 'Upload audio or record voice'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-block px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer hover:bg-slate-50">
                  <span>{voiceFile ? 'Replace Audio' : 'Choose Audio'}</span>
                  <input
                    type="file"
                    accept="audio/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) setVoiceFile({ name: f.name, blob: f });
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => void handleToggleRecording()}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded ${
                    isRecording
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {isRecording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  <span>{isRecording ? 'Stop' : 'Record'}</span>
                </button>
              </div>
            </div>

            {/* Slot 6: Genius Insights Chakra Report */}
            <div className="p-4 border border-slate-200 rounded-md bg-slate-50/50 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800">
                  Genius Insights Report (Chakra)
                </span>
                {geniusInsightsFile && <CheckCircle2 className="w-4 h-4 text-emerald-700" />}
              </div>
              <div className="text-xs text-slate-600 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="truncate">
                  {geniusInsightsFile
                    ? `Loaded: ${geniusInsightsFile.fileName}`
                    : 'Optional Genius Insights export (.txt/.csv/.jpg)'}
                </span>
              </div>
              <label className="inline-block px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded cursor-pointer hover:bg-slate-50">
                <span>{geniusInsightsFile ? 'Replace File' : 'Upload Genius Insights'}</span>
                <input
                  type="file"
                  accept=".txt,.csv,.json,.md,image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    void handleGeniusInsightsSelect(f);
                  }}
                />
              </label>
            </div>
          </div>
        </div>
        </div>

        {/* Pinned Form Footer Action Bar */}
        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 shrink-0 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <p className="text-xs text-slate-500">
            {isClientMode
              ? 'All details and uploaded media are saved securely to Arch Point Wellness Pvt. Ltd.'
              : 'Saves all client data, uploaded media, and M1–M9 verification drafts directly to CRM.'}
          </p>

          <button
            type="submit"
            disabled={Boolean(processingStep) || isInviteExpired}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {processingStep ||
                (isClientMode ? 'Submit Registration' : 'Save & Process All Inputs')}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
}
