import { useEffect, useState } from 'react';
import { Shield, History } from 'lucide-react';
import type {
  AuditLogEntry,
  ClientAssessment,
  MemberStatus,
  TeamMember,
  TeamRole,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';

interface TeamGovernanceViewProps {
  currentUser: TeamMember;
  activeAssessment: ClientAssessment | null;
}

export function TeamGovernanceView({
  currentUser,
  activeAssessment,
}: TeamGovernanceViewProps) {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = currentUser.role === 'admin';

  const loadMembers = async () => {
    if (!isAdmin) return;
    setLoadingMembers(true);
    try {
      const list = await AssessmentRepository.listTeamMembers();
      setMembers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load team directory.');
    } finally {
      setLoadingMembers(false);
    }
  };

  useEffect(() => {
    void loadMembers();
  }, [isAdmin]);

  useEffect(() => {
    if (!activeAssessment) {
      setAuditLogs([]);
      return;
    }
    setLoadingLogs(true);
    AssessmentRepository.listAuditLogs(activeAssessment.id)
      .then(setAuditLogs)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load audit trail.'))
      .finally(() => setLoadingLogs(false));
  }, [activeAssessment?.id]);

  const handleUpdateMember = async (
    targetUid: string,
    role: TeamRole,
    status: MemberStatus
  ) => {
    setError(null);
    try {
      await AssessmentRepository.updateTeamMemberRoleAndStatus(targetUid, role, status);
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update practitioner permissions.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
          Team Governance &amp; Audit Trail
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Role-based practitioner access control, pending seat approvals, and immutable assessment audit logs.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Team Directory (Admin Only) */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#1E3A5F]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Practitioner Access Directory
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Your Role: <strong className="text-slate-800">{currentUser.role}</strong>
          </span>
        </div>

        {!isAdmin ? (
          <div className="p-6 text-xs text-slate-600">
            Only Practice Administrators can approve new team members or modify role assignments. Signed in as{' '}
            <strong>{currentUser.displayName}</strong> ({currentUser.email}).
          </div>
        ) : loadingMembers ? (
          <div className="p-6 text-xs text-slate-500">Loading team directory...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Practitioner</th>
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4">Role</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Governance Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {members.map((m) => (
                  <tr key={m.uid}>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{m.displayName}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 font-mono">{m.email}</td>
                    <td className="py-2.5 px-4">
                      <select
                        disabled={m.uid === currentUser.uid}
                        value={m.role}
                        onChange={(e) =>
                          void handleUpdateMember(m.uid, e.target.value as TeamRole, m.status)
                        }
                        className="px-2 py-1 text-xs border border-slate-300 rounded bg-white disabled:opacity-60"
                      >
                        <option value="counsellor">Counsellor</option>
                        <option value="lead_practitioner">Lead Practitioner</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium">
                      <span
                        className={
                          m.status === 'active'
                            ? 'text-emerald-700'
                            : m.status === 'pending'
                              ? 'text-amber-700'
                              : 'text-red-700'
                        }
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      {m.uid !== currentUser.uid && (
                        <div className="inline-flex items-center gap-2">
                          {m.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleUpdateMember(m.uid, m.role, 'active')}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-emerald-700 rounded hover:bg-emerald-800"
                            >
                              Approve Seat
                            </button>
                          )}
                          {m.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleUpdateMember(m.uid, m.role, 'suspended')}
                              className="px-2.5 py-1 text-xs font-medium text-red-700 bg-white border border-red-200 rounded hover:bg-red-50"
                            >
                              Suspend
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Immutable Audit Trail */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-[#1E3A5F]" />
            <h2 className="text-sm font-semibold text-slate-900">
              Immutable Dossier Audit Trail
            </h2>
          </div>
          {activeAssessment && (
            <span className="text-xs font-mono text-slate-500">
              {activeAssessment.clientCode} · {activeAssessment.clientName}
            </span>
          )}
        </div>

        {!activeAssessment ? (
          <div className="p-6 text-xs text-slate-600">
            Select a client dossier from Client Dossiers to inspect its immutable verification and locking history.
          </div>
        ) : loadingLogs ? (
          <div className="p-6 text-xs text-slate-500">Loading audit events...</div>
        ) : auditLogs.length === 0 ? (
          <div className="p-6 text-xs text-slate-500">No audit events recorded yet.</div>
        ) : (
          <div className="divide-y divide-slate-200">
            {auditLogs.map((log, idx) => (
              <div key={log.id || idx} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                <div>
                  <span className="font-mono font-semibold text-slate-800">{log.action}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="text-slate-700">{log.detail}</span>
                </div>
                <div className="text-slate-500 shrink-0">
                  Actor: {log.actorName}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
