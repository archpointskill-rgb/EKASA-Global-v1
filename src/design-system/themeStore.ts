export type SidebarThemeMode = 'light' | 'dark_brand';
export type SurfaceStyleMode = 'glass' | 'solid';
export type ColorSchemeMode = 'light' | 'dark';

export interface EkasaThemeTokens {
  primary: string;
  primaryDark: string;
  ivory: string;
  gold: string;
  cream: string;
  surface: string;
  charcoal: string;
  muted: string;
  border: string;
  borderStrong: string;
  displayFont: string;
  bodyFont: string;
  radiusMd: number;
  cardPadding: number;
  sidebarMode: SidebarThemeMode;
  surfaceStyle: SurfaceStyleMode;
  colorScheme: ColorSchemeMode;
  glassBlur: number;
  monochromeMode: boolean;
}

export const EKASA_THEME_STORAGE_KEY = 'ekasa_design_studio_tokens_v6';

/** Default EKASA Global UI — Black & White Glassmorphism (Frosted Editorial Monochrome) */
export const DEFAULT_EKASA_TOKENS: EkasaThemeTokens = {
  primary: '#111113',
  primaryDark: '#000000',
  ivory: '#EFEFF2',
  gold: '#27272A',
  cream: '#E4E4E9',
  surface: '#FFFFFF',
  charcoal: '#111113',
  muted: '#52525B',
  border: '#D6D6DD',
  borderStrong: '#B4B4BF',
  displayFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  bodyFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  radiusMd: 14,
  cardPadding: 20,
  sidebarMode: 'light',
  surfaceStyle: 'glass',
  colorScheme: 'light',
  glassBlur: 18,
  monochromeMode: true,
};

export const THEME_PRESETS: Record<
  string,
  { label: string; shortLabel: string; description: string; tokens: EkasaThemeTokens }
> = {
  bw_glass: {
    label: 'B&W Glassmorphism (Default)',
    shortLabel: 'B&W Glass',
    description: 'Frosted translucent white glass blocks on a monochrome silver studio backdrop with obsidian black ink.',
    tokens: { ...DEFAULT_EKASA_TOKENS },
  },
  noir_glass: {
    label: 'Noir Dark Glass',
    shortLabel: 'Noir Glass',
    description: 'Deep obsidian canvas with smoked translucent glass panels and pure white high-contrast actions.',
    tokens: {
      primary: '#F4F4F5',
      primaryDark: '#FFFFFF',
      ivory: '#09090B',
      gold: '#D4D4D8',
      cream: '#18181B',
      surface: '#141417',
      charcoal: '#FAFAFA',
      muted: '#A1A1AA',
      border: '#27272A',
      borderStrong: '#3F3F46',
      displayFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      bodyFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      radiusMd: 14,
      cardPadding: 20,
      sidebarMode: 'light',
      surfaceStyle: 'glass',
      colorScheme: 'dark',
      glassBlur: 20,
      monochromeMode: true,
    },
  },
  bw_solid: {
    label: 'Pure Black & White (Solid)',
    shortLabel: 'Pure B&W',
    description: 'Crisp pure white surfaces, stark black typography, razor-sharp 1px monochrome borders, zero blur.',
    tokens: {
      primary: '#09090B',
      primaryDark: '#000000',
      ivory: '#F7F7F8',
      gold: '#27272A',
      cream: '#EFEFF1',
      surface: '#FFFFFF',
      charcoal: '#09090B',
      muted: '#52525B',
      border: '#E4E4E7',
      borderStrong: '#18181B',
      displayFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      bodyFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      radiusMd: 10,
      cardPadding: 20,
      sidebarMode: 'light',
      surfaceStyle: 'solid',
      colorScheme: 'light',
      glassBlur: 0,
      monochromeMode: true,
    },
  },
  original_navy: {
    label: 'Classic Navy & Teal',
    shortLabel: 'Classic Navy',
    description: 'Original EKASA Navy & Teal solid workspace palette.',
    tokens: {
      primary: '#1E3A5F',
      primaryDark: '#162C49',
      ivory: '#F8FAFC',
      gold: '#0F766E',
      cream: '#F1F5F9',
      surface: '#FFFFFF',
      charcoal: '#1F1F1F',
      muted: '#5F6368',
      border: '#E2E8F0',
      borderStrong: '#CBD5E1',
      displayFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      bodyFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      radiusMd: 10,
      cardPadding: 20,
      sidebarMode: 'light',
      surfaceStyle: 'solid',
      colorScheme: 'light',
      glassBlur: 0,
      monochromeMode: false,
    },
  },
};

