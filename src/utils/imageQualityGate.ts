export type QualityGateSlot = 'face' | 'palm' | 'handwriting';

export type QualityGateStatus = 'pass' | 'warn' | 'fail';

export interface ImageQualityAudit {
  slot: QualityGateSlot;
  status: QualityGateStatus;
  score: number; // 0-100
  width: number;
  height: number;
  sharpnessScore: number; // 0-100
  roiCoveragePct: number; // skin or ink-on-paper coverage inside central ROI
  backgroundClutterPct: number; // outer border distraction %
  glarePct: number; // specular reflection / possible spectacles glare %
  issues: string[];
  guidance: string[];
}

function isHumanSkinPixel(r: number, g: number, b: number): boolean {
  // Broad inclusive RGB + YCbCr human skin-tone model covering all Fitzpatrick skin tones
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  return y > 40 && cb >= 74 && cb <= 132 && cr >= 131 && cr <= 178;
}

/**
 * Deterministic client-side Canvas image quality & subject-isolation auditor.
 * Runs locally in the browser with zero external API calls.
 * Detects:
 *  - Low resolution / heavily blurred uploads
 *  - Wrong-subject / random-object uploads (e.g., object in face/palm slot, selfie in handwriting slot)
 *  - Possible spectacles / lens glare in the upper-center eye band
 *  - High background clutter / clothing distraction outside the central ROI
 */
