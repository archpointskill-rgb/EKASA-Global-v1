import type {
  AssessmentMediaId,
  AssessmentMediaRecord,
  ClientAssessment,
  CoreSkillId,
  LockedReportDocument,
  ReportChecklistState,
  SkillVerificationRecord,
} from '../types/ekasa';
import { formatDateDDMMYYYY, formatTime12Hour } from '../utils/dateTimeFormat';

export type ChecklistGateId =
  | 'intake_birth'
  | 'media_skills'
  | 'ratios_synthesis'
  | 'report_visual_qa'
  | 'counselling_delivery';

export interface ChecklistItemDefinition {
  id: string;
  gateId: ChecklistGateId;
  code: string;
  title: string;
  description: string;
  ownerRole: 'Onboarding' | 'IT Processor' | 'Counsellor' | 'Admin / QA';
  requiredForRelease: boolean;
  /** Optional live check from actual client assessment/skill/report data */
  autoCheck?: (ctx: ChecklistEvaluationContext) => {
    passed: boolean;
    detail: string;
  };
}

export interface ChecklistGateDefinition {
  id: ChecklistGateId;
  stepNumber: string;
  title: string;
  subtitle: string;
  ownerRole: string;
}

export interface ChecklistEvaluationContext {
  assessment: ClientAssessment;
  skills?: Partial<Record<CoreSkillId | string, SkillVerificationRecord>>;
  mediaMap?: Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>;
  lockedReport?: LockedReportDocument | null;
}

export const EKASA_CHECKLIST_GATES: ChecklistGateDefinition[] = [
  {
    id: 'intake_birth',
    stepNumber: 'Gate 01',
    title: 'Client Intake & Birth Data Accuracy',
    subtitle: 'Verify DD/MM/YYYY birth date, AM/PM birth time, Google Maps coordinates, and onboarding payment.',
    ownerRole: 'Onboarding Employee',
  },
  {
    id: 'media_skills',
    stepNumber: 'Gate 02',
    title: 'Diagnostic Media & 4 Core Skill Confirmations',
    subtitle: 'Confirm Face, Palm, Handwriting, and Horoscope (Voice excluded; 7 Chakras optional & off by default).',
    ownerRole: 'IT Assessment Processor',
  },
  {
    id: 'ratios_synthesis',
    stepNumber: 'Gate 03',
    title: 'Skill Ratio Calibration & Metric Verification',
    subtitle: 'Audit Four-Bird (Kingfisher naming), Brain Dominance, Learning Type, VAK, Leadership, and IEACS totals.',
    ownerRole: 'IT Processor / Senior Analyst',
  },
  {
    id: 'report_visual_qa',
    stepNumber: 'Gate 04',
    title: '23-Page EKASA Global Report Visual & Print QA',
    subtitle: 'Spot-check every page layout, client photo, handwriting image, Dasha table, and A4 PDF margins.',
    ownerRole: 'IT Processor / QA Lead',
  },
  {
    id: 'counselling_delivery',
    stepNumber: 'Gate 05',
    title: 'Counselling Session, PDF Delivery & Nurture',
    subtitle: 'Deliver final A4 PDF, conduct Google Meet counselling, record notes, and activate follow-up nurture.',
    ownerRole: 'Counsellor / Client Relations',
  },
];

