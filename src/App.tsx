/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { APIProvider } from '@vis.gl/react-google-maps';
import {
  FolderKanban,
  Upload,
  SlidersHorizontal,
  FileText,
  BookOpen,
  ShieldCheck,
  UserCheck,
  Video,
  Bell,
  User,
  LogOut,
  Menu,
  X,
  RefreshCw,
  LayoutDashboard,
  LayoutTemplate,
  ChevronDown,
  Search,
  Palette,
  Sparkles,
  Moon,
  Contrast,
} from 'lucide-react';
import {
  auth,
  getCachedWorkspaceAccessToken,
  signInWithGoogleBasic,
  signInWithGoogleWorkspace,
  signOutWorkspace,
} from './services/firebase';
import { AssessmentRepository } from './services/AssessmentRepository';
import { ApiClient, type SkillDefinitionSummary } from './services/ApiClient';
import {
  getEffectivePermissions,
  type AssessmentMediaRecord,
  type ClientAssessment,
  type ClientFormInvite,
  type ClientLead,
  type DeliveryStatus,
  type FeaturePermission,
  type LockedReportDocument,
  type SkillId,
  type SkillVerificationRecord,
  type StaffDirectoryEntry,
  type StaffRole,
  type TeamMember,
  type TeamRole,
} from './types/ekasa';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { ClientPortalView } from './components/ClientPortalView';
import { EmployeeOnboardingView } from './components/EmployeeOnboardingView';
import { AssessmentsListView } from './components/AssessmentsListView';
import { BatchIntakeView, type BatchIntakePrefill } from './components/BatchIntakeView';
import { SkillWorkbench } from './components/SkillWorkbench';
import { ReportPreviewView } from './components/ReportPreviewView';
import { CounsellingPortalView } from './components/CounsellingPortalView';
import { NotificationsView } from './components/NotificationsView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import { SkillsReferenceView } from './components/SkillsReferenceView';
import { TeamGovernanceView } from './components/TeamGovernanceView';
import { ClientStatusView } from './components/ClientStatusView';
import { Client360Drawer } from './components/Client360Drawer';
import { loadSavedSheetConfig } from './components/GoogleSheetSyncCard';
import { EkasaDesignStudioView } from './design-system/EkasaDesignStudioView';
import { ReportTemplateStudioView } from './components/ReportTemplateStudioView';
import { EkasaMainLogo, PoweredByApw } from './components/BrandMarks';
import {
  applyEkasaPreset,
  applyEkasaTokensToDocument,
  detectActivePresetKey,
  loadEkasaTokens,
  type EkasaThemeTokens,
} from './design-system/themeStore';
import {
  GoogleSheetsSyncService,
  autoDetectColumnMapping,
  isRowAlreadyInCRM,
  parseCsvText,
  parseRowsWithMapping,
} from './services/GoogleSheetsSyncService';

type WorkspaceView =
  | 'dashboard'
  | 'client_portal'
  | 'employee_desk'
  | 'assessments'
  | 'batch_intake'
  | 'workbench'
  | 'report'
  | 'counselling'
  | 'notifications'
  | 'skills'
  | 'team'
  | 'report_template'
  | 'design_studio'
  | 'profile';

type NavGroup = 'Daily' | 'More & Admin';

interface NavModule {
  id: WorkspaceView;
  label: string;
  shortLabel?: string;
  group: NavGroup;
  icon: typeof FolderKanban;
  anyOfPermissions?: FeaturePermission[];
  alwaysVisible?: boolean;
  requiresAssessment?: boolean;
}

const MODULE_NAV_ITEMS: NavModule[] = [
  {
    id: 'dashboard',
    label: 'Command Center',
    shortLabel: 'Home',
    group: 'Daily',
    icon: LayoutDashboard,
    anyOfPermissions: ['onboarding_desk', 'batch_upload', 'it_workbench'],
  },
  {
    id: 'employee_desk',
    label: 'Leads & Onboarding',
    shortLabel: 'Leads',
    group: 'Daily',
    icon: UserCheck,
    anyOfPermissions: ['onboarding_desk'],
  },
  {
    id: 'assessments',
    label: 'Pipeline',
    shortLabel: 'Pipeline',
    group: 'Daily',
    icon: FolderKanban,
    anyOfPermissions: ['it_workbench', 'onboarding_desk'],
  },
  {
    id: 'workbench',
    label: 'Assessment Portal',
    shortLabel: 'Assess',
    group: 'Daily',
    icon: SlidersHorizontal,
    anyOfPermissions: ['it_workbench'],
  },
  {
    id: 'counselling',
    label: 'Counselling',
    shortLabel: 'Meet',
    group: 'Daily',
    icon: Video,
    anyOfPermissions: ['counselling_portal'],
  },
  {
    id: 'notifications',
    label: 'PR & Nurture',
    shortLabel: 'Nurture',
    group: 'Daily',
    icon: Bell,
    anyOfPermissions: ['notifications_birthdays'],
  },
  {
    id: 'skills',
    label: 'Skill Models',
    group: 'More & Admin',
    icon: BookOpen,
    anyOfPermissions: ['skills_zip_editor', 'it_workbench', 'counselling_portal'],
  },
  {
    id: 'batch_intake',
    label: 'Add Client',
    group: 'More & Admin',
    icon: Upload,
    anyOfPermissions: ['batch_upload'],
  },
  {
    id: 'report',
    label: 'Final Report',
    group: 'More & Admin',
    icon: FileText,
    anyOfPermissions: ['report_export_delivery'],
    requiresAssessment: true,
  },
  {
    id: 'team',
    label: 'Admin Portal',
    group: 'More & Admin',
    icon: ShieldCheck,
    anyOfPermissions: ['team_admin_panel'],
  },
  {
    id: 'report_template',
    label: 'Report Template',
    group: 'More & Admin',
    icon: LayoutTemplate,
    anyOfPermissions: ['team_admin_panel', 'it_workbench', 'report_export_delivery'],
  },
  {
    id: 'design_studio',
    label: 'Design Studio',
    group: 'More & Admin',
    icon: Palette,
    anyOfPermissions: ['team_admin_panel'],
  },
  {
    id: 'client_portal',
    label: 'Intake Form',
    group: 'More & Admin',
    icon: UserCheck,
    anyOfPermissions: ['client_portal_access'],
  },
  {
    id: 'profile',
    label: 'My Profile',
    group: 'More & Admin',
    icon: User,
    alwaysVisible: true,
  },
];

function isNavModulePermitted(member: TeamMember, item: NavModule): boolean {
  if (member.role === 'super_admin') return true;
  if (item.alwaysVisible) return true;
  if (!item.anyOfPermissions || item.anyOfPermissions.length === 0) return true;
  const perms = getEffectivePermissions(member);
  return item.anyOfPermissions.some((perm) => perms.has(perm));
}

function defaultViewForMember(member: TeamMember): WorkspaceView {
  if (member.role === 'client') return 'client_portal';
  if (member.role === 'super_admin') return 'dashboard';

  const preferredByRole: Record<TeamRole, WorkspaceView> = {
    client: 'client_portal',
    employee: 'dashboard',
    it_processor: 'dashboard',
    counsellor: 'counselling',
    admin: 'dashboard',
    super_admin: 'dashboard',
  };

  const preferredView = preferredByRole[member.role] || 'dashboard';
  const preferredItem = MODULE_NAV_ITEMS.find((item) => item.id === preferredView);
  if (preferredItem && isNavModulePermitted(member, preferredItem)) {
    return preferredView;
  }
  const firstPermitted = MODULE_NAV_ITEMS.find(
    (item) => !item.requiresAssessment && isNavModulePermitted(member, item)
  );
  return firstPermitted ? firstPermitted.id : 'profile';
}