export async function auditImageQuality(
  dataUrl: string,
  slot: QualityGateSlot
): Promise<ImageQualityAudit> {
  if (!dataUrl || typeof window === 'undefined') {
    return {
      slot,
      status: 'fail',
      score: 0,
      width: 0,
      height: 0,
      sharpnessScore: 0,
      roiCoveragePct: 0,
      backgroundClutterPct: 0,
      glarePct: 0,
      issues: ['No image attached for inspection.'],
      guidance: ['Upload a clear, unedited photograph matching the required slot.'],
    };
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const origW = img.naturalWidth || img.width;
      const origH = img.naturalHeight || img.height;
      const sampleW = 160;
      const sampleH = Math.max(90, Math.round((origH / Math.max(1, origW)) * sampleW));

      const canvas = document.createElement('canvas');
      canvas.width = sampleW;
      canvas.height = sampleH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({
          slot,
          status: 'warn',
          score: 65,
          width: origW,
          height: origH,
          sharpnessScore: 65,
          roiCoveragePct: 50,
          backgroundClutterPct: 25,
          glarePct: 0,
          issues: ['Browser canvas context unavailable; inspect image manually.'],
          guidance: ['Verify subject visually with side-by-side zoom.'],
        });
        return;
      }

      ctx.drawImage(img, 0, 0, sampleW, sampleH);
      const { data } = ctx.getImageData(0, 0, sampleW, sampleH);

      // Compute luminance grid
      const lum = new Float32Array(sampleW * sampleH);
      for (let i = 0; i < sampleW * sampleH; i++) {
        const idx = i * 4;
        lum[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }

      // 1. Sharpness via central ROI Laplacian variance
      let lapSum = 0;
      let lapSqSum = 0;
      let lapCount = 0;
      const roiX0 = Math.floor(sampleW * 0.22);
      const roiX1 = Math.floor(sampleW * 0.78);
      const roiY0 = Math.floor(sampleH * (slot === 'face' ? 0.12 : 0.18));
      const roiY1 = Math.floor(sampleH * (slot === 'face' ? 0.72 : 0.82));

      for (let y = Math.max(1, roiY0); y < Math.min(sampleH - 1, roiY1); y++) {
        for (let x = Math.max(1, roiX0); x < Math.min(sampleW - 1, roiX1); x++) {
          const c = y * sampleW + x;
          const lap =
            4 * lum[c] -
            lum[c - 1] -
            lum[c + 1] -
            lum[c - sampleW] -
            lum[c + sampleW];
          lapSum += lap;
          lapSqSum += lap * lap;
          lapCount++;
        }
      }
      const lapMean = lapSum / Math.max(1, lapCount);
      const lapVar = Math.max(0, lapSqSum / Math.max(1, lapCount) - lapMean * lapMean);
      const sharpnessScore = Math.min(100, Math.round(Math.sqrt(lapVar) * 2.1));

      // 2. Outer border clutter (edges outside central ROI: background / clothes)
      let borderEdgeCount = 0;
      let borderPixels = 0;
      for (let y = 1; y < sampleH - 1; y++) {
        for (let x = 1; x < sampleW - 1; x++) {
          const inRoi = x >= roiX0 && x <= roiX1 && y >= roiY0 && y <= roiY1;
          if (inRoi) continue;
          const c = y * sampleW + x;
          const grad =
            Math.abs(lum[c] - lum[c - 1]) + Math.abs(lum[c] - lum[c - sampleW]);
          if (grad > 28) borderEdgeCount++;
          borderPixels++;
        }
      }
      const backgroundClutterPct = Math.min(
        100,
        Math.round((borderEdgeCount / Math.max(1, borderPixels)) * 100 * 2.2)
      );

      // 3. Subject-specific ROI metrics & glare detection
      let roiSkin = 0;
      let roiPixels = 0;
      let brightPaperPixels = 0;
      let darkInkPixels = 0;
      let eyeBandGlare = 0;
      let eyeBandPixels = 0;
      let roiDarkPixels = 0;

      const eyeY0 = Math.floor(sampleH * 0.28);
      const eyeY1 = Math.floor(sampleH * 0.46);
      const eyeX0 = Math.floor(sampleW * 0.28);
      const eyeX1 = Math.floor(sampleW * 0.72);

      for (let y = roiY0; y < roiY1; y++) {
        for (let x = roiX0; x < roiX1; x++) {
          const i = y * sampleW + x;
          const idx = i * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const l = lum[i];

          roiPixels++;
          if (isHumanSkinPixel(r, g, b)) roiSkin++;
          if (l > 165) brightPaperPixels++;
          if (l < 110) darkInkPixels++;
          if (l < 38) roiDarkPixels++;

          if (y >= eyeY0 && y <= eyeY1 && x >= eyeX0 && x <= eyeX1) {
            eyeBandPixels++;
            // Pure white specular reflection / lens glare highlight
            if (r > 240 && g > 240 && b > 240) eyeBandGlare++;
          }
        }
      }

      const skinCoveragePct = Math.round((roiSkin / Math.max(1, roiPixels)) * 100);
      const paperRatioPct = Math.round((brightPaperPixels / Math.max(1, roiPixels)) * 100);
      const inkRatioPct = Math.round((darkInkPixels / Math.max(1, roiPixels)) * 100);
      const darkPct = Math.round((roiDarkPixels / Math.max(1, roiPixels)) * 100);
      const glarePct = Math.round((eyeBandGlare / Math.max(1, eyeBandPixels)) * 100);

      const issues: string[] = [];
      const guidance: string[] = [];
      let score = 95;

      // Global resolution & sharpness checks
      if (origW < 240 || origH < 240) {
        issues.push(`Very low resolution (${origW}×${origH}px) — fine details may be unreadable.`);
        score -= 25;
      }
      if (sharpnessScore < 18) {
        issues.push('Image appears blurry or out of focus.');
        guidance.push('Request a steady, sharp photo in even daylight.');
        score -= 25;
      }
      if (darkPct > 55) {
        issues.push('Image is severely underexposed / too dark.');
        guidance.push('Retake in bright, shadow-free lighting.');
        score -= 22;
      }

      let roiCoveragePct = skinCoveragePct;

      if (slot === 'face') {
        if (skinCoveragePct < 14) {
          issues.push(
            'Low human face/skin presence in center frame — possible wrong file, random object, or heavy occlusion.'
          );
          guidance.push('Verify this is a front-facing client portrait before confirming.');
          score -= 40;
        }
        if (glarePct >= 8) {
          issues.push(
            `High specular glare in eye band (${glarePct}%) — possible spectacles/glasses reflection blocking eye expression.`
          );
          guidance.push('Ask client to remove spectacles/glasses or tilt away from overhead light.');
          score -= 18;
        }
        if (backgroundClutterPct >= 42) {
          issues.push(
            'Busy background or high-contrast clothing patterns detected around frame edges.'
          );
          guidance.push('Enable ROI Focus Mask to isolate the face oval and ignore clothes/background.');
          score -= 12;
        }
      } else if (slot === 'palm') {
        if (skinCoveragePct < 20) {
          issues.push(
            'Central palm skin region not clearly detected — possible non-palm object, distant shot, or heavy background.'
          );
          guidance.push('Request a close-up open palm against a plain dark or neutral surface.');
          score -= 40;
        }
        if (backgroundClutterPct >= 45) {
          issues.push(
            'High background clutter around palm edges — background objects must be ignored during line analysis.'
          );
          guidance.push('Use ROI Focus Mask + Zoom so only palm lines & mounts are inspected.');
          score -= 14;
        }
      } else {
        // Handwriting sample
        roiCoveragePct = Math.min(100, Math.round(paperRatioPct * 0.7 + Math.min(30, inkRatioPct * 2)));
        if (paperRatioPct < 35) {
          issues.push(
            'Bright paper background not detected — possible wrong photo (portrait/object) or heavy shadow over page.'
          );
          guidance.push('Ensure handwriting is photographed flat on plain white unlined paper.');
          score -= 38;
        }
        if (inkRatioPct < 2) {
          issues.push('Very faint or missing pen strokes — slant and pressure may not be verifiable.');
          guidance.push('Ask client to write 6–8 lines in dark blue/black pen.');
          score -= 22;
        }
        if (skinCoveragePct > 48 && paperRatioPct < 45) {
          issues.push('High skin-tone ratio detected — verify a face/palm photo was not uploaded in the handwriting slot.');
          score -= 25;
        }
      }

      score = Math.max(5, Math.min(100, score));
      const status: QualityGateStatus =
        score >= 72 && issues.length === 0
          ? 'pass'
          : score >= 48
            ? 'warn'
            : 'fail';

      if (guidance.length === 0) {
        guidance.push('Image passes automated quality & ROI isolation checks. Proceed with visual confirmation.');
      }

      resolve({
        slot,
        status,
        score,
        width: origW,
        height: origH,
        sharpnessScore,
        roiCoveragePct,
        backgroundClutterPct,
        glarePct,
        issues,
        guidance,
      });
    };

    img.onerror = () => {
      resolve({
        slot,
        status: 'fail',
        score: 0,
        width: 0,
        height: 0,
        sharpnessScore: 0,
        roiCoveragePct: 0,
        backgroundClutterPct: 0,
        glarePct: 0,
        issues: ['Uploaded image could not be decoded.'],
        guidance: ['Delete this file and upload a clean JPG/PNG photo.'],
      });
    };

    img.src = dataUrl;
  });
}
