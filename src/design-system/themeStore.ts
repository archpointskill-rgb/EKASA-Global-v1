export type SidebarThemeMode = 'light' | 'dark_brand';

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
}

export const EKASA_THEME_STORAGE_KEY = 'ekasa_design_studio_tokens_v5';

/** Original EKASA Global SaaS UI Palette — Classic Navy & Teal + Google Studio Typography & Ink */
export const DEFAULT_EKASA_TOKENS: EkasaThemeTokens = {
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
  displayFont: "'Inter', 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  bodyFont: "'Inter', 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
  radiusMd: 10,
  cardPadding: 20,
  sidebarMode: 'light',
};

export const THEME_PRESETS: Record<string, { label: string; tokens: EkasaThemeTokens }> = {
  original_navy: {
    label: 'Classic Navy & Teal (Original)',
    tokens: { ...DEFAULT_EKASA_TOKENS },
  },
  ekasa_royal_burgundy: {
    label: 'Royal Burgundy & Antique Gold',
    tokens: {
      primary: '#800F19',
      primaryDark: '#570A12',
      ivory: '#FFF8E9',
      gold: '#C9A34E',
      cream: '#F5EBD8',
      surface: '#FFFFFF',
      charcoal: '#292323',
      muted: '#766D64',
      border: '#E8DEC9',
      borderStrong: '#D6C39E',
      displayFont: "'Cormorant Garamond', Georgia, serif",
      bodyFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      radiusMd: 10,
      cardPadding: 20,
      sidebarMode: 'dark_brand',
    },
  },
  ekasa_ivory_burgundy: {
    label: 'Light Sidebar · Burgundy & Gold',
    tokens: {
      primary: '#800F19',
      primaryDark: '#570A12',
      ivory: '#FFF8E9',
      gold: '#C9A34E',
      cream: '#F5EBD8',
      surface: '#FFFFFF',
      charcoal: '#292323',
      muted: '#766D64',
      border: '#E8DEC9',
      borderStrong: '#D6C39E',
      displayFont: "'Cormorant Garamond', Georgia, serif",
      bodyFont: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif",
      radiusMd: 10,
      cardPadding: 20,
      sidebarMode: 'light',
    },
  },
};

