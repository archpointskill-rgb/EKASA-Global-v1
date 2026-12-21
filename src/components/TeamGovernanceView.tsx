import { useEffect, useMemo, useState } from 'react';
import {
  Shield,
  History,
  Link2,
  Copy,
  Check,
  FileText,
  SlidersHorizontal,
  Save,
  CheckCircle2,
  UserPlus,
  Users,
  Search,
  Trash2,
  Ban,
  Lock,
  KeyRound,
  RefreshCw,
} from 'lucide-react';
import {
  ALL_FEATURE_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  FEATURE_PERMISSION_CATALOG,
  getEffectivePermissions,
  type AdminAuditLogEntry,
  type AuditLogEntry,
  type ClientAssessment,
  type FeaturePermission,
  type MemberStatus,
  type TeamMember,
  type TeamMemberCV,
  type TeamRole,
  type UserInvitation,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';

const SUITE_PORTAL_STORAGE_KEY = 'ekasa_parent_portal_url';

type AdminTab = 'directory' | 'generator' | 'permissions' | 'audit';

const ROLE_LABELS: Record<TeamRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  employee: 'Employee (Onboarding)',
  it_processor: 'IT Processor',
  counsellor: 'Counsellor',
  client: 'Client',
};

function isSafeHttpUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
}

function isValidEmail(raw: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw.trim());
}

function formatTimestamp(ts: unknown): string {
  if (!ts) return 'Just now';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? ts : d.toLocaleString();
  }
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    return (ts as { toDate: () => Date }).toDate().toLocaleString();
  }
  return 'Recorded';
}

interface TeamGovernanceViewProps {
  currentUser: TeamMember;
  activeAssessment: ClientAssessment | null;
  onMemberUpdated?: () => Promise<void>;
}

