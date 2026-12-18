import { useState } from 'react';
import { Lock, ShieldCheck, Clock, LogOut, UserCheck, Building2 } from 'lucide-react';
import type { StaffRole, TeamMember } from '../types/ekasa';

interface AuthGateProps {
  loading: boolean;
  isAuthenticated: boolean;
  member: TeamMember | null;
  errorMessage: string | null;
  onSignIn: (
    portalChoice: 'client' | 'staff',
    requestedStaffRole?: Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>
  ) => void;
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
  const [portalChoice, setPortalChoice] = useState<'client' | 'staff'>('client');
  const [requestedStaffRole, setRequestedStaffRole] = useState<
    Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>
  >('counsellor');

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-8 text-center">
          <div className="w-8 h-8 border-2 border-[#1E3A5F] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="mt-4 text-sm text-slate-600">
            Verifying EKASA Global credentials...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="w-full max-w-xl bg-white border border-slate-200 rounded-lg p-8 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#1E3A5F] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#1E3A5F]">
                Arch Point Wellness Pvt. Ltd.
              </div>
              <h1 className="text-xl font-semibold text-slate-900">
                EKASA Global Practice &amp; Client Portal
              </h1>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setPortalChoice('client')}
              className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded transition-colors ${
                portalChoice === 'client'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>Client Onboarding Portal</span>
            </button>
            <button
              type="button"
              onClick={() => setPortalChoice('staff')}
              className={`flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold rounded transition-colors ${
                portalChoice === 'staff'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Company &amp; Team Portal</span>
            </button>
          </div>

          {portalChoice === 'client' ? (
            <div className="space-y-2 text-sm text-slate-600 leading-relaxed">
              <p>
                Sign in with your Google account to register your EKASA Global profile, enter your
                birth details, and upload all required inputs (portrait photo, palms, handwriting,
                and voice sample) in one step.
              </p>
              <p className="text-xs text-slate-500">
                Once submitted, our Arch Point Wellness team verifies your onboarding and sends your
                confirmation and personalized EKASA Global report directly to your email.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                Authorized company workspace for Onboarding Employees, IT Assessment Processors,
                Counsellors, Administrators, and Super Admins. Google Sign-In also enables Google Meet
                scheduling and direct Gmail report delivery.
              </p>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Department Seat (for new team registrations)
                </label>
                <select
                  value={requestedStaffRole}
                  onChange={(e) =>
                    setRequestedStaffRole(
                      e.target.value as Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>
                    )
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="employee">Employee · Client Onboarding &amp; Payment Verification</option>
                  <option value="it_processor">IT Person · Multi-Modal Processing &amp; Report Generation</option>
                  <option value="counsellor">Counsellor · Google Meet Counselling &amp; Client Delivery</option>
                </select>
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            onClick={() => onSignIn(portalChoice, requestedStaffRole)}
            className="w-full flex items-center justify-center gap-3 px-4 py-2.5 text-sm font-medium text-[#1F1F1F] bg-white border border-[#DADCE0] rounded-md hover:bg-slate-50 transition-colors"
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
              {portalChoice === 'client'
                ? 'Continue as Client with Google'
                : 'Sign in to Company Workspace with Google'}
            </span>
          </button>

          <div className="pt-4 border-t border-slate-200 text-xs text-slate-500 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>
              Role-segregated Firebase database · Client data locked strictly to verified staff
            </span>
          </div>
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
                  ? 'Team Access Suspended'
                  : 'Team Seat Approval Pending'}
              </h1>
              <p className="text-xs text-slate-500">
                {member.email} · Requested role: {member.role.replace('_', ' ')}
              </p>
            </div>
          </div>

          <p className="mt-5 text-sm text-slate-600 leading-relaxed">
            {member.status === 'suspended'
              ? 'Your Arch Point Wellness account is currently suspended. Contact a Super Admin or Practice Administrator to restore access.'
              : 'Your verified Google account is registered in the Arch Point Wellness directory. An Administrator or Super Admin must activate your staff seat before client records become accessible.'}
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
