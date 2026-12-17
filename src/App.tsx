/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  FolderKanban,
  SlidersHorizontal,
  FileText,
  BookOpen,
  ShieldCheck,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './services/firebase';
import { AssessmentRepository } from './services/AssessmentRepository';
import type {
  ClientAssessment,
  LockedReportDocument,
  SkillId,
  SkillVerificationRecord,
  TeamMember,
} from './types/ekasa';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthGate } from './components/AuthGate';
import { AssessmentsListView } from './components/AssessmentsListView';
import { SkillWorkbench } from './components/SkillWorkbench';
import { ReportPreviewView } from './components/ReportPreviewView';
import { SkillsReferenceView } from './components/SkillsReferenceView';
import { TeamGovernanceView } from './components/TeamGovernanceView';

type WorkspaceView =
  | 'assessments'
  | 'workbench'
  | 'report'
  | 'skills'
  | 'team';

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: typeof FolderKanban;
  requiresAssessment?: boolean;
}> = [
  { id: 'assessments', label: 'Client Dossiers', icon: FolderKanban },
  { id: 'workbench', label: 'Verification Workbench', icon: SlidersHorizontal, requiresAssessment: true },
  { id: 'report', label: 'A4 Advisory Report', icon: FileText, requiresAssessment: true },
  { id: 'skills', label: 'Skill Rulebooks', icon: BookOpen },
  { id: 'team', label: 'Team & Governance', icon: ShieldCheck },
];

