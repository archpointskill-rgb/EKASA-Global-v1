import { useState } from 'react';
import {
  Lock,
  Clock,
  LogOut,
  UserCheck,
  Building2,
  ShieldCheck,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import type { StaffRole, TeamMember } from '../types/ekasa';
import { EkasaMainLogo, PoweredByApw } from './BrandMarks';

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
  incomingUserInviteId,
  onSignIn,
  onSignOut,
  onRecheckStatus,
}: AuthGateProps) {
  const [portalChoice, setPortalChoice] = useState<'client' | 'staff'>(
    incomingUserInviteId ? 'staff' : 'staff'
  );
  const [requestedStaffRole, setRequestedStaffRole] = useState<
    Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>
  >('counsellor');
  const [rechecking, setRechecking] = useState(false);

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
        <div className="w-full max-w-md ek-card-highlight p-8 text-center">
          <div className="w-8 h-8 border-2 border-[var(--ek-primary)] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-sm text-[var(--ek-muted)]">
            Verifying EKASA Global credentials and role permissions...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="ekasa-app-surface min-h-screen flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 ek-card-highlight overflow-hidden">
          {/* Left Institutional Portal Identity Column */}
          <div className="lg:col-span-5 bg-[#1E3A5F] text-white p-7 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="space-y-2">
                <EkasaMainLogo size="lg" tone="dark-bg" showTagline={true} />
                <p className="text-xs font-medium tracking-wide text-teal-200">
                  Client Lifecycle &amp; Report Delivery Platform
                </p>
              </div>

              <p className="text-sm text-slate-200 leading-relaxed">
                One streamlined workspace from lead capture and onboarding to multi-modal report
                generation, counselling, and client nurture.
              </p>

              <div className="space-y-3 pt-2 border-t border-white/15 text-xs text-slate-200">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Super Admin Exclusive RBAC</div>
                    <div className="text-slate-300 mt-0.5">
                      Roles, seats, and granular feature permissions are strictly assigned by the Super Admin.
                    </div>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-semibold text-white">Client &amp; Staff Isolation</div>
                    <div className="text-slate-300 mt-0.5">
                      Client submissions remain isolated from internal pipelines, dossiers, and governance panels.
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-white/15 space-y-2.5">
              <PoweredByApw variant="dark" />
              <div className="text-[11px] text-slate-300">
                Verified Google Sign-In · Immutable Audit Trail · Print-Ready A4 Reports
              </div>
            </div>
          </div>

          {/* Right Gateway Form Column */}
          <div className="lg:col-span-7 bg-white p-7 sm:p-8 flex flex-col justify-center space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-[#1F1F1F] tracking-tight">
                {incomingUserInviteId ? 'Activate Your EKASA Account' : 'Sign in to EKASA Portal'}
              </h1>
              <p className="text-sm text-[#5F6368] mt-1">
                {incomingUserInviteId
                  ? 'A Super Admin has pre-authorized your role and workspace permissions.'
                  : 'Select your portal below and continue with your verified Google account.'}
              </p>
            </div>

            {incomingUserInviteId ? (
              <div className="p-4 rounded-lg bg-[#F0FDFA] border border-teal-200 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0F766E]">
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>Pre-Authorized Invitation Detected</span>
                </div>
                <p className="text-xs text-[#444746] leading-relaxed">
                  Invitation code <span className="font-mono font-semibold text-[#1F1F1F]">{incomingUserInviteId}</span>{' '}
                  is ready to claim. Sign in using the exact Google email address provided to your Super Admin to activate your assigned role and permissions automatically.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-2 p-1 bg-[#F1F5F9] rounded-md">
                  <button
                    type="button"
                    onClick={() => setPortalChoice('staff')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded transition-colors ${
                      portalChoice === 'staff'
                        ? 'bg-white text-[#1F1F1F] shadow-sm'
                        : 'text-[#5F6368] hover:text-[#1F1F1F]'
                    }`}
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>Company &amp; Admin Portal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPortalChoice('client')}
                    className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded transition-colors ${
                      portalChoice === 'client'
                        ? 'bg-white text-[#1F1F1F] shadow-sm'
                        : 'text-[#5F6368] hover:text-[#1F1F1F]'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    <span>Client Intake Portal</span>
                  </button>
                </div>

                {portalChoice === 'client' ? (
                  <div className="space-y-2 text-sm text-[#444746] leading-relaxed">
                    <p>
                      Sign in with your Google account to register your EKASA Global profile, submit
                      birth details, and upload portrait, palm, handwriting, and voice samples in one secure flow.
                    </p>
                    <p className="text-xs text-[#5F6368]">
                      Arch Point Wellness verifies your submission and sends your personalized EKASA report directly.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <p className="text-sm text-[#444746] leading-relaxed">
                      Workspace for Super Admin, Admin, Onboarding Employees, IT Assessment Processors, and Counsellors.
                      If the Super Admin already generated your account, your assigned role activates automatically upon sign-in.
                    </p>

                    <div>
                      <label className="block text-xs font-medium text-[#444746] mb-1">
                        Requested Department Seat (only if not pre-generated by Super Admin)
                      </label>
                      <select
                        value={requestedStaffRole}
                        onChange={(e) =>
                          setRequestedStaffRole(
                            e.target.value as Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>
                          )
                        }
                        className="w-full px-3 py-2 text-sm text-[#1F1F1F] border border-slate-300 rounded-md bg-white"
                      >
                        <option value="employee">Employee · Client Onboarding &amp; Payment Verification</option>
                        <option value="it_processor">IT Processor · Multi-Modal Analysis &amp; Report Build</option>
                        <option value="counsellor">Counsellor · Google Meet Sessions &amp; Report Delivery</option>
                      </select>
                      <p className="mt-1.5 text-[11px] text-[#5F6368]">
                        Self-registered staff seats start in <strong>Pending</strong> status until approved by the Super Admin.
                      </p>
                    </div>
                  </div>
                )}
              </>
            )}

            {errorMessage && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
                {errorMessage}
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                onSignIn(incomingUserInviteId ? 'staff' : portalChoice, requestedStaffRole)
              }
              className="w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-[#1F1F1F] bg-white border border-[#DADCE0] rounded-md hover:bg-slate-50 transition-colors shadow-xs"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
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
              <span>
                {incomingUserInviteId
                  ? 'Sign in with Google to Activate Account'
                  : portalChoice === 'client'
                    ? 'Continue as Client with Google'
                    : 'Sign in to Company & Admin Portal with Google'}
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (member && member.status !== 'active') {
    return (
      <div className="ekasa-app-surface min-h-screen flex items-center justify-center p-6">
        <div className="w-full max-w-lg ek-card-highlight p-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-[#1F1F1F]">
                {member.status === 'suspended'
                  ? 'Team Access Suspended'
                  : 'Super Admin Approval Pending'}
              </h1>
              <p className="text-xs text-[#5F6368] font-mono mt-0.5">
                {member.email} · Seat: {member.role.replace('_', ' ')}
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm text-[#444746] leading-relaxed">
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
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${rechecking ? 'animate-spin' : ''}`} />
                <span>{rechecking ? 'Checking...' : 'Check Approval Status'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#1F1F1F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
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