export const EKASA_REPORT_CHECKLIST_ITEMS: ChecklistItemDefinition[] = [
  // GATE 01: Intake & Birth Data
  {
    id: 'client_identity_contact',
    gateId: 'intake_birth',
    code: '1.1',
    title: 'Client full name, gender, Client ID & contact details verified',
    description:
      'Confirm exact spelling of client name for Cover & Profile pages, Client ID assigned (not PENDING), and active phone/email recorded.',
    ownerRole: 'Onboarding',
    requiredForRelease: true,
    autoCheck: ({ assessment }) => {
      const hasName = Boolean(assessment.clientName?.trim());
      const hasCode = Boolean(assessment.clientCode && assessment.clientCode !== 'PENDING');
      const hasContact = Boolean(assessment.clientEmail?.trim() || assessment.clientPhone?.trim());
      return {
        passed: hasName && hasCode && hasContact,
        detail:
          hasName && hasCode && hasContact
            ? `${assessment.clientName} · ${assessment.clientCode}`
            : !hasCode
              ? 'Client ID still PENDING'
              : 'Missing phone or email contact',
      };
    },
  },
  {
    id: 'dob_dmy_double_check',
    gateId: 'intake_birth',
    code: '1.2',
    title: 'Date of Birth cross-verified in DD/MM/YYYY format (day/month not swapped)',
    description:
      'Manually verify Day and Month against the client intake message/ID (e.g., 06/03/1996 = 6 March 1996, never 3 June). DOB drives Horoscope, Dasha, and Numerology.',
    ownerRole: 'Onboarding',
    requiredForRelease: true,
    autoCheck: ({ assessment }) => ({
      passed: /^\d{4}-\d{2}-\d{2}$/.test(assessment.birthDate || ''),
      detail: assessment.birthDate
        ? `Stored as ${formatDateDDMMYYYY(assessment.birthDate)} (confirm day/month)`
        : 'Birth date missing',
    }),
  },
  {
    id: 'birth_time_ampm_maps',
    gateId: 'intake_birth',
    code: '1.3',
    title: 'Birth Time (AM/PM) & Google Maps Birth Place (Lat / Lon / Altitude) verified',
    description:
      'Confirm AM/PM birth time accuracy and verify birth city was selected via Google Maps search so latitude, longitude, altitude, and timezone offset are exact.',
    ownerRole: 'Onboarding',
    requiredForRelease: true,
    autoCheck: ({ assessment }) => {
      const hasTime = Boolean(assessment.birthTime && assessment.birthTime.length >= 5);
      const hasCoords =
        Boolean(assessment.birthPlace?.trim()) &&
        Number.isFinite(assessment.latitude) &&
        Number.isFinite(assessment.longitude) &&
        (assessment.latitude !== 0 || assessment.longitude !== 0);
      return {
        passed: hasTime && hasCoords,
        detail:
          hasTime && hasCoords
            ? `${formatTime12Hour(assessment.birthTime)} · ${assessment.birthPlace} (${assessment.latitude.toFixed(2)}, ${assessment.longitude.toFixed(2)})`
            : 'Verify AM/PM time and Google Maps location',
      };
    },
  },
  {
    id: 'payment_counsellor_assigned',
    gateId: 'intake_birth',
    code: '1.4',
    title: 'Payment verified & Counsellor assigned',
    description:
      'Payment status marked Paid or Verified with reference recorded, and an active Counsellor assigned to the dossier.',
    ownerRole: 'Onboarding',
    requiredForRelease: true,
    autoCheck: ({ assessment }) => {
      const paid = assessment.paymentStatus === 'paid' || assessment.paymentStatus === 'verified';
      const hasCounsellor = Boolean(assessment.assignedCounsellorUid);
      return {
        passed: paid && hasCounsellor,
        detail: paid
          ? `Payment ${assessment.paymentStatus}${assessment.paymentRef ? ` (${assessment.paymentRef})` : ''}`
          : 'Payment still pending verification',
      };
    },
  },

  // GATE 02: Media & 4 Core Skills
  {
    id: 'face_photo_skill_confirmed',
    gateId: 'media_skills',
    code: '2.1',
    title: '01. Face Photo cropped/checked & Face Reading confirmed',
    description:
      'Clear front portrait uploaded, editable ROI box positioned over face, upper/middle/lower zones & eye expression verified and Confirmed.',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ skills, mediaMap }) => {
      const confirmed = skills?.face?.status === 'confirmed';
      const hasPhoto = Boolean(mediaMap?.face?.dataUrl);
      return {
        passed: confirmed,
        detail: confirmed
          ? hasPhoto
            ? 'Face Reading confirmed · Portrait attached'
            : 'Face Reading confirmed (upload portrait for Page 5)'
          : 'Face Reading not yet confirmed',
      };
    },
  },
  {
    id: 'palm_photo_skill_confirmed',
    gateId: 'media_skills',
    code: '2.2',
    title: '02. Palm scan(s) reviewed & Palm Reading confirmed',
    description:
      'Hand element, Heart/Head/Life/Fate lines, and dominant mount verified with ROI framing and Confirmed (primary driver of Brain Dominance).',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ skills }) => {
      const confirmed = skills?.palm?.status === 'confirmed';
      return {
        passed: confirmed,
        detail: confirmed ? 'Palm Reading confirmed' : 'Palm Reading not yet confirmed',
      };
    },
  },
  {
    id: 'handwriting_sample_confirmed',
    gateId: 'media_skills',
    code: '2.3',
    title: '03. Handwriting sample legible & Graphology confirmed',
    description:
      'Clear handwriting image attached (displayed on Page 15), slant, baseline, pressure, letter size, spacing, and temperament verified and Confirmed.',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ skills, mediaMap }) => {
      const confirmed = skills?.handwriting?.status === 'confirmed';
      const hasImg = Boolean(mediaMap?.handwriting?.dataUrl);
      return {
        passed: confirmed,
        detail: confirmed
          ? hasImg
            ? 'Handwriting confirmed · Sample image attached'
            : 'Handwriting confirmed (attach sample photo for Page 15)'
          : 'Handwriting not yet confirmed',
      };
    },
  },
  {
    id: 'astrology_numerology_confirmed',
    gateId: 'media_skills',
    code: '2.4',
    title: '04. Horoscope, Dasha & Numerology calculated and confirmed',
    description:
      'Moon Sign, Nakshatra & Pada, Vimshottari Mahadasha/Antardasha timeline, and Psychic/Destiny numbers cross-checked against birth data and Confirmed.',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ skills }) => {
      const confirmed = skills?.astrology?.status === 'confirmed';
      return {
        passed: confirmed,
        detail: confirmed ? 'Astrology & Numerology confirmed' : 'Horoscope not yet confirmed',
      };
    },
  },
  {
    id: 'addons_chakra_voice_policy',
    gateId: 'media_skills',
    code: '2.5',
    title: 'Add-on policy verified (Voice excluded · Chakra auto-added only if entered · PAEI optional)',
    description:
      'Confirm Voice Vibration is not used, 7 Chakras auto-appears ONLY if a Chakra screenshot or 7-Chakra details were entered (otherwise omitted), and Ichak Adizes PAEI questionnaire is scored if administered.',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ lockedReport }) => {
      const chakraOn = Boolean(lockedReport?.coreData.reportLayout?.includeChakras);
      return {
        passed: Boolean(lockedReport),
        detail: lockedReport
          ? chakraOn
            ? 'Chakra add-on enabled (verify client request)'
            : 'Standard 23-page edition (Chakra OFF · Voice excluded)'
          : 'Verify toggles before compiling report',
      };
    },
  },

  // GATE 03: Ratio Calibration & Synthesis
  {
    id: 'skill_ratios_verified',
    gateId: 'ratios_synthesis',
    code: '3.1',
    title: 'Pre-report Skill Ratios audited (Personality & Brain Dominance)',
    description:
      'Verify active ratio split (Standard: Personality = Face 35% + Handwriting 35% + Horoscope 30%; Brain Dominance = Palmistry 100%, or approved custom ratio adjustment).',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ lockedReport }) => {
      const w = lockedReport?.coreData.weightsUsed;
      return {
        passed: Boolean(w),
        detail: w
          ? `Personality F:${w.personality.face}% H:${w.personality.handwriting}% A:${w.personality.astrology}% · Brain Palm:${w.brainDominance.palm}%`
          : 'Review live ratio preview before locking report',
      };
    },
  },
  {
    id: 'four_bird_kingfisher_check',
    gateId: 'ratios_synthesis',
    code: '3.2',
    title: 'Four-Bird Personality pair & Kingfisher naming verified',
    description:
      'Confirm Primary & Secondary birds reflect observed evidence and client calibration, and verify "Kingfisher" is used everywhere (zero legacy "Owl" labels).',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ lockedReport }) => ({
      passed: Boolean(lockedReport?.coreData.birdCombinationLabel),
      detail: lockedReport?.coreData.birdCombinationLabel
        ? `Result: ${lockedReport.coreData.birdCombinationLabel}`
        : 'Compile report to inspect Four-Bird result',
    }),
  },
  {
    id: 'percentages_sum_100',
    gateId: 'ratios_synthesis',
    code: '3.3',
    title: 'All numeric indices verified to sum to 100%',
    description:
      'Check Brain Dominance (Left + Right = 100%), Learning Type top-3 (100.0%), VAK (100%), Leadership pairs (Rel+Task = 100%, Concept+Object = 100%), and IEACS (100%).',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ lockedReport }) => {
      if (!lockedReport) {
        return { passed: false, detail: 'Pending report compilation' };
      }
      const bd = lockedReport.coreData.brainDominance;
      const vak = lockedReport.coreData.knowledgeAcquiring;
      const lp = lockedReport.coreData.leadershipPairs;
      const bdOk = bd ? bd.leftBrainPct + bd.rightBrainPct === 100 : false;
      const vakOk = vak ? vak.visualPct + vak.auditoryPct + vak.kinestheticPct === 100 : false;
      const lpOk = lp
        ? lp.relationshipPct + lp.taskPct === 100 && lp.conceptDrivenPct + lp.objectDrivenPct === 100
        : true;
      return {
        passed: bdOk && vakOk && lpOk,
        detail:
          bdOk && vakOk && lpOk
            ? `Brain ${bd?.leftBrainPct}/${bd?.rightBrainPct} · VAK ${vak?.visualPct}/${vak?.auditoryPct}/${vak?.kinestheticPct}`
            : 'Re-compile report to refresh percentage totals',
      };
    },
  },

  // GATE 04: 23-Page Report Visual & Print QA
  {
    id: 'report_compiled_locked',
    gateId: 'report_visual_qa',
    code: '4.1',
    title: 'Final EKASA Global Report compiled & SHA-256 locked',
    description:
      'Report compiled from confirmed skills with version recorded in Report Version History (if a revised edition is built, label version clearly).',
    ownerRole: 'IT Processor',
    requiredForRelease: true,
    autoCheck: ({ lockedReport }) => ({
      passed: Boolean(lockedReport && lockedReport.integrityHash.length >= 16),
      detail: lockedReport
        ? `Locked · Hash ${lockedReport.integrityHash.slice(0, 12)}`
        : 'Report not yet compiled',
    }),
  },
  {
    id: 'pages_1_to_6_qa',
    gateId: 'report_visual_qa',
    code: '4.2',
    title: 'Pages 1–6 checked (Cover, EKASA Flower, Founders, Profile Photo & Bird Type)',
    description:
      'Verify Cover name, Welcome & EKASA Flower, Congratulations greeting, Founders Messages, Page 5 client portrait + bird + DOB & Birth Place, and Page 6 Archetype mind-map.',
    ownerRole: 'Admin / QA',
    requiredForRelease: true,
  },
  {
    id: 'pages_7_to_14_qa',
    gateId: 'report_visual_qa',
    code: '4.3',
    title: 'Pages 7–14 checked (Traits, Brain, Learning, VAK, Leadership, Hobbies, Skills, IEACS)',
    description:
      'Verify 12 interlocking trait frames (P7), scalloped Brain Dominance boxes (P8), 3 pastel Learning cards (P9), VAK podium (P10), 4 chevrons + dual =100% pills (P11), Hobbies (P12), 10 Subjective Skills (P13), and IEACS quadrants (P14).',
    ownerRole: 'Admin / QA',
    requiredForRelease: true,
  },
  {
    id: 'pages_15_to_23_qa',
    gateId: 'report_visual_qa',
    code: '4.4',
    title: 'Pages 15–23 checked (Handwriting, Astrology, Numerology, Growth, Life Story & Back Cover)',
    description:
      'Verify Handwriting photo & narrative (P15), Dasha table & Current Phase (P16–17), Psychic/Destiny table (P18), Growth Direction (P19), Career & Relationships (P20), Word Picture & Life Story (P21), Notes (P22), and Back Cover QR/contact (P23).',
    ownerRole: 'Admin / QA',
    requiredForRelease: true,
  },

  // GATE 05: Counselling & Delivery
  {
    id: 'a4_pdf_export_verified',
    gateId: 'counselling_delivery',
    code: '5.1',
    title: 'A4 PDF printed/exported & checked for clean page breaks',
    description:
      'Export via Print / Save A4 PDF with Background Graphics ON and Margins None; confirm 23 crisp pages (or +add-on pages) with zero blank or clipped pages.',
    ownerRole: 'Counsellor',
    requiredForRelease: true,
  },
  {
    id: 'counselling_session_notes',
    gateId: 'counselling_delivery',
    code: '5.2',
    title: '1-on-1 Counselling session scheduled / completed & notes logged',
    description:
      'Schedule Google Meet via Counselling Portal, walk client through strengths & growth areas, save counsellor notes, and mark Counselling Done.',
    ownerRole: 'Counsellor',
    requiredForRelease: false,
    autoCheck: ({ assessment }) => {
      const done =
        assessment.deliveryStatus === 'counselled' || Boolean(assessment.counsellingCompletedAt);
      const scheduled = Boolean(assessment.counsellingSession?.meetLink);
      return {
        passed: done || scheduled,
        detail: done
          ? 'Counselling session completed'
          : scheduled
            ? `Meet scheduled (${assessment.counsellingSession?.scheduledStartIso?.slice(0, 10) || 'date set'})`
            : 'Counselling Meet not yet scheduled',
      };
    },
  },
  {
    id: 'report_delivered_nurture',
    gateId: 'counselling_delivery',
    code: '5.3',
    title: 'Report delivered to client & Day 3 / Day 14 nurture initiated',
    description:
      'Email final report or enable verified Client PDF Download link, confirm client receipt via WhatsApp, and schedule post-report nurture follow-up.',
    ownerRole: 'Counsellor',
    requiredForRelease: false,
    autoCheck: ({ assessment }) => {
      const delivered =
        assessment.deliveryStatus === 'emailed' || assessment.deliveryStatus === 'counselled';
      return {
        passed: delivered,
        detail: delivered
          ? `Delivery status: ${assessment.deliveryStatus}`
          : 'Final report not yet sent to client',
      };
    },
  },
];