function parseIncomingSuiteHandoff(): {
  hasHandoff: boolean;
  prefill?: BatchIntakePrefill;
} {
  if (typeof window === 'undefined') {
    return { hasHandoff: false };
  }
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  const hasPrefillData =
    params.has('clientName') ||
    params.has('birthDate') ||
    params.has('sourcePlan') ||
    viewParam === 'batch_intake';

  if (!hasPrefillData) {
    return { hasHandoff: false };
  }

  const rawGender = params.get('gender');
  const gender: 'female' | 'male' | 'other' | undefined =
    rawGender === 'male' || rawGender === 'female' || rawGender === 'other'
      ? rawGender
      : undefined;

  return {
    hasHandoff: true,
    prefill: {
      clientName: params.get('clientName') || undefined,
      clientEmail: params.get('clientEmail') || undefined,
      gender,
      birthDate: params.get('birthDate') || undefined,
      birthTime: params.get('birthTime') || undefined,
      birthPlace: params.get('birthPlace') || undefined,
      latitude: params.get('latitude') || undefined,
      longitude: params.get('longitude') || undefined,
      timezoneOffset: params.get('timezoneOffset') || undefined,
      sourcePlan: params.get('sourcePlan') || undefined,
    },
  };
}

function parseIncomingInviteToken(): {
  token: string | null;
  urlExpMs: number | null;
} {
  if (typeof window === 'undefined') {
    return { token: null, urlExpMs: null };
  }
  const params = new URLSearchParams(window.location.search);
  const token = params.get('intakeToken')?.trim() || null;
  const rawExp = Number(params.get('exp'));
  return {
    token,
    urlExpMs: Number.isFinite(rawExp) && rawExp > 0 ? rawExp : null,
  };
}

