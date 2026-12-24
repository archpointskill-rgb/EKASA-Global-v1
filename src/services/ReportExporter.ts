import {
  BIRD_ARCHETYPE_PROFILES,
  formatBirdName,
  type BirdType,
  type ClientAssessment,
  type LockedReportDocument,
} from '../types/ekasa';
import { PAEI_ROLE_GUIDES, PAEI_ROLE_ORDER } from '../../shared/paeiPersonalityModel';
import { formatDateReadable, formatTime12Hour } from '../utils/dateTimeFormat';

function escapeHtml(text: string): string {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeFileSlug(name: string): string {
  const cleaned = String(name || '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'Client';
}

const BIRD_ORDER: BirdType[] = ['Eagle', 'Peacock', 'Dove', 'Owl'];

function resolveReportMetrics(report: LockedReportDocument) {
  const { coreData } = report;
  const birdDistribution: Record<BirdType, number> = coreData.birdDistribution ?? {
    Eagle: coreData.innerBird === 'Eagle' ? 44 : coreData.outerBird === 'Eagle' ? 28 : 14,
    Peacock: coreData.innerBird === 'Peacock' ? 44 : coreData.outerBird === 'Peacock' ? 28 : 14,
    Dove: coreData.innerBird === 'Dove' ? 44 : coreData.outerBird === 'Dove' ? 28 : 14,
    Owl: coreData.innerBird === 'Owl' ? 44 : coreData.outerBird === 'Owl' ? 28 : 14,
  };

  const relRaw = coreData.leadership.relationshipOriented || 50;
  const taskRaw = coreData.leadership.taskOriented || 50;
  const objRaw = coreData.leadership.objectDriven || 50;
  const concRaw = coreData.leadership.conceptDriven || 50;
  const relPct = Math.round((relRaw / Math.max(1, relRaw + taskRaw)) * 100);
  const objPct = Math.round((objRaw / Math.max(1, objRaw + concRaw)) * 100);

  const leadershipPairs = coreData.leadershipPairs ?? {
    relationshipPct: relPct,
    taskPct: 100 - relPct,
    objectDrivenPct: objPct,
    conceptDrivenPct: 100 - objPct,
    peopleVsTaskLabel: 'Balanced Leadership',
    objectVsConceptLabel: 'Balanced Drive',
  };

  const brainDominance = coreData.brainDominance ?? {
    leftBrainPct: 50,
    rightBrainPct: 50,
    dominantSide: 'Whole-Brain Balanced' as const,
    leftBrainStrengths: ['Structured reasoning', 'Sequential planning'],
    rightBrainStrengths: ['Visual intuition', 'Relational empathy'],
    summary: 'Whole-brain balanced processing.',
  };

  const learningProfile = coreData.learningProfile ?? {
    cognitivePct: 26,
    affectivePct: 24,
    reflectivePct: 25,
    integrativePct: 25,
    primaryStyle: 'Cognitive Learner' as const,
    secondaryStyle: 'Reflective Learner' as const,
    summary: 'Balanced learning style.',
  };

  const knowledgeAcquiring = coreData.knowledgeAcquiring ?? {
    visualPct: 36,
    auditoryPct: 32,
    kinestheticPct: 32,
    primaryChannel: 'Visual' as const,
    secondaryChannel: 'Auditory' as const,
    recommendations: [],
  };

  const hobbyScores =
    coreData.hobbySkillScores && coreData.hobbySkillScores.length > 0
      ? coreData.hobbySkillScores
      : coreData.hobbySkills.map((skill, idx) => ({
          skill,
          fitPct: Math.max(78, 94 - idx * 3),
          category: 'Personality Alignment',
        }));

  const subjectiveSkills = coreData.subjectiveSkills ?? [];
  const skillModelOutputs = coreData.skillModelOutputs ?? [];
  const customSkillOutputs = skillModelOutputs.filter((m) => m.isCustom);

  return {
    birdDistribution,
    leadershipPairs,
    brainDominance,
    learningProfile,
    knowledgeAcquiring,
    hobbyScores,
    subjectiveSkills,
    skillModelOutputs,
    customSkillOutputs,
  };
}

export class ReportExporter {
  public static buildStandaloneHtml(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): string {
    const { coreData, phrasing } = report;
    const m = resolveReportMetrics(report);
    const safeName = escapeHtml(assessment.clientName);
    const safeCode = escapeHtml(assessment.clientCode);

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>EKASA_Global_${safeName.replace(/\s+/g, '_')}_Report</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      line-height: 1.5;
      margin: 0;
      padding: 20px;
      max-width: 210mm;
      margin-inline: auto;
    }
    .header { border-bottom: 2px solid #1e3a5f; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    .org { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0f766e; margin-bottom: 2px; }
    .brand { font-size: 20px; font-weight: 700; color: #1e3a5f; }
    .meta { font-size: 11px; color: #475569; text-align: right; font-family: monospace; }
    h2 { font-size: 14px; font-weight: 700; color: #1e3a5f; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; margin: 18px 0 10px; break-after: avoid; }
    .section { margin-bottom: 16px; break-inside: avoid; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; }
    .box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 9px 11px; background: #f8fafc; }
    .metric-val { font-size: 17px; font-weight: 700; color: #0f172a; font-family: monospace; }
    .metric-label { font-size: 10px; color: #475569; font-weight: 600; text-transform: uppercase; }
    .bar-track { height: 14px; background: #e2e8f0; border-radius: 4px; overflow: hidden; display: flex; font-size: 10px; font-weight: 700; font-family: monospace; color: #fff; margin-top: 4px; }
    .bar-a { background: #1e3a5f; display: flex; align-items: center; justify-content: center; }
    .bar-b { background: #0f766e; display: flex; align-items: center; justify-content: center; }
    ul { margin: 6px 0; padding-left: 18px; font-size: 12px; }
    li { margin-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 11px; margin-top: 6px; }
    th, td { border: 1px solid #e2e8f0; padding: 5px 7px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    .num { font-family: monospace; text-align: right; }
    p { font-size: 12.5px; margin: 6px 0; }
    .cover { border: 1px solid #e2e8f0; border-radius: 10px; padding: 36px; min-height: 245mm; display: flex; flex-direction: column; justify-content: space-between; background: linear-gradient(180deg, #f8fafc 0%, #ffffff 45%, #f8fafc 100%); break-after: page; page-break-after: always; margin-bottom: 24px; }
    .cover-top { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #e2e8f0; padding-bottom: 18px; }
    .cover-title { font-size: 30px; font-weight: 800; color: #1e3a5f; line-height: 1.15; margin: 10px 0 14px; }
    .cover-accent { width: 72px; height: 4px; background: #0d9488; border-radius: 2px; margin-bottom: 24px; }
    .signoff { margin-top: 24px; border-top: 2px solid #1e3a5f; padding-top: 16px; break-inside: avoid; }
    .disclaimer { font-size: 10px; color: #64748b; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; }
    .footer { margin-top: 12px; font-size: 10px; color: #64748b; display: flex; justify-content: space-between; font-family: monospace; }
  </style>
</head>
<body>
  <section class="cover">
    <div class="cover-top">
      <div>
        <svg viewBox="0 0 560 132" style="height:40px;width:auto;display:block;" role="img" aria-label="EKASA">
          <defs>
            <linearGradient id="ekExpGold" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#FFFDF5"/><stop offset="28%" stop-color="#F4CA51"/><stop offset="56%" stop-color="#C8871B"/><stop offset="80%" stop-color="#FFF0AC"/><stop offset="100%" stop-color="#6B3A07"/>
            </linearGradient>
          </defs>
          <text x="0" y="106" font-family="'Cinzel','Times New Roman',Georgia,serif" font-size="112" font-weight="700" letter-spacing="8" fill="url(#ekExpGold)" stroke="#6B3A07" stroke-width="2.2">EKASA</text>
        </svg>
        <div style="font-size:10px;font-weight:700;letter-spacing:0.16em;text-transform:uppercase;color:#64748b;margin-top:2px;">Emotional · Knowledge · Aptitude · Strength · Awareness</div>
      </div>
      <div class="meta"><div>CLIENT ID</div><div style="font-weight:700;color:#0f172a;">${safeCode}</div></div>
    </div>
    <div>
      <div class="org">Quantitative Multi-Skill Assessment</div>
      <div class="cover-title">EKASA Global<br/>Personality &amp; Advisory Report</div>
      <div class="cover-accent"></div>
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:#64748b;">Prepared Exclusively For</div>
      <div style="font-size:24px;font-weight:700;color:#0f172a;margin-top:4px;">${safeName}</div>
      <div style="font-size:12px;color:#475569;font-family:monospace;margin-top:4px;">Birth: ${escapeHtml(formatDateReadable(assessment.birthDate))} · ${escapeHtml(formatTime12Hour(assessment.birthTime))} · ${escapeHtml(assessment.birthPlace)}</div>
      <div class="grid-4" style="margin-top:20px;">
        <div class="box"><div class="metric-label">Four-Bird</div><div style="font-weight:700;color:#1e3a5f;">${escapeHtml(formatBirdName(coreData.innerBird))} / ${escapeHtml(formatBirdName(coreData.outerBird))}</div></div>
        <div class="box"><div class="metric-label">Brain Split</div><div style="font-weight:700;font-family:monospace;">L ${m.brainDominance.leftBrainPct}% · R ${m.brainDominance.rightBrainPct}%</div></div>
        <div class="box"><div class="metric-label">Top VAK</div><div style="font-weight:700;color:#0f766e;">${escapeHtml(m.knowledgeAcquiring.primaryChannel)}</div></div>
        <div class="box"><div class="metric-label">Life Path</div><div style="font-weight:700;font-family:monospace;">#${coreData.numerology.lifePathNumber}</div></div>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;align-items:center;border-top:1px solid #e2e8f0;padding-top:14px;">
      <div style="display:inline-flex;align-items:center;gap:8px;">
        <span style="font-size:9.5px;font-weight:700;letter-spacing:0.14em;text-transform:uppercase;color:#64748b;">Powered by</span>
        <svg viewBox="0 0 920 310" style="height:26px;width:auto;display:block;" role="img" aria-label="Arch Point Wellness Pvt. Ltd.">
          <path d="M 8 242 C 13 214 21 188 31 168 L 58 168 C 46 190 38 216 33 242 Z" fill="#030764"/>
          <path d="M 46 242 C 53 214 64 188 78 168 L 154 168 C 136 190 125 216 119 242 Z" fill="#EE7812"/>
          <path d="M 42 150 C 122 36 286 -8 450 18 C 530 31 592 60 634 90 L 626 98 C 584 68 524 41 446 29 C 292 5 138 48 66 150 Z" fill="#0A4B94"/>
          <path d="M 642 96 C 655 106 666 117 675 127 L 671 129 C 660 119 648 109 635 101 Z" fill="#0A4B94"/>
          <path d="M 89 150 C 166 56 312 18 458 42 C 532 54 589 79 627 104 L 619 113 C 581 89 523 68 446 60 C 316 46 212 85 168 150 Z" fill="#F8BE00"/>
          <path d="M 635 110 C 649 119 660 127 668 133 L 664 134 C 654 128 642 121 628 115 Z" fill="#F8BE00"/>
          <circle cx="696" cy="145" r="14" fill="#EE7812"/>
          <text x="194" y="243" font-family="'Arial Black',Arial,sans-serif" font-size="88" font-weight="900" letter-spacing="2.5" fill="#23376B">ARCH POINT</text>
          <text x="196" y="302" font-family="'Times New Roman',Georgia,serif" font-size="55" font-weight="500" letter-spacing="4.2" fill="#23376B">WELLNESS PVT. LTD.</text>
        </svg>
      </div>
      <div class="meta">
        <span>SHA: ${escapeHtml(report.integrityHash.slice(0, 12))}</span>
      </div>
    </div>
  </section>

  <div class="header">
    <div>
      <div class="org">EKASA · Powered by Arch Point Wellness Pvt. Ltd.</div>
      <div class="brand">${safeName}</div>
      <div style="font-size:11px;color:#334155;font-family:monospace;">Birth: ${escapeHtml(formatDateReadable(assessment.birthDate))} · ${escapeHtml(formatTime12Hour(assessment.birthTime))} · ${escapeHtml(assessment.birthPlace)}</div>
    </div>
    <div class="meta">
      <div>Client ID: ${safeCode}</div>
      <div>Engine: ${escapeHtml(coreData.engineVersion)}</div>
      <div>Hash: ${escapeHtml(report.integrityHash.slice(0, 12))}</div>
    </div>
  </div>

  <div class="section">
    <h2>01. Personality Type — Four-Bird Framework ${coreData.paeiProfile ? `(PAEI Code: ${escapeHtml(coreData.paeiProfile.letterCode)})` : '(DISC / DOPE)'}</h2>
    ${coreData.paeiProfile ? `
    <div class="box" style="margin-bottom:10px;background:#f8f4ed;border-color:#d8c3a5;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <div><strong>${escapeHtml(coreData.paeiProfile.combinationLabel)}</strong> · PAEI Code: <strong style="font-family:monospace;">${escapeHtml(coreData.paeiProfile.letterCode)}</strong></div>
        <div style="font-size:10px;color:#475569;">Set: ${escapeHtml(coreData.paeiProfile.questionSetVersion)} · Consent: ${coreData.paeiProfile.consentObtained ? 'Verified' : 'Recorded'}</div>
      </div>
      <p style="margin:4px 0;"><strong>Strength:</strong> ${escapeHtml(coreData.paeiProfile.combinationStrength)} · <strong>Grows further by:</strong> ${escapeHtml(coreData.paeiProfile.combinationGrowsFurtherBy)}</p>
      <p style="margin:4px 0;">${escapeHtml(coreData.paeiProfile.reportSummaryWording)}</p>
    </div>
    <table>
      <thead><tr><th>Bird &amp; PAEI Role</th><th class="num">Raw Score (6–30)</th><th>Level</th><th>How to Work With (Do)</th><th>Avoid</th></tr></thead>
      <tbody>
        ${PAEI_ROLE_ORDER.map((b) => {
          const g = PAEI_ROLE_GUIDES[b];
          const sc = coreData.paeiProfile!.scores[b];
          const tr = coreData.paeiProfile!.tiers[b];
          return `<tr><td><strong>(${g.letter}) ${escapeHtml(g.displayName)} — ${escapeHtml(g.roleName)}</strong></td><td class="num"><strong>${sc} / 30</strong></td><td>${escapeHtml(tr)}</td><td>${escapeHtml(g.doTips)}</td><td>${escapeHtml(g.avoidTips)}</td></tr>`;
        }).join('')}
      </tbody>
    </table>
    <table style="margin-top:8px;">
      <thead><tr><th>Confirmed Trait</th><th>What You Should See (Behavioural Cue)</th></tr></thead>
      <tbody>
        ${coreData.paeiProfile.confirmedTraits.map((t) => `<tr><td><strong>${escapeHtml(t.trait)}</strong></td><td>${escapeHtml(t.cue)}</td></tr>`).join('')}
      </tbody>
    </table>
    ` : `
    <table>
      <thead><tr><th>Bird</th><th>DISC / DOPE</th><th class="num">Score</th><th>Core Strengths</th><th>Blind Spots / Stress</th><th>Best Fit at Work</th></tr></thead>
      <tbody>
        ${BIRD_ORDER.map((b) => {
          const info = BIRD_ARCHETYPE_PROFILES[b];
          const tag = b === coreData.innerBird ? ' (Primary)' : b === coreData.outerBird ? ' (Secondary)' : '';
          return `<tr><td><strong>${escapeHtml(info.displayName)}${tag}</strong></td><td>${escapeHtml(info.discRole)}</td><td class="num"><strong>${m.birdDistribution[b]}%</strong></td><td>${escapeHtml(info.coreStrengths)}</td><td>${escapeHtml(info.blindSpots)}</td><td>${escapeHtml(info.bestFitAtWork)}</td></tr>`;
        }).join('')}
      </tbody>
    </table>
    `}
  </div>

  <div class="section">
    <h2>02. Brain Dominance (Left vs Right = 100%)</h2>
    <div class="box">
      <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;">
        <span>Left Brain: ${m.brainDominance.leftBrainPct}%</span>
        <span>${escapeHtml(m.brainDominance.dominantSide)}</span>
        <span>Right Brain: ${m.brainDominance.rightBrainPct}%</span>
      </div>
      <div class="bar-track">
        <div class="bar-a" style="width:${m.brainDominance.leftBrainPct}%;">${m.brainDominance.leftBrainPct}%</div>
        <div class="bar-b" style="width:${m.brainDominance.rightBrainPct}%;">${m.brainDominance.rightBrainPct}%</div>
      </div>
    </div>
  </div>

  <div class="section grid-2">
    <div class="box">
      <h2 style="margin-top:0;">03. Learning Type (100%)</h2>
      <table>
        <tbody>
          <tr><td>Cognitive Learner</td><td class="num"><strong>${m.learningProfile.cognitivePct}%</strong></td></tr>
          <tr><td>Affective Learner</td><td class="num"><strong>${m.learningProfile.affectivePct}%</strong></td></tr>
          <tr><td>Reflective Learner</td><td class="num"><strong>${m.learningProfile.reflectivePct}%</strong></td></tr>
          <tr><td>Integrative Learner</td><td class="num"><strong>${m.learningProfile.integrativePct}%</strong></td></tr>
        </tbody>
      </table>
      <p style="font-size:11px;">Primary: <strong>${escapeHtml(m.learningProfile.primaryStyle)}</strong> · Secondary: <strong>${escapeHtml(m.learningProfile.secondaryStyle)}</strong></p>
    </div>

    <div class="box">
      <h2 style="margin-top:0;">04. Knowledge Acquiring — VAK (100%)</h2>
      <table>
        <tbody>
          <tr><td>Visual</td><td class="num"><strong>${m.knowledgeAcquiring.visualPct}%</strong></td></tr>
          <tr><td>Auditory</td><td class="num"><strong>${m.knowledgeAcquiring.auditoryPct}%</strong></td></tr>
          <tr><td>Kinesthetic</td><td class="num"><strong>${m.knowledgeAcquiring.kinestheticPct}%</strong></td></tr>
        </tbody>
      </table>
      <p style="font-size:11px;">Primary: <strong>${escapeHtml(m.knowledgeAcquiring.primaryChannel)}</strong> · Secondary: <strong>${escapeHtml(m.knowledgeAcquiring.secondaryChannel)}</strong></p>
    </div>
  </div>

  <div class="section">
    <h2>05. Leadership Style (Dual 100% Axes)</h2>
    <div class="grid-2">
      <div class="box">
        <div class="metric-label">Relationship-Oriented vs Task-Oriented (100%)</div>
        <div class="bar-track">
          <div class="bar-a" style="width:${m.leadershipPairs.relationshipPct}%;">Rel ${m.leadershipPairs.relationshipPct}%</div>
          <div class="bar-b" style="width:${m.leadershipPairs.taskPct}%;background:#475569;">Task ${m.leadershipPairs.taskPct}%</div>
        </div>
      </div>
      <div class="box">
        <div class="metric-label">Object-Driven vs Concept-Driven (100%)</div>
        <div class="bar-track">
          <div class="bar-a" style="width:${m.leadershipPairs.objectDrivenPct}%;background:#334155;">Obj ${m.leadershipPairs.objectDrivenPct}%</div>
          <div class="bar-b" style="width:${m.leadershipPairs.conceptDrivenPct}%;">Con ${m.leadershipPairs.conceptDrivenPct}%</div>
        </div>
      </div>
    </div>
    <p>${escapeHtml(phrasing.leadershipSummary)}</p>
  </div>

  <div class="section">
    <h2>06. Personality Traits &amp; IACEQ Intelligence Quotients</h2>
    <ul>${coreData.personalityTraits.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul>
    <div class="grid-2" style="margin-top:8px;">
      <div class="box"><div class="metric-label">IQ (${coreData.iaceq.iq}/100)</div><p>${escapeHtml(phrasing.iaceqExplanations.iq)}</p></div>
      <div class="box"><div class="metric-label">AQ (${coreData.iaceq.aq}/100)</div><p>${escapeHtml(phrasing.iaceqExplanations.aq)}</p></div>
      <div class="box"><div class="metric-label">CQ (${coreData.iaceq.cq}/100)</div><p>${escapeHtml(phrasing.iaceqExplanations.cq)}</p></div>
      <div class="box"><div class="metric-label">EQ (${coreData.iaceq.eq}/100)</div><p>${escapeHtml(phrasing.iaceqExplanations.eq)}</p></div>
    </div>
  </div>

  <div class="section">
    <h2>07. Hobby &amp; Enrichment Skills (Fit %)</h2>
    <table>
      <thead><tr><th>#</th><th>Hobby Skill</th><th>Category</th><th class="num">Fit Score</th></tr></thead>
      <tbody>
        ${m.hobbyScores.map((h, i) => `<tr><td>${i + 1}</td><td><strong>${escapeHtml(h.skill)}</strong></td><td>${escapeHtml(h.category)}</td><td class="num">${h.fitPct}%</td></tr>`).join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>08. Subjective Skills Matrix &amp; Top 10 Career Domains</h2>
    ${
      m.subjectiveSkills.length > 0
        ? `<table><thead><tr><th>Subjective Skill</th><th>Domain</th><th class="num">Score</th><th>Model Basis</th></tr></thead><tbody>${m.subjectiveSkills
            .map((s) => `<tr><td><strong>${escapeHtml(s.skill)}</strong></td><td>${escapeHtml(s.category)}</td><td class="num">${s.scorePct}%</td><td>${escapeHtml(s.basis)}</td></tr>`)
            .join('')}</tbody></table>`
        : ''
    }
    <table>
      <thead><tr><th>#</th><th>Career Domain</th><th class="num">Alignment</th><th>Rationale</th></tr></thead>
      <tbody>
        ${coreData.careerDomains
          .map((c, idx) => `<tr><td>${idx + 1}</td><td><strong>${escapeHtml(c.domain)}</strong></td><td class="num">${c.alignmentScore}%</td><td>${escapeHtml(phrasing.careerRationales[idx]?.rationale || c.skillBasis)}</td></tr>`)
          .join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>09. Astrology, Planetary Degrees, Dasha (0–80 Yrs) &amp; Numerology</h2>
    <div class="grid-4">
      <div class="box"><div class="metric-label">Sun Sign</div><div><strong>${escapeHtml(coreData.astrologySummary.sunSign)}</strong></div></div>
      <div class="box"><div class="metric-label">Moon Sign</div><div><strong>${escapeHtml(coreData.astrologySummary.moonSign)}</strong></div></div>
      <div class="box"><div class="metric-label">Ascendant</div><div><strong>${escapeHtml(coreData.astrologySummary.ascendantSign)}</strong></div></div>
      <div class="box"><div class="metric-label">Nakshatra</div><div><strong>${escapeHtml(coreData.astrologySummary.nakshatra)}</strong></div></div>
    </div>
    ${
      coreData.astrologySummary.planetaryPositions && coreData.astrologySummary.planetaryPositions.length > 0
        ? `<table><thead><tr><th>Planet / Body</th><th>Sign</th><th class="num">Degree</th></tr></thead><tbody>${coreData.astrologySummary.planetaryPositions
            .map((p) => `<tr><td><strong>${escapeHtml(p.body)}</strong></td><td>${escapeHtml(p.sign)}</td><td class="num">${p.degree.toFixed(2)}°</td></tr>`)
            .join('')}</tbody></table>`
        : ''
    }
    <table>
      <thead><tr><th>Dasha Period</th><th>Age</th><th>Years</th><th>Theme &amp; Focus</th></tr></thead>
      <tbody>
        ${coreData.dashaTimeline
          .map((d) => `<tr><td><strong>${escapeHtml(d.planet)}</strong></td><td>${d.startAge}–${d.endAge} yrs</td><td>${d.startYear}–${d.endYear}</td><td>${escapeHtml(d.theme)} — ${escapeHtml(d.focusGuidance)}</td></tr>`)
          .join('')}
      </tbody>
    </table>
    <div class="grid-2" style="margin-top:8px;">
      <div class="box"><div class="metric-label">Birth / Life Path</div><div class="metric-val">#${coreData.numerology.birthNumber} / #${coreData.numerology.lifePathNumber}</div><p>${escapeHtml(coreData.numerology.coreArchetype)}</p></div>
      <div class="box"><div class="metric-label">Lucky Attributes</div><p>Numbers: ${coreData.numerology.luckyNumbers.join(', ')} · Letters: ${coreData.numerology.luckyAlphabets.join(', ')} · Colors: ${escapeHtml(coreData.numerology.luckyColors.join(', '))} · Days: ${escapeHtml(coreData.numerology.luckyDays.join(', '))}</p></div>
    </div>
    <p>${escapeHtml(phrasing.numerologyBehavior)}</p>
  </div>

  <div class="section">
    <h2>10. Handwriting Graphology${coreData.chakraProvided ? ' &amp; Chakra Analysis' : ''}</h2>
    <p>${escapeHtml(phrasing.handwritingParagraph)}</p>
    ${coreData.chakraProvided ? `<p>${escapeHtml(phrasing.chakraNarrative)}</p>` : ''}
  </div>

  ${
    m.skillModelOutputs.length > 0
      ? `<div class="section">
    <h2>11. Skill-by-Skill Model Contributions (${m.skillModelOutputs.length})</h2>
    <table>
      <thead><tr><th>Skill Model</th><th>Type</th><th class="num">Weight</th><th>Bird Signal</th><th class="num">Brain L/R</th><th class="num">Score</th></tr></thead>
      <tbody>
        ${m.skillModelOutputs
          .map(
            (s) =>
              `<tr><td><strong>${escapeHtml(s.skillTitle)}</strong></td><td>${s.isCustom ? 'Add-On' : 'Core'}</td><td class="num">${s.weightPct}%</td><td>${escapeHtml(BIRD_ARCHETYPE_PROFILES[s.signalBird].displayName)}</td><td class="num">${s.leftBrainPct}% / ${100 - s.leftBrainPct}%</td><td class="num">${s.confidenceScore}/100</td></tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  ${m.customSkillOutputs
    .map(
      (custom, idx) => `<div class="section">
    <h2>${12 + idx}. ${escapeHtml(custom.reportSectionTitle || custom.skillTitle)} (Add-On Skill Model)</h2>
    <div class="grid-4">
      <div class="box"><div class="metric-label">Score</div><div class="metric-val">${custom.confidenceScore}/100</div></div>
      <div class="box"><div class="metric-label">Bird Signal</div><div><strong>${escapeHtml(BIRD_ARCHETYPE_PROFILES[custom.signalBird].displayName)}</strong></div></div>
      <div class="box"><div class="metric-label">Brain Split</div><div style="font-family:monospace;">L ${custom.leftBrainPct}% / R ${100 - custom.leftBrainPct}%</div></div>
      <div class="box"><div class="metric-label">Weight</div><div style="font-family:monospace;">${custom.weightPct}%</div></div>
    </div>
    ${
      custom.keyMetrics.length > 0
        ? `<table><tbody>${custom.keyMetrics
            .map((km) => `<tr><td>${escapeHtml(km.label)}</td><td class="num"><strong>${escapeHtml(km.value)}</strong></td></tr>`)
            .join('')}</tbody></table>`
        : ''
    }
    <p>${escapeHtml(custom.outputSummary)}</p>
  </div>`
    )
    .join('')}

  <div class="signoff">
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-bottom:12px;">
      <div>
        <div class="metric-label">Prepared &amp; Verified By</div>
        <div style="font-size:14px;font-weight:700;color:#1e3a5f;">${escapeHtml(report.lockedByName)}</div>
        <div style="font-size:11px;color:#475569;">Arch Point Wellness Pvt. Ltd. · EKASA Global</div>
      </div>
      <div style="text-align:right;font-size:10px;color:#64748b;">Counsellor Signature &amp; Verification Date</div>
    </div>
    <div class="disclaimer"><strong>Confidential Advisory Notice:</strong> Compiled for ${safeName} (${safeCode}) using deterministic mathematical skill models. Intended for personal development, learning strategy, and career alignment.</div>
    <div class="footer">
      <span>EKASA Global · ${escapeHtml(coreData.engineVersion)}</span>
      <span>SHA-256: ${escapeHtml(report.integrityHash.slice(0, 16))}</span>
    </div>
  </div>
</body>
</html>`;
  }

  public static downloadHtmlReport(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): void {
    const html = this.buildStandaloneHtml(assessment, report);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `EKASA_${safeFileSlug(assessment.clientName)}_Report.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  public static buildMarkdownReport(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): string {
    const { coreData, phrasing } = report;
    const m = resolveReportMetrics(report);

    const lines: string[] = [
      `# EKASA Global — Final Quantitative Advisory Report`,
      ``,
      `- **Client**: ${assessment.clientName}`,
      `- **Client ID**: ${assessment.clientCode}`,
      `- **Birth Details**: ${formatDateReadable(assessment.birthDate)} · ${formatTime12Hour(assessment.birthTime)} · ${assessment.birthPlace}`,
      `- **Engine Version**: ${coreData.engineVersion}`,
      `- **Audit Hash**: \`${report.integrityHash}\``,
      ``,
      `---`,
      ``,
      `## 01. Personality Type — Four-Bird Framework (DISC / DOPE)`,
      `- **Primary (Inner)**: ${BIRD_ARCHETYPE_PROFILES[coreData.innerBird].displayName} — ${BIRD_ARCHETYPE_PROFILES[coreData.innerBird].discRole} (${m.birdDistribution[coreData.innerBird]}%)`,
      `- **Secondary (Outer)**: ${BIRD_ARCHETYPE_PROFILES[coreData.outerBird].displayName} — ${BIRD_ARCHETYPE_PROFILES[coreData.outerBird].discRole} (${m.birdDistribution[coreData.outerBird]}%)`,
      ``,
      ...(coreData.paeiProfile
        ? [
            `### Behavioural PAEI Scorecard (Raw Output)`,
            `- **PAEI Letter Code**: \`${coreData.paeiProfile.letterCode}\` · **Combination**: ${coreData.paeiProfile.combinationLabel}`,
            `- **Strength**: ${coreData.paeiProfile.combinationStrength}`,
            `- **Grows Further By**: ${coreData.paeiProfile.combinationGrowsFurtherBy}`,
            ``,
            `| Bird & PAEI Role | Raw Score (6–30) | Tier | Do | Avoid |`,
            `| --- | ---: | --- | --- | --- |`,
            ...PAEI_ROLE_ORDER.map((b) => {
              const g = PAEI_ROLE_GUIDES[b];
              return `| (${g.letter}) ${g.displayName} — ${g.roleName} | ${coreData.paeiProfile!.scores[b]}/30 | ${coreData.paeiProfile!.tiers[b]} | ${g.doTips} | ${g.avoidTips} |`;
            }),
            ``,
            `| Confirmed Trait | What You Should See |`,
            `| --- | --- |`,
            ...coreData.paeiProfile.confirmedTraits.map((t) => `| **${t.trait}** | ${t.cue} |`),
            ``,
          ]
        : [
            `| Bird | DISC / DOPE | Score | Core Strengths | Blind Spots | Best Fit at Work |`,
            `| --- | --- | ---: | --- | --- | --- |`,
            ...BIRD_ORDER.map((b) => {
              const info = BIRD_ARCHETYPE_PROFILES[b];
              return `| ${info.displayName} | ${info.discRole} | ${m.birdDistribution[b]}% | ${info.coreStrengths} | ${info.blindSpots} | ${info.bestFitAtWork} |`;
            }),
            ``,
          ]),
      `## 02. Brain Dominance (Out of 100%)`,
      `- **Left Brain**: ${m.brainDominance.leftBrainPct}%`,
      `- **Right Brain**: ${m.brainDominance.rightBrainPct}%`,
      `- **Profile**: ${m.brainDominance.dominantSide}`,
      ``,
      `## 03. Learning Type (Out of 100%)`,
      `- Cognitive Learner: **${m.learningProfile.cognitivePct}%**`,
      `- Affective Learner: **${m.learningProfile.affectivePct}%**`,
      `- Reflective Learner: **${m.learningProfile.reflectivePct}%**`,
      `- Integrative Learner: **${m.learningProfile.integrativePct}%**`,
      `- Primary / Secondary: **${m.learningProfile.primaryStyle}** / **${m.learningProfile.secondaryStyle}**`,
      ``,
      `## 04. Knowledge Acquiring Methods — VAK (Out of 100%)`,
      `- Visual: **${m.knowledgeAcquiring.visualPct}%**`,
      `- Auditory: **${m.knowledgeAcquiring.auditoryPct}%**`,
      `- Kinesthetic: **${m.knowledgeAcquiring.kinestheticPct}%**`,
      `- Primary / Secondary: **${m.knowledgeAcquiring.primaryChannel}** / **${m.knowledgeAcquiring.secondaryChannel}**`,
      ``,
      `## 05. Leadership Style (Dual 100% Axes)`,
      `- **Relationship-Oriented vs Task-Oriented**: ${m.leadershipPairs.relationshipPct}% Relationship / ${m.leadershipPairs.taskPct}% Task`,
      `- **Object-Driven vs Concept-Driven**: ${m.leadershipPairs.objectDrivenPct}% Object-Driven / ${m.leadershipPairs.conceptDrivenPct}% Concept-Driven`,
      ``,
      phrasing.leadershipSummary,
      ``,
      `## 06. Personality Traits & IACEQ Quotients`,
      ...coreData.personalityTraits.map((t) => `- ${t}`),
      ``,
      `- **IQ (${coreData.iaceq.iq}/100)**: ${phrasing.iaceqExplanations.iq}`,
      `- **AQ (${coreData.iaceq.aq}/100)**: ${phrasing.iaceqExplanations.aq}`,
      `- **CQ (${coreData.iaceq.cq}/100)**: ${phrasing.iaceqExplanations.cq}`,
      `- **EQ (${coreData.iaceq.eq}/100)**: ${phrasing.iaceqExplanations.eq}`,
      ``,
      `## 07. Hobby & Enrichment Skills`,
      ...m.hobbyScores.map((h, i) => `${i + 1}. **${h.skill}** (${h.fitPct}% fit · ${h.category})`),
      ``,
      `## 08. Subjective Skills & Top 10 Career Domains`,
      ...(m.subjectiveSkills.length > 0
        ? [
            `| Subjective Skill | Domain | Score | Basis |`,
            `| --- | --- | ---: | --- |`,
            ...m.subjectiveSkills.map((s) => `| ${s.skill} | ${s.category} | ${s.scorePct}% | ${s.basis} |`),
            ``,
          ]
        : []),
      ...coreData.careerDomains.map(
        (c, i) =>
          `${i + 1}. **${c.domain}** (${c.alignmentScore}%) — ${phrasing.careerRationales[i]?.rationale || c.skillBasis}`
      ),
      ``,
      `## 09. Astrology, Dasha (0–80 Yrs) & Numerology`,
      `- **Sun**: ${coreData.astrologySummary.sunSign} · **Moon**: ${coreData.astrologySummary.moonSign} · **Ascendant**: ${coreData.astrologySummary.ascendantSign} · **Nakshatra**: ${coreData.astrologySummary.nakshatra}`,
      `- **Birth Number**: #${coreData.numerology.birthNumber} | **Life Path Number**: #${coreData.numerology.lifePathNumber}`,
      `- **Lucky Numbers**: ${coreData.numerology.luckyNumbers.join(', ')} · **Letters**: ${coreData.numerology.luckyAlphabets.join(', ')} · **Colors**: ${coreData.numerology.luckyColors.join(', ')} · **Days**: ${coreData.numerology.luckyDays.join(', ')}`,
      ``,
      `| Planet | Age Window | Calendar Years | Theme & Guidance |`,
      `| --- | --- | --- | --- |`,
      ...coreData.dashaTimeline.map(
        (d) => `| ${d.planet} | ${d.startAge}–${d.endAge} yrs | ${d.startYear}–${d.endYear} | ${d.theme} — ${d.focusGuidance} |`
      ),
      ``,
      phrasing.numerologyBehavior,
      ``,
      coreData.chakraProvided
        ? `## 10. Handwriting Graphology & Chakra Analysis`
        : `## 10. Handwriting Graphology`,
      phrasing.handwritingParagraph,
      ...(coreData.chakraProvided && phrasing.chakraNarrative ? [``, phrasing.chakraNarrative] : []),
    ];

    if (m.skillModelOutputs.length > 0) {
      lines.push(
        ``,
        `## 11. Skill-by-Skill Model Contributions`,
        `| Skill Model | Type | Weight | Bird Signal | Brain L/R | Score |`,
        `| --- | --- | ---: | --- | ---: | ---: |`,
        ...m.skillModelOutputs.map(
          (s) =>
            `| ${s.skillTitle} | ${s.isCustom ? 'Add-On' : 'Core'} | ${s.weightPct}% | ${BIRD_ARCHETYPE_PROFILES[s.signalBird].displayName} | ${s.leftBrainPct}/${100 - s.leftBrainPct}% | ${s.confidenceScore}/100 |`
        )
      );
    }

    m.customSkillOutputs.forEach((custom, idx) => {
      lines.push(
        ``,
        `## ${12 + idx}. ${custom.reportSectionTitle || custom.skillTitle} (Add-On Skill Model)`,
        `- **Score**: ${custom.confidenceScore}/100 · **Bird**: ${BIRD_ARCHETYPE_PROFILES[custom.signalBird].displayName} · **Brain**: L ${custom.leftBrainPct}% / R ${100 - custom.leftBrainPct}% · **Weight**: ${custom.weightPct}%`,
        ...custom.keyMetrics.map((km) => `- **${km.label}**: ${km.value}`),
        ``,
        custom.outputSummary
      );
    });

    lines.push(``, `---`, `*Verified by ${report.lockedByName} · ${coreData.engineVersion}*`);
    return lines.join('\n');
  }

  public static downloadMarkdownReport(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): void {
    const md = this.buildMarkdownReport(assessment, report);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `EKASA_${safeFileSlug(assessment.clientName)}_Report.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  public static buildRenderedBookHtml(
    assessment: ClientAssessment,
    renderedInnerHtml: string,
    origin: string
  ): string {
    const normalizedOrigin = origin.replace(/\/$/, '');
    // Strip interactive Visual Edit Mode attributes and rewrite root-relative asset paths to absolute URLs
    const cleaned = renderedInnerHtml
      .replace(/\scontenteditable="(?:true|false|plaintext-only)"/gi, '')
      .replace(/\bek-visual-edit-active\b/g, '');
    const absolutized = cleaned.replace(
      /src="(\/[^"]+)"/g,
      (_m, relPath: string) => `src="${normalizedOrigin}${relPath}"`
    );

    // Collect active stylesheets from the document so Tailwind + EKASA A4 print styles carry into the standalone file
    let inlineCss = '';
    if (typeof document !== 'undefined') {
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          const rules = Array.from(sheet.cssRules || []);
          inlineCss += rules.map((r) => r.cssText).join('\n') + '\n';
        } catch {
          // Ignore cross-origin font stylesheets (linked directly below)
        }
      }
    }

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>EKASA SEED Report — ${escapeHtml(assessment.clientName)} (${escapeHtml(assessment.clientCode)})</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;600;700&family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=JetBrains+Mono:wght@400;500;600&family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet" />
  <style>
    ${inlineCss}
    body { margin: 0; background: #e8e2d5; padding: 24px 0; }
    .no-print { display: none !important; }
    @media print {
      body { background: #ffffff !important; padding: 0 !important; }
    }
  </style>
</head>
<body>
  ${absolutized}
</body>
</html>`;
  }

  public static downloadRenderedBookHtml(
    assessment: ClientAssessment,
    renderedInnerHtml: string,
    origin: string
  ): void {
    const html = this.buildRenderedBookHtml(assessment, renderedInnerHtml, origin);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `EKASA_SEED_${safeFileSlug(assessment.clientName)}_Report.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  public static buildCanvaMarkdownBundle(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): string {
    return this.buildMarkdownReport(assessment, report);
  }
}