export interface SopSection {
  id: string;
  number: string;
  title: string;
  owner: string;
  sla: string;
  objective: string;
  steps: string[];
  criticalControls: string[];
}

export const EKASA_GLOBAL_SOP_SECTIONS: SopSection[] = [
  {
    id: 'sop_1_intake',
    number: 'SOP-01',
    title: 'Client Lead Capture, Onboarding & Birth Data Hygiene',
    owner: 'Onboarding Employee / Front Desk',
    sla: 'Within 2 hours of payment receipt',
    objective:
      'Ensure every client enters the EKASA Global pipeline with 100% accurate identity, birth timing, geographic coordinates, and verified diagnostic media.',
    steps: [
      'Capture new lead in Onboarding Desk or import via Google Sheet sync / 10-minute Client Intake link.',
      'Verify payment receipt (UPI/bank reference) and assign the official Client ID (APW-EKS-YYYY-XXXX) plus an active Counsellor.',
      'Verify Date of Birth strictly in DD/MM/YYYY format (day first, then month, then year). Cross-check ambiguous dates like 06/03 vs 03/06 directly with the client before advancing.',
      'Enter Birth Time using the explicit AM/PM selector (never leave 12:00 AM/PM unverified).',
      'Select Birth Place via the integrated Google Maps Places search so Latitude, Longitude, Altitude, and Timezone Offset populate automatically.',
      'Collect and inspect the 3 mandatory diagnostic photo sets: (a) clear front-facing Face Photo, (b) clear Palm Photo(s), and (c) legible 3–6 line Handwriting sample on clean paper. Voice Vibration is NOT collected in the current edition; Genius Insights Chakra scan is optional and only collected if requested.',
    ],
    criticalControls: [
      'Never proceed to Horoscope or Report generation with an unverified DD/MM/YYYY birth date or manual zeroed coordinates.',
      'Client self-submissions stay strictly isolated from internal staff pipelines.',
    ],
  },
  {
    id: 'sop_2_workbench',
    number: 'SOP-02',
    title: 'Four-Core-Skill Verification & Optional Add-On Scoring',
    owner: 'IT Assessment Processor',
    sla: 'Within 24 hours of onboarding verification',
    objective:
      'Score all four core EKASA diagnostic skills accurately inside the Assessment Workbench using visual ROI inspection and rulebook criteria.',
    steps: [
      'Open the client from the Assessment Portal (the single unified portal for editing inputs, scoring skills, and building reports).',
      '01. Face Reading (Mianxiang): Use the interactive zoom/drag ROI crop box on the Face Portrait to verify Upper, Middle, and Lower zones, forehead clarity, eye expression, and temperament signal. Click Confirm.',
      '02. Palm Reading (Chiromancy): Inspect Palm 1 (and Palm 2 if provided) with the adjustable ROI box. Classify Hand Element, Heart/Head/Life/Fate lines, and Dominant Mount. Click Confirm.',
      '03. Handwriting (Graphology): Inspect the uploaded handwriting sample for slant, baseline, pressure, size, spacing, and narrative clarity. Click Confirm.',
      '04. Horoscope (Astrology & Numerology): Verify the calculated Moon Sign, Nakshatra, Pada, Vimshottari Mahadasha/Antardasha timeline, and Psychic/Destiny numbers match the verified DD/MM/YYYY & Google Maps coordinates. Click Confirm.',
      'Optional Add-Ons: If the client completed the 24-question Ichak Adizes (PAEI) personality questionnaire, enter scores and counsellor examples under the PAEI Add-On tab. Leave 05. Chakra (Optional) unconfirmed/off unless specifically requested by the client.',
    ],
    criticalControls: [
      'All 4 Core Skills (Face, Palm, Handwriting, Horoscope) must show "Confirmed" before compiling the final report.',
      'Always use "Kingfisher" for the Analytical/Administrator archetype—never revert to the legacy "Owl" name.',
    ],
  },
  {
    id: 'sop_3_ratios',
    number: 'SOP-03',
    title: 'Pre-Report Ratio Preview, Calibration & Multi-Version Control',
    owner: 'IT Processor / Senior Analyst',
    sla: 'Prior to locking each report version',
    objective:
      'Review how each skill contributes to Personality Type and Brain Dominance before report lock, calibrate ratios transparently when clinically needed, and manage report versions cleanly.',
    steps: [
      'Inspect the Pre-Report Attribution & Editable Ratio panel in the Assessment Workbench before clicking Build Final Report.',
      'Confirm the standard EKASA default ratios: Personality Type = Face Reading (35%) + Handwriting (35%) + Horoscope (30%), and Brain Dominance = Palmistry (100%).',
      'If Ichak Adizes PAEI is completed or a senior counsellor directs a weighting adjustment, tune the ratio sliders (totals normalize automatically to 100%) and watch the live Personality & Brain Dominance preview update immediately.',
      'Verify the Parameter-by-Parameter Synthesis Audit table to confirm why the Primary & Secondary Four-Bird result (e.g., Eagle-Dove) and Brain Dominance split were generated.',
      'Configure Dynamic Report Pages: verify 7 Chakras is OFF by default (23-page Standard EKASA Global Edition) unless the client requested the Chakra add-on. Enable PAEI or custom pages only if applicable.',
      'Click Build Final Report (or "Build & Add New Version" with a clear label such as "v2 — Post-Counsellor Calibration") to generate a SHA-256 audit-locked snapshot.',
    ],
    criticalControls: [
      'Every numerical family must total exactly 100%: Four-Bird distribution, Brain Dominance (L+R), Learning Type top-3 (100.0%), VAK, Leadership pairs (Rel+Task and Concept+Object), and IEACS.',
      'Never overwrite a delivered version without saving it in Report Version History so prior client copies remain auditable.',
    ],
  },
  {
    id: 'sop_4_qa',
    number: 'SOP-04',
    title: '23-Page EKASA Global Report Visual & Print Quality Assurance',
    owner: 'IT Processor / QA Reviewer',
    sla: 'Before enabling client download or emailing PDF',
    objective:
      'Guarantee every delivered PDF matches the official 23-page Arch Point Wellness EKASA Global visual standard with zero layout breaks or data errors.',
    steps: [
      'Open the compiled report in Report Preview and open the Per-Report QA Checklist panel in the top bar.',
      'Pages 1–5 (Brand & Profile): Verify Cover client name (P1), EKASA Flower diagram (P2), Dear [First Name] Congratulations letter (P3), Founders Messages (P4), and Page 5 circular Bird + Client Portrait + formatted DOB & Birth Place.',
      'Pages 6–11 (Core Psychometrics): Check Personality Archetype diagram & 6 pillars (P6), 12 puzzle-linked trait frames (P7), scalloped Brain Dominance boxes with dynamic gold/blue ordering (P8), 3 stacked pastel Learning Type cards summing to 100.0% (P9), VAK SVG podium (P10), and 4 uniform Leadership chevrons + dual "= 100%" summary cards (P11).',
      'Pages 12–18 (Skills, Graphology & Vedic Insights): Verify Hobby Skills horizontal bars (P12), 10-row Subjective Skills table (P13), 4-quadrant IEACS diagram (P14), crisp Handwriting photo & analysis (P15), Dasha table & Current Astrological Phase (P16–17), and Psychic/Destiny number table (P18).',
      'Pages 19–23 (Guidance & Closing): Verify Growth Message & Direction (P19), Career & Relationships (P20), Word Picture, Life Story & Hindi closing tagline (P21), lined Notes page (P22), and maroon Back Cover with QR code and Arch Point Wellness contact footer (P23).',
      'Click Print / Save A4 PDF (Chrome/Edge settings: Paper = A4, Margins = None, Background Graphics = ON) and spot-check the exported PDF file before delivery.',
    ],
    criticalControls: [
      'All required Gate 01–04 checklist items must be signed off in the Per-Report QA Checklist prior to client dispatch.',
      'Never deliver a PDF if Page 5 portrait or Page 15 handwriting sample is missing or rotated sideways.',
    ],
  },
  {
    id: 'sop_5_delivery',
    number: 'SOP-05',
    title: 'Counselling Delivery, Confidentiality & Post-Report Nurture',
    owner: 'Assigned Counsellor & Client Relations',
    sla: 'Report delivered within 48 hours of intake; Day-3 check-in after counselling',
    objective:
      'Deliver a high-trust 1-on-1 EKASA counselling experience, protect client confidentiality, and maintain structured post-session care.',
    steps: [
      'Schedule the 1-on-1 Counselling Google Meet from the Counselling Portal and share the calendar/Meet invite with the client.',
      'Deliver the finalized A4 PDF report via Email Share and/or enable the verified Client PDF Download toggle on the private tracking link.',
      'Conduct the counselling session focusing on practical strengths, balanced "grows further by" development actions, and real-life examples—avoiding deterministic predictions.',
      'Record structured Counselling Notes inside the dossier and mark Delivery Status as "Counselled".',
      'Complete Gate 05 on the Per-Report QA Checklist and activate the PR & Nurture sequence (Day 3 Check-in → Day 14 Progress → Day 30 Review → Day 90 Referral & Testimonial → Annual Birthday/Anniversary Care).',
    ],
    criticalControls: [
      'Reports are strictly confidential and never shared outside the authorized client or legal guardian (under-18 assessments require guardian consent).',
      'Never use Four-Bird labels to hire, fire, promote, or stream individuals.',
    ],
  },
];

