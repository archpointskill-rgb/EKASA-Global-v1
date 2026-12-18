import type { ClientAssessment, LockedReportDocument } from '../types/ekasa';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class ReportExporter {
  public static buildStandaloneHtml(
    assessment: ClientAssessment,
    report: LockedReportDocument
  ): string {
    const { coreData, phrasing } = report;
    const safeName = escapeHtml(assessment.clientName);
    const safeCode = escapeHtml(assessment.clientCode);

    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>EKASA_Global_${safeName.replace(/\s+/g, '_')}_Report</title>
  <style>
    @page { size: A4 portrait; margin: 15mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      line-height: 1.55;
      margin: 0;
      padding: 24px;
      max-width: 210mm;
      margin-inline: auto;
    }
    .header {
      border-bottom: 2px solid #1e3a5f;
      padding-bottom: 14px;
      margin-bottom: 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .org { font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #0f766e; margin-bottom: 2px; }
    .brand { font-size: 22px; font-weight: 700; color: #1e3a5f; letter-spacing: -0.02em; }
    .meta { font-size: 12px; color: #475569; text-align: right; }
    h2 {
      font-size: 15px;
      font-weight: 700;
      color: #1e3a5f;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin: 20px 0 10px;
      break-after: avoid;
    }
    .section { margin-bottom: 16px; break-inside: avoid; }
    .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .grid-4 { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
    .box {
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 10px 12px;
      background: #f8fafc;
    }
    .metric-val { font-size: 20px; font-weight: 700; color: #0f172a; }
    .metric-label { font-size: 11px; color: #475569; font-weight: 600; }
    ul { margin: 6px 0; padding-left: 18px; font-size: 13px; }
    li { margin-bottom: 3px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; font-weight: 600; }
    p { font-size: 13px; margin: 6px 0; }
    .footer {
      margin-top: 28px;
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      font-size: 11px;
      color: #64748b;
      display: flex;
      justify-content: space-between;
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="org">Arch Point Wellness Pvt. Ltd.</div>
      <div class="brand">EKASA Global — Personality &amp; Advisory Report</div>
      <div style="font-size:13px;color:#334155;margin-top:4px;">Client: <strong>${safeName}</strong> · Birth: ${escapeHtml(assessment.birthDate)} ${escapeHtml(assessment.birthTime)} (${escapeHtml(assessment.birthPlace)})</div>
    </div>
    <div class="meta">
      <div>Client ID: ${safeCode}</div>
      <div>Integrity: ${escapeHtml(report.integrityHash.slice(0, 14))}</div>
    </div>
  </div>

  <div class="section">
    <h2>01. Personality Type (Four-Bird Framework)</h2>
    <div class="grid-2">
      <div class="box"><div class="metric-label">Primary (Inner Personality)</div><div class="metric-val">${escapeHtml(coreData.innerBird)}</div></div>
      <div class="box"><div class="metric-label">Secondary (Outer Personality)</div><div class="metric-val">${escapeHtml(coreData.outerBird)}</div></div>
    </div>
  </div>

  <div class="section">
    <h2>02. Core Personality Traits (${coreData.personalityTraits.length})</h2>
    <ul>
      ${coreData.personalityTraits.map((t) => `<li>${escapeHtml(t)}</li>`).join('')}
    </ul>
  </div>

  <div class="section">
    <h2>03. Leadership Style Distribution</h2>
    <div class="grid-4">
      <div class="box"><div class="metric-label">Relationship-Oriented</div><div class="metric-val">${coreData.leadership.relationshipOriented}%</div></div>
      <div class="box"><div class="metric-label">Concept-Driven</div><div class="metric-val">${coreData.leadership.conceptDriven}%</div></div>
      <div class="box"><div class="metric-label">Task-Oriented</div><div class="metric-val">${coreData.leadership.taskOriented}%</div></div>
      <div class="box"><div class="metric-label">Object-Driven</div><div class="metric-val">${coreData.leadership.objectDriven}%</div></div>
    </div>
    <p>${escapeHtml(phrasing.leadershipSummary)}</p>
  </div>

  <div class="section">
    <h2>04. IACEQ Intelligence Quotients</h2>
    <div class="grid-2">
      <div class="box"><div class="metric-label">IQ — Analytical Quotient (${coreData.iaceq.iq}/100)</div><p>${escapeHtml(phrasing.iaceqExplanations.iq)}</p></div>
      <div class="box"><div class="metric-label">AQ — Adversity Quotient (${coreData.iaceq.aq}/100)</div><p>${escapeHtml(phrasing.iaceqExplanations.aq)}</p></div>
      <div class="box"><div class="metric-label">CQ — Creative Quotient (${coreData.iaceq.cq}/100)</div><p>${escapeHtml(phrasing.iaceqExplanations.cq)}</p></div>
      <div class="box"><div class="metric-label">EQ — Emotional Quotient (${coreData.iaceq.eq}/100)</div><p>${escapeHtml(phrasing.iaceqExplanations.eq)}</p></div>
    </div>
  </div>

  <div class="section">
    <h2>05. Dasha Awareness (0–80 Years Timeline)</h2>
    <table>
      <thead><tr><th>Planetary Period</th><th>Age Window</th><th>Calendar Years</th><th>Core Theme &amp; Guidance</th></tr></thead>
      <tbody>
        ${coreData.dashaTimeline
          .map(
            (d) =>
              `<tr><td><strong>${escapeHtml(d.planet)}</strong></td><td>${d.startAge}–${d.endAge} yrs</td><td>${d.startYear}–${d.endYear}</td><td>${escapeHtml(d.theme)} — ${escapeHtml(d.focusGuidance)}</td></tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>06. Numerology Profile</h2>
    <div class="grid-2">
      <div class="box"><div class="metric-label">Birth Number / Life Path Number</div><div class="metric-val">${coreData.numerology.birthNumber} / ${coreData.numerology.lifePathNumber}</div><p>${escapeHtml(coreData.numerology.coreArchetype)}</p></div>
      <div class="box"><div class="metric-label">Lucky Attributes</div><p>Numbers: ${coreData.numerology.luckyNumbers.join(', ')} · Letters: ${coreData.numerology.luckyAlphabets.join(', ')} · Colors: ${escapeHtml(coreData.numerology.luckyColors.join(', '))} · Days: ${escapeHtml(coreData.numerology.luckyDays.join(', '))}</p></div>
    </div>
    <p><strong>Strengths:</strong> ${escapeHtml(coreData.numerology.strengths.join('; '))}</p>
    <p><strong>Challenges:</strong> ${escapeHtml(coreData.numerology.challenges.join('; '))}</p>
    <p>${escapeHtml(phrasing.numerologyBehavior)}</p>
  </div>

  <div class="section">
    <h2>07. Top 5 Hobby &amp; Enrichment Skills</h2>
    <ul>
      ${coreData.hobbySkills.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}
    </ul>
  </div>

  <div class="section">
    <h2>08. Subjective Skills &amp; Career Domains (Top 10)</h2>
    <table>
      <thead><tr><th>#</th><th>Career Domain</th><th>Alignment</th><th>Advisory Rationale</th></tr></thead>
      <tbody>
        ${coreData.careerDomains
          .map((c, idx) => {
            const rationale = phrasing.careerRationales[idx]?.rationale || c.skillBasis;
            return `<tr><td>${idx + 1}</td><td><strong>${escapeHtml(c.domain)}</strong></td><td>${c.alignmentScore}%</td><td>${escapeHtml(rationale)}</td></tr>`;
          })
          .join('')}
      </tbody>
    </table>
  </div>

  <div class="section">
    <h2>09. Handwriting Analysis</h2>
    <p>${escapeHtml(phrasing.handwritingParagraph)}</p>
  </div>

  <div class="section">
    <h2>10. Chakra Analysis</h2>
    <p>${escapeHtml(phrasing.chakraNarrative)}</p>
  </div>

  <div class="footer">
    <span>EKASA Global Practice System · Deterministic Core ${escapeHtml(coreData.engineVersion)}</span>
    <span>Confirmed by ${escapeHtml(report.lockedByName)}</span>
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
    link.download = `EKASA_${assessment.clientName.replace(/[^a-zA-Z0-9]+/g, '_')}_Report.html`;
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
    return [
      `# EKASA Global — Client Advisory Report`,
      ``,
      `- **Client**: ${assessment.clientName}`,
      `- **Dossier Code**: ${assessment.clientCode}`,
      `- **Birth Details**: ${assessment.birthDate} · ${assessment.birthTime} · ${assessment.birthPlace}`,
      `- **Core Integrity Hash**: \`${report.integrityHash}\``,
      ``,
      `---`,
      ``,
      `## 01. Personality Type (Four-Bird Framework)`,
      `- **Primary (Inner Personality)**: ${coreData.innerBird}`,
      `- **Secondary (Outer Personality)**: ${coreData.outerBird}`,
      ``,
      `## 02. Core Personality Traits (${coreData.personalityTraits.length})`,
      ...coreData.personalityTraits.map((t) => `- ${t}`),
      ``,
      `## 03. Leadership Style Distribution`,
      `- Relationship-Oriented: **${coreData.leadership.relationshipOriented}%**`,
      `- Concept-Driven: **${coreData.leadership.conceptDriven}%**`,
      `- Task-Oriented: **${coreData.leadership.taskOriented}%**`,
      `- Object-Driven: **${coreData.leadership.objectDriven}%**`,
      ``,
      phrasing.leadershipSummary,
      ``,
      `## 04. IACEQ Intelligence Quotients`,
      `- **IQ (${coreData.iaceq.iq}/100)**: ${phrasing.iaceqExplanations.iq}`,
      `- **AQ (${coreData.iaceq.aq}/100)**: ${phrasing.iaceqExplanations.aq}`,
      `- **CQ (${coreData.iaceq.cq}/100)**: ${phrasing.iaceqExplanations.cq}`,
      `- **EQ (${coreData.iaceq.eq}/100)**: ${phrasing.iaceqExplanations.eq}`,
      ``,
      `## 05. Dasha Awareness (0–80 Years Timeline)`,
      `| Planet | Age Window | Calendar Years | Theme & Guidance |`,
      `| --- | --- | --- | --- |`,
      ...coreData.dashaTimeline.map(
        (d) => `| ${d.planet} | ${d.startAge}–${d.endAge} yrs | ${d.startYear}–${d.endYear} | ${d.theme} — ${d.focusGuidance} |`
      ),
      ``,
      `## 06. Numerology Profile`,
      `- **Birth Number**: #${coreData.numerology.birthNumber} | **Life Path Number**: #${coreData.numerology.lifePathNumber}`,
      `- **Strengths**: ${coreData.numerology.strengths.join('; ')}`,
      `- **Challenges**: ${coreData.numerology.challenges.join('; ')}`,
      `- **Lucky Numbers**: ${coreData.numerology.luckyNumbers.join(', ')}`,
      `- **Lucky Alphabets**: ${coreData.numerology.luckyAlphabets.join(', ')}`,
      `- **Lucky Colors**: ${coreData.numerology.luckyColors.join(', ')}`,
      `- **Lucky Days**: ${coreData.numerology.luckyDays.join(', ')}`,
      ``,
      phrasing.numerologyBehavior,
      ``,
      `## 07. Top 5 Hobby & Enrichment Skills`,
      ...coreData.hobbySkills.map((h, i) => `${i + 1}. ${h}`),
      ``,
      `## 08. Subjective Skills & Career Domains (Top 10)`,
      ...coreData.careerDomains.map(
        (c, i) =>
          `${i + 1}. **${c.domain}** (${c.alignmentScore}%) — ${phrasing.careerRationales[i]?.rationale || c.skillBasis}`
      ),
      ``,
      `## 09. Handwriting Analysis`,
      phrasing.handwritingParagraph,
      ``,
      `## 10. Chakra Analysis`,
      phrasing.chakraNarrative,
      ``,
      `---`,
      `*Confirmed by ${report.lockedByName} · ${coreData.engineVersion}*`,
    ].join('\n');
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
    link.download = `EKASA_${assessment.clientName.replace(/[^a-zA-Z0-9]+/g, '_')}_Report.md`;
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