function EkasaWorkspace() {
  const [authLoading, setAuthLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [currentUser, setCurrentUser] = useState<TeamMember | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeView, setActiveView] = useState<WorkspaceView>('assessments');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [assessments, setAssessments] = useState<ClientAssessment[]>([]);
  const [loadingAssessments, setLoadingAssessments] = useState(false);
  const [selectedAssessment, setSelectedAssessment] = useState<ClientAssessment | null>(null);
  const [skillsMap, setSkillsMap] = useState<Partial<Record<SkillId, SkillVerificationRecord>>>({});
  const [lockedReport, setLockedReport] = useState<LockedReportDocument | null>(null);

  const refreshAssessments = useCallback(async (member: TeamMember) => {
    setLoadingAssessments(true);
    try {
      const list = await AssessmentRepository.listAssessments(member);
      setAssessments(list);
      setSelectedAssessment((prev) =>
        prev ? list.find((item) => item.id === prev.id) ?? prev : null
      );
    } finally {
      setLoadingAssessments(false);
    }
  }, []);

  const loadAssessmentDetail = useCallback(async (assessment: ClientAssessment) => {
    setSelectedAssessment(assessment);
    const [loadedSkills, loadedReport] = await Promise.all([
      AssessmentRepository.getSkills(assessment.id),
      AssessmentRepository.getLockedReport(assessment.id),
    ]);
    setSkillsMap(loadedSkills);
    setLockedReport(loadedReport);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthError(null);
      if (!user) {
        setIsAuthenticated(false);
        setCurrentUser(null);
        setAssessments([]);
        setSelectedAssessment(null);
        setAuthLoading(false);
        return;
      }

      setIsAuthenticated(true);
      try {
        const profile = await AssessmentRepository.ensureCurrentUserProfile();
        setCurrentUser(profile);
        if (profile.status === 'active') {
          await refreshAssessments(profile);
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Unable to initialize practitioner profile.');
      } finally {
        setAuthLoading(false);
      }
    });

    return unsubscribe;
  }, [refreshAssessments]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSelectAssessment = async (assessment: ClientAssessment) => {
    await loadAssessmentDetail(assessment);
    setActiveView('workbench');
    setMobileMenuOpen(false);
  };

  const handleCreateAssessment = async (input: {
    clientName: string;
    gender: 'female' | 'male' | 'other';
    birthDate: string;
    birthTime: string;
    birthPlace: string;
    latitude: number;
    longitude: number;
    timezoneOffset: number;
  }) => {
    if (!currentUser) return;
    const created = await AssessmentRepository.createAssessment(input, currentUser);
    await refreshAssessments(currentUser);
    await loadAssessmentDetail(created);
    setActiveView('workbench');
  };

  const handleSaveSkill = async (
    skill: SkillVerificationRecord,
    confirmedCountAfter: number
  ) => {
    if (!currentUser || !selectedAssessment) return;
    await AssessmentRepository.saveSkillVerification(
      selectedAssessment.id,
      skill,
      confirmedCountAfter,
      currentUser
    );
    await Promise.all([
      loadAssessmentDetail(selectedAssessment),
      refreshAssessments(currentUser),
    ]);
  };

  const handleLockCoreAndSave = async (
    report: Omit<LockedReportDocument, 'createdAt' | 'updatedAt'>,
    isExisting: boolean
  ) => {
    if (!currentUser || !selectedAssessment) return;
    await AssessmentRepository.saveLockedReport(
      selectedAssessment.id,
      report,
      isExisting,
      currentUser
    );
    await Promise.all([
      loadAssessmentDetail(selectedAssessment),
      refreshAssessments(currentUser),
    ]);
  };

  const handleFinalizeReport = async (phrasing: LockedReportDocument['phrasing']) => {
    if (!currentUser || !selectedAssessment) return;
    await AssessmentRepository.finalizeReport(selectedAssessment.id, phrasing, currentUser);
    await Promise.all([
      loadAssessmentDetail(selectedAssessment),
      refreshAssessments(currentUser),
    ]);
  };

  if (authLoading || !isAuthenticated || !currentUser || currentUser.status !== 'active') {
    return (
      <AuthGate
        loading={authLoading}
        isAuthenticated={isAuthenticated}
        member={currentUser}
        errorMessage={authError}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const activeNavTitle =
    NAV_ITEMS.find((n) => n.id === activeView)?.label || 'Workspace';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 bg-white border-r border-slate-200 shrink-0">
        <div className="h-14 px-5 border-b border-slate-200 flex items-center">
          <span className="text-lg font-bold tracking-tight text-[#1E3A5F] whitespace-nowrap">
            EKASA Global
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const disabled = Boolean(item.requiresAssessment && !selectedAssessment);
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => setActiveView(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#1E3A5F] text-white'
                    : disabled
                      ? 'text-slate-300 cursor-not-allowed'
                      : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 truncate">
              {currentUser.displayName}
            </div>
            <div className="text-xs text-slate-500 truncate">
              {currentUser.role} · {currentUser.email}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Breadcrumb Bar */}
        <header className="no-print h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded"
              aria-label="Toggle navigation"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="flex items-center gap-2 text-sm text-slate-600 truncate">
              <span className="font-medium text-slate-900">{activeNavTitle}</span>
              {selectedAssessment && (activeView === 'workbench' || activeView === 'report') && (
                <>
                  <span aria-hidden="true">/</span>
                  <span className="truncate font-mono text-xs text-slate-500">
                    {selectedAssessment.clientCode} ({selectedAssessment.clientName})
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {selectedAssessment && activeView !== 'assessments' && (
              <button
                type="button"
                onClick={() => setActiveView('assessments')}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
              >
                All Dossiers
              </button>
            )}
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="no-print lg:hidden bg-white border-b border-slate-200 p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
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
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium rounded-md ${
                    activeView === item.id
                      ? 'bg-[#1E3A5F] text-white'
                      : disabled
                        ? 'text-slate-300'
                        : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeView === 'assessments' && (
            <AssessmentsListView
              assessments={assessments}
              loading={loadingAssessments}
              onSelectAssessment={(item) => void handleSelectAssessment(item)}
              onCreateAssessment={handleCreateAssessment}
            />
          )}

          {activeView === 'workbench' && selectedAssessment && (
            <SkillWorkbench
              assessment={selectedAssessment}
              skills={skillsMap}
              lockedReport={lockedReport}
              currentUser={currentUser}
              onSaveSkill={handleSaveSkill}
              onLockCoreAndSave={handleLockCoreAndSave}
              onFinalizeReport={handleFinalizeReport}
              onOpenReportPreview={() => setActiveView('report')}
            />
          )}

          {activeView === 'report' && selectedAssessment && (
            <ReportPreviewView
              assessment={selectedAssessment}
              report={lockedReport}
              onBackToWorkbench={() => setActiveView('workbench')}
            />
          )}

          {activeView === 'skills' && <SkillsReferenceView />}

          {activeView === 'team' && (
            <TeamGovernanceView
              currentUser={currentUser}
              activeAssessment={selectedAssessment}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <EkasaWorkspace />
    </ErrorBoundary>
  );
}