export const DISPLAY_FONT_OPTIONS = [
  { label: 'Inter / Roboto (Google Studio Default)', value: "'Inter', 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  { label: 'Plus Jakarta Sans (Clean Geometric)', value: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
  { label: 'Cormorant Garamond (Elegant Serif)', value: "'Cormorant Garamond', Georgia, serif" },
  { label: 'Playfair Display (Editorial Serif)', value: "'Playfair Display', Georgia, serif" },
  { label: 'Cinzel (Ceremonial Seal)', value: "'Cinzel', Georgia, serif" },
] as const;

export const BODY_FONT_OPTIONS = [
  { label: 'Inter / Roboto (Google Studio Default)', value: "'Inter', 'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" },
  { label: 'Plus Jakarta Sans (Classic SaaS)', value: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif" },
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
  if (Number.isNaN(num)) return [30, 58, 95];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function mixRgbWithWhite(rgb: [number, number, number], whiteRatio: number): string {
  const r = Math.round(rgb[0] * (1 - whiteRatio) + 255 * whiteRatio);
  const g = Math.round(rgb[1] * (1 - whiteRatio) + 255 * whiteRatio);
  const b = Math.round(rgb[2] * (1 - whiteRatio) + 255 * whiteRatio);
  return `rgb(${r}, ${g}, ${b})`;
}

function getLuminance(rgb: [number, number, number]): number {
  return (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
}

function darkenRgbForText(rgb: [number, number, number]): string {
  const luminance = getLuminance(rgb);
  if (luminance <= 0.45) {
    return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  }
  const factor = 0.7;
  return `rgb(${Math.round(rgb[0] * factor)}, ${Math.round(rgb[1] * factor)}, ${Math.round(rgb[2] * factor)})`;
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
  const root = document.documentElement.style;
  const pRgb = parseHexRgb(tokens.primary);
  const pDarkRgb = parseHexRgb(tokens.primaryDark);
  const gRgb = parseHexRgb(tokens.gold);
  const accentLuminance = getLuminance(gRgb);

  root.setProperty('--ek-primary', tokens.primary);
  root.setProperty('--ek-primary-dark', tokens.primaryDark);
  root.setProperty('--ek-primary-soft', mixRgbWithWhite(pRgb, 0.92));
  root.setProperty('--ek-primary-ring', `rgba(${pRgb[0]}, ${pRgb[1]}, ${pRgb[2]}, 0.16)`);

  root.setProperty('--ek-gold', tokens.gold);
  root.setProperty('--ek-gold-ink', darkenRgbForText(gRgb));
  root.setProperty('--ek-accent-ink', accentLuminance > 0.52 ? '#1E293B' : '#FFFFFF');
  root.setProperty('--ek-gold-soft', mixRgbWithWhite(gRgb, 0.92));
  root.setProperty('--ek-gold-border', `rgba(${gRgb[0]}, ${gRgb[1]}, ${gRgb[2]}, 0.34)`);

  root.setProperty('--ek-ivory', tokens.ivory);
  root.setProperty('--ek-cream', tokens.cream);
  root.setProperty('--ek-surface', tokens.surface);
  root.setProperty('--ek-charcoal', tokens.charcoal);
  root.setProperty('--ek-muted', tokens.muted);
  root.setProperty('--ek-border', tokens.border);
  root.setProperty('--ek-border-strong', tokens.borderStrong);

  root.setProperty('--ek-info', tokens.primary);
  root.setProperty('--ek-info-bg', mixRgbWithWhite(pRgb, 0.92));
  root.setProperty(
    '--ek-shadow-md',
    `0 10px 24px -12px rgba(${pDarkRgb[0]}, ${pDarkRgb[1]}, ${pDarkRgb[2]}, 0.16), 0 2px 6px rgba(15, 23, 42, 0.04)`
  );

  root.setProperty('--ek-font-display', tokens.displayFont);
  root.setProperty('--ek-font-body', tokens.bodyFont);
  root.setProperty('--ek-radius-md', `${tokens.radiusMd}px`);
  root.setProperty('--ek-radius-sm', `${Math.max(4, tokens.radiusMd - 4)}px`);
  root.setProperty('--ek-radius-lg', `${tokens.radiusMd + 4}px`);
  root.setProperty('--ek-space-card', `${tokens.cardPadding}px`);

  if (tokens.sidebarMode === 'dark_brand') {
    root.setProperty('--ek-nav-bg', tokens.primary);
    root.setProperty('--ek-nav-bg-deep', tokens.primaryDark);
    root.setProperty('--ek-nav-text', '#F8FAFC');
    root.setProperty('--ek-nav-muted', 'rgba(248, 250, 252, 0.82)');
    root.setProperty('--ek-nav-heading', mixRgbWithWhite(gRgb, 0.38));
    root.setProperty('--ek-nav-brand', '#FFFFFF');
    root.setProperty('--ek-nav-active-bg', `rgba(${gRgb[0]}, ${gRgb[1]}, ${gRgb[2]}, 0.28)`);
    root.setProperty('--ek-nav-active-text', '#FFFFFF');
    root.setProperty('--ek-nav-active-border', `rgba(${gRgb[0]}, ${gRgb[1]}, ${gRgb[2]}, 0.65)`);
    root.setProperty('--ek-nav-border', 'rgba(255, 255, 255, 0.16)');
    root.setProperty('--ek-nav-hover', 'rgba(255, 255, 255, 0.08)');
    root.setProperty('--ek-nav-signout-bg', 'rgba(255, 255, 255, 0.10)');
    root.setProperty('--ek-nav-signout-text', '#FFFFFF');
    root.setProperty('--ek-nav-signout-border', 'rgba(255, 255, 255, 0.24)');
  } else {
    root.setProperty('--ek-nav-bg', tokens.surface);
    root.setProperty('--ek-nav-bg-deep', tokens.ivory);
    root.setProperty('--ek-nav-text', tokens.charcoal);
    root.setProperty('--ek-nav-muted', '#444746');
    root.setProperty('--ek-nav-heading', tokens.muted);
    root.setProperty('--ek-nav-brand', tokens.primary);
    root.setProperty('--ek-nav-active-bg', tokens.primary);
    root.setProperty('--ek-nav-active-text', '#FFFFFF');
    root.setProperty('--ek-nav-active-border', tokens.primary);
    root.setProperty('--ek-nav-border', tokens.border);
    root.setProperty('--ek-nav-hover', tokens.cream);
    root.setProperty('--ek-nav-signout-bg', tokens.surface);
    root.setProperty('--ek-nav-signout-text', tokens.charcoal);
    root.setProperty('--ek-nav-signout-border', tokens.borderStrong);
  }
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
  return `:root {
  --ek-primary: ${tokens.primary};
  --ek-primary-dark: ${tokens.primaryDark};
  --ek-primary-soft: ${mixRgbWithWhite(pRgb, 0.92)};
  --ek-gold: ${tokens.gold};
  --ek-gold-ink: ${darkenRgbForText(gRgb)};
  --ek-gold-soft: ${mixRgbWithWhite(gRgb, 0.92)};
  --ek-ivory: ${tokens.ivory};
  --ek-cream: ${tokens.cream};
  --ek-surface: ${tokens.surface};
  --ek-charcoal: ${tokens.charcoal};
  --ek-muted: ${tokens.muted};
  --ek-border: ${tokens.border};
  --ek-border-strong: ${tokens.borderStrong};
  --ek-font-display: ${tokens.displayFont};
  --ek-font-body: ${tokens.bodyFont};
  --ek-radius-md: ${tokens.radiusMd}px;
  --ek-space-card: ${tokens.cardPadding}px;
}`;
}
