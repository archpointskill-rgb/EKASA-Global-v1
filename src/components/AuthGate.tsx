import { useEffect, useState } from 'react';
import { Clock, LogOut, RefreshCw } from 'lucide-react';
import type { StaffRole, TeamMember } from '../types/ekasa';
import { EkasaMainLogo } from './BrandMarks';
import { loadEkasaTokens, type EkasaThemeTokens } from '../design-system/themeStore';

interface AuthGateProps {
  loading: boolean;
  isAuthenticated: boolean;
  member: TeamMember | null;
  errorMessage: string | null;
  incomingUserInviteId?: string | null;
  onSignIn: (
    portalChoice: 'client' | 'staff',
    requestedStaffRole?: Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>
  ) => void;
  onSignOut: () => void;
  onRecheckStatus?: () => Promise<void> | void;
}

export function AuthGate({
  loading,
  isAuthenticated,
  member,
  errorMessage,
  onSignIn,
  onSignOut,
  onRecheckStatus,
}: AuthGateProps) {
  const [rechecking, setRechecking] = useState(false);
  const [isDarkScheme, setIsDarkScheme] = useState(
    () => loadEkasaTokens().colorScheme === 'dark'
  );

  useEffect(() => {
    const onThemeChange = (ev: Event) => {
      const detail = (ev as CustomEvent<EkasaThemeTokens>).detail;
      if (detail) {
        setIsDarkScheme(detail.colorScheme === 'dark');
      }
    };
    window.addEventListener('ekasa-theme-change', onThemeChange);
    return () => window.removeEventListener('ekasa-theme-change', onThemeChange);
  }, []);

  const handleRecheck = async () => {
    if (!onRecheckStatus) return;
    setRechecking(true);
    try {
      await onRecheckStatus();
    } finally {
      setRechecking(false);
    }
  };

  if (loading) {
    return (
      <div className="ekasa-app-surface min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md ek-card-highlight rounded-2xl p-8 text-center">
          <div className="w-8 h-8 border-2 border-[var(--ek-primary)] border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="ekasa-app-surface min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-md ek-card-highlight rounded-2xl px-8 py-12 flex flex-col items-center text-center">
          <EkasaMainLogo
            size="hero"
            tone={isDarkScheme ? 'dark-bg' : 'light-bg'}
            showTagline={false}
            className="items-center"
          />

          <h1 className="mt-4 text-xl font-semibold tracking-tight text-[var(--ek-charcoal)]">
            EKASA Global Platform
          </h1>

          {errorMessage && (
            <div className="mt-6 w-full p-3 rounded-lg bg-[var(--ek-error-bg)] border border-[var(--ek-error)]/25 text-xs text-[var(--ek-error)] text-left">
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            onClick={() => onSignIn('staff', 'counsellor')}
            className="mt-8 w-full flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-[var(--ek-charcoal)] bg-[var(--ek-glass-bg-strong)] border border-[var(--ek-glass-border-strong)] rounded-xl hover:bg-[var(--ek-cream)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ek-primary)] transition-colors whitespace-nowrap"
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="shrink-0">
              <path
                fill="#4285F4"
                d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"
              />
              <path
                fill="#34A853"
                d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
              />
              <path
                fill="#FBBC05"
                d="M3.964 10.707a5.41 5.41 0 0 1 0-3.414V4.961H.957a8.996 8.996 0 0 0 0 8.078l3.007-2.332z"
              />
              <path
                fill="#EA4335"
                d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 7.293C4.672 5.163 6.656 3.58 9 3.58z"
              />
            </svg>
            <span>Sign in with Google</span>
          </button>
        </div>
      </div>
    );
  }

  if (member && member.status !== 'active') {
    return (
      <div className="ekasa-app-surface min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-lg ek-card-highlight rounded-2xl p-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--ek-warning-bg)] border border-[var(--ek-border-strong)] text-[var(--ek-warning)] flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[var(--ek-charcoal)]">
                {member.status === 'suspended'
                  ? 'Team Access Suspended'
                  : 'Super Admin Approval Pending'}
              </h1>
              <p className="text-xs text-[var(--ek-muted)] font-mono mt-0.5">
                {member.email} · Seat: {member.role.replace('_', ' ')}
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm text-[var(--ek-ink-secondary)] leading-relaxed">
            {member.status === 'suspended'
              ? 'Your Arch Point Wellness account is currently suspended. Only the Super Admin can reactivate your seat or modify permissions.'
              : 'Your verified Google account is registered in the Arch Point Wellness directory. Only the Super Admin can decide your role, allocate feature permissions, and activate your seat.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            {onRecheckStatus && (
              <button
                type="button"
                disabled={rechecking}
                onClick={() => void handleRecheck()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--ek-primary-ink)] bg-[var(--ek-primary)] rounded-md hover:bg-[var(--ek-primary-dark)] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${rechecking ? 'animate-spin' : ''}`} />
                <span>{rechecking ? 'Checking...' : 'Check Approval Status'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[var(--ek-charcoal)] bg-[var(--ek-glass-bg-strong)] border border-[var(--ek-glass-border-strong)] rounded-md hover:bg-[var(--ek-cream)] transition-colors whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