export const DISPLAY_FONT_OPTIONS = [
  { label: 'Plus Jakarta Sans (Editorial Glass Default)', value: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  { label: 'DM Sans (Crisp Geometric)', value: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: 'Manrope (Architectural Mono-Clean)', value: "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: 'Cormorant Garamond (Elegant Serif)', value: "'Cormorant Garamond', Georgia, serif" },
  { label: 'Playfair Display (Editorial Serif)', value: "'Playfair Display', Georgia, serif" },
] as const;

export const BODY_FONT_OPTIONS = [
  { label: 'Plus Jakarta Sans (Clean Modern Default)', value: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  { label: 'DM Sans (Compact Executive SaaS)', value: "'DM Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: 'Manrope (Modern Geometric)', value: "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif" },
] as const;

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [17, 17, 19];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgb(
  rgb: [number, number, number],
  target: [number, number, number],
  targetRatio: number
): string {
  const r = Math.round(rgb[0] * (1 - targetRatio) + target[0] * targetRatio);
  const g = Math.round(rgb[1] * (1 - targetRatio) + target[1] * targetRatio);
  const b = Math.round(rgb[2] * (1 - targetRatio) + target[2] * targetRatio);
  return `rgb(${r}, ${g}, ${b})`;
}

function getLuminance(rgb: [number, number, number]): number {
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

function darkenRgbForText(rgb: [number, number, number], isDarkScheme: boolean): string {
  const luminance = getLuminance(rgb);
  if (isDarkScheme) {
    if (luminance >= 0.6) return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
    return mixRgb(rgb, [255, 255, 255], 0.65);
  }
  if (luminance <= 0.45) {
    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  }
  const factor = 0.7;
  return `rgb(${Math.round(rgb[0] * factor)}, ${Math.round(rgb[1] * factor)}, ${Math.round(rgb[2] * factor)})`;
}

export function detectActivePresetKey(tokens: EkasaThemeTokens): string | null {
  for (const [key, preset] of Object.entries(THEME_PRESETS)) {
    const t = preset.tokens;
    if (
      t.surfaceStyle === tokens.surfaceStyle &&
      t.colorScheme === tokens.colorScheme &&
      t.monochromeMode === tokens.monochromeMode &&
      t.primary.toLowerCase() === tokens.primary.toLowerCase()
    ) {
      return key;
    }
  }
  return null;
}

export function loadEkasaTokens(): EkasaThemeTokens {
  if (typeof window === 'undefined') return { ...DEFAULT_EKASA_TOKENS };
  try {
    const raw = window.localStorage.getItem(EKASA_THEME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EKASA_TOKENS };
    const parsed = JSON.parse(raw) as Partial<EkasaThemeTokens>;
    return {
      ...DEFAULT_EKASA_TOKENS,
      ...parsed,
      surfaceStyle: parsed.surfaceStyle === 'solid' ? 'solid' : 'glass',
      colorScheme: parsed.colorScheme === 'dark' ? 'dark' : 'light',
      glassBlur:
        typeof parsed.glassBlur === 'number' && Number.isFinite(parsed.glassBlur)
          ? Math.max(0, Math.min(32, parsed.glassBlur))
          : DEFAULT_EKASA_TOKENS.glassBlur,
      monochromeMode:
        typeof parsed.monochromeMode === 'boolean'
          ? parsed.monochromeMode
          : DEFAULT_EKASA_TOKENS.monochromeMode,
    };
  } catch {
    return { ...DEFAULT_EKASA_TOKENS };
  }
}

export function saveEkasaTokens(tokens: EkasaThemeTokens): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(EKASA_THEME_STORAGE_KEY, JSON.stringify(tokens));
  } catch {
    // Non-fatal in private browsing
  }
}

export function applyEkasaTokensToDocument(tokens: EkasaThemeTokens): void {
  if (typeof document === 'undefined') return;
  const htmlEl = document.documentElement;
  const root = htmlEl.style;
  const isDark = tokens.colorScheme === 'dark';
  const isGlass = tokens.surfaceStyle === 'glass';

  htmlEl.classList.toggle('dark', isDark);
  htmlEl.dataset.ekSurface = tokens.surfaceStyle;
  htmlEl.dataset.ekScheme = tokens.colorScheme;
  htmlEl.dataset.ekMono = tokens.monochromeMode ? 'true' : 'false';

  const pRgb = parseHexRgb(tokens.primary);
  const pDarkRgb = parseHexRgb(tokens.primaryDark);
  const gRgb = parseHexRgb(tokens.gold);
  const sRgb = parseHexRgb(tokens.surface);
  const primaryLuminance = getLuminance(pRgb);
  const accentLuminance = getLuminance(gRgb);

  const primaryInk = primaryLuminance > 0.55 ? '#09090B' : '#FFFFFF';
  const accentInk = accentLuminance > 0.55 ? '#09090B' : '#FFFFFF';
  const baseMixTarget: [number, number, number] = isDark ? [24, 24, 27] : [255, 255, 255];

  root.setProperty('--ek-primary', tokens.primary);
  root.setProperty('--ek-primary-dark', tokens.primaryDark);
  root.setProperty('--ek-primary-ink', primaryInk);
  root.setProperty(
    '--ek-primary-soft',
    isDark ? 'rgba(255, 255, 255, 0.08)' : mixRgb(pRgb, baseMixTarget, 0.91)
  );
  root.setProperty(
    '--ek-primary-ring',
    `rgba(${pRgb[0]}, ${pRgb[1]}, ${pRgb[2]}, ${isDark ? 0.25 : 0.16})`
  );

  root.setProperty('--ek-gold', tokens.gold);
  root.setProperty('--ek-gold-ink', darkenRgbForText(gRgb, isDark));
  root.setProperty('--ek-accent-ink', accentInk);
  root.setProperty(
    '--ek-gold-soft',
    isDark ? 'rgba(255, 255, 255, 0.07)' : mixRgb(gRgb, baseMixTarget, 0.91)
  );
  root.setProperty(
    '--ek-gold-border',
    `rgba(${gRgb[0]}, ${gRgb[1]}, ${gRgb[2]}, ${isDark ? 0.24 : 0.26})`
  );

  root.setProperty('--ek-ivory', tokens.ivory);
  root.setProperty('--ek-cream', tokens.cream);
  root.setProperty('--ek-surface', tokens.surface);
  root.setProperty('--ek-charcoal', tokens.charcoal);
  root.setProperty('--ek-ink-secondary', isDark ? '#D4D4D8' : '#3F3F46');
  root.setProperty('--ek-muted', tokens.muted);
  root.setProperty('--ek-border', tokens.border);
  root.setProperty('--ek-border-strong', tokens.borderStrong);

  // Glassmorphism surface tokens
  const blurPx = isGlass ? Math.max(8, tokens.glassBlur || 18) : 0;
  root.setProperty('--ek-glass-blur', `${blurPx}px`);
  if (isGlass) {
    if (isDark) {
      root.setProperty('--ek-glass-bg', `rgba(${sRgb[0]}, ${sRgb[1]}, ${sRgb[2]}, 0.68)`);
      root.setProperty('--ek-glass-bg-strong', `rgba(${sRgb[0]}, ${sRgb[1]}, ${sRgb[2]}, 0.84)`);
      root.setProperty('--ek-glass-bg-subtle', 'rgba(255, 255, 255, 0.045)');
      root.setProperty('--ek-glass-border', 'rgba(255, 255, 255, 0.12)');
      root.setProperty('--ek-glass-border-strong', 'rgba(255, 255, 255, 0.22)');
      root.setProperty('--ek-glass-highlight', 'inset 0 1px 0 rgba(255, 255, 255, 0.10)');
      root.setProperty(
        '--ek-glass-shadow',
        '0 14px 36px -14px rgba(0, 0, 0, 0.72), 0 1px 3px rgba(0, 0, 0, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.09)'
      );
      root.setProperty(
        '--ek-canvas-bg',
        'radial-gradient(circle at 12% 14%, rgba(255,255,255,0.09) 0%, transparent 42%), radial-gradient(circle at 86% 18%, rgba(255,255,255,0.06) 0%, transparent 38%), radial-gradient(circle at 54% 88%, rgba(255,255,255,0.07) 0%, transparent 46%), linear-gradient(135deg, #070709 0%, #111115 52%, #09090C 100%)'
      );
    } else {
      root.setProperty('--ek-glass-bg', 'rgba(255, 255, 255, 0.72)');
      root.setProperty('--ek-glass-bg-strong', 'rgba(255, 255, 255, 0.86)');
      root.setProperty('--ek-glass-bg-subtle', 'rgba(255, 255, 255, 0.50)');
      root.setProperty('--ek-glass-border', 'rgba(17, 17, 19, 0.10)');
      root.setProperty('--ek-glass-border-strong', 'rgba(17, 17, 19, 0.20)');
      root.setProperty('--ek-glass-highlight', 'inset 0 1px 0 rgba(255, 255, 255, 0.92)');
      root.setProperty(
        '--ek-glass-shadow',
        '0 10px 30px -14px rgba(0, 0, 0, 0.16), 0 1px 3px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.90)'
      );
      root.setProperty(
        '--ek-canvas-bg',
        'radial-gradient(circle at 14% 12%, rgba(255,255,255,0.95) 0%, transparent 44%), radial-gradient(circle at 88% 16%, rgba(17,17,19,0.075) 0%, transparent 40%), radial-gradient(circle at 50% 90%, rgba(17,17,19,0.065) 0%, transparent 48%), linear-gradient(135deg, #F6F6F8 0%, #E7E7EC 52%, #F1F1F4 100%)'
      );
    }
  } else {
    root.setProperty('--ek-glass-bg', tokens.surface);
    root.setProperty('--ek-glass-bg-strong', tokens.surface);
    root.setProperty('--ek-glass-bg-subtle', tokens.cream);
    root.setProperty('--ek-glass-border', tokens.border);
    root.setProperty('--ek-glass-border-strong', tokens.borderStrong);
    root.setProperty('--ek-glass-highlight', 'none');
    root.setProperty(
      '--ek-glass-shadow',
      isDark
        ? '0 2px 8px rgba(0, 0, 0, 0.45)'
        : `0 6px 18px -12px rgba(${pDarkRgb[0]}, ${pDarkRgb[1]}, ${pDarkRgb[2]}, 0.14), 0 1px 2px rgba(0, 0, 0, 0.04)`
    );
    root.setProperty('--ek-canvas-bg', tokens.ivory);
  }

  // Semantic statuses (monochrome-aware or standard, always WCAG AA readable)
  if (tokens.monochromeMode) {
    if (isDark) {
      root.setProperty('--ek-success', '#E4E4E7');
      root.setProperty('--ek-success-bg', 'rgba(255, 255, 255, 0.09)');
      root.setProperty('--ek-warning', '#D4D4D8');
      root.setProperty('--ek-warning-bg', 'rgba(255, 255, 255, 0.07)');
      root.setProperty('--ek-error', '#FCA5A5');
      root.setProperty('--ek-error-bg', 'rgba(239, 68, 68, 0.14)');
    } else {
      root.setProperty('--ek-success', '#18181B');
      root.setProperty('--ek-success-bg', 'rgba(17, 17, 19, 0.06)');
      root.setProperty('--ek-warning', '#27272A');
      root.setProperty('--ek-warning-bg', 'rgba(17, 17, 19, 0.05)');
      root.setProperty('--ek-error', '#991B1B');
      root.setProperty('--ek-error-bg', 'rgba(153, 27, 27, 0.07)');
    }
  } else {
    root.setProperty('--ek-success', isDark ? '#34D399' : '#047857');
    root.setProperty('--ek-success-bg', isDark ? 'rgba(16, 185, 129, 0.14)' : '#ECFDF5');
    root.setProperty('--ek-warning', isDark ? '#FBBF24' : '#B45309');
    root.setProperty('--ek-warning-bg', isDark ? 'rgba(245, 158, 11, 0.14)' : '#FFFBEB');
    root.setProperty('--ek-error', isDark ? '#F87171' : '#B91C1C');
    root.setProperty('--ek-error-bg', isDark ? 'rgba(239, 68, 68, 0.14)' : '#FEF2F2');
  }

  root.setProperty('--ek-info', tokens.primary);
  root.setProperty(
    '--ek-info-bg',
    isDark ? 'rgba(255, 255, 255, 0.08)' : mixRgb(pRgb, baseMixTarget, 0.92)
  );
  root.setProperty(
    '--ek-shadow-sm',
    isGlass ? 'var(--ek-glass-shadow)' : '0 1px 2px rgba(0, 0, 0, 0.05)'
  );
  root.setProperty(
    '--ek-shadow-md',
    isGlass
      ? 'var(--ek-glass-shadow)'
      : `0 10px 24px -12px rgba(${pDarkRgb[0]}, ${pDarkRgb[1]}, ${pDarkRgb[2]}, 0.16), 0 2px 6px rgba(15, 23, 42, 0.04)`
  );

  root.setProperty('--ek-font-display', tokens.displayFont);
  root.setProperty('--ek-font-body', tokens.bodyFont);
  root.setProperty('--ek-radius-md', `${tokens.radiusMd}px`);
  root.setProperty('--ek-radius-sm', `${Math.max(6, tokens.radiusMd - 4)}px`);
  root.setProperty('--ek-radius-lg', `${tokens.radiusMd + 4}px`);
  root.setProperty('--ek-space-card', `${tokens.cardPadding}px`);

  // Sidebar Chrome Tokens
  if (tokens.sidebarMode === 'dark_brand' && !isDark) {
    root.setProperty('--ek-nav-bg', isGlass ? `rgba(${pRgb[0]}, ${pRgb[1]}, ${pRgb[2]}, 0.84)` : tokens.primary);
    root.setProperty('--ek-nav-bg-deep', isGlass ? `rgba(${pDarkRgb[0]}, ${pDarkRgb[1]}, ${pDarkRgb[2]}, 0.90)` : tokens.primaryDark);
    root.setProperty('--ek-nav-text', '#FAFAFA');
    root.setProperty('--ek-nav-muted', 'rgba(250, 250, 250, 0.78)');
    root.setProperty('--ek-nav-heading', 'rgba(250, 250, 250, 0.56)');
    root.setProperty('--ek-nav-brand', '#FFFFFF');
    root.setProperty('--ek-nav-active-bg', 'rgba(255, 255, 255, 0.18)');
    root.setProperty('--ek-nav-active-text', '#FFFFFF');
    root.setProperty('--ek-nav-active-border', 'rgba(255, 255, 255, 0.34)');
    root.setProperty('--ek-nav-border', 'rgba(255, 255, 255, 0.14)');
    root.setProperty('--ek-nav-hover', 'rgba(255, 255, 255, 0.09)');
    root.setProperty('--ek-nav-signout-bg', 'rgba(255, 255, 255, 0.10)');
    root.setProperty('--ek-nav-signout-text', '#FFFFFF');
    root.setProperty('--ek-nav-signout-border', 'rgba(255, 255, 255, 0.24)');
  } else if (isDark) {
    root.setProperty('--ek-nav-bg', isGlass ? 'rgba(18, 18, 22, 0.72)' : '#111114');
    root.setProperty('--ek-nav-bg-deep', isGlass ? 'rgba(12, 12, 15, 0.80)' : '#0C0C0F');
    root.setProperty('--ek-nav-text', '#FAFAFA');
    root.setProperty('--ek-nav-muted', '#A1A1AA');
    root.setProperty('--ek-nav-heading', '#71717A');
    root.setProperty('--ek-nav-brand', '#FFFFFF');
    root.setProperty('--ek-nav-active-bg', tokens.primary);
    root.setProperty('--ek-nav-active-text', primaryInk);
    root.setProperty('--ek-nav-active-border', tokens.primary);
    root.setProperty('--ek-nav-border', isGlass ? 'rgba(255, 255, 255, 0.11)' : '#27272A');
    root.setProperty('--ek-nav-hover', 'rgba(255, 255, 255, 0.08)');
    root.setProperty('--ek-nav-signout-bg', 'rgba(255, 255, 255, 0.06)');
    root.setProperty('--ek-nav-signout-text', '#FAFAFA');
    root.setProperty('--ek-nav-signout-border', 'rgba(255, 255, 255, 0.16)');
  } else {
    root.setProperty('--ek-nav-bg', isGlass ? 'rgba(255, 255, 255, 0.68)' : tokens.surface);
    root.setProperty('--ek-nav-bg-deep', isGlass ? 'rgba(246, 246, 248, 0.62)' : tokens.ivory);
    root.setProperty('--ek-nav-text', tokens.charcoal);
    root.setProperty('--ek-nav-muted', '#3F3F46');
    root.setProperty('--ek-nav-heading', tokens.muted);
    root.setProperty('--ek-nav-brand', tokens.primary);
    root.setProperty('--ek-nav-active-bg', tokens.primary);
    root.setProperty('--ek-nav-active-text', primaryInk);
    root.setProperty('--ek-nav-active-border', tokens.primary);
    root.setProperty('--ek-nav-border', isGlass ? 'rgba(17, 17, 19, 0.09)' : tokens.border);
    root.setProperty('--ek-nav-hover', isGlass ? 'rgba(17, 17, 19, 0.055)' : tokens.cream);
    root.setProperty('--ek-nav-signout-bg', isGlass ? 'rgba(255, 255, 255, 0.60)' : tokens.surface);
    root.setProperty('--ek-nav-signout-text', tokens.charcoal);
    root.setProperty('--ek-nav-signout-border', isGlass ? 'rgba(17, 17, 19, 0.16)' : tokens.borderStrong);
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ekasa-theme-change', { detail: tokens }));
  }
}

export function applyEkasaPreset(presetKey: string): EkasaThemeTokens {
  const preset = THEME_PRESETS[presetKey] || THEME_PRESETS.bw_glass;
  const next = { ...preset.tokens };
  saveEkasaTokens(next);
  applyEkasaTokensToDocument(next);
  return next;
}

export function resetEkasaTokens(): EkasaThemeTokens {
  const defaults = { ...DEFAULT_EKASA_TOKENS };
  saveEkasaTokens(defaults);
  applyEkasaTokensToDocument(defaults);
  return defaults;
}

export function exportEkasaTokensCss(tokens: EkasaThemeTokens): string {
  const pRgb = parseHexRgb(tokens.primary);
  const gRgb = parseHexRgb(tokens.gold);
  const isDark = tokens.colorScheme === 'dark';
  const baseMix: [number, number, number] = isDark ? [24, 24, 27] : [255, 255, 255];
  return `:root {
  --ek-primary: ${tokens.primary};
  --ek-primary-dark: ${tokens.primaryDark};
  --ek-primary-soft: ${mixRgb(pRgb, baseMix, 0.91)};
  --ek-gold: ${tokens.gold};
  --ek-gold-ink: ${darkenRgbForText(gRgb, isDark)};
  --ek-gold-soft: ${mixRgb(gRgb, baseMix, 0.91)};
  --ek-ivory: ${tokens.ivory};
  --ek-cream: ${tokens.cream};
  --ek-surface: ${tokens.surface};
  --ek-charcoal: ${tokens.charcoal};
  --ek-muted: ${tokens.muted};
  --ek-border: ${tokens.border};
  --ek-border-strong: ${tokens.borderStrong};
  --ek-glass-blur: ${tokens.surfaceStyle === 'glass' ? tokens.glassBlur : 0}px;
  --ek-font-display: ${tokens.displayFont};
  --ek-font-body: ${tokens.bodyFont};
  --ek-radius-md: ${tokens.radiusMd}px;
  --ek-space-card: ${tokens.cardPadding}px;
}`;
}
