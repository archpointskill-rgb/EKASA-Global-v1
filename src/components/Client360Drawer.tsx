import { useEffect, useState } from 'react';
import {
  X,
  UserCheck,
  Image as ImageIcon,
  History,
  Trash2,
  Save,
  Upload,
  Eye,
  FileText,
  SlidersHorizontal,
  MessageCircle,
  Share2,
  Check,
  AlertTriangle,
  RotateCcw,
  Calendar,
  CreditCard,
  Clock,
} from 'lucide-react';
import type {
  AssessmentMediaId,
  AssessmentMediaRecord,
  AuditLogEntry,
  ClientAssessment,
  DeliveryStatus,
  PaymentStatus,
  ReportVersionRecord,
  StaffDirectoryEntry,
  TeamMember,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { compressImageFile } from '../utils/imageCompression';
import {
  buildClientStatusUrl,
  buildOnboardingWhatsAppMessage,
  buildWhatsAppUrl,
} from '../utils/clientMessaging';

interface Client360DrawerProps {
  assessment: ClientAssessment | null;
  currentUser: TeamMember;
  staffDirectory: StaffDirectoryEntry[];
  onClose: () => void;
  onRefreshAssessments: () => Promise<void>;
  onOpenWorkbench?: (assessment: ClientAssessment) => void;
  onOpenReport?: (assessment: ClientAssessment) => void;
  onDeletedAssessment?: (assessmentId: string) => void;
}

const MEDIA_SLOTS: Array<{ id: AssessmentMediaId; label: string }> = [
  { id: 'face', label: 'Face Portrait' },
  { id: 'palm_front', label: 'Right Palm' },
  { id: 'palm_secondary', label: 'Left Palm' },
  { id: 'handwriting', label: 'Handwriting' },
  { id: 'genius_insights', label: 'Genius Insights' },
];

function formatTimestamp(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? ts : d.toLocaleString();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    const secs = Number((ts as { seconds?: number }).seconds);
    if (!Number.isNaN(secs)) return new Date(secs * 1000).toLocaleString();
  }
  return '—';
}

