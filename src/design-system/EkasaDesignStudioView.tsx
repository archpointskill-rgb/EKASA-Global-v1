import { useState } from 'react';
import {
  Palette,
  Type,
  Component,
  LayoutGrid,
  RotateCcw,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  X,
} from 'lucide-react';
import {
  BODY_FONT_OPTIONS,
  DISPLAY_FONT_OPTIONS,
  THEME_PRESETS,
  applyEkasaTokensToDocument,
  exportEkasaTokensCss,
  loadEkasaTokens,
  resetEkasaTokens,
  saveEkasaTokens,
  type EkasaThemeTokens,
  type SidebarThemeMode,
} from './themeStore';
import { EkButton, EkCard, EkStatusBadge, EkasaOrnamentDivider } from './primitives';

type StudioSection = 'theme' | 'typography' | 'components' | 'layouts';

const COLOR_FIELDS: Array<{
  key: keyof Pick<
    EkasaThemeTokens,
    'primary' | 'primaryDark' | 'ivory' | 'gold' | 'cream' | 'charcoal' | 'muted' | 'surface'
  >;
  label: string;
  token: string;
  role: string;
}> = [
  { key: 'primary', label: 'Primary Brand (Navy)', token: '--ek-primary', role: 'Primary buttons, active tabs, and brand accents' },
  { key: 'primaryDark', label: 'Primary Hover', token: '--ek-primary-dark', role: 'Button hover depth & high-contrast emphasis' },
  { key: 'gold', label: 'Secondary Accent (Teal)', token: '--ek-gold', role: 'Secondary CTAs, highlights, and key accents' },
  { key: 'ivory', label: 'Workspace Canvas', token: '--ek-ivory', role: 'Main application background surface' },
  { key: 'cream', label: 'Subtle Surface', token: '--ek-cream', role: 'Hover rows, segmented tracks & recessed slots' },
  { key: 'charcoal', label: 'Primary Ink', token: '--ek-charcoal', role: 'Primary headings, body copy & tabular figures' },
  { key: 'muted', label: 'Muted Text', token: '--ek-muted', role: 'Secondary labels, captions & metadata' },
  { key: 'surface', label: 'Card Surface', token: '--ek-surface', role: 'Elevated cards, modals, and form controls' },
];