function EkasaWorkspace() {
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<TeamMember | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [workspaceConnected, setWorkspaceConnected] = useState(false);

  const [incomingInvite] = useState(() => parseIncomingInviteToken());
  const [incomingUserInviteId, setIncomingUserInviteId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const id = new URLSearchParams(window.location.search).get('userInvite')?.trim();
    return id && /^[a-zA-Z0-9_-]{8,128}$/.test(id) ? id : null;
  });
  const [incomingTrackToken] = useState(() => {
    if (typeof window === 'undefined') return null;
    const t = new URLSearchParams(window.location.search).get('track')?.trim();
    return t && t.length >= 16 ? t : null;
  });
  const [inviteBypassed, setInviteBypassed] = useState(false);
  const [activeInvite, setActiveInvite] = useState<ClientFormInvite | null>(null);
  const [inviteStatusError, setInviteStatusError] = useState<string | null>(null);
  const [loadingInvite, setLoadingInvite] = useState(Boolean(incomingInvite.token));

  const signInIntentRef = useRef<{
    portalChoice: 'client' | 'staff';
    requestedStaffRole?: Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>;
  }>({ portalChoice: incomingInvite.token ? 'client' : 'staff', requestedStaffRole: 'counsellor' });

  const [initialHandoff] = useState(() => parseIncomingSuiteHandoff());
  const [activeView, setActiveView] = useState<WorkspaceView>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showMoreNav, setShowMoreNav] = useState(true);
  const [globalSearch, setGlobalSearch] = useState('');
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const mainViewportRef = useRef<HTMLElement | null>(null);

  const [assessments, setAssessments] = useState<ClientAssessment[]>([]);
  const [leads, setLeads] = useState<ClientLead[]>([]);
  const [staffDirectory, setStaffDirectory] = useState<StaffDirectoryEntry[]>([]);
  const [skillDefs, setSkillDefs] = useState<Record<string, SkillDefinitionSummary>>({});
  const [focusedSkillId, setFocusedSkillId] = useState<string | null>(null);
  const [loadingAssessments, setLoadingAssessments] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<ClientAssessment | null>(null);
  const [client360AssessmentId, setClient360AssessmentId] = useState<string | null>(null);
  const [crmFocusAssessmentId, setCrmFocusAssessmentId] = useState<string | null>(null);
  const [crmDeskInitialMode, setCrmDeskInitialMode] = useState<'leads' | 'onboarding'>('onboarding');
  const [leadConversionContext, setLeadConversionContext] = useState<{
    leadId: string;
    prefill: BatchIntakePrefill;
  } | null>(null);
  const [skillsMap, setSkillsMap] = useState<Partial<Record<SkillId, SkillVerificationRecord>>>({});
  const [lockedReport, setLockedReport] = useState<LockedReportDocument | null>(null);

  const activeClient360 = useMemo(
    () =>
      client360AssessmentId
        ? assessments.find((a) => a.id === client360AssessmentId) || null
        : null,
    [assessments, client360AssessmentId]
  );

  const [themeTokens, setThemeTokens] = useState<EkasaThemeTokens>(() => loadEkasaTokens());

  // Apply centralized EKASA Design Studio tokens on startup & listen for live changes
  useEffect(() => {
    const initial = loadEkasaTokens();
    applyEkasaTokensToDocument(initial);
    setThemeTokens(initial);
    const onThemeChange = (ev: Event) => {
      const detail = (ev as CustomEvent<EkasaThemeTokens>).detail;
      if (detail) setThemeTokens(detail);
    };
    window.addEventListener('ekasa-theme-change', onThemeChange);
    return () => window.removeEventListener('ekasa-theme-change', onThemeChange);
  }, []);

  const activePresetKey = detectActivePresetKey(themeTokens);
  const isDarkScheme = themeTokens.colorScheme === 'dark';
  const isDarkSidebar = isDarkScheme || themeTokens.sidebarMode === 'dark_brand';

  // Reset main viewport scroll cleanly when switching workspace views
  useEffect(() => {
    mainViewportRef.current?.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeView]);

  // Keyboard shortcut "/" to focus global search, Escape & outside click to close
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
        setGlobalSearchOpen(true);
      } else if (e.key === 'Escape') {
        setGlobalSearchOpen(false);
        searchInputRef.current?.blur();
      }
    };
    const onMouseDown = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setGlobalSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const syncSkillOverridesFromFirestore = useCallback(async () => {
    try {
      const savedSkills = await AssessmentRepository.listSkillVersions();
      for (const skillRec of Object.values(savedSkills)) {
        if (!skillRec) continue;
        await ApiClient.overrideSkillDefinition({
          skillId: skillRec.id,
          version: skillRec.version,
          title: skillRec.title,
          methodology: skillRec.methodology,
          sourceFramework: skillRec.sourceFramework,
          markdownRulebook: skillRec.markdownRulebook,
          mandatoryChecks: skillRec.mandatoryChecks,
          outputContract: skillRec.outputContract,
          isCustom: skillRec.isCustom,
          weight: skillRec.weight,
          reportSectionTitle: skillRec.reportSectionTitle,
          customFields: skillRec.customFields,
        });
      }
    } catch {
      // Non-fatal if custom skill overrides not present yet
    } finally {
      try {
        const defs = await ApiClient.getSkillDefinitions();
        setSkillDefs(defs);
      } catch {
        // Non-fatal
      }
    }
  }, []);

  const refreshAllStaffData = useCallback(async () => {
    setLoadingAssessments(true);
    try {
      const [list, directory, leadList] = await Promise.all([
        AssessmentRepository.listAssessments(),
        AssessmentRepository.listStaffDirectory(),
        AssessmentRepository.listClientLeads().catch(() => [] as ClientLead[]),
      ]);
      setAssessments(list);
      setStaffDirectory(directory);
      setLeads(leadList);
      setSelectedAssessment((prev) =>
        prev ? list.find((item) => item.id === prev.id) ?? prev : null
      );
    } finally {
      setLoadingAssessments(false);
    }
  }, []);

  const loadAssessmentDetail = useCallback(async (assessment: ClientAssessment) => {
    setSelectedAssessment(assessment);
    const [skillsResult, reportResult] = await Promise.allSettled([
      AssessmentRepository.getSkills(assessment.id),
      AssessmentRepository.getLockedReport(assessment.id),
    ]);
    if (skillsResult.status === 'fulfilled') {
      setSkillsMap(skillsResult.value);
    } else {
      setSkillsMap({});
    }
    if (reportResult.status === 'fulfilled') {
      setLockedReport(reportResult.value);
    } else {
      setLockedReport(null);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthError(null);
      if (!user) {
        setIsAuthenticated(false);
        setCurrentUser(null);
        setAssessments([]);
        setSelectedAssessment(null);
        setWorkspaceConnected(false);
        setAuthLoading(false);
        return;
      }

      setIsAuthenticated(true);
      setWorkspaceConnected(Boolean(getCachedWorkspaceAccessToken()));
      try {
        const profile = await AssessmentRepository.ensureCurrentUserProfile(
          incomingInvite.token
            ? { portalChoice: 'client' }
            : { ...signInIntentRef.current, userInviteId: incomingUserInviteId }
        );
        setCurrentUser(profile);

        if (incomingUserInviteId && typeof window !== 'undefined') {
          const url = new URL(window.location.href);
          url.searchParams.delete('userInvite');
          window.history.replaceState({}, '', url.toString());
          setIncomingUserInviteId(null);
        }

        if (incomingInvite.token) {
          setLoadingInvite(true);
          try {
            const inv = await AssessmentRepository.getClientFormInvite(incomingInvite.token);
            if (!inv) {
              setInviteStatusError('This client form link is invalid or could not be found.');
              setActiveInvite(null);
            } else if (inv.status === 'submitted') {
              setInviteStatusError('This client form link has already been submitted.');
              setActiveInvite(inv);
            } else if (inv.status === 'revoked') {
              setInviteStatusError('This client form link was revoked by Arch Point Wellness.');
              setActiveInvite(inv);
            } else if (Date.now() > inv.expiresAtMs) {
              setInviteStatusError('This 10-minute client form link has expired. Please request a fresh link.');
              setActiveInvite(inv);
            } else {
              setInviteStatusError(null);
              setActiveInvite(inv);
            }
          } catch {
            setInviteStatusError('Unable to verify this 10-minute invite link.');
          } finally {
            setLoadingInvite(false);
          }
          setActiveView('client_portal');
        } else if (profile.role === 'client') {
          setActiveView('client_portal');
        } else if (profile.status === 'active') {
          const canBatch =
            profile.role === 'super_admin' ||
            getEffectivePermissions(profile).has('batch_upload');
          setActiveView(
            initialHandoff.hasHandoff && canBatch
              ? 'batch_intake'
              : defaultViewForMember(profile)
          );
          await Promise.all([
            refreshAllStaffData(),
            syncSkillOverridesFromFirestore(),
          ]);
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Unable to initialize your profile.'
        );
      } finally {
        setAuthLoading(false);
      }
    });

    return unsubscribe;
  }, [initialHandoff.hasHandoff, refreshAllStaffData, syncSkillOverridesFromFirestore]);

  const handleSignIn = async (
    portalChoice: 'client' | 'staff',
    requestedStaffRole?: Extract<StaffRole, 'employee' | 'it_processor' | 'counsellor'>
  ) => {
    setAuthError(null);
    signInIntentRef.current = { portalChoice, requestedStaffRole };
    try {
      if (portalChoice === 'client') {
        await signInWithGoogleBasic();
        setWorkspaceConnected(false);
      } else {
        const res = await signInWithGoogleWorkspace();
        setWorkspaceConnected(Boolean(res.accessToken));
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google Sign-In was cancelled or failed.'
      );
    }
  };

  const handleReconnectWorkspace = async () => {
    setAuthError(null);
    try {
      const res = await signInWithGoogleWorkspace();
      setWorkspaceConnected(Boolean(res.accessToken));
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Unable to refresh Google Workspace permissions.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOutWorkspace();
  };

  const handleSelectAssessment = async (
    assessment: ClientAssessment,
    targetView: WorkspaceView = 'workbench'
  ) => {
    await loadAssessmentDetail(assessment);
    setActiveView(targetView);
    setMobileMenuOpen(false);
  };

  const handleCompleteStaffBatchOnboarding = async (payload: {
    intake: {
      clientName: string;
      clientEmail: string;
      clientPhone: string;
      gender: 'female' | 'male' | 'other';
      birthDate: string;
      anniversaryDate?: string;
      birthTime: string;
      birthPlace: string;
      latitude: number;
      longitude: number;
      altitude?: number;
      timezoneOffset: number;
    };
    drafts: SkillVerificationRecord[];
    mediaAttachments: Omit<AssessmentMediaRecord, 'uploadedAt'>[];
  }) => {
    if (!currentUser) return;
    const created = await AssessmentRepository.createAssessment(payload.intake, currentUser);
    await AssessmentRepository.saveBatchSkillDrafts(
      created.id,
      payload.drafts,
      currentUser,
      payload.mediaAttachments
    );
    if (leadConversionContext?.leadId) {
      try {
        await AssessmentRepository.updateClientLead(leadConversionContext.leadId, {
          status: 'converted',
          convertedAssessmentId: created.id,
        });
      } catch {
        // Non-fatal lead conversion link
      }
      setLeadConversionContext(null);
    }
    await refreshAllStaffData();
    await loadAssessmentDetail(created);
    setActiveView(currentUser.role === 'employee' ? 'employee_desk' : 'workbench');
  };

  const handleSaveSkill = async (
    skill: SkillVerificationRecord,
    confirmedCountAfter: number
  ) => {
    if (!selectedAssessment || !currentUser) return;
    await AssessmentRepository.saveSkillVerification(
      selectedAssessment.id,
      skill,
      confirmedCountAfter,
      currentUser
    );
    await Promise.all([loadAssessmentDetail(selectedAssessment), refreshAllStaffData()]);
  };

  const handleLockCoreAndSave = async (
    report: Omit<LockedReportDocument, 'createdAt' | 'updatedAt'>,
    isExisting: boolean
  ) => {
    if (!selectedAssessment || !currentUser) return;
    await AssessmentRepository.saveLockedReport(
      selectedAssessment.id,
      report,
      isExisting,
      currentUser
    );
    try {
      await AssessmentRepository.saveReportVersionSnapshot(
        selectedAssessment.id,
        report,
        isExisting ? 'Updated Report Build' : 'Initial Report Build',
        currentUser
      );
    } catch {
      // Non-fatal version history snapshot
    }
    await Promise.all([loadAssessmentDetail(selectedAssessment), refreshAllStaffData()]);
  };

  const handleFinalizeReport = async (phrasing: LockedReportDocument['phrasing']) => {
    if (!selectedAssessment || !currentUser) return;
    await AssessmentRepository.finalizeReport(selectedAssessment.id, phrasing, currentUser);
    try {
      const latest = await AssessmentRepository.getLockedReport(selectedAssessment.id);
      if (latest) {
        await AssessmentRepository.saveReportVersionSnapshot(
          selectedAssessment.id,
          latest,
          'Finalized Edition',
          currentUser
        );
      }
    } catch {
      // Non-fatal version history snapshot
    }
    try {
      await AssessmentRepository.ensureAndSyncClientStatusLink({
        ...selectedAssessment,
        stage: 'finalized',
      });
    } catch {
      // Non-fatal status link refresh
    }
    await Promise.all([loadAssessmentDetail(selectedAssessment), refreshAllStaffData()]);
  };

  const handleUpdateDeliveryStatus = async (
    status: DeliveryStatus,
    clientEmail: string
  ) => {
    if (!selectedAssessment || !currentUser) return;
    await AssessmentRepository.saveCounsellingSessionAndNotes(
      selectedAssessment.id,
      { deliveryStatus: status, clientEmail },
      currentUser,
      `Updated report delivery status to ${status}`
    );
    try {
      await AssessmentRepository.ensureAndSyncClientStatusLink({
        ...selectedAssessment,
        deliveryStatus: status,
      });
    } catch {
      // Non-fatal status link refresh
    }
    await Promise.all([loadAssessmentDetail(selectedAssessment), refreshAllStaffData()]);
  };

  // App-wide Zero-Bottleneck Background Auto-Sync (keeps pulling new Sheet rows + photos + building reports even while working in Pipeline / Assessment / Report views)
  const globalSyncBusyRef = useRef(false);
  const globalSyncedKeysRef = useRef<Set<string>>(new Set());
  const assessmentsLiveRef = useRef(assessments);
  useEffect(() => {
    assessmentsLiveRef.current = assessments;
  }, [assessments]);

  useEffect(() => {
    if (!currentUser || currentUser.role === 'client' || currentUser.status !== 'active') return;
    // DashboardView already runs GoogleSheetSyncCard when activeView === 'dashboard'
    if (activeView === 'dashboard') return;

    const runGlobalSheetSync = async () => {
      if (globalSyncBusyRef.current) return;
      const cfg = loadSavedSheetConfig();
      if (cfg.autoSync === false) return;
      if (!cfg.publicSheetUrl && !cfg.spreadsheetId) return;

      const token = getCachedWorkspaceAccessToken() || '';
      globalSyncBusyRef.current = true;
      try {
        let headers: string[] = [];
        let rows: string[][] = [];
        if (cfg.publicSheetUrl) {
          const res = await ApiClient.fetchPublicSheetCsv(cfg.publicSheetUrl);
          const parsed = parseCsvText(res.csvText);
          headers = parsed.headers;
          rows = parsed.rows;
        } else if (cfg.spreadsheetId && token) {
          const tab = cfg.tabName || 'Sheet1';
          const fetched = await GoogleSheetsSyncService.fetchSheetValues(cfg.spreadsheetId, tab, token);
          headers = fetched.headers;
          rows = fetched.rows;
        }
        if (headers.length === 0 || rows.length === 0) return;

        const mapping =
          cfg.mapping && Object.keys(cfg.mapping).length > 0
            ? cfg.mapping
            : autoDetectColumnMapping(headers);
        const parsedRows = parseRowsWithMapping(rows, mapping);
        const pending = parsedRows.filter(
          (r) =>
            !globalSyncedKeysRef.current.has(r.rowKey) &&
            !isRowAlreadyInCRM(r, assessmentsLiveRef.current)
        );
        if (pending.length === 0) return;

        let imported = 0;
        for (const row of pending) {
          globalSyncedKeysRef.current.add(row.rowKey);
          try {
            await GoogleSheetsSyncService.importClientRowIntoCRM(row, currentUser, token, {
              autoOnboard: cfg.autoOnboard ?? true,
              autoCompileReport: false,
            });
            imported += 1;
          } catch {
            globalSyncedKeysRef.current.delete(row.rowKey);
          }
        }
        if (imported > 0) {
          await refreshAllStaffData();
        }
      } catch {
        // Silent retry on next background tick
      } finally {
        globalSyncBusyRef.current = false;
      }
    };

    const timer = window.setInterval(() => {
      void runGlobalSheetSync();
    }, 60000);
    return () => window.clearInterval(timer);
  }, [activeView, currentUser, refreshAllStaffData]);

  // Notification badge counter
  const alertCount = useMemo(() => {
    if (!currentUser) return 0;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let milestoneCount = 0;
    for (const a of assessments) {
      for (const dateStr of [a.birthDate, a.anniversaryDate]) {
        if (!dateStr) continue;
        const [, m, d] = dateStr.split('-').map(Number);
        if (!m || !d) continue;
        let occ = new Date(now.getFullYear(), m - 1, d);
        if (occ < today) occ = new Date(now.getFullYear() + 1, m - 1, d);
        const diff = Math.round((occ.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        if (diff <= 14) milestoneCount += 1;
      }
    }
    const queueCount =
      currentUser.role === 'employee'
        ? assessments.filter((a) => a.stage === 'client_submitted').length
        : currentUser.role === 'counsellor'
          ? assessments.filter((a) => a.stage === 'finalized' && a.deliveryStatus === 'not_sent').length
          : assessments.filter((a) => a.stage === 'client_submitted' || a.stage === 'onboarding_verified').length;
    return milestoneCount + queueCount;
  }, [assessments, currentUser]);

  // -1. Zero-login Client Report Progress Tracker (?track=...)
  if (incomingTrackToken) {
    return <ClientStatusView token={incomingTrackToken} />;
  }

  // 0. Strict Form-Only Access when opened via 10-minute ?intakeToken= link
  if (incomingInvite.token && !inviteBypassed) {
    const preExpired =
      incomingInvite.urlExpMs !== null && Date.now() > incomingInvite.urlExpMs;

    if (authLoading || loadingInvite) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="text-sm text-slate-600">
            Verifying your 10-minute EKASA client intake link...
          </div>
        </div>
      );
    }

    if (!isAuthenticated || !currentUser) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-7 space-y-5">
            <div className="border-b border-slate-200 pb-3">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-teal-700">
                Arch Point Wellness Pvt. Ltd.
              </div>
              <h1 className="text-xl font-bold text-[#1E3A5F] mt-0.5">
                EKASA Global — 10-Minute Client Form
              </h1>
              <p className="text-xs text-slate-600 mt-1">
                Private form-only link for uploading your personal details and diagnostic photos.
              </p>
            </div>

            {authError && (
              <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
                {authError}
              </div>
            )}

            {preExpired ? (
              <div className="p-4 rounded-md bg-red-50 border border-red-200 text-xs text-red-800">
                This 10-minute client form link has expired. Please request a fresh link from Team Arch Point Wellness Pvt. Ltd.
              </div>
            ) : (
              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => void handleSignIn('client')}
                  className="w-full py-2.5 px-4 bg-[#1E3A5F] text-white text-sm font-medium rounded-md hover:bg-[#162C49]"
                >
                  Continue with Google to Fill Form
                </button>
                <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                  Opening from WhatsApp on mobile? If sign-in does not open, tap the top-right menu and select &quot;Open in Chrome / Browser&quot;.
                </p>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="ekasa-app-shell ekasa-app-surface h-dvh w-full overflow-hidden flex flex-col">
        <header className="h-15 bg-[var(--ek-surface)] border-b border-[var(--ek-border)] px-4 sm:px-8 flex items-center justify-between gap-3 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <EkasaMainLogo size="xs" tone="light-bg" />
            <span className="hidden md:inline-flex">
              <PoweredByApw variant="inline" />
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-[var(--ek-muted)] hidden sm:inline">{currentUser.email}</span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--ek-charcoal)] bg-[var(--ek-surface)] border border-[var(--ek-border)] rounded-md hover:bg-[var(--ek-cream)] whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>
        <main className="flex-1 min-h-0 overflow-y-auto ek-scroll">
          <div className="p-4 sm:p-8 max-w-6xl mx-auto">
            <ClientPortalView
              currentUser={currentUser}
              invite={activeInvite}
              inviteStatusError={inviteStatusError}
              onSignOut={() => void handleSignOut()}
              onSuperAdminResetPreview={
                currentUser.role === 'super_admin'
                  ? () => {
                      setInviteBypassed(true);
                      void refreshAllStaffData();
                      setActiveView('employee_desk');
                    }
                  : undefined
              }
            />
          </div>
        </main>
      </div>
    );
  }

  // 1. Auth Loading / Signed Out / Pending Approval Gate
  if (authLoading || !isAuthenticated || !currentUser || currentUser.status !== 'active') {
    return (
      <AuthGate
        loading={authLoading}
        isAuthenticated={isAuthenticated}
        member={currentUser}
        errorMessage={authError}
        incomingUserInviteId={incomingUserInviteId}
        onSignIn={(choice, role) => void handleSignIn(choice, role)}
        onSignOut={() => void handleSignOut()}
        onRecheckStatus={async () => {
          setAuthError(null);
          try {
            const refreshed = await AssessmentRepository.ensureCurrentUserProfile(
              signInIntentRef.current
            );
            setCurrentUser(refreshed);
            if (refreshed.status === 'active' && refreshed.role !== 'client') {
              setActiveView(defaultViewForMember(refreshed));
              await Promise.all([refreshAllStaffData(), syncSkillOverridesFromFirestore()]);
            }
          } catch (err) {
            setAuthError(
              err instanceof Error ? err.message : 'Unable to refresh account approval status.'
            );
          }
        }}
      />
    );
  }

  // 2. Strict Client Isolation Portal (Zero internal staff modules, client tables, or notifications)
  if (currentUser.role === 'client') {
    return (
      <div className="ekasa-app-shell ekasa-app-surface h-dvh w-full overflow-hidden flex flex-col">
        <header className="h-15 bg-[var(--ek-surface)] border-b border-[var(--ek-border)] px-4 sm:px-8 flex items-center justify-between gap-3 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <EkasaMainLogo size="xs" tone={isDarkScheme ? 'dark-bg' : 'light-bg'} />
            <span className="hidden md:inline-flex">
              <PoweredByApw variant={isDarkScheme ? 'dark' : 'inline'} />
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs text-[var(--ek-muted)] hidden sm:inline">{currentUser.email}</span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--ek-charcoal)] bg-[var(--ek-surface)] border border-[var(--ek-border)] rounded-md hover:bg-[var(--ek-cream)] whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>
        <main className="flex-1 min-h-0 overflow-y-auto ek-scroll">
          <div className="p-4 sm:p-8 max-w-6xl mx-auto">
            <ClientPortalView currentUser={currentUser} onSignOut={() => void handleSignOut()} />
          </div>
        </main>
      </div>
    );
  }

  const effectivePerms = getEffectivePermissions(currentUser);
  const isSuperAdmin = currentUser.role === 'super_admin';
  const hasPerm = (perm: FeaturePermission) => isSuperAdmin || effectivePerms.has(perm);

  const visibleNavItems = MODULE_NAV_ITEMS.filter((item) =>
    isNavModulePermitted(currentUser, item)
  );
  const activeNavTitle =
    visibleNavItems.find((n) => n.id === activeView)?.label || 'Workspace';

  const isFullHeightReportView =
    activeView === 'report' && Boolean(selectedAssessment) && hasPerm('report_export_delivery');

  return (
    <div className="ekasa-app-shell ekasa-app-surface h-dvh w-full overflow-hidden flex">
      {/* Desktop EKASA Sidebar (Pinned Full-Height with Independent Vertical Scroll) */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 h-full ek-sidebar shrink-0 overflow-hidden">
        <div className="ek-sidebar-content px-5 py-3.5 border-b border-[var(--ek-nav-border)] flex flex-col gap-1.5 shrink-0">
          <EkasaMainLogo size="sm" tone={isDarkSidebar ? 'dark-bg' : 'light-bg'} />
          <PoweredByApw variant={isDarkSidebar ? 'dark' : 'inline'} />
        </div>

        <nav className="ek-sidebar-content flex-1 min-h-0 p-3 space-y-4 overflow-y-auto ek-scroll">
          {/* 5 Core Daily Tabs */}
          <div className="space-y-1">
            <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ek-nav-heading)]">
              Daily Workspace
            </div>
            {visibleNavItems
              .filter((item) => item.group === 'Daily')
              .map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveView(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium whitespace-nowrap ek-nav-item ${
                      active ? 'ek-nav-item-active font-semibold' : ''
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.id === 'notifications' && alertCount > 0 && (
                      <span className="px-1.5 py-0.5 text-[11px] font-mono tabular-nums bg-[var(--ek-warning-bg)] text-[var(--ek-warning)] rounded font-semibold">
                        {alertCount}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>

          {/* Active Assessment Context Shortcuts */}
          {selectedAssessment && (
            <div className="space-y-1 pt-2 border-t border-[var(--ek-nav-border)]">
              <div className="px-3 pb-1 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--ek-nav-heading)] truncate">
                Active: {selectedAssessment.clientName}
              </div>
              {visibleNavItems
                .filter((item) => item.requiresAssessment)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveView(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium whitespace-nowrap ek-nav-item ${
                        active ? 'ek-nav-item-active font-semibold' : ''
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </div>
          )}

          {/* Collapsible More & Admin */}
          <div className="space-y-1 pt-2 border-t border-[var(--ek-nav-border)]">
            <button
              type="button"
              onClick={() => setShowMoreNav((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[var(--ek-nav-heading)] hover:text-[var(--ek-nav-brand)]"
            >
              <span>Tools &amp; Admin</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${showMoreNav ? 'rotate-180' : ''}`}
              />
            </button>
            {(showMoreNav ||
              visibleNavItems.some(
                (i) => i.group === 'More & Admin' && !i.requiresAssessment && i.id === activeView
              )) &&
              visibleNavItems
                .filter((item) => item.group === 'More & Admin' && !item.requiresAssessment)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeView === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveView(item.id)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium whitespace-nowrap ek-nav-item ${
                        active ? 'ek-nav-item-active font-semibold' : ''
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
          </div>
        </nav>

        <div className="ek-sidebar-content p-4 border-t border-[var(--ek-nav-border)] space-y-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[var(--ek-primary)] text-[var(--ek-primary-ink)] border border-[var(--ek-nav-border)] ek-display font-bold text-sm flex items-center justify-center shrink-0">
              {(currentUser.displayName || 'E').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[var(--ek-nav-brand)] truncate">
                {currentUser.displayName}
              </div>
              <div className="text-[10.5px] text-[var(--ek-nav-heading)] uppercase font-medium truncate">
                {currentUser.role.replace('_', ' ')}
              </div>
            </div>
          </div>

          {/* 1-Click Glassmorphism & Black-and-White Theme Switcher */}
          <div
            className="grid grid-cols-3 gap-1 p-1 rounded-[var(--ek-radius-sm)] bg-[var(--ek-glass-bg-subtle)] border border-[var(--ek-nav-border)]"
            role="group"
            aria-label="Theme mode switcher"
          >
            {(
              [
                { id: 'bw_glass', label: 'Glass', icon: Sparkles, title: 'B&W Glassmorphism (Light Frosted)' },
                { id: 'noir_glass', label: 'Noir', icon: Moon, title: 'Noir Dark Glass (Black Frosted)' },
                { id: 'bw_solid', label: 'B&W', icon: Contrast, title: 'Pure Black & White (Solid)' },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = activePresetKey === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.title}
                  onClick={() => applyEkasaPreset(opt.id)}
                  className={`inline-flex items-center justify-center gap-1 py-1 px-1.5 text-[11px] font-semibold rounded-[calc(var(--ek-radius-sm)-2px)] transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--ek-primary)] text-[var(--ek-primary-ink)] shadow-xs'
                      : 'text-[var(--ek-nav-muted)] hover:bg-[var(--ek-nav-hover)] hover:text-[var(--ek-nav-text)]'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          {!workspaceConnected && (
            <button
              type="button"
              onClick={() => void handleReconnectWorkspace()}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--ek-primary)] bg-[var(--ek-primary-soft)] border border-[var(--ek-border)] rounded-[var(--ek-radius-sm)] hover:brightness-95"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Authorize Google Workspace</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--ek-nav-signout-text)] bg-[var(--ek-nav-signout-bg)] border border-[var(--ek-nav-signout-border)] rounded-[var(--ek-radius-sm)] hover:opacity-90"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area (Locked Viewport Column with Sticky Top Navbar) */}
      <div className="ekasa-shell-body flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Sticky Top Module Header Bar with Global Search */}
        <header className="no-print h-15 bg-[var(--ek-surface)] border-b border-[var(--ek-border)] px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 text-[var(--ek-charcoal)] hover:bg-[var(--ek-cream)] rounded"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2 text-sm text-[var(--ek-muted)] truncate">
              <span className="ek-display text-xl font-bold text-[var(--ek-primary)]">
                {activeNavTitle}
              </span>
              {selectedAssessment && (activeView === 'workbench' || activeView === 'report') && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="truncate font-mono text-xs text-[var(--ek-muted)] hidden md:inline">
                    {selectedAssessment.clientCode} ({selectedAssessment.clientName})
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Global Instant Search */}
          <div ref={searchBoxRef} className="relative flex-1 max-w-md mx-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={globalSearch}
              onFocus={() => setGlobalSearchOpen(true)}
              onChange={(e) => {
                setGlobalSearch(e.target.value);
                setGlobalSearchOpen(true);
              }}
              placeholder="Search clients, pages, or skill models... (/)"
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:bg-white focus:outline-none focus:border-[#1E3A5F]"
            />
            {globalSearch && (
              <button
                type="button"
                onClick={() => setGlobalSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {globalSearchOpen && (() => {
              const q = globalSearch.trim().toLowerCase();
              const matchedClients = assessments
                .filter((a) =>
                  !q
                    ? true
                    : a.clientName.toLowerCase().includes(q) ||
                      a.clientCode.toLowerCase().includes(q) ||
                      (a.clientEmail || '').toLowerCase().includes(q) ||
                      (a.clientPhone || '').toLowerCase().includes(q) ||
                      a.birthPlace.toLowerCase().includes(q)
                )
                .slice(0, 5);
              const matchedPages = visibleNavItems
                .filter(
                  (item) =>
                    (!item.requiresAssessment || Boolean(selectedAssessment)) &&
                    (!q || item.label.toLowerCase().includes(q))
                )
                .slice(0, 5);
              const matchedSkills = Object.values(skillDefs)
                .filter(
                  (s) =>
                    !q ||
                    s.title.toLowerCase().includes(q) ||
                    s.id.toLowerCase().includes(q) ||
                    s.methodology.toLowerCase().includes(q)
                )
                .slice(0, 5);

              const hasAny =
                matchedClients.length > 0 || matchedPages.length > 0 || matchedSkills.length > 0;

              return (
                <div className="absolute left-0 right-0 top-full mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg z-50 max-h-[70vh] overflow-y-auto divide-y divide-slate-100">
                  {!hasAny ? (
                    <div className="px-4 py-5 text-xs text-slate-500 text-center">
                      No matching clients, pages, or skill models for &quot;{globalSearch}&quot;.
                    </div>
                  ) : (
                    <>
                      {matchedClients.length > 0 && (
                        <div className="py-1.5">
                          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Clients ({matchedClients.length})
                          </div>
                          {matchedClients.map((client) => {
                            const hasReport =
                              client.stage === 'core_locked' || client.stage === 'finalized';
                            return (
                              <div
                                key={client.id}
                                onClick={() => {
                                  setGlobalSearchOpen(false);
                                  setGlobalSearch('');
                                  void handleSelectAssessment(
                                    client,
                                    hasPerm('it_workbench') ? 'workbench' : 'employee_desk'
                                  );
                                }}
                                className="px-3 py-2 hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="font-medium text-slate-900 truncate">
                                    {client.clientName}{' '}
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {client.clientCode}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-500 truncate">
                                    {client.birthPlace} · {client.clientPhone || client.clientEmail || '—'}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  {hasReport && hasPerm('report_export_delivery') && (
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setGlobalSearchOpen(false);
                                        setGlobalSearch('');
                                        void handleSelectAssessment(client, 'report');
                                      }}
                                      className="px-2 py-0.5 text-[11px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                                    >
                                      Report
                                    </button>
                                  )}
                                  <span className="text-[11px] font-medium text-[#1E3A5F]">
                                    Open
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {matchedPages.length > 0 && (
                        <div className="py-1.5">
                          <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Pages
                          </div>
                          {matchedPages.map((page) => {
                            const Icon = page.icon;
                            return (
                              <button
                                key={page.id}
                                type="button"
                                onClick={() => {
                                  setActiveView(page.id);
                                  setGlobalSearchOpen(false);
                                  setGlobalSearch('');
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-slate-50 flex items-center gap-2 text-xs text-slate-800"
                              >
                                <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="font-medium">{page.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {matchedSkills.length > 0 &&
                        (hasPerm('skills_zip_editor') ||
                          hasPerm('it_workbench') ||
                          hasPerm('counselling_portal')) && (
                          <div className="py-1.5">
                            <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Skill Models
                            </div>
                            {matchedSkills.map((skill) => (
                              <button
                                key={skill.id}
                                type="button"
                                onClick={() => {
                                  setFocusedSkillId(skill.id);
                                  setActiveView('skills');
                                  setGlobalSearchOpen(false);
                                  setGlobalSearch('');
                                }}
                                className="w-full text-left px-3 py-1.5 hover:bg-slate-50 flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="font-medium text-slate-800 truncate">
                                  {skill.title}
                                </span>
                                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                                  {skill.isCustom ? 'Add-On' : 'Core'} · {skill.weight ?? 15}%
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                    </>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {hasPerm('notifications_birthdays') && (
              <button
                type="button"
                onClick={() => setActiveView('notifications')}
                className="relative inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
                title="PR & Nurture Hub"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">PR &amp; Nurture</span>
                {alertCount > 0 && (
                  <span className="px-1.5 py-0.2 text-[11px] font-mono bg-amber-100 text-amber-800 rounded tabular-nums">
                    {alertCount}
                  </span>
                )}
              </button>
            )}

            {hasPerm('batch_upload') && activeView !== 'batch_intake' && (
              <button
                type="button"
                onClick={() => setActiveView('batch_intake')}
                className="px-3 py-1.5 text-xs font-semibold text-[var(--ek-primary-ink)] bg-[var(--ek-primary)] rounded-md hover:bg-[var(--ek-primary-dark)] whitespace-nowrap transition-colors"
              >
                Add Client
              </button>
            )}
          </div>
        </header>

        {/* Floating Scrollable Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="no-print lg:hidden fixed inset-x-0 top-15 bottom-14 z-40 ek-sidebar border-b border-[var(--ek-nav-border)] shadow-xl p-3 overflow-y-auto ek-scroll">
            <div className="ek-sidebar-content space-y-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const disabled = Boolean(item.requiresAssessment && !selectedAssessment);
                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => {
                      setActiveView(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium ek-nav-item ${
                      activeView === item.id
                        ? 'ek-nav-item-active font-semibold'
                        : disabled
                          ? 'opacity-40 cursor-not-allowed'
                          : ''
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <div className="pt-3 mt-3 border-t border-[var(--ek-nav-border)] space-y-2.5">
                <div
                  className="grid grid-cols-3 gap-1 p-1 rounded-[var(--ek-radius-sm)] bg-[var(--ek-glass-bg-subtle)] border border-[var(--ek-nav-border)]"
                  role="group"
                  aria-label="Mobile theme mode switcher"
                >
                  {(
                    [
                      { id: 'bw_glass', label: 'Glass', icon: Sparkles },
                      { id: 'noir_glass', label: 'Noir', icon: Moon },
                      { id: 'bw_solid', label: 'B&W', icon: Contrast },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = activePresetKey === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyEkasaPreset(opt.id)}
                        className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-semibold rounded-[calc(var(--ek-radius-sm)-2px)] transition-colors ${
                          active
                            ? 'bg-[var(--ek-primary)] text-[var(--ek-primary-ink)]'
                            : 'text-[var(--ek-nav-muted)] hover:bg-[var(--ek-nav-hover)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--ek-nav-signout-text)] bg-[var(--ek-nav-signout-bg)] border border-[var(--ek-nav-signout-border)] rounded-[var(--ek-radius-sm)]"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out ({currentUser.displayName})</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Independent Workspace Viewport (Locked for Report Reader; Independently Scrollable for Views) */}
        <main
          ref={mainViewportRef}
          className={
            isFullHeightReportView
              ? 'ekasa-main-viewport flex-1 min-h-0 overflow-hidden flex flex-col p-3 sm:p-4 lg:p-5 pb-16 lg:pb-4 w-full'
              : 'ekasa-main-viewport flex-1 min-h-0 overflow-y-auto ek-scroll'
          }
        >
          <div
            className={
              isFullHeightReportView
                ? 'flex-1 min-h-0 flex flex-col max-w-[1440px] w-full mx-auto'
                : 'p-4 sm:p-6 lg:p-8 pb-20 lg:pb-8 max-w-7xl w-full mx-auto'
            }
          >
          {authError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700 shrink-0">
              {authError}
            </div>
          )}

          {activeView === 'dashboard' &&
            (hasPerm('onboarding_desk') || hasPerm('batch_upload') || hasPerm('it_workbench')) && (
              <DashboardView
                assessments={assessments}
                leads={leads}
                loading={loadingAssessments}
                currentUser={currentUser}
                canOnboarding={hasPerm('onboarding_desk')}
                canBatchUpload={hasPerm('batch_upload')}
                canItWorkbench={hasPerm('it_workbench')}
                canCounselling={hasPerm('counselling_portal')}
                canClientFormPreview={hasPerm('client_portal_access')}
                onRefreshAssessments={refreshAllStaffData}
                onOpenLeadsDesk={() => {
                  setCrmFocusAssessmentId(null);
                  setCrmDeskInitialMode('leads');
                  setActiveView('employee_desk');
                }}
                onOpenBatchUpload={() => {
                  setLeadConversionContext(null);
                  setActiveView('batch_intake');
                }}
                onOpenClientFormPreview={() => setActiveView('client_portal')}
                onOpenOnboardingDesk={(item) => {
                  setCrmDeskInitialMode('onboarding');
                  if (item) setCrmFocusAssessmentId(item.id);
                  setActiveView('employee_desk');
                }}
                onOpenItWorkbench={(item) => void handleSelectAssessment(item, 'workbench')}
                onOpenReportPreview={
                  hasPerm('report_export_delivery')
                    ? (item) => void handleSelectAssessment(item, 'report')
                    : undefined
                }
                onOpenClient360={(item) => setClient360AssessmentId(item.id)}
                onOpenCounselling={() => setActiveView('counselling')}
                onOpenAlerts={
                  hasPerm('notifications_birthdays')
                    ? () => setActiveView('notifications')
                    : undefined
                }
              />
            )}

          {activeView === 'employee_desk' && hasPerm('onboarding_desk') && (
            <EmployeeOnboardingView
              assessments={assessments}
              leads={leads}
              staffDirectory={staffDirectory}
              currentUser={currentUser}
              initialSelectedId={crmFocusAssessmentId}
              initialDeskMode={crmDeskInitialMode}
              onRefreshAssessments={refreshAllStaffData}
              onOpenInItWorkbench={
                hasPerm('it_workbench')
                  ? (item) => void handleSelectAssessment(item, 'workbench')
                  : undefined
              }
              onConvertLeadToIntake={
                hasPerm('batch_upload')
                  ? (lead) => {
                      setLeadConversionContext({
                        leadId: lead.id,
                        prefill: {
                          clientName: lead.fullName,
                          clientEmail: lead.email,
                          birthPlace: lead.city,
                        },
                      });
                      setActiveView('batch_intake');
                    }
                  : undefined
              }
            />
          )}

          {activeView === 'assessments' && (hasPerm('it_workbench') || hasPerm('onboarding_desk')) && (
            <AssessmentsListView
              assessments={assessments}
              loading={loadingAssessments}
              currentUser={currentUser}
              staffDirectory={staffDirectory}
              onSelectAssessment={(item) =>
                void handleSelectAssessment(
                  item,
                  hasPerm('it_workbench') ? 'workbench' : 'employee_desk'
                )
              }
              onOpenReportPreview={
                hasPerm('report_export_delivery')
                  ? (item) => void handleSelectAssessment(item, 'report')
                  : undefined
              }
              onOpenClient360={(item) => setClient360AssessmentId(item.id)}
              onOpenBatchOnboarding={() =>
                setActiveView(hasPerm('batch_upload') ? 'batch_intake' : 'employee_desk')
              }
              onRefreshAssessments={refreshAllStaffData}
            />
          )}

          {activeView === 'batch_intake' && hasPerm('batch_upload') && (
            <BatchIntakeView
              mode="staff"
              initialPrefill={leadConversionContext?.prefill || initialHandoff.prefill}
              onCancel={() => {
                setLeadConversionContext(null);
                setActiveView(
                  hasPerm('onboarding_desk') || hasPerm('it_workbench')
                    ? 'dashboard'
                    : 'profile'
                );
              }}
              onCompleteBatchOnboarding={handleCompleteStaffBatchOnboarding}
            />
          )}

          {activeView === 'workbench' && hasPerm('it_workbench') && (
            <SkillWorkbench
              assessment={selectedAssessment}
              assessments={assessments}
              staffDirectory={staffDirectory}
              skills={skillsMap}
              lockedReport={lockedReport}
              currentUser={currentUser}
              onSelectClient={(item) => void handleSelectAssessment(item, 'workbench')}
              onRefreshAssessments={refreshAllStaffData}
              onReloadReport={async () => {
                if (selectedAssessment) {
                  await loadAssessmentDetail(selectedAssessment);
                }
              }}
              onSaveSkill={handleSaveSkill}
              onLockCoreAndSave={handleLockCoreAndSave}
              onFinalizeReport={handleFinalizeReport}
              onOpenReportPreview={() => setActiveView('report')}
              onOpenSkillModels={() => setActiveView('skills')}
              onOpenAddClient={
                hasPerm('batch_upload')
                  ? () => {
                      setLeadConversionContext(null);
                      setActiveView('batch_intake');
                    }
                  : undefined
              }
            />
          )}

          {activeView === 'counselling' && hasPerm('counselling_portal') && (
            <CounsellingPortalView
              assessments={assessments}
              currentUser={currentUser}
              canExportOrEmail={hasPerm('report_export_delivery')}
              onRefreshAssessments={refreshAllStaffData}
              onReconnectWorkspace={handleReconnectWorkspace}
              onOpenFullA4Report={(item) => void handleSelectAssessment(item, 'report')}
            />
          )}

          {activeView === 'report' && selectedAssessment && hasPerm('report_export_delivery') && (
            <ReportPreviewView
              assessment={selectedAssessment}
              report={lockedReport}
              currentUser={currentUser}
              onBackToWorkbench={() =>
                setActiveView(
                  hasPerm('it_workbench') ? 'workbench' : 'counselling'
                )
              }
              onUpdateDeliveryStatus={handleUpdateDeliveryStatus}
              onReportRestored={async () => {
                const refreshed = await AssessmentRepository.getLockedReport(selectedAssessment.id);
                setLockedReport(refreshed);
                await refreshAllStaffData();
              }}
              onOpenTemplateEditor={
                hasPerm('team_admin_panel') ||
                hasPerm('it_workbench') ||
                hasPerm('report_export_delivery')
                  ? () => setActiveView('report_template')
                  : undefined
              }
            />
          )}

          {activeView === 'notifications' && hasPerm('notifications_birthdays') && (
            <NotificationsView
              assessments={assessments}
              currentUser={currentUser}
              onRefreshAssessments={refreshAllStaffData}
              onSelectAssessment={(item) =>
                void handleSelectAssessment(
                  item,
                  hasPerm('counselling_portal') && !hasPerm('it_workbench')
                    ? 'counselling'
                    : hasPerm('it_workbench')
                      ? 'workbench'
                      : 'employee_desk'
                )
              }
            />
          )}

          {activeView === 'skills' &&
            (hasPerm('skills_zip_editor') || hasPerm('it_workbench') || hasPerm('counselling_portal')) && (
              <SkillsReferenceView
                currentUser={currentUser}
                isCloudSignedIn={true}
                canEditSkillsOverride={hasPerm('skills_zip_editor')}
                initialSelectedSkillId={focusedSkillId}
                onSkillDefinitionsChanged={setSkillDefs}
              />
            )}

          {activeView === 'team' && hasPerm('team_admin_panel') && (
            <TeamGovernanceView
              currentUser={currentUser}
              activeAssessment={selectedAssessment}
              onMemberUpdated={async () => {
                const updatedProfile = await AssessmentRepository.ensureCurrentUserProfile(
                  signInIntentRef.current
                );
                setCurrentUser(updatedProfile);
              }}
            />
          )}

          {activeView === 'report_template' &&
            (hasPerm('team_admin_panel') ||
              hasPerm('it_workbench') ||
              hasPerm('report_export_delivery')) && (
              <ReportTemplateStudioView currentUser={currentUser} />
            )}

          {activeView === 'design_studio' && hasPerm('team_admin_panel') && (
            <EkasaDesignStudioView />
          )}

          {activeView === 'profile' && (
            <ProfileSettingsView
              currentUser={currentUser}
              onProfileUpdated={(updated) => setCurrentUser(updated)}
            />
          )}

          {activeView === 'client_portal' && hasPerm('client_portal_access') && (
            <ClientPortalView
              currentUser={currentUser}
              onSignOut={() => void handleSignOut()}
              onSuperAdminResetPreview={() => setActiveView(defaultViewForMember(currentUser))}
            />
          )}
          </div>
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[var(--ek-surface)] border-t border-[var(--ek-border)] flex items-center justify-around h-14 px-1">
          {visibleNavItems
            .filter((item) => item.group === 'Daily')
            .map((item) => {
              const Icon = item.icon;
              const active = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveView(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold ${
                    active ? 'text-[var(--ek-primary)]' : 'text-[var(--ek-muted)]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="truncate max-w-[64px]">{item.shortLabel || item.label}</span>
                  {item.id === 'notifications' && alertCount > 0 && (
                    <span className="absolute top-1 right-[22%] text-[9px] font-mono font-bold text-[var(--ek-primary)]">
                      {alertCount}
                    </span>
                  )}
                </button>
              );
            })}
        </nav>
        {/* Slide-Over Client 360 Drawer */}
        {activeClient360 && (
          <Client360Drawer
            assessment={activeClient360}
            currentUser={currentUser}
            staffDirectory={staffDirectory}
            onClose={() => setClient360AssessmentId(null)}
            onRefreshAssessments={refreshAllStaffData}
            onOpenWorkbench={
              hasPerm('it_workbench')
                ? (item) => {
                    setClient360AssessmentId(null);
                    void handleSelectAssessment(item, 'workbench');
                  }
                : undefined
            }
            onOpenReport={
              hasPerm('report_export_delivery')
                ? (item) => {
                    setClient360AssessmentId(null);
                    void handleSelectAssessment(item, 'report');
                  }
                : undefined
            }
            onDeletedAssessment={(deletedId) => {
              if (selectedAssessment?.id === deletedId) {
                setSelectedAssessment(null);
                setLockedReport(null);
                setSkillsMap({});
                if (activeView === 'workbench' || activeView === 'report') {
                  setActiveView('assessments');
                }
              }
              setClient360AssessmentId(null);
            }}
          />
        )}
      </div>
    </div>
  );
}

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

export default function App() {
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const appTree = (
    <>
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      <EkasaWorkspace />
    </>
  );

  return (
    <ErrorBoundary>
      {GOOGLE_MAPS_API_KEY ? (
        <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="en" region="IN">
          {appTree}
        </APIProvider>
      ) : (
        appTree
      )}
    </ErrorBoundary>
  );
}