export function Client360Drawer({
  assessment,
  currentUser,
  staffDirectory,
  onClose,
  onRefreshAssessments,
  onOpenWorkbench,
  onOpenReport,
  onDeletedAssessment,
}: Client360DrawerProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'media' | 'timeline' | 'versions'>('profile');

  // Editable profile fields
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [anniversaryDate, setAnniversaryDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('pending');
  const [paymentRef, setPaymentRef] = useState('');
  const [assignedCounsellorUid, setAssignedCounsellorUid] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>('not_sent');

  // Loaded subcollections
  const [mediaMap, setMediaMap] = useState<Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [versions, setVersions] = useState<ReportVersionRecord[]>([]);
  const [loadingSubdata, setLoadingSubdata] = useState(false);

  // Actions & confirmations
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [zoomedMedia, setZoomedMedia] = useState<AssessmentMediaRecord | null>(null);
  const [confirmDeleteMedia, setConfirmDeleteMedia] = useState<AssessmentMediaId | null>(null);
  const [confirmDeleteRecord, setConfirmDeleteRecord] = useState(false);

  const isAdmin = currentUser.role === 'super_admin' || currentUser.role === 'admin';
  const hasReport = assessment?.stage === 'core_locked' || assessment?.stage === 'finalized';

  useEffect(() => {
    if (!assessment) return;
    setClientName(assessment.clientName || '');
    setClientEmail(assessment.clientEmail || '');
    setClientPhone(assessment.clientPhone || '');
    setAnniversaryDate(assessment.anniversaryDate || '');
    setPaymentStatus(assessment.paymentStatus || 'pending');
    setPaymentRef(assessment.paymentRef || '');
    setAssignedCounsellorUid(assessment.assignedCounsellorUid || '');
    setDeliveryStatus(assessment.deliveryStatus || 'not_sent');
    setFeedback(null);
    setError(null);
    setConfirmDeleteMedia(null);
    setConfirmDeleteRecord(false);

    let active = true;
    setLoadingSubdata(true);
    Promise.all([
      AssessmentRepository.getAssessmentMedia(assessment.id).catch(() => ({})),
      AssessmentRepository.listAuditLogs(assessment.id).catch(() => []),
      AssessmentRepository.listReportVersions(assessment.id).catch(() => []),
    ])
      .then(([m, logs, vers]) => {
        if (!active) return;
        setMediaMap(m);
        setAuditLogs(logs);
        setVersions(vers);
      })
      .finally(() => {
        if (active) setLoadingSubdata(false);
      });

    return () => {
      active = false;
    };
  }, [assessment?.id]);

  if (!assessment) return null;

  const counsellors = staffDirectory.filter(
    (s) => s.status === 'active' && (s.role === 'counsellor' || s.role === 'admin' || s.role === 'super_admin')
  );

  const handleSaveProfile = async () => {
    setBusy('save_profile');
    setError(null);
    setFeedback(null);
    try {
      await AssessmentRepository.updateClientBasicDetails(
        assessment.id,
        {
          clientName,
          clientEmail,
          clientPhone,
          anniversaryDate,
          paymentStatus,
          paymentRef,
          assignedCounsellorUid,
          deliveryStatus,
        },
        currentUser
      );
      await onRefreshAssessments();
      const logs = await AssessmentRepository.listAuditLogs(assessment.id).catch(() => []);
      setAuditLogs(logs);
      setFeedback('Client profile details saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save client profile.');
    } finally {
      setBusy(null);
    }
  };

  const handleUploadMedia = async (mediaId: AssessmentMediaId, file: File) => {
    setBusy(`upload_${mediaId}`);
    setError(null);
    setFeedback(null);
    try {
      const compressed = await compressImageFile(file, 920, 0.78);
      await AssessmentRepository.saveAssessmentMediaItem(assessment.id, {
        mediaId,
        fileName: compressed.fileName,
        mimeType: compressed.mimeType,
        dataUrl: compressed.dataUrl,
      });
      setMediaMap((prev) => ({
        ...prev,
        [mediaId]: {
          mediaId,
          fileName: compressed.fileName,
          mimeType: compressed.mimeType,
          dataUrl: compressed.dataUrl,
          uploadedAt: new Date().toISOString(),
        },
      }));
      setFeedback(`Uploaded ${compressed.fileName} cleanly.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload image.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteMedia = async (mediaId: AssessmentMediaId) => {
    setBusy(`delete_${mediaId}`);
    setError(null);
    setFeedback(null);
    try {
      await AssessmentRepository.deleteAssessmentMediaItem(assessment.id, mediaId, currentUser);
      setMediaMap((prev) => {
        const next = { ...prev };
        delete next[mediaId];
        return next;
      });
      setConfirmDeleteMedia(null);
      const logs = await AssessmentRepository.listAuditLogs(assessment.id).catch(() => []);
      setAuditLogs(logs);
      setFeedback('Junk file removed from client dossier.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete uploaded file.');
    } finally {
      setBusy(null);
    }
  };

  const handleRestoreVersion = async (ver: ReportVersionRecord) => {
    setBusy(`restore_${ver.versionId}`);
    setError(null);
    setFeedback(null);
    try {
      await AssessmentRepository.restoreReportVersion(assessment.id, ver, currentUser);
      await onRefreshAssessments();
      setFeedback(`Restored report snapshot v${ver.versionNumber} (${ver.label}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to restore version.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteVersion = async (versionId: string) => {
    setBusy(`delver_${versionId}`);
    setError(null);
    try {
      await AssessmentRepository.deleteReportVersion(assessment.id, versionId);
      setVersions((prev) => prev.filter((v) => v.versionId !== versionId));
      setFeedback('Removed old report snapshot.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete snapshot.');
    } finally {
      setBusy(null);
    }
  };

  const handleDeleteEntireRecord = async () => {
    setBusy('delete_record');
    setError(null);
    try {
      await AssessmentRepository.deleteAssessmentCascade(assessment);
      onDeletedAssessment?.(assessment.id);
      await onRefreshAssessments();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete client record.');
    } finally {
      setBusy(null);
    }
  };

  const handleCopyTracker = async () => {
    try {
      const token = await AssessmentRepository.ensureAndSyncClientStatusLink(assessment);
      const url = buildClientStatusUrl(token);
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setError('Unable to copy tracking link.');
    }
  };

  const uploadedCount = MEDIA_SLOTS.filter((s) => Boolean(mediaMap[s.id])).length;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-[1px]">
      <div
        className="flex-1"
        onClick={onClose}
        aria-label="Close Client 360 Drawer"
      />
      <aside className="w-full max-w-2xl bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col overflow-hidden">
        {/* Top Drawer Header */}
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50/70 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono text-xs font-semibold text-[#1E3A5F] bg-[#EEF3F8] px-2 py-0.5 rounded">
                {assessment.clientCode}
              </span>
              <span className="text-xs font-medium text-teal-700 capitalize">
                {assessment.stage.replace('_', ' ')}
              </span>
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs text-slate-600 font-mono tabular-nums">
                {assessment.skillsConfirmedCount}/5 Core Models
              </span>
            </div>
            <h2 className="ek-display text-2xl font-bold text-slate-900 truncate mt-1">
              {assessment.clientName}
            </h2>
            <p className="text-xs text-slate-500 truncate">
              {assessment.birthDate} {assessment.birthTime} · {assessment.birthPlace}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded-md"
            title="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Quick Action Bar */}
        <div className="px-6 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center gap-2 shrink-0">
          {onOpenWorkbench && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenWorkbench(assessment);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Open Assessment</span>
            </button>
          )}
          {hasReport && onOpenReport && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenReport(assessment);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 rounded-md hover:bg-teal-800"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Open Final Report</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopyTracker()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Share2 className="w-3.5 h-3.5" />}
            <span>{copiedLink ? 'Tracking Link Copied' : 'Copy Client Link'}</span>
          </button>
          {assessment.clientPhone && (
            <a
              href={buildWhatsAppUrl(
                assessment.clientPhone,
                buildOnboardingWhatsAppMessage(assessment)
              )}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>WhatsApp</span>
            </a>
          )}
        </div>

        {/* Sub-Tabs */}
        <div className="px-6 border-b border-slate-200 flex items-center gap-5 bg-white shrink-0">
          {[
            { id: 'profile', label: 'Client Profile', icon: UserCheck },
            { id: 'media', label: `Files (${uploadedCount}/5)`, icon: ImageIcon },
            { id: 'timeline', label: `Activity (${auditLogs.length})`, icon: History },
            { id: 'versions', label: `Versions & Cleanup`, icon: Trash2 },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`py-3 text-xs font-semibold border-b-2 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-[#1E3A5F] text-[#1E3A5F]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5 bg-slate-50/40">
          {feedback && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800">
              {feedback}
            </div>
          )}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-700">
              {error}
            </div>
          )}

          {/* TAB 1: PROFILE & EDIT */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Contact &amp; Personal Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp / Phone</label>
                    <input
                      type="text"
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Anniversary Date</label>
                    <input
                      type="date"
                      value={anniversaryDate}
                      onChange={(e) => setAnniversaryDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-teal-700" />
                  <span>Payment, Counsellor &amp; Delivery</span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Payment Status</label>
                    <select
                      value={paymentStatus}
                      onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="verified">Verified</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Payment Ref / UTR</label>
                    <input
                      type="text"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="UPI / Receipt No."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Assigned Counsellor</label>
                    <select
                      value={assignedCounsellorUid}
                      onChange={(e) => setAssignedCounsellorUid(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      <option value={assessment.assignedCounsellorUid}>Current Assignee</option>
                      {counsellors.map((c) => (
                        <option key={c.uid} value={c.uid}>
                          {c.displayName} ({c.role.replace('_', ' ')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Delivery Status</label>
                    <select
                      value={deliveryStatus}
                      onChange={(e) => setDeliveryStatus(e.target.value as DeliveryStatus)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                    >
                      <option value="not_sent">Not Sent</option>
                      <option value="emailed">Emailed</option>
                      <option value="counselled">Counselled &amp; Delivered</option>
                    </select>
                  </div>
                </div>

                {assessment.counsellingSession?.scheduledStartIso && (
                  <div className="p-3 bg-teal-50/70 border border-teal-200 rounded-md text-xs flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-teal-900">
                      <Calendar className="w-4 h-4 shrink-0" />
                      <span>
                        Scheduled Meet:{' '}
                        <strong>
                          {new Date(assessment.counsellingSession.scheduledStartIso).toLocaleString()}
                        </strong>
                      </span>
                    </div>
                    {assessment.counsellingSession.meetLink && (
                      <a
                        href={assessment.counsellingSession.meetLink}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-teal-800 underline shrink-0"
                      >
                        Join Meet
                      </a>
                    )}
                  </div>
                )}

                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={busy === 'save_profile'}
                    onClick={() => void handleSaveProfile()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-60"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{busy === 'save_profile' ? 'Saving...' : 'Save Changes'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FILES & MEDIA (WITH JUNK FILE DELETE) */}
          {activeTab === 'media' && (
            <div className="space-y-3">
              <p className="text-xs text-slate-600">
                Inspect client photos, upload replacements, or remove blurry / wrong / junk images immediately.
              </p>
              {loadingSubdata ? (
                <div className="p-6 text-center text-xs text-slate-500">Loading client files...</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {MEDIA_SLOTS.map((slot) => {
                    const rec = mediaMap[slot.id];
                    const confirming = confirmDeleteMedia === slot.id;
                    return (
                      <div
                        key={slot.id}
                        className="bg-white border border-slate-200 rounded-lg p-3 flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900">{slot.label}</span>
                          <span className="text-[11px] text-slate-500 truncate max-w-[130px]">
                            {rec ? rec.fileName : 'Empty'}
                          </span>
                        </div>

                        {rec ? (
                          <div className="relative aspect-[4/3] bg-slate-100 rounded border border-slate-200 overflow-hidden group">
                            <img
                              src={rec.dataUrl}
                              alt={slot.label}
                              className="w-full h-full object-cover cursor-pointer"
                              onClick={() => setZoomedMedia(rec)}
                            />
                            <button
                              type="button"
                              onClick={() => setZoomedMedia(rec)}
                              className="absolute bottom-2 right-2 px-2 py-1 text-[11px] font-medium bg-slate-900/75 text-white rounded inline-flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Zoom</span>
                            </button>
                          </div>
                        ) : (
                          <div className="aspect-[4/3] bg-slate-50 rounded border border-dashed border-slate-300 flex items-center justify-center text-xs text-slate-400">
                            No file uploaded
                          </div>
                        )}

                        {confirming ? (
                          <div className="p-2 bg-red-50 border border-red-200 rounded flex items-center justify-between gap-2">
                            <span className="text-[11px] font-medium text-red-800">Delete file?</span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMedia(null)}
                                className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded text-slate-700"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                disabled={busy === `delete_${slot.id}`}
                                onClick={() => void handleDeleteMedia(slot.id)}
                                className="px-2 py-1 text-[11px] font-semibold bg-red-700 text-white rounded hover:bg-red-800"
                              >
                                {busy === `delete_${slot.id}` ? 'Deleting...' : 'Confirm'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <label className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] border border-slate-200 rounded cursor-pointer hover:bg-slate-200/70">
                              <Upload className="w-3.5 h-3.5" />
                              <span>{rec ? 'Replace' : 'Upload'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) void handleUploadMedia(slot.id, f);
                                  e.target.value = '';
                                }}
                              />
                            </label>
                            {rec && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteMedia(slot.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100"
                                title="Delete junk or wrong file"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CHRONOLOGICAL ACTIVITY TIMELINE */}
          {activeTab === 'timeline' && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Chronological Activity Log
                </h3>
                <span className="text-[11px] font-mono text-slate-400">{auditLogs.length} events</span>
              </div>
              {loadingSubdata ? (
                <p className="text-xs text-slate-500 py-6 text-center">Loading activity timeline...</p>
              ) : auditLogs.length === 0 ? (
                <p className="text-xs text-slate-500 py-6 text-center">No activity events recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {auditLogs.map((entry, idx) => (
                    <div key={entry.id || idx} className="py-2.5 flex items-start gap-3">
                      <div className="w-2 h-2 rounded-full bg-[#1E3A5F] mt-1.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="text-xs font-semibold text-slate-900">
                            {entry.action.replace(/_/g, ' ')}
                          </span>
                          <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {formatTimestamp(entry.createdAt)}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mt-0.5">{entry.detail}</p>
                        <div className="text-[11px] text-slate-400 mt-0.5">By {entry.actorName}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: REPORT VERSIONS & JUNK CLEANUP */}
          {activeTab === 'versions' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Saved Report Version History
                </h3>
                {versions.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No archived report snapshots yet. Snapshots are created automatically whenever a report is built or saved in Report Preview.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {versions.map((v) => (
                      <div key={v.versionId} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900">
                            v{v.versionNumber} · {v.label}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {v.coreData.birdCombinationLabel} · Hash {v.integrityHash.slice(0, 10)} · {v.lockedByName}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busy === `restore_${v.versionId}`}
                            onClick={() => void handleRestoreVersion(v)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] rounded hover:bg-slate-200"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Restore</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy === `delver_${v.versionId}`}
                            onClick={() => void handleDeleteVersion(v.versionId)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded hover:bg-red-100"
                            title="Delete old snapshot"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Danger Zone: Delete Junk / Test Record */}
              <div className="bg-red-50/60 border border-red-200 rounded-lg p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-xs font-bold text-red-900 uppercase tracking-wide">
                      Delete Junk / Test Client Record
                    </h3>
                    <p className="text-xs text-red-800 mt-1">
                      Permanently deletes this client dossier along with all uploaded photos, skill forms, report snapshots, and tracking links. This cannot be undone.
                    </p>
                  </div>
                </div>

                {!isAdmin ? (
                  <p className="text-xs text-red-700 font-medium">
                    Only Administrators or Super Admins can permanently delete client dossiers.
                  </p>
                ) : confirmDeleteRecord ? (
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteRecord(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={busy === 'delete_record'}
                      onClick={() => void handleDeleteEntireRecord()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800 disabled:opacity-60"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{busy === 'delete_record' ? 'Deleting...' : 'Permanently Delete Record'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteRecord(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-red-700 bg-white border border-red-300 rounded-md hover:bg-red-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete Junk Client Record</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Lightbox for zoomed image */}
      {zoomedMedia && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/85 flex items-center justify-center p-6"
          onClick={() => setZoomedMedia(null)}
        >
          <div className="max-w-3xl w-full bg-white rounded-lg overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="px-4 py-2.5 border-b border-slate-200 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-900">{zoomedMedia.fileName}</span>
              <button
                type="button"
                onClick={() => setZoomedMedia(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 bg-slate-100 flex items-center justify-center max-h-[75vh] overflow-auto">
              <img src={zoomedMedia.dataUrl} alt={zoomedMedia.fileName} className="max-h-[68vh] object-contain" />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