export function EkasaDesignStudioView() {
  const [section, setSection] = useState<StudioSection>('theme');
  const [tokens, setTokens] = useState<EkasaThemeTokens>(() => loadEkasaTokens());
  const [copiedCss, setCopiedCss] = useState(false);
  const [demoSegment, setDemoSegment] = useState<'all' | 'verified' | 'ready'>('all');
  const [activeModalDemo, setActiveModalDemo] = useState<null | 'confirm' | 'form' | 'danger'>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const updateToken = <K extends keyof EkasaThemeTokens>(key: K, value: EkasaThemeTokens[K]) => {
    const next = { ...tokens, [key]: value };
    setTokens(next);
    saveEkasaTokens(next);
    applyEkasaTokensToDocument(next);
  };

  const applyPreset = (presetKey: string) => {
    const preset = THEME_PRESETS[presetKey];
    if (!preset) return;
    const next = { ...preset.tokens };
    setTokens(next);
    saveEkasaTokens(next);
    applyEkasaTokensToDocument(next);
    setNotice(`Applied "${preset.label}" across the entire application.`);
    setTimeout(() => setNotice(null), 3000);
  };

  const handleReset = () => {
    const defaults = resetEkasaTokens();
    setTokens(defaults);
    setNotice('Restored original Classic Navy & Teal UI color palette.');
    setTimeout(() => setNotice(null), 3000);
  };

  const handleCopyCss = async () => {
    await navigator.clipboard.writeText(exportEkasaTokensCss(tokens));
    setCopiedCss(true);
    setTimeout(() => setCopiedCss(false), 2200);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--ek-gold-ink)]">
            Centralized Visual Governance
          </div>
          <h1 className="text-3xl font-bold tracking-tight mt-0.5">
            EKASA Design Studio
          </h1>
          <p className="text-sm text-[var(--ek-muted)] mt-1">
            Manage UI theme tokens, typography, corner radius, and sidebar style from one place. Defaults to the original Classic Navy &amp; Teal UI palette.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="/ekasa-design-studio.html"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[var(--ek-charcoal)] bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)] hover:bg-[var(--ek-cream)] whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Open 18-View Prototype</span>
          </a>
          <EkButton variant="secondary" size="sm" onClick={() => void handleCopyCss()}>
            {copiedCss ? <Check className="w-3.5 h-3.5 text-[var(--ek-success)]" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedCss ? 'Copied CSS Tokens' : 'Copy CSS Tokens'}</span>
          </EkButton>
          <EkButton variant="primary" size="sm" onClick={handleReset}>
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Original Palette</span>
          </EkButton>
        </div>
      </div>

      {notice && (
        <div className="px-4 py-2.5 text-xs font-medium rounded-[var(--ek-radius-sm)] bg-[var(--ek-success-bg)] text-[var(--ek-success)] border border-[var(--ek-success)]/20">
          {notice}
        </div>
      )}

      {/* Quick Theme Presets */}
      <EkCard className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[var(--ek-charcoal)]">Saved Theme Presets</div>
          <div className="text-[11.5px] text-[var(--ek-muted)]">
            Switch between your original project colours or optional workspace themes anytime.
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {Object.entries(THEME_PRESETS).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => applyPreset(key)}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold rounded-[var(--ek-radius-sm)] border border-[var(--ek-border-strong)] bg-[var(--ek-surface)] text-[var(--ek-charcoal)] hover:bg-[var(--ek-cream)] whitespace-nowrap"
            >
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: preset.tokens.primary }}
              />
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </EkCard>

      {/* Section Switcher */}
      <div className="border-b border-[var(--ek-border)] flex items-center gap-6 overflow-x-auto">
        {(
          [
            { id: 'theme', label: 'A. Global Theme Tokens', icon: Palette },
            { id: 'typography', label: 'B. Typography Studio', icon: Type },
            { id: 'components', label: 'C. Component Library', icon: Component },
            { id: 'layouts', label: 'D. Layout & Cascade Map', icon: LayoutGrid },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`inline-flex items-center gap-1.5 pb-2.5 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-[var(--ek-primary)] text-[var(--ek-primary)]'
                  : 'border-transparent text-[var(--ek-muted)] hover:text-[var(--ek-charcoal)]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SECTION A: GLOBAL THEME MANAGEMENT */}
      {section === 'theme' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {COLOR_FIELDS.map((field) => {
              const hex = tokens[field.key];
              const isDark = ['primary', 'primaryDark', 'gold', 'charcoal', 'muted'].includes(field.key);
              return (
                <div
                  key={field.key}
                  className="bg-[var(--ek-surface)] border border-[var(--ek-border)] rounded-[var(--ek-radius-md)] overflow-hidden shadow-xs"
                >
                  <div
                    className="h-16 px-3 py-2 flex items-end justify-between font-mono text-[11px] font-semibold border-b border-[var(--ek-border)]"
                    style={{ backgroundColor: hex, color: isDark ? '#FFFFFF' : '#0F172A' }}
                  >
                    <span>{field.token}</span>
                    <span>{hex.toUpperCase()}</span>
                  </div>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[var(--ek-charcoal)] truncate">
                        {field.label}
                      </div>
                      <div className="text-[11px] text-[var(--ek-muted)] truncate">{field.role}</div>
                    </div>
                    <input
                      type="color"
                      aria-label={field.label}
                      value={hex}
                      onChange={(e) => updateToken(field.key, e.target.value)}
                      className="w-8 h-8 rounded border border-[var(--ek-border-strong)] cursor-pointer shrink-0 bg-transparent"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Fine-Tune Swatches for Primary Brand & Accent Highlights */}
          <EkCard className="p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[var(--ek-charcoal)]">
                  Precision Brand Shade Fine-Tuning (Navy, Burgundy &amp; Antique Gold)
                </div>
                <div className="text-[11px] text-[var(--ek-muted)]">
                  Click any curated shade to fine-tune the primary brand colour or highlight accent live across buttons, cards, and modals.
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ek-muted)]">
                  Primary Brand Shade (--ek-primary)
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Original Navy', primary: '#1E3A5F', dark: '#162C49' },
                    { label: 'Royal Burgundy', primary: '#800F19', dark: '#570A12' },
                    { label: 'Deep Maroon', primary: '#6B0B14', dark: '#47070D' },
                    { label: 'Crimson Heritage', primary: '#961925', dark: '#6B0F18' },
                  ].map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => {
                        const next = { ...tokens, primary: s.primary, primaryDark: s.dark };
                        setTokens(next);
                        saveEkasaTokens(next);
                        applyEkasaTokensToDocument(next);
                      }}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-[var(--ek-radius-sm)] border ${
                        tokens.primary.toLowerCase() === s.primary.toLowerCase()
                          ? 'border-[var(--ek-primary)] bg-[var(--ek-cream)] text-[var(--ek-primary)] font-semibold'
                          : 'border-[var(--ek-border)] bg-[var(--ek-surface)] text-[var(--ek-charcoal)] hover:bg-[var(--ek-cream)]'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: s.primary }} />
                      <span>{s.label}</span>
                      <span className="font-mono text-[10px] text-[var(--ek-muted)]">{s.primary}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ek-muted)]">
                  Highlight Accent Shade (--ek-gold)
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: 'Original Teal', hex: '#0F766E' },
                    { label: 'Antique Gold', hex: '#C9A34E' },
                    { label: 'Burnished Gold', hex: '#B58932' },
                    { label: 'Warm Champagne', hex: '#D6B463' },
                  ].map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      onClick={() => updateToken('gold', s.hex)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-[var(--ek-radius-sm)] border ${
                        tokens.gold.toLowerCase() === s.hex.toLowerCase()
                          ? 'border-[var(--ek-primary)] bg-[var(--ek-cream)] text-[var(--ek-primary)] font-semibold'
                          : 'border-[var(--ek-border)] bg-[var(--ek-surface)] text-[var(--ek-charcoal)] hover:bg-[var(--ek-cream)]'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: s.hex }} />
                      <span>{s.label}</span>
                      <span className="font-mono text-[10px] text-[var(--ek-muted)]">{s.hex}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </EkCard>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <EkCard>
              <h2 className="text-xl font-bold mb-3">Sidebar Navigation Theme</h2>
              <p className="text-xs text-[var(--ek-muted)] mb-3">
                Switches sidebar styling across the entire workspace immediately.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'light', label: 'Clean White (Original)' },
                    { id: 'dark_brand', label: 'Deep Brand Fill' },
                  ] as Array<{ id: SidebarThemeMode; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => updateToken('sidebarMode', mode.id)}
                    className={`py-2 px-3 text-xs font-semibold rounded-[var(--ek-radius-sm)] border transition-colors ${
                      tokens.sidebarMode === mode.id
                        ? 'border-[var(--ek-primary)] bg-[var(--ek-primary-soft)] text-[var(--ek-primary)]'
                        : 'border-[var(--ek-border)] bg-[var(--ek-surface)] text-[var(--ek-charcoal)] hover:bg-[var(--ek-cream)]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </EkCard>

            <EkCard>
              <h2 className="text-xl font-bold mb-3">Surface Corner Radius</h2>
              <p className="text-xs text-[var(--ek-muted)] mb-3">
                Applies uniformly to cards, tables, buttons, and modals:{' '}
                <span className="font-mono font-semibold text-[var(--ek-primary)]">
                  {tokens.radiusMd}px
                </span>
              </p>
              <input
                type="range"
                min={4}
                max={18}
                value={tokens.radiusMd}
                onChange={(e) => updateToken('radiusMd', Number(e.target.value))}
                className="w-full accent-[var(--ek-primary)]"
              />
            </EkCard>

            <EkCard>
              <h2 className="text-xl font-bold mb-3">Semantic Status Palette</h2>
              <div className="flex flex-wrap gap-2">
                <EkStatusBadge tone="success">Verified</EkStatusBadge>
                <EkStatusBadge tone="accent">Report Ready</EkStatusBadge>
                <EkStatusBadge tone="info">In Analysis</EkStatusBadge>
                <EkStatusBadge tone="warning">Pending</EkStatusBadge>
                <EkStatusBadge tone="error">Overdue &gt; 48h</EkStatusBadge>
              </div>
            </EkCard>
          </div>
        </div>
      )}

      {/* SECTION B: TYPOGRAPHY STUDIO */}
      {section === 'typography' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <EkCard>
              <label className="block text-xs font-semibold text-[var(--ek-charcoal)] mb-1.5">
                Display &amp; Heading Font Family
              </label>
              <select
                value={tokens.displayFont}
                onChange={(e) => updateToken('displayFont', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)]"
              >
                {DISPLAY_FONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </EkCard>

            <EkCard>
              <label className="block text-xs font-semibold text-[var(--ek-charcoal)] mb-1.5">
                UI &amp; Body Sans-Serif Family
              </label>
              <select
                value={tokens.bodyFont}
                onChange={(e) => updateToken('bodyFont', e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)]"
              >
                {BODY_FONT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </EkCard>
          </div>

          <EkCard className="divide-y divide-[var(--ek-border)] p-0 overflow-hidden">
            {[
              {
                role: 'Main Page Title',
                spec: '30px · Bold · Display',
                sample: <div className="ek-display text-3xl font-bold text-[var(--ek-primary)]">EKASA Global Practice Overview</div>,
              },
              {
                role: 'Section Heading',
                spec: '22px · Bold · Display',
                sample: <div className="ek-display text-2xl font-bold text-[var(--ek-primary)]">Multi-Skill Assessment Synthesis</div>,
              },
              {
                role: 'Body Copy',
                spec: '14px · Regular · Clean Sans',
                sample: (
                  <p className="text-sm text-[var(--ek-charcoal)] leading-relaxed">
                    All diagnostic observations across face physiognomy, palm chiromancy, handwriting graphology, astrology, and voice acoustics combine deterministically into the finalized EKASA SEED report.
                  </p>
                ),
              },
              {
                role: 'Tabular Metrics & Client IDs',
                spec: '13px · Mono · Tabular Numerals',
                sample: (
                  <div className="font-mono tabular-nums text-sm text-[var(--ek-primary)] font-semibold">
                    APW-EKS-2026-84102 · 62% Left / 38% Right · Turnaround 4h 18m
                  </div>
                ),
              },
            ].map((row) => (
              <div key={row.role} className="p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ek-gold)]">
                    {row.role}
                  </div>
                  {row.sample}
                </div>
                <span className="font-mono text-xs text-[var(--ek-muted)] shrink-0">{row.spec}</span>
              </div>
            ))}
          </EkCard>
        </div>
      )}

      {/* SECTION C: COMPONENT STUDIO */}
      {section === 'components' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <EkCard className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold">Buttons &amp; Actions</h2>
                <span className="text-[11px] font-mono text-[var(--ek-gold-ink)]">5 Variants</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <EkButton variant="primary">Primary Action</EkButton>
                <EkButton variant="accent">Accent Action</EkButton>
                <EkButton variant="secondary">Secondary</EkButton>
                <EkButton variant="ghost">Ghost Action</EkButton>
                <EkButton variant="danger">Delete</EkButton>
              </div>
              <EkasaOrnamentDivider />
              <div className="inline-flex items-center gap-1 p-1 bg-[var(--ek-cream)] border border-[var(--ek-border)] rounded-[var(--ek-radius-sm)]">
                {(
                  [
                    { id: 'all', label: 'All Clients' },
                    { id: 'verified', label: 'Verified' },
                    { id: 'ready', label: 'Report Ready' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setDemoSegment(s.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors ${
                      demoSegment === s.id
                        ? 'bg-[var(--ek-surface)] text-[var(--ek-primary)] border border-[var(--ek-border-strong)] shadow-xs'
                        : 'text-[var(--ek-muted)] hover:text-[var(--ek-charcoal)]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </EkCard>

            <EkCard highlight className="space-y-3">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[var(--ek-gold-ink)]">
                Highlighted Focal Card
              </div>
              <h2 className="text-xl font-bold">Executive Focal Surface</h2>
              <p className="text-sm text-[var(--ek-muted)]">
                Elevated focal card reserved for executive KPI summaries, active client synthesis, and verified report milestones.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <EkStatusBadge tone="success">Payment Verified</EkStatusBadge>
                <EkStatusBadge tone="accent">11-Page Executive Report</EkStatusBadge>
                <EkStatusBadge tone="info">Counsellor Locked</EkStatusBadge>
              </div>
            </EkCard>
          </div>

          <EkCard className="space-y-4">
            <h2 className="text-xl font-bold">Form Field States</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold mb-1">Default Input</label>
                <input
                  type="text"
                  defaultValue="Pratap Singh Rathore"
                  className="w-full px-3 py-2 text-sm bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Dropdown Select</label>
                <select className="w-full px-3 py-2 text-sm bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)]">
                  <option>Eagle — Dominance</option>
                  <option>Peacock — Influence</option>
                  <option>Dove — Steadiness</option>
                  <option>Owl — Conscientiousness</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Disabled Field</label>
                <input
                  type="text"
                  disabled
                  value="APW-EKS-2026-84102"
                  className="w-full px-3 py-2 text-sm font-mono bg-[var(--ek-cream)] text-[var(--ek-muted)] border border-[var(--ek-border)] rounded-[var(--ek-radius-sm)] cursor-not-allowed"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[var(--ek-error)] mb-1">
                  Validation Error
                </label>
                <input
                  type="text"
                  defaultValue="invalid-email@"
                  className="w-full px-3 py-2 text-sm bg-[var(--ek-error-bg)] border border-[var(--ek-error)] rounded-[var(--ek-radius-sm)]"
                />
                <p className="text-[11px] text-[var(--ek-error)] mt-1">
                  Enter a valid email address.
                </p>
              </div>
            </div>
          </EkCard>

          <EkCard className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-xl font-bold">Modal &amp; Dialog Variants</h2>
                <p className="text-xs text-[var(--ek-muted)] mt-0.5">
                  Launch live interactive previews of confirmation, form edit, and destructive delete modals styled with active EKASA tokens.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <EkButton variant="primary" size="sm" onClick={() => setActiveModalDemo('confirm')}>
                  Preview Confirm Modal
                </EkButton>
                <EkButton variant="accent" size="sm" onClick={() => setActiveModalDemo('form')}>
                  Preview Form Modal
                </EkButton>
                <button
                  type="button"
                  onClick={() => setActiveModalDemo('danger')}
                  className="px-3 py-1.5 text-xs font-semibold text-[var(--ek-error)] bg-[var(--ek-error-bg)] border border-[var(--ek-error)]/30 rounded-[var(--ek-radius-sm)] hover:opacity-90"
                >
                  Preview Delete Modal
                </button>
              </div>
            </div>

            {/* Inline Compact Spec Preview Cards for All 3 Modal Archetypes */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div className="border border-[var(--ek-border)] rounded-[var(--ek-radius-md)] p-4 bg-[var(--ek-ivory)] space-y-2.5">
                <div className="text-xs font-bold text-[var(--ek-primary)]">01. Action Confirmation Modal</div>
                <p className="text-[11.5px] text-[var(--ek-muted)]">
                  Used for Google Meet invites, report finalization, and verified client PDF publishing.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <span className="px-2.5 py-1 text-[11px] bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)]">
                    Cancel
                  </span>
                  <span className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[var(--ek-primary)] rounded-[var(--ek-radius-sm)]">
                    Confirm
                  </span>
                </div>
              </div>

              <div className="border border-[var(--ek-border)] rounded-[var(--ek-radius-md)] p-4 bg-[var(--ek-ivory)] space-y-2.5">
                <div className="text-xs font-bold text-[var(--ek-primary)]">02. Form / Studio Edit Modal</div>
                <p className="text-[11.5px] text-[var(--ek-muted)]">
                  Used for Brand &amp; Sign-Off Studio, Client 360 profile updates, and add-on skill models.
                </p>
                <div className="h-6 rounded-[var(--ek-radius-sm)] border border-[var(--ek-border-strong)] bg-[var(--ek-surface)] px-2 flex items-center text-[10px] text-[var(--ek-muted)]">
                  Counsellor Name &amp; Title...
                </div>
              </div>

              <div className="border border-[var(--ek-error)]/25 rounded-[var(--ek-radius-md)] p-4 bg-[var(--ek-error-bg)]/40 space-y-2.5">
                <div className="text-xs font-bold text-[var(--ek-error)]">03. Danger / Junk Cleanup Modal</div>
                <p className="text-[11.5px] text-[var(--ek-muted)]">
                  Used for irreversible deletion of junk test dossiers, old snapshots, and duplicate rows.
                </p>
                <div className="flex justify-end gap-2 pt-1">
                  <span className="px-2.5 py-1 text-[11px] bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)]">
                    Keep
                  </span>
                  <span className="px-2.5 py-1 text-[11px] font-semibold text-white bg-[var(--ek-error)] rounded-[var(--ek-radius-sm)]">
                    Delete
                  </span>
                </div>
              </div>
            </div>
          </EkCard>
        </div>
      )}

      {/* SECTION D: LAYOUT & CASCADE MAP */}
      {section === 'layouts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            ['01. Main Dashboard Layout', 'Overview, Daily Operations, Reports & Analytics, Sheet Sync'],
            ['02. Listing & Filter Layout', 'Client Pipeline, Reminders & Notifications'],
            ['03. Split Master-Detail Layout', 'Clients Onboarding Desk, Counselling Sessions'],
            ['04. Multi-Step Form Layout', 'Add Client Batch Intake, My Practitioner Profile'],
            ['05. Side-by-Side Assessment Layout', 'IT Skill Workbench with Photo Zoom & Synthesis'],
            ['06. A4 Publication Report Layout', 'Final 26-Page EKASA SEED Report Preview & Export'],
            ['07. Governance & Admin Layout', 'Team RBAC Administration, Skill Models Studio, Design Studio'],
            ['08. Centered Portal & Auth Layout', 'Sign-In Gate, 10-Min Client Form, Progress Tracker'],
          ].map(([title, usage]) => (
            <EkCard key={title}>
              <h2 className="text-xl font-bold">{title}</h2>
              <p className="text-xs text-[var(--ek-muted)] mt-1">{usage}</p>
            </EkCard>
          ))}
        </div>
      )}
      {/* Live Interactive Modal Variant Preview */}
      {activeModalDemo && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setActiveModalDemo(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-lg)] shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[var(--ek-border)] flex items-center justify-between gap-3 bg-[var(--ek-ivory)]">
              <div className="flex items-center gap-2">
                {activeModalDemo === 'danger' && (
                  <AlertTriangle className="w-4 h-4 text-[var(--ek-error)] shrink-0" />
                )}
                <h3 className="ek-display text-xl font-bold text-[var(--ek-primary)]">
                  {activeModalDemo === 'confirm'
                    ? 'Confirm Report Publication'
                    : activeModalDemo === 'form'
                      ? 'Edit Counsellor Sign-Off'
                      : 'Delete Junk Dossier'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalDemo(null)}
                className="p-1 text-[var(--ek-muted)] hover:text-[var(--ek-charcoal)] rounded"
                aria-label="Close modal preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {activeModalDemo === 'confirm' && (
                <p className="text-xs text-[var(--ek-charcoal)] leading-relaxed">
                  Publish the finalized 11-page Executive EKASA SEED report and enable A4 PDF download on the client&apos;s private tracking link?
                </p>
              )}

              {activeModalDemo === 'form' && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ek-charcoal)] mb-1">
                      Lead Counsellor Name
                    </label>
                    <input
                      type="text"
                      defaultValue="Dr. Ananya Sharma"
                      className="w-full px-3 py-2 text-sm bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--ek-charcoal)] mb-1">
                      Designation
                    </label>
                    <input
                      type="text"
                      defaultValue="Lead Counselling Practitioner · EKASA Global"
                      className="w-full px-3 py-2 text-sm bg-[var(--ek-surface)] border border-[var(--ek-border-strong)] rounded-[var(--ek-radius-sm)]"
                    />
                  </div>
                </div>
              )}

              {activeModalDemo === 'danger' && (
                <div className="p-3 rounded-[var(--ek-radius-sm)] bg-[var(--ek-error-bg)] border border-[var(--ek-error)]/25 text-xs text-[var(--ek-error)] leading-relaxed">
                  Permanently remove this test client dossier, uploaded photos, and report snapshots? This action cannot be undone.
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--ek-border)]">
                <EkButton variant="secondary" size="sm" onClick={() => setActiveModalDemo(null)}>
                  Cancel
                </EkButton>
                {activeModalDemo === 'danger' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveModalDemo(null);
                      setNotice('Verified Danger Modal variant styling.');
                      setTimeout(() => setNotice(null), 2500);
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[var(--ek-error)] rounded-[var(--ek-radius-sm)] hover:opacity-90"
                  >
                    Confirm Permanent Delete
                  </button>
                ) : (
                  <EkButton
                    variant={activeModalDemo === 'form' ? 'accent' : 'primary'}
                    size="sm"
                    onClick={() => {
                      setActiveModalDemo(null);
                      setNotice('Verified modal variant styling against active EKASA tokens.');
                      setTimeout(() => setNotice(null), 2500);
                    }}
                  >
                    {activeModalDemo === 'form' ? 'Save Changes' : 'Confirm & Publish'}
                  </EkButton>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