export const EKASA_23_PAGE_QA_MAP: Array<{ pages: string; section: string; mustVerify: string }> = [
  { pages: 'Page 1', section: 'Maroon Gold Cover', mustVerify: 'Gold filigree border, EKASA emblem, exact uppercase Client Name' },
  { pages: 'Page 2', section: 'Welcome & EKASA Flower', mustVerify: 'Arch Point logo, welcome narrative, 10-petal EKASA Flower radial chart' },
  { pages: 'Page 3', section: 'Congratulations Letter', mustVerify: 'Correct client first name ("Dear [Name]") & Founder signature block' },
  { pages: 'Page 4', section: 'Founders Message', mustVerify: 'Ar. Amit Khandelwal & Ar. Poonam Jain portraits, wreaths & messages' },
  { pages: 'Page 5', section: 'Assessment Profile & Disclaimer', mustVerify: 'Assessment date/city, Primary Bird circle, Client Portrait, DOB (DD Month YYYY), Birth Place' },
  { pages: 'Page 6', section: 'Personality Type Archetype', mustVerify: 'Primary + Secondary birds on branch (Kingfisher never Owl), title & 6-branch map' },
  { pages: 'Page 7', section: '12 Personality Traits', mustVerify: '4 rows × 3 interlocking bronze/gold puzzle frames with 12 distinct traits' },
  { pages: 'Page 8', section: 'Brain Dominance', mustVerify: 'Left % + Right % = 100%, heading matches dominant side, scalloped gold/blue cards' },
  { pages: 'Page 9', section: 'Learning Type', mustVerify: 'Top-3 styles normalized to 100.0%, Mint / Lavender / Warm Yellow stacked cards' },
  { pages: 'Page 10', section: 'VAK Acquiring Method', mustVerify: 'Primary & Secondary styles, 3-column podium with Visual/Kinesthetic/Auditory SVGs (sum 100%)' },
  { pages: 'Page 11', section: 'Leadership Style', mustVerify: '4-branch Leader diagram, 4 uniform chevrons, dual bordered "= 100%" summary boxes' },
  { pages: 'Page 12', section: 'Hobby Skills', mustVerify: '5 ranked horizontal percentage bars with distinct brand colors' },
  { pages: 'Page 13', section: 'Subjective Skills', mustVerify: '10-row Career/Skill area table with (5/5) / (4/5) ratings & descriptions' },
  { pages: 'Page 14', section: 'IEACS Score', mustVerify: '4-quadrant emblem, ES/IS/AS/CS cards summing to 100%, ranked formula in center' },
  { pages: 'Page 15', section: 'Handwriting Analysis', mustVerify: 'Client handwriting sample photo crisp & upright between gold dividers + 2-paragraph analysis' },
  { pages: 'Pages 16–17', section: 'Astrology & Current Phase', mustVerify: 'Zodiac wheel, 6-row Mahadasha table, Moon Sign/Nakshatra/Pada & active Antardasha' },
  { pages: 'Page 18', section: 'Psychic / Destiny Number', mustVerify: 'Large X / Y numbers, archetype title, 9-row numerology table & affirmation quote' },
  { pages: 'Pages 19–20', section: 'Growth, Career & Relationships', mustVerify: 'Growth Message, 5 bullet directions, Core Life Theme, Career & Relationship/Life Skills' },
  { pages: 'Page 21', section: 'Word Picture & Life Story', mustVerify: 'Script client name header, personalized 2-paragraph narrative, affirmation & Hindi tagline' },
  { pages: 'Pages 22–23', section: 'Notes & Back Cover', mustVerify: 'Clean lined Notes page (P22) + Maroon Back Cover with QR, address, email & phone (P23)' },
];

