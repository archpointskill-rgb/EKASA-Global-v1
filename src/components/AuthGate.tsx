import { Lock, LogIn, ShieldCheck, Clock, LogOut } from 'lucide-react';
import type { TeamMember } from '../types/ekasa';

interface AuthGateProps {
  loading: boolean;
  isAuthenticated: boolean;
  member: TeamMember | null;
  errorMessage: string | null;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function AuthGate({
  loading,
  isAuthenticated,
  member,
  errorMessage,
  onSignIn,
  onSignOut,
}: AuthGateProps) {
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8 text-center">
          <div className="w-8 h-8 border-2 border-[#1E3A5F] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-sm text-slate-600">
            Verifying practitioner credentials...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg p-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                EKASA Global
              </h1>
              <p className="text-xs text-slate-500">
                Multi-Modal Personality &amp; Advisory Practice Platform
              </p>
            </div>
          </div>

          <div className="mt-6 pt-6 border-t border-slate-200 space-y-3 text-sm text-slate-600">
            <p>
              Sign in with your verified Google practitioner account to access
              client dossiers, verify the five diagnostic modules, and compile
              audit-locked A4 advisory reports.
            </p>
            <div className="text-xs text-slate-500 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>
                Role-based team governance · Deterministic core calculation ·
                Immutable audit trail
              </span>
            </div>
          </div>

          {errorMessage && (
            <div className="mt-4 p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors whitespace-nowrap"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign in with Google</span>
          </button>
        </div>
      </div>
    );
  }

  if (member && member.status !== 'active') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-lg bg-white border border-slate-200 rounded-lg p-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                {member.status === 'suspended'
                  ? 'Practitioner Access Suspended'
                  : 'Team Activation Pending'}
              </h1>
              <p className="text-xs text-slate-500">
                {member.email} · Role: {member.role}
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm text-slate-600 leading-relaxed">
            {member.status === 'suspended'
              ? 'Your practitioner profile is currently suspended. Contact your Practice Administrator to restore access.'
              : 'Your verified Google account has been registered in the EKASA Global directory. For client data protection, a Practice Administrator must activate your seat in Team & Governance before client records become accessible.'}
          </p>

          <button
            type="button"
            onClick={onSignOut}
            className="mt-6 flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    );
  }

  return null;
}