export function TeamGovernanceView({
  currentUser,
  activeAssessment,
  onMemberUpdated,
}: TeamGovernanceViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('directory');
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invitations, setInvitations] = useState<UserInvitation[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminAuditLogEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [loadingInvites, setLoadingInvites] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [inspectedCv, setInspectedCv] = useState<{ member: TeamMember; cv: TeamMemberCV | null } | null>(null);

  // Directory filtering & inline delete confirmation
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | TeamRole | 'pending'>('all');
  const [confirmDeleteUid, setConfirmDeleteUid] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  // Permissions editor state
  const [selectedPermissionUid, setSelectedPermissionUid] = useState<string | null>(null);
  const [draftPermissions, setDraftPermissions] = useState<FeaturePermission[]>([]);
  const [savingPermissions, setSavingPermissions] = useState(false);
  const [permissionFeedback, setPermissionFeedback] = useState<string | null>(null);

  // New User Generator form state (Super Admin Only)
  const [genName, setGenName] = useState('');
  const [genEmail, setGenEmail] = useState('');
  const [genRole, setGenRole] = useState<TeamRole>('employee');
  const [genInitialStatus, setGenInitialStatus] = useState<'active' | 'pending'>('active');
  const [genDesignation, setGenDesignation] = useState('');
  const [genSpecialty, setGenSpecialty] = useState('');
  const [genPhone, setGenPhone] = useState('');
  const [genPermissions, setGenPermissions] = useState<FeaturePermission[]>([
    ...DEFAULT_ROLE_PERMISSIONS.employee,
  ]);
  const [creatingUser, setCreatingUser] = useState(false);
  const [lastCreatedInvite, setLastCreatedInvite] = useState<UserInvitation | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Suite link & general errors
  const [error, setError] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [parentPortalUrl, setParentPortalUrl] = useState<string>(() => {
    try {
      return localStorage.getItem(SUITE_PORTAL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [portalSaved, setPortalSaved] = useState(false);
  const [copiedHandoff, setCopiedHandoff] = useState(false);

  const isSuperAdmin = currentUser.role === 'super_admin';
  const isAdmin =
    currentUser.role === 'admin' ||
    isSuperAdmin ||
    getEffectivePermissions(currentUser).has('team_admin_panel');

  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  const loadAllAdminData = async () => {
    if (!isAdmin) return;
    setLoadingMembers(true);
    setLoadingInvites(true);
    setError(null);
    try {
      const [memberList, inviteList, govLogs] = await Promise.all([
        AssessmentRepository.listTeamMembers(),
        isSuperAdmin ? AssessmentRepository.listUserInvitations().catch(() => []) : Promise.resolve([]),
        AssessmentRepository.listAdminAuditLogs().catch(() => []),
      ]);
      setMembers(memberList);
      setInvitations(inviteList);
      setAdminLogs(govLogs);
      setSelectedPermissionUid((prev) => {
        if (prev && memberList.some((m) => m.uid === prev)) return prev;
        const firstEditable = memberList.find((m) => m.role !== 'super_admin') || memberList[0];
        if (firstEditable) {
          setDraftPermissions(Array.from(getEffectivePermissions(firstEditable)));
          return firstEditable.uid;
        }
        return null;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Admin Portal directory.');
    } finally {
      setLoadingMembers(false);
      setLoadingInvites(false);
    }
  };

  useEffect(() => {
    void loadAllAdminData();
  }, [isAdmin, isSuperAdmin]);

  useEffect(() => {
    if (!activeAssessment) {
      setAuditLogs([]);
      return;
    }
    setLoadingLogs(true);
    AssessmentRepository.listAuditLogs(activeAssessment.id)
      .then(setAuditLogs)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load dossier audit trail.'))
      .finally(() => setLoadingLogs(false));
  }, [activeAssessment?.id]);

  const stats = useMemo(() => {
    const activeStaff = members.filter((m) => m.status === 'active' && m.role !== 'client').length;
    const pendingSeats = members.filter((m) => m.status === 'pending').length;
    const suspendedSeats = members.filter((m) => m.status === 'suspended').length;
    const pendingInvites = invitations.filter((i) => i.status === 'pending_claim').length;
    return {
      total: members.length,
      activeStaff,
      pendingSeats,
      suspendedSeats,
      pendingInvites,
    };
  }, [members, invitations]);

  const filteredMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return members.filter((m) => {
      if (roleFilter === 'pending' && m.status !== 'pending') return false;
      if (roleFilter !== 'all' && roleFilter !== 'pending' && m.role !== roleFilter) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.designation || '').toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q)
      );
    });
  }, [members, searchQuery, roleFilter]);

  const handleSelectPermissionProfile = (member: TeamMember, switchToTab = false) => {
    setSelectedPermissionUid(member.uid);
    setDraftPermissions(Array.from(getEffectivePermissions(member)));
    setPermissionFeedback(null);
    setError(null);
    if (switchToTab) {
      setActiveTab('permissions');
    }
  };

  const handleTogglePermission = (perm: FeaturePermission) => {
    setPermissionFeedback(null);
    setDraftPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleSavePermissions = async () => {
    const target = members.find((m) => m.uid === selectedPermissionUid);
    if (!target || !isSuperAdmin || target.role === 'super_admin') return;
    setError(null);
    setPermissionFeedback(null);
    setSavingPermissions(true);
    try {
      await AssessmentRepository.updateMemberPermissions(target.uid, draftPermissions, currentUser);
      await loadAllAdminData();
      if (onMemberUpdated) await onMemberUpdated();
      setPermissionFeedback(
        `Saved ${draftPermissions.length} feature permission(s) for ${target.displayName} (${target.email}).`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile permissions.');
    } finally {
      setSavingPermissions(false);
    }
  };

  const handleUpdateMember = async (
    targetUid: string,
    role: TeamRole,
    status: MemberStatus
  ) => {
    setError(null);
    setStatusBanner(null);
    if (!isSuperAdmin) {
      setError('Strict Governance Lock: Only the Super Admin can decide roles, status, or permissions.');
      return;
    }
    setBusyUid(targetUid);
    try {
      await AssessmentRepository.updateTeamMemberRoleAndStatus(targetUid, role, status, currentUser);
      await loadAllAdminData();
      const target = members.find((m) => m.uid === targetUid);
      if (selectedPermissionUid === targetUid) {
        const refreshedPerms =
          role === 'super_admin' ? ALL_FEATURE_PERMISSIONS : DEFAULT_ROLE_PERMISSIONS[role];
        setDraftPermissions([...refreshedPerms]);
      }
      setStatusBanner(
        `Updated ${target?.displayName || 'user'} to ${ROLE_LABELS[role]} (${status}).`
      );
      if (onMemberUpdated) await onMemberUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update role or seat status.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteMember = async (targetUid: string) => {
    if (!isSuperAdmin) return;
    setError(null);
    setStatusBanner(null);
    setBusyUid(targetUid);
    try {
      await AssessmentRepository.deleteTeamMember(targetUid, currentUser);
      setConfirmDeleteUid(null);
      await loadAllAdminData();
      setStatusBanner('User seat permanently removed and recorded in the governance audit log.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove user seat.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleGeneratorRoleChange = (nextRole: TeamRole) => {
    setGenRole(nextRole);
    setGenPermissions([...DEFAULT_ROLE_PERMISSIONS[nextRole]]);
  };

  const handleToggleGenPerm = (perm: FeaturePermission) => {
    setGenPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const handleGenerateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    setError(null);
    setStatusBanner(null);

    const name = genName.trim();
    const email = genEmail.trim();
    if (!name) {
      setError('Enter the full name for the new user.');
      return;
    }
    if (!isValidEmail(email)) {
      setError('Enter a valid Google email address (e.g., name@company.com).');
      return;
    }

    const emailLower = email.toLowerCase();
    const existingAccount = members.find((m) => m.email.toLowerCase() === emailLower);
    if (existingAccount) {
      setError(
        `${email} already exists in the Directory (${ROLE_LABELS[existingAccount.role]}). Edit their role directly from Directory & Access.`
      );
      return;
    }

    setCreatingUser(true);
    try {
      const created = await AssessmentRepository.createUserInvitation(
        {
          displayName: name,
          email,
          role: genRole,
          initialStatus: genInitialStatus,
          featurePermissions: genRole === 'super_admin' ? [...ALL_FEATURE_PERMISSIONS] : genPermissions,
          designation: genDesignation.trim() || undefined,
          specialty: genSpecialty.trim() || undefined,
          phone: genPhone.trim() || undefined,
        },
        currentUser
      );
      setLastCreatedInvite(created);
      setGenName('');
      setGenEmail('');
      setGenDesignation('');
      setGenSpecialty('');
      setGenPhone('');
      setStatusBanner(
        `Generated ${ROLE_LABELS[created.role]} account invitation for ${created.displayName} (${created.email}). Share the activation link below.`
      );
      await loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate new user invitation.');
    } finally {
      setCreatingUser(false);
    }
  };

  const getActivationLink = (inviteId: string) =>
    `${currentOrigin}/?userInvite=${encodeURIComponent(inviteId)}`;

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2200);
    } catch {
      setError('Clipboard access blocked. Copy the link manually from the field.');
    }
  };

  const handleRevokeInvite = async (inviteId: string) => {
    if (!isSuperAdmin) return;
    setError(null);
    try {
      await AssessmentRepository.revokeUserInvitation(inviteId, currentUser);
      await loadAllAdminData();
      setStatusBanner('User invitation revoked.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke invitation.');
    }
  };

  const handleDeleteInvite = async (inviteId: string) => {
    if (!isSuperAdmin) return;
    setError(null);
    try {
      await AssessmentRepository.deleteUserInvitation(inviteId, currentUser);
      if (lastCreatedInvite?.inviteId === inviteId) {
        setLastCreatedInvite(null);
      }
      await loadAllAdminData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete invitation record.');
    }
  };

  const handleInspectMemberCv = async (member: TeamMember) => {
    setError(null);
    try {
      const cv = await AssessmentRepository.getMemberCV(member.uid);
      setInspectedCv({ member, cv });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to inspect CV.');
    }
  };

  const handleSavePortalUrl = () => {
    setError(null);
    const trimmed = parentPortalUrl.trim();
    if (trimmed && !isSafeHttpUrl(trimmed)) {
      setError('Enter a valid https:// URL for your parent EKASA Suite app.');
      return;
    }
    try {
      if (trimmed) {
        localStorage.setItem(SUITE_PORTAL_STORAGE_KEY, trimmed);
      } else {
        localStorage.removeItem(SUITE_PORTAL_STORAGE_KEY);
      }
      setPortalSaved(true);
      setTimeout(() => setPortalSaved(false), 2000);
    } catch {
      setError('Unable to save portal URL in browser storage.');
    }
  };

  const handoffTemplateUrl = `${currentOrigin}/?view=batch_intake&sourcePlan=ekasa_suite&clientName=Client+Name&birthDate=2006-03-01&birthTime=12:52&birthPlace=Jaipur%2C+India`;

  const handleCopyHandoffUrl = async () => {
    await navigator.clipboard.writeText(handoffTemplateUrl);
    setCopiedHandoff(true);
    setTimeout(() => setCopiedHandoff(false), 2200);
  };

  if (!isAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-[#444746]">
        Only Super Admins and authorized Administrators can access the Admin Portal. Signed in as{' '}
        <strong className="text-[#1F1F1F]">{currentUser.displayName}</strong> ({currentUser.email}).
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#1F1F1F] tracking-tight">
            {isSuperAdmin ? 'Super Admin & User Access Portal' : 'Admin Portal (View-Only Governance)'}
          </h1>
          <p className="text-sm text-[#5F6368] mt-1">
            Centralized user generation, strict Super-Admin-only role &amp; permission control, and immutable audit logs.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadAllAdminData()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F1F1F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh Directory</span>
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('generator')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Generate New User</span>
            </button>
          )}
        </div>
      </div>

      {/* Super-Admin Exclusive Security Notice for Regular Admins */}
      {!isSuperAdmin && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-2.5 text-xs text-amber-900">
          <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <strong>Super Admin Exclusive Control:</strong> You are viewing the Admin Portal in read-only governance mode.
            Generating new users, assigning roles, activating/suspending seats, and allocating feature permissions are strictly locked to the <strong>Super Admin</strong> both in the interface and database security rules.
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] font-medium text-[#5F6368] uppercase tracking-wider">Total Accounts</div>
          <div className="text-2xl font-bold text-[#1F1F1F] mt-1 tabular-nums">{stats.total}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] font-medium text-[#5F6368] uppercase tracking-wider">Active Staff</div>
          <div className="text-2xl font-bold text-[#0F766E] mt-1 tabular-nums">{stats.activeStaff}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] font-medium text-[#5F6368] uppercase tracking-wider">Pending Approval</div>
          <div className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{stats.pendingSeats}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] font-medium text-[#5F6368] uppercase tracking-wider">Generated Invites</div>
          <div className="text-2xl font-bold text-[#1E3A5F] mt-1 tabular-nums">{stats.pendingInvites}</div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-[11px] font-medium text-[#5F6368] uppercase tracking-wider">Suspended</div>
          <div className="text-2xl font-bold text-red-700 mt-1 tabular-nums">{stats.suspendedSeats}</div>
        </div>
      </div>

      {/* Portal Sub-Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200">
        {[
          { id: 'directory' as AdminTab, label: 'Directory & Access', icon: Users },
          { id: 'generator' as AdminTab, label: 'New User Generator', icon: UserPlus },
          { id: 'permissions' as AdminTab, label: 'Role & Permission Matrix', icon: SlidersHorizontal },
          { id: 'audit' as AdminTab, label: 'Governance Audit & Suite', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                active
                  ? 'border-[#1E3A5F] text-[#1E3A5F]'
                  : 'border-transparent text-[#5F6368] hover:text-[#1F1F1F]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.id === 'directory' && stats.pendingSeats > 0 && (
                <span className="font-mono text-[11px] text-amber-700">({stats.pendingSeats})</span>
              )}
              {tab.id === 'generator' && stats.pendingInvites > 0 && (
                <span className="font-mono text-[11px] text-[#0F766E]">({stats.pendingInvites})</span>
              )}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
          {error}
        </div>
      )}
      {statusBanner && (
        <div className="p-3 bg-teal-50 border border-teal-200 rounded-md text-xs text-[#0F766E] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusBanner}</span>
        </div>
      )}

      {/* TAB 1: DIRECTORY & ACCESS */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="p-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-[#5F6368] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by name, email, role, or title..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-[#1F1F1F]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'pending', label: `Pending (${stats.pendingSeats})` },
                    { key: 'super_admin', label: 'Super Admin' },
                    { key: 'admin', label: 'Admin' },
                    { key: 'employee', label: 'Employee' },
                    { key: 'it_processor', label: 'IT' },
                    { key: 'counsellor', label: 'Counsellor' },
                    { key: 'client', label: 'Client' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setRoleFilter(f.key)}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      roleFilter === f.key
                        ? 'bg-[#1E3A5F] text-white'
                        : 'bg-slate-100 text-[#444746] hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loadingMembers ? (
              <div className="p-6 text-xs text-[#5F6368]">Loading directory from Firebase...</div>
            ) : filteredMembers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#5F6368]">
                No accounts match your current search or filter.
              </div>
            ) : (
              <div className="max-h-[460px] overflow-y-auto overflow-x-auto ek-scroll">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#E2E8F0]">
                    <tr className="text-xs font-semibold text-[#5F6368]">
                      <th className="py-2.5 px-4">Member</th>
                      <th className="py-2.5 px-4">Google Email</th>
                      <th className="py-2.5 px-4">Role Assignment</th>
                      <th className="py-2.5 px-4">Status</th>
                      <th className="py-2.5 px-4">Permissions</th>
                      <th className="py-2.5 px-4">CV</th>
                      <th className="py-2.5 px-4 text-right">Super Admin Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {filteredMembers.map((m) => {
                      const isSelf = m.uid === currentUser.uid;
                      const disableRoleDropdown = !isSuperAdmin || isSelf;
                      const effectiveCount = getEffectivePermissions(m).size;
                      const isBusy = busyUid === m.uid;

                      return (
                        <tr key={m.uid} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-4">
                            <div className="font-medium text-[#1F1F1F]">
                              {m.displayName}
                              {isSelf && (
                                <span className="ml-1.5 text-[11px] font-normal text-[#5F6368]">(You)</span>
                              )}
                            </div>
                            {(m.designation || m.specialty) && (
                              <div className="text-[11px] text-[#5F6368] truncate max-w-[200px]">
                                {m.designation || m.specialty}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-xs text-[#444746] font-mono">{m.email}</td>
                          <td className="py-2.5 px-4">
                            <select
                              disabled={disableRoleDropdown || isBusy}
                              value={m.role}
                              onChange={(e) =>
                                void handleUpdateMember(m.uid, e.target.value as TeamRole, m.status)
                              }
                              className="px-2 py-1 text-xs text-[#1F1F1F] border border-slate-300 rounded bg-white disabled:opacity-60 disabled:bg-slate-50"
                            >
                              <option value="employee">Employee (Onboarding &amp; Payment)</option>
                              <option value="it_processor">IT Processor (Analysis &amp; Reports)</option>
                              <option value="counsellor">Counsellor (Meet &amp; Delivery)</option>
                              <option value="client">Client (Intake Only)</option>
                              <option value="admin">Admin (View Governance)</option>
                              <option value="super_admin">Super Admin (Full Control)</option>
                            </select>
                          </td>
                          <td className="py-2.5 px-4 text-xs font-semibold">
                            <span
                              className={
                                m.status === 'active'
                                  ? 'text-emerald-700'
                                  : m.status === 'pending'
                                    ? 'text-amber-700'
                                    : 'text-red-700'
                              }
                            >
                              {m.status === 'active'
                                ? 'Active'
                                : m.status === 'pending'
                                  ? 'Pending'
                                  : 'Suspended'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-xs">
                            <button
                              type="button"
                              onClick={() => handleSelectPermissionProfile(m, true)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 bg-white text-[#1E3A5F] hover:bg-slate-50 text-xs font-medium whitespace-nowrap"
                            >
                              <SlidersHorizontal className="w-3 h-3" />
                              <span>
                                {m.role === 'super_admin'
                                  ? 'All Features'
                                  : `${effectiveCount}/${ALL_FEATURE_PERMISSIONS.length} Modules`}
                              </span>
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-xs">
                            <button
                              type="button"
                              onClick={() => void handleInspectMemberCv(m)}
                              className="inline-flex items-center gap-1 text-[#1E3A5F] hover:underline whitespace-nowrap"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>{m.cvFileName ? 'View CV' : 'Check CV'}</span>
                            </button>
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {isSuperAdmin && !isSelf ? (
                              <div className="inline-flex items-center gap-1.5">
                                {m.status !== 'active' ? (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleUpdateMember(m.uid, m.role, 'active')}
                                    className="px-2.5 py-1 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    Approve
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleUpdateMember(m.uid, m.role, 'suspended')}
                                    className="px-2.5 py-1 text-xs font-medium text-amber-800 bg-white border border-amber-300 rounded hover:bg-amber-50 disabled:opacity-50 whitespace-nowrap"
                                  >
                                    Suspend
                                  </button>
                                )}

                                {confirmDeleteUid === m.uid ? (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleDeleteMember(m.uid)}
                                      className="px-2 py-1 text-xs font-semibold text-white bg-red-700 rounded hover:bg-red-800 whitespace-nowrap"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteUid(null)}
                                      className="px-2 py-1 text-xs text-[#5F6368] hover:text-[#1F1F1F]"
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteUid(m.uid)}
                                    title="Remove user seat"
                                    className="p-1.5 text-slate-400 hover:text-red-700 rounded hover:bg-red-50 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[11px] text-[#5F6368]">
                                {isSelf ? 'Current Session' : 'Super Admin Only'}
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Inspected CV Drawer */}
          {inspectedCv && (
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#1F1F1F]">
                    CV Record — {inspectedCv.member.displayName} ({ROLE_LABELS[inspectedCv.member.role]})
                  </h3>
                  <p className="text-xs text-[#5F6368]">
                    {inspectedCv.member.qualifications || 'No qualifications recorded'} · Phone:{' '}
                    {inspectedCv.member.phone || 'Not listed'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setInspectedCv(null)}
                  className="text-xs text-[#5F6368] hover:text-[#1F1F1F]"
                >
                  Close
                </button>
              </div>
              {inspectedCv.cv ? (
                <pre className="text-xs font-mono text-[#444746] bg-slate-50 border border-slate-200 rounded p-3 whitespace-pre-wrap max-h-60 overflow-y-auto">
                  {inspectedCv.cv.summaryText}
                </pre>
              ) : (
                <p className="text-xs text-[#5F6368]">
                  This team member has not uploaded a CV record yet.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: NEW USER GENERATOR (SUPER ADMIN ONLY) */}
      {activeTab === 'generator' && (
        <div className="space-y-6">
          {!isSuperAdmin ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2">
              <Lock className="w-8 h-8 text-amber-700 mx-auto" />
              <h2 className="text-base font-semibold text-[#1F1F1F]">Super Admin Exclusive Tool</h2>
              <p className="text-xs text-[#5F6368] max-w-md mx-auto">
                Only the Super Admin can generate new user accounts, pre-assign roles, and allocate module permissions.
              </p>
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => void handleGenerateUser(e)}
                className="bg-white border border-slate-200 rounded-lg overflow-hidden"
              >
                <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-[#1E3A5F]" />
                    <h2 className="text-sm font-semibold text-[#1F1F1F]">
                      New User Account Generator (Super Admin Only)
                    </h2>
                  </div>
                  <span className="text-xs text-[#5F6368]">
                    Pre-provisions role &amp; permissions before first Google Sign-In
                  </span>
                </div>

                <div className="p-5 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#444746] mb-1">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={genName}
                        onChange={(e) => setGenName(e.target.value)}
                        placeholder="e.g., Dr. Ananya Sharma"
                        className="w-full px-3 py-2 text-sm text-[#1F1F1F] border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#444746] mb-1">
                        Google Account Email *
                      </label>
                      <input
                        type="email"
                        required
                        maxLength={180}
                        value={genEmail}
                        onChange={(e) => setGenEmail(e.target.value)}
                        placeholder="user@gmail.com"
                        className="w-full px-3 py-2 text-sm text-[#1F1F1F] font-mono border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#444746] mb-1">
                        Assigned Role *
                      </label>
                      <select
                        value={genRole}
                        onChange={(e) => handleGeneratorRoleChange(e.target.value as TeamRole)}
                        className="w-full px-3 py-2 text-sm text-[#1F1F1F] border border-slate-300 rounded-md bg-white"
                      >
                        <option value="employee">Employee · Client Onboarding &amp; Payment</option>
                        <option value="it_processor">IT Processor · Multi-Modal Analysis &amp; Reports</option>
                        <option value="counsellor">Counsellor · Sessions &amp; Client Delivery</option>
                        <option value="admin">Admin · Operations Oversight (Read-Only Governance)</option>
                        <option value="super_admin">Super Admin · Full Governance Authority</option>
                        <option value="client">Client · Isolated Intake Portal</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#444746] mb-1">
                        Activation Mode
                      </label>
                      <select
                        value={genInitialStatus}
                        onChange={(e) => setGenInitialStatus(e.target.value as 'active' | 'pending')}
                        className="w-full px-3 py-2 text-sm text-[#1F1F1F] border border-slate-300 rounded-md bg-white"
                      >
                        <option value="active">Activate Immediately on Google Sign-In</option>
                        <option value="pending">Hold in Pending Queue until Final Review</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#444746] mb-1">
                        Designation (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={genDesignation}
                        onChange={(e) => setGenDesignation(e.target.value)}
                        placeholder="e.g., Senior Career Counsellor"
                        className="w-full px-3 py-2 text-sm text-[#1F1F1F] border border-slate-300 rounded-md"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#444746] mb-1">
                        Phone / Specialty (Optional)
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          maxLength={30}
                          value={genPhone}
                          onChange={(e) => setGenPhone(e.target.value)}
                          placeholder="+91 98..."
                          className="w-full px-2.5 py-2 text-xs text-[#1F1F1F] border border-slate-300 rounded-md"
                        />
                        <input
                          type="text"
                          maxLength={120}
                          value={genSpecialty}
                          onChange={(e) => setGenSpecialty(e.target.value)}
                          placeholder="Specialty"
                          className="w-full px-2.5 py-2 text-xs text-[#1F1F1F] border border-slate-300 rounded-md"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Feature Permission Selection for New User */}
                  <div className="pt-4 border-t border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-[#1F1F1F]">
                          Pre-Assigned Module Permissions ({genRole === 'super_admin' ? ALL_FEATURE_PERMISSIONS.length : genPermissions.length}/{ALL_FEATURE_PERMISSIONS.length})
                        </div>
                        <div className="text-[11px] text-[#5F6368]">
                          Decide the exact software modules this user can access from their very first sign-in.
                        </div>
                      </div>
                      {genRole !== 'super_admin' && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setGenPermissions([...ALL_FEATURE_PERMISSIONS])}
                            className="px-2.5 py-1 text-xs font-medium text-[#444746] bg-white border border-slate-300 rounded hover:bg-slate-50"
                          >
                            Select All
                          </button>
                          <button
                            type="button"
                            onClick={() => setGenPermissions([...DEFAULT_ROLE_PERMISSIONS[genRole]])}
                            className="px-2.5 py-1 text-xs font-medium text-[#444746] bg-white border border-slate-300 rounded hover:bg-slate-50"
                          >
                            Role Defaults
                          </button>
                          <button
                            type="button"
                            onClick={() => setGenPermissions([])}
                            className="px-2.5 py-1 text-xs font-medium text-[#444746] bg-white border border-slate-300 rounded hover:bg-slate-50"
                          >
                            Clear
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {FEATURE_PERMISSION_CATALOG.map((feature) => {
                        const checked =
                          genRole === 'super_admin' || genPermissions.includes(feature.key);
                        return (
                          <label
                            key={feature.key}
                            className={`flex items-start gap-2.5 p-3 border rounded-md transition-colors ${
                              checked
                                ? 'border-[#1E3A5F] bg-slate-50/80'
                                : 'border-slate-200 bg-white'
                            } ${genRole === 'super_admin' ? 'opacity-80 cursor-default' : 'cursor-pointer hover:border-slate-400'}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={genRole === 'super_admin'}
                              onChange={() => handleToggleGenPerm(feature.key)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E3A5F]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-[#1F1F1F]">{feature.label}</div>
                              <div className="text-[11px] text-[#5F6368] mt-0.5 leading-snug">
                                {feature.description}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                    <button
                      type="submit"
                      disabled={creatingUser}
                      className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>
                        {creatingUser ? 'Generating User Seat...' : 'Generate User & Activation Link'}
                      </span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Newly Generated Activation Card */}
              {lastCreatedInvite && (
                <div className="bg-[#F0FDFA] border border-teal-300 rounded-lg p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#0F766E]">
                      <KeyRound className="w-4 h-4" />
                      <span>
                        Activation Link Ready for {lastCreatedInvite.displayName} ({ROLE_LABELS[lastCreatedInvite.role]})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setLastCreatedInvite(null)}
                      className="text-xs text-[#5F6368] hover:text-[#1F1F1F]"
                    >
                      Dismiss
                    </button>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={getActivationLink(lastCreatedInvite.inviteId)}
                      className="flex-1 px-3 py-2 text-xs font-mono text-[#1F1F1F] bg-white border border-teal-200 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          `link_${lastCreatedInvite.inviteId}`,
                          getActivationLink(lastCreatedInvite.inviteId)
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#0F766E] rounded-md hover:bg-[#0D5F59] whitespace-nowrap"
                    >
                      {copiedId === `link_${lastCreatedInvite.inviteId}` ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedId === `link_${lastCreatedInvite.inviteId}` ? 'Link Copied' : 'Copy Activation Link'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyText(
                          `msg_${lastCreatedInvite.inviteId}`,
                          `Hello ${lastCreatedInvite.displayName},\n\nYour EKASA Global (${ROLE_LABELS[lastCreatedInvite.role]}) account has been provisioned by Arch Point Wellness Pvt. Ltd.\n\n1. Open your direct activation link: ${getActivationLink(lastCreatedInvite.inviteId)}\n2. Sign in with Google using: ${lastCreatedInvite.email}\n\nYour assigned role and module permissions will activate automatically.`
                        )
                      }
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1F1F1F] bg-white border border-teal-300 rounded-md hover:bg-teal-50 whitespace-nowrap"
                    >
                      {copiedId === `msg_${lastCreatedInvite.inviteId}` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {copiedId === `msg_${lastCreatedInvite.inviteId}` ? 'Message Copied' : 'Copy Invite Message'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {/* Generated Invitations Ledger */}
              <div className="bg-white border border-slate-200 rounded-lg">
                <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-4 h-4 text-[#1E3A5F]" />
                    <h2 className="text-sm font-semibold text-[#1F1F1F]">
                      Generated User Invitations ({invitations.length})
                    </h2>
                  </div>
                  <span className="text-xs text-[#5F6368]">
                    Auto-claims when invited user signs in via Google
                  </span>
                </div>

                {loadingInvites ? (
                  <div className="p-6 text-xs text-[#5F6368]">Loading invitations...</div>
                ) : invitations.length === 0 ? (
                  <div className="p-6 text-xs text-[#5F6368]">
                    No generated user invitations yet. Use the form above to pre-provision your first team or client seat.
                  </div>
                ) : (
                  <div className="max-h-[420px] overflow-y-auto overflow-x-auto ek-scroll">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#E2E8F0]">
                        <tr className="text-xs font-semibold text-[#5F6368]">
                          <th className="py-2.5 px-4">Invited User</th>
                          <th className="py-2.5 px-4">Google Email</th>
                          <th className="py-2.5 px-4">Role &amp; Modules</th>
                          <th className="py-2.5 px-4">Status</th>
                          <th className="py-2.5 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {invitations.map((inv) => (
                          <tr key={inv.inviteId}>
                            <td className="py-2.5 px-4">
                              <div className="font-medium text-[#1F1F1F]">{inv.displayName}</div>
                              {inv.designation && (
                                <div className="text-[11px] text-[#5F6368]">{inv.designation}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-xs font-mono text-[#444746]">
                              {inv.email}
                            </td>
                            <td className="py-2.5 px-4 text-xs text-[#444746]">
                              <div className="font-medium text-[#1F1F1F]">{ROLE_LABELS[inv.role]}</div>
                              <div className="text-[11px] text-[#5F6368]">
                                {inv.featurePermissions.length} module(s) · Initial: {inv.initialStatus}
                              </div>
                            </td>
                            <td className="py-2.5 px-4 text-xs font-semibold">
                              <span
                                className={
                                  inv.status === 'claimed'
                                    ? 'text-emerald-700'
                                    : inv.status === 'pending_claim'
                                      ? 'text-[#1E3A5F]'
                                      : 'text-red-700'
                                }
                              >
                                {inv.status === 'pending_claim'
                                  ? 'Pending Claim'
                                  : inv.status === 'claimed'
                                    ? 'Activated'
                                    : 'Revoked'}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {inv.status === 'pending_claim' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        void handleCopyText(
                                          `row_${inv.inviteId}`,
                                          getActivationLink(inv.inviteId)
                                        )
                                      }
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-300 rounded hover:bg-slate-50 whitespace-nowrap"
                                    >
                                      {copiedId === `row_${inv.inviteId}` ? (
                                        <Check className="w-3 h-3 text-emerald-700" />
                                      ) : (
                                        <Copy className="w-3 h-3" />
                                      )}
                                      <span>{copiedId === `row_${inv.inviteId}` ? 'Copied' : 'Copy Link'}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleRevokeInvite(inv.inviteId)}
                                      title="Revoke invitation"
                                      className="p-1.5 text-amber-700 hover:bg-amber-50 rounded"
                                    >
                                      <Ban className="w-3.5 h-3.5" />
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteInvite(inv.inviteId)}
                                  title="Delete invitation record"
                                  className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 3: ROLE & PERMISSION MATRIX */}
      {activeTab === 'permissions' && (() => {
        const selectedMember = members.find((m) => m.uid === selectedPermissionUid) || members[0] || null;
        if (!selectedMember) {
          return (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-xs text-[#5F6368]">
              No member profiles available yet.
            </div>
          );
        }
        const targetIsSuperAdmin = selectedMember.role === 'super_admin';
        const canEditThisProfile = isSuperAdmin && !targetIsSuperAdmin;

        return (
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#1E3A5F]" />
                  <span className="text-sm font-semibold text-[#1F1F1F]">Inspect / Edit Profile:</span>
                </div>
                <select
                  value={selectedMember.uid}
                  onChange={(e) => {
                    const found = members.find((m) => m.uid === e.target.value);
                    if (found) handleSelectPermissionProfile(found, false);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-[#1F1F1F] border border-slate-300 rounded-md bg-white"
                >
                  {members.map((m) => (
                    <option key={m.uid} value={m.uid}>
                      {m.displayName} ({m.email}) — {ROLE_LABELS[m.role]}
                    </option>
                  ))}
                </select>
              </div>

              {canEditThisProfile && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDraftPermissions([...ALL_FEATURE_PERMISSIONS]);
                      setPermissionFeedback(null);
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-[#444746] bg-white border border-slate-300 rounded hover:bg-slate-50"
                  >
                    Select All
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftPermissions([...DEFAULT_ROLE_PERMISSIONS[selectedMember.role]]);
                      setPermissionFeedback(null);
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-[#444746] bg-white border border-slate-300 rounded hover:bg-slate-50"
                  >
                    Role Defaults
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftPermissions([]);
                      setPermissionFeedback(null);
                    }}
                    className="px-2.5 py-1 text-xs font-medium text-[#444746] bg-white border border-slate-300 rounded hover:bg-slate-50"
                  >
                    Clear All
                  </button>
                </div>
              )}
            </div>

            <div className="p-5 space-y-4">
              {permissionFeedback && (
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-md text-xs text-[#0F766E] flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{permissionFeedback}</span>
                </div>
              )}

              {targetIsSuperAdmin && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-md text-xs text-[#444746]">
                  <strong className="text-[#1F1F1F]">Super Admin Unrestricted Access:</strong> Super Admin retains permanent authority across every module, portal, and security control.
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {FEATURE_PERMISSION_CATALOG.map((feature) => {
                  const isChecked = targetIsSuperAdmin || draftPermissions.includes(feature.key);
                  return (
                    <label
                      key={feature.key}
                      className={`flex items-start gap-3 p-3.5 border rounded-md transition-colors ${
                        isChecked
                          ? 'border-[#1E3A5F] bg-slate-50/80'
                          : 'border-slate-200 bg-white'
                      } ${canEditThisProfile ? 'cursor-pointer hover:border-slate-400' : 'opacity-80 cursor-default'}`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        disabled={!canEditThisProfile}
                        onChange={() => handleTogglePermission(feature.key)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E3A5F]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1F1F1F]">
                            {feature.label}
                          </span>
                          <span className="text-[10px] font-mono text-[#5F6368] shrink-0">
                            {feature.moduleGroup}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5F6368] mt-1 leading-relaxed">
                          {feature.description}
                        </p>
                      </div>
                    </label>
                  );
                })}
              </div>

              {canEditThisProfile && (
                <div className="flex items-center justify-between gap-4 pt-3 border-t border-slate-200">
                  <span className="text-xs text-[#5F6368] font-mono">
                    {draftPermissions.length} of {ALL_FEATURE_PERMISSIONS.length} modules enabled for {selectedMember.displayName}
                  </span>
                  <button
                    type="button"
                    disabled={savingPermissions}
                    onClick={() => void handleSavePermissions()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{savingPermissions ? 'Saving Permissions...' : 'Save Permissions'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB 4: GOVERNANCE AUDIT & SUITE */}
      {activeTab === 'audit' && (
        <div className="space-y-6">
          {/* Super Admin Governance Audit Trail */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-[#1E3A5F]" />
                <h2 className="text-sm font-semibold text-[#1F1F1F]">
                  Immutable Super Admin Governance Audit Log
                </h2>
              </div>
              <span className="text-xs font-mono text-[#5F6368]">{adminLogs.length} event(s)</span>
            </div>

            {adminLogs.length === 0 ? (
              <div className="p-6 text-xs text-[#5F6368]">
                No Super Admin user generation or role-change events recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-200 max-h-80 overflow-y-auto">
                {adminLogs.map((log, idx) => (
                  <div
                    key={log.id || idx}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-[#1E3A5F]">{log.action}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-[#1F1F1F]">{log.detail}</span>
                    </div>
                    <div className="text-[#5F6368] shrink-0 font-mono text-[11px]">
                      {log.actorName} · {formatTimestamp(log.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* EKASA Ecosystem & Plan Link */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Link2 className="w-4 h-4 text-[#1E3A5F]" />
                <h2 className="text-sm font-semibold text-[#1F1F1F]">
                  EKASA Suite Plan Alignment (Flower · Dost · Global)
                </h2>
              </div>
              <span className="text-xs font-mono text-[#5F6368]">Plan Tier: EKASA Global</span>
            </div>

            <div className="p-5 space-y-5">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#444746]">
                    Parent EKASA App URL (Shared App URL of your existing EKASA project)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={parentPortalUrl}
                      onChange={(e) => setParentPortalUrl(e.target.value)}
                      placeholder="https://ais-pre-....run.app"
                      className="flex-1 px-3 py-1.5 text-xs font-mono text-[#1F1F1F] border border-slate-300 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={handleSavePortalUrl}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
                    >
                      {portalSaved ? 'Saved' : 'Save Link'}
                    </button>
                    {isSafeHttpUrl(parentPortalUrl.trim()) && (
                      <a
                        href={parentPortalUrl.trim()}
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 text-xs font-medium text-[#1F1F1F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                      >
                        Open Parent App
                      </a>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#444746]">
                    Deep-Link Handoff URL (Paste into EKASA Flower / EKASA Dost)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={handoffTemplateUrl}
                      className="flex-1 px-3 py-1.5 text-xs font-mono text-[#5F6368] bg-slate-50 border border-slate-200 rounded-md"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCopyHandoffUrl()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1F1F1F] bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                    >
                      {copiedHandoff ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedHandoff ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Active Dossier Audit Trail */}
          <div className="bg-white border border-slate-200 rounded-lg">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#1E3A5F]" />
                <h2 className="text-sm font-semibold text-[#1F1F1F]">Active Dossier Audit Trail</h2>
              </div>
              {activeAssessment && (
                <span className="text-xs font-mono text-[#5F6368]">
                  {activeAssessment.clientCode} · {activeAssessment.clientName}
                </span>
              )}
            </div>

            {!activeAssessment ? (
              <div className="p-6 text-xs text-[#5F6368]">
                Select a client dossier from Pipeline to inspect its onboarding, verification, and counselling history.
              </div>
            ) : loadingLogs ? (
              <div className="p-6 text-xs text-[#5F6368]">Loading audit events...</div>
            ) : auditLogs.length === 0 ? (
              <div className="p-6 text-xs text-[#5F6368]">No audit events recorded yet.</div>
            ) : (
              <div className="divide-y divide-slate-200">
                {auditLogs.map((log, idx) => (
                  <div
                    key={log.id || idx}
                    className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-mono font-semibold text-[#1F1F1F]">{log.action}</span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-[#444746]">{log.detail}</span>
                    </div>
                    <div className="text-[#5F6368] shrink-0">Actor: {log.actorName}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