export function computeChecklistProgress(
  checklistState: ReportChecklistState | undefined,
  ctx: ChecklistEvaluationContext
): {
  total: number;
  checkedCount: number;
  requiredTotal: number;
  requiredChecked: number;
  autoPassedCount: number;
  percent: number;
  readyForRelease: boolean;
} {
  const itemsMap = checklistState?.items || {};
  const total = EKASA_REPORT_CHECKLIST_ITEMS.length;
  let checkedCount = 0;
  let requiredTotal = 0;
  let requiredChecked = 0;
  let autoPassedCount = 0;

  for (const item of EKASA_REPORT_CHECKLIST_ITEMS) {
    const isChecked = Boolean(itemsMap[item.id]?.checked);
    if (isChecked) checkedCount += 1;
    if (item.requiredForRelease) {
      requiredTotal += 1;
      if (isChecked) requiredChecked += 1;
    }
    if (item.autoCheck && item.autoCheck(ctx).passed) {
      autoPassedCount += 1;
    }
  }

  return {
    total,
    checkedCount,
    requiredTotal,
    requiredChecked,
    autoPassedCount,
    percent: total > 0 ? Math.round((checkedCount / total) * 100) : 0,
    readyForRelease: requiredChecked === requiredTotal && requiredTotal > 0,
  };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Opens a clean print-ready HTML document in a new blob tab or prints via hidden iframe
 * (never uses window.open popup blockers — uses hidden print iframe so it works inside iframes!).
 */
export function printHtmlDocument(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }
  }, 250);
}

export function buildClientChecklistPrintHtml(
  assessment: ClientAssessment,
  checklistState: ReportChecklistState | undefined,
  lockedReport?: LockedReportDocument | null
): string {
  const itemsMap = checklistState?.items || {};
  const gatesHtml = EKASA_CHECKLIST_GATES.map((gate) => {
    const gateItems = EKASA_REPORT_CHECKLIST_ITEMS.filter((i) => i.gateId === gate.id);
    const rows = gateItems
      .map((item) => {
        const entry = itemsMap[item.id];
        const checked = Boolean(entry?.checked);
        return `<tr>
          <td style="width:36px;text-align:center;font-weight:700;color:${checked ? '#0F766E' : '#64748B'};">${checked ? '&#9745;' : '&#9744;'}</td>
          <td style="width:42px;font-family:monospace;color:#475569;">${escapeHtml(item.code)}</td>
          <td>
            <div style="font-weight:600;color:#0F172A;">${escapeHtml(item.title)}</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;">${escapeHtml(item.description)}</div>
          </td>
          <td style="width:92px;font-size:11px;color:#334155;">${escapeHtml(item.ownerRole)}</td>
          <td style="width:130px;font-size:11px;color:#334155;">${
            checked
              ? `${escapeHtml(entry?.checkedByName || 'Verified')}<br/><span style="color:#64748B;font-size:10px;">${escapeHtml((entry?.checkedAtIso || '').slice(0, 10))}</span>`
              : '<span style="color:#94A3B8;">Pending</span>'
          }</td>
        </tr>`;
      })
      .join('');
    return `
      <h3 style="margin:18px 0 6px;font-size:13px;color:#1E3A5F;border-bottom:1.5px solid #CBD5E1;padding-bottom:4px;">
        ${escapeHtml(gate.stepNumber)} · ${escapeHtml(gate.title)} <span style="font-weight:400;color:#64748B;">(${escapeHtml(gate.ownerRole)})</span>
      </h3>
      <table style="width:100%;border-collapse:collapse;font-size:12px;">
        <thead>
          <tr style="background:#F8FAFC;text-align:left;color:#475569;font-size:11px;">
            <th style="padding:6px;border:1px solid #E2E8F0;text-align:center;">QA</th>
            <th style="padding:6px;border:1px solid #E2E8F0;">Ref</th>
            <th style="padding:6px;border:1px solid #E2E8F0;">Checklist Verification Item</th>
            <th style="padding:6px;border:1px solid #E2E8F0;">Owner</th>
            <th style="padding:6px;border:1px solid #E2E8F0;">Sign-Off</th>
          </tr>
        </thead>
        <tbody>${rows.replace(/<td/g, '<td style="padding:6px;border:1px solid #E2E8F0;vertical-align:top;"')}</tbody>
      </table>`;
  }).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>EKASA Global Report QA Checklist — ${escapeHtml(assessment.clientName)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; margin: 0; line-height: 1.4; }
    table td, table th { border: 1px solid #E2E8F0; padding: 6px; vertical-align: top; }
  </style>
</head>
<body>
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1E3A5F;padding-bottom:10px;margin-bottom:12px;">
    <div>
      <div style="font-size:11px;font-weight:700;color:#801218;letter-spacing:0.08em;text-transform:uppercase;">Arch Point Wellness Pvt. Ltd. · EKASA Global</div>
      <h1 style="margin:3px 0 0;font-size:18px;color:#1E3A5F;">Per-Report Quality Assurance Checklist</h1>
    </div>
    <div style="text-align:right;font-size:11px;color:#334155;">
      <div><strong>Client:</strong> ${escapeHtml(assessment.clientName)} (${escapeHtml(assessment.clientCode)})</div>
      <div><strong>DOB / Time:</strong> ${escapeHtml(formatDateDDMMYYYY(assessment.birthDate))} · ${escapeHtml(formatTime12Hour(assessment.birthTime))}</div>
      <div><strong>Birth Place:</strong> ${escapeHtml(assessment.birthPlace)}</div>
      ${lockedReport ? `<div><strong>Report Result:</strong> ${escapeHtml(lockedReport.coreData.birdCombinationLabel)} · Hash ${escapeHtml(lockedReport.integrityHash.slice(0, 10))}</div>` : ''}
    </div>
  </div>
  ${gatesHtml}
  ${
    checklistState?.qaNotes
      ? `<div style="margin-top:14px;padding:10px;border:1px solid #CBD5E1;background:#F8FAFC;font-size:12px;"><strong>QA / Reviewer Notes:</strong> ${escapeHtml(checklistState.qaNotes)}</div>`
      : ''
  }
  <div style="margin-top:18px;display:flex;justify-content:space-between;font-size:11px;color:#475569;border-top:1px solid #CBD5E1;padding-top:10px;">
    <div>IT Processor Sign-Off: __________________________</div>
    <div>Counsellor / QA Lead Sign-Off: __________________________</div>
  </div>
</body>
</html>`;
}

export function buildFullSopAndBlankChecklistPrintHtml(): string {
  const sopHtml = EKASA_GLOBAL_SOP_SECTIONS.map(
    (s) => `
      <div style="margin-bottom:16px;page-break-inside:avoid;">
        <div style="display:flex;justify-content:space-between;align-items:baseline;border-bottom:1.5px solid #1E3A5F;padding-bottom:4px;margin-bottom:6px;">
          <h2 style="margin:0;font-size:14px;color:#1E3A5F;">${escapeHtml(s.number)} · ${escapeHtml(s.title)}</h2>
          <span style="font-size:11px;color:#475569;"><strong>Owner:</strong> ${escapeHtml(s.owner)} · <strong>SLA:</strong> ${escapeHtml(s.sla)}</span>
        </div>
        <p style="margin:0 0 6px;font-size:12px;color:#334155;"><strong>Objective:</strong> ${escapeHtml(s.objective)}</p>
        <ol style="margin:0 0 6px;padding-left:18px;font-size:12px;color:#0F172A;">
          ${s.steps.map((st) => `<li style="margin-bottom:3px;">${escapeHtml(st)}</li>`).join('')}
        </ol>
        <div style="background:#FFFBEB;border:1px solid #FDE68A;padding:6px 10px;font-size:11px;color:#78350F;">
          <strong>Mandatory Controls:</strong> ${s.criticalControls.map(escapeHtml).join(' · ')}
        </div>
      </div>`
  ).join('');

  const pageMapRows = EKASA_23_PAGE_QA_MAP.map(
    (p) => `<tr>
      <td style="font-weight:700;width:85px;color:#801218;">${escapeHtml(p.pages)}</td>
      <td style="font-weight:600;width:190px;">${escapeHtml(p.section)}</td>
      <td>${escapeHtml(p.mustVerify)}</td>
    </tr>`
  ).join('');

  const blankChecklistRows = EKASA_REPORT_CHECKLIST_ITEMS.map(
    (item) => `<tr>
      <td style="width:30px;text-align:center;">&#9744;</td>
      <td style="width:38px;font-family:monospace;">${escapeHtml(item.code)}</td>
      <td><strong>${escapeHtml(item.title)}</strong><div style="font-size:10.5px;color:#475569;">${escapeHtml(item.description)}</div></td>
      <td style="width:90px;font-size:11px;">${escapeHtml(item.ownerRole)}</td>
      <td style="width:85px;"></td>
    </tr>`
  ).join('');

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>EKASA Global Standard Operating Procedure (SOP v2.0) &amp; Master Report QA Checklist</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; margin: 0; line-height: 1.42; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    th, td { border: 1px solid #CBD5E1; padding: 5px 7px; vertical-align: top; }
    th { background: #F1F5F9; text-align: left; font-size: 11px; color: #334155; }
  </style>
</head>
<body>
  <div style="border-bottom:2.5px solid #801218;padding-bottom:10px;margin-bottom:16px;">
    <div style="font-size:11px;font-weight:700;color:#801218;letter-spacing:0.1em;text-transform:uppercase;">Arch Point Wellness Pvt. Ltd.</div>
    <h1 style="margin:4px 0 2px;font-size:20px;color:#1E3A5F;">EKASA Global Standard Operating Procedure (SOP v2.0)</h1>
    <div style="font-size:11.5px;color:#475569;">4-Core-Skill Workflow (Face, Palm, Handwriting, Horoscope) · Voice Excluded · 7 Chakras Optional (OFF by Default) · Kingfisher Naming Standard · 23-Page Report Edition</div>
  </div>
  ${sopHtml}
  <div style="page-break-before:always;">
    <h2 style="font-size:15px;color:#1E3A5F;border-bottom:2px solid #1E3A5F;padding-bottom:4px;margin:0 0 8px;">23-Page EKASA Global Report Page-by-Page QA Map</h2>
    <table>
      <thead><tr><th>Page(s)</th><th>Report Section</th><th>Mandatory Verification Checks</th></tr></thead>
      <tbody>${pageMapRows}</tbody>
    </table>
  </div>
  <div style="page-break-before:always;">
    <h2 style="font-size:15px;color:#1E3A5F;border-bottom:2px solid #1E3A5F;padding-bottom:4px;margin:0 0 6px;">Master Per-Report QA Checklist (Blank Print Form)</h2>
    <div style="font-size:11.5px;margin-bottom:8px;color:#334155;">Client Name: _________________________ &nbsp;&nbsp; Client ID: ___________________ &nbsp;&nbsp; DOB (DD/MM/YYYY): ___/___/______</div>
    <table>
      <thead><tr><th>OK</th><th>Ref</th><th>Verification Item</th><th>Owner</th><th>Initials</th></tr></thead>
      <tbody>${blankChecklistRows}</tbody>
    </table>
  </div>
</body>
</html>`;
}
