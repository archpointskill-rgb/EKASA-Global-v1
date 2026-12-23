import { useEffect, useMemo, useState } from 'react';
import {
  Search,
  User,
  ChevronDown,
  ChevronUp,
  Edit3,
  Save,
  X,
  Plus,
  CheckCircle2,
  FileText,
  Mail,
  Phone,
  MapPin,
  Calendar,
  CreditCard,
  Image as ImageIcon,
} from 'lucide-react';
import type {
  AssessmentMediaId,
  AssessmentMediaRecord,
  ClientAssessment,
  DeliveryStatus,
  PaymentStatus,
  StaffDirectoryEntry,
  TeamMember,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import { TimeInputAmPm } from './TimeInputAmPm';
import { BirthPlacePicker } from './BirthPlacePicker';
import { formatDateDDMMYYYY, formatTime12Hour } from '../utils/dateTimeFormat';

interface AssessmentClientHubProps {
  assessments: ClientAssessment[];
  selectedAssessment: ClientAssessment | null;
  staffDirectory: StaffDirectoryEntry[];
  currentUser: TeamMember;
  mediaMap: Partial<Record<AssessmentMediaId, AssessmentMediaRecord>>;
  versionsCount: number;
  onSelectClient: (assessment: ClientAssessment) => void;
  onRefreshAssessments: () => Promise<void>;
  onOpenAddClient?: () => void;
}

const STAGE_BADGE: Record<ClientAssessment['stage'], { label: string; cls: string }> = {
  client_submitted: { label: 'Submitted', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  onboarding_verified: { label: 'Verified', cls: 'bg-sky-50 text-sky-800 border-sky-200' },
  intake: { label: 'Intake', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
  skill_verification: { label: 'In Assessment', cls: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  core_locked: { label: 'Report Built', cls: 'bg-teal-50 text-teal-800 border-teal-200' },
  finalized: { label: 'Finalized', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
};

export function AssessmentClientHub({
  assessments,
  selectedAssessment,
  staffDirectory,
  currentUser,
  mediaMap,
  versionsCount,
  onSelectClient,
  onRefreshAssessments,
  onOpenAddClient,
}: AssessmentClientHubProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | 'needs_report' | 'has_report'>('all');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Editable client profile state
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [gender, setGender] = useState<'female' | 'male' | 'other'>('female');
  const [birthDate, setBirthDate] = useState('');
  const [birthTime, setBirthTime] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [latitude, setLatitude] = useState('26.9124');
  const [longitude, setLongitude] = useState('75.7873');
  const [altitude, setAltitude] = useState('');
  const [timezoneOffset, setTimezoneOffset] = useState('5.5');
  const [anniversaryDate, setAnniversaryDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('pending');
  const [paymentRef, setPaymentRef] = useState('');
  const [onboardingVerified, setOnboardingVerified] = useState(false);
  const [assignedCounsellorUid, setAssignedCounsellorUid] = useState('');
  const [deliveryStatus, setDeliveryStatus] = useState<DeliveryStatus>('not_sent');
  const [counsellingNotes, setCounsellingNotes] = useState('');
  const [reportNotes, setReportNotes] = useState('');

  useEffect(() => {
    if (!selectedAssessment) return;
    setClientName(selectedAssessment.clientName || '');
    setClientEmail(selectedAssessment.clientEmail || '');
    setClientPhone(selectedAssessment.clientPhone || '');
    setGender(selectedAssessment.gender || 'female');
    setBirthDate(selectedAssessment.birthDate || '');
    setBirthTime(selectedAssessment.birthTime || '');
    setBirthPlace(selectedAssessment.birthPlace || '');
    setLatitude(String(selectedAssessment.latitude ?? 26.9124));
    setLongitude(String(selectedAssessment.longitude ?? 75.7873));
    setAltitude(
      typeof selectedAssessment.altitude === 'number' ? String(selectedAssessment.altitude) : ''
    );
    setTimezoneOffset(String(selectedAssessment.timezoneOffset ?? 5.5));
    setAnniversaryDate(selectedAssessment.anniversaryDate || '');
    setPaymentStatus(selectedAssessment.paymentStatus || 'pending');
    setPaymentRef(selectedAssessment.paymentRef || '');
    setOnboardingVerified(Boolean(selectedAssessment.onboardingVerified));
    setAssignedCounsellorUid(selectedAssessment.assignedCounsellorUid || '');
    setDeliveryStatus(selectedAssessment.deliveryStatus || 'not_sent');
    setCounsellingNotes(selectedAssessment.counsellingNotes || '');
    setReportNotes(selectedAssessment.reportNotes || '');
    setEditing(false);
    setSaveNotice(null);
    setSaveError(null);
  }, [selectedAssessment]);

  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return assessments.filter((a) => {
      if (stageFilter === 'needs_report' && (a.stage === 'core_locked' || a.stage === 'finalized')) {
        return false;
      }
      if (stageFilter === 'has_report' && a.stage !== 'core_locked' && a.stage !== 'finalized') {
        return false;
      }
      if (!q) return true;
      return (
        a.clientName.toLowerCase().includes(q) ||
        a.clientCode.toLowerCase().includes(q) ||
        (a.clientEmail || '').toLowerCase().includes(q) ||
        (a.clientPhone || '').toLowerCase().includes(q) ||
        (a.birthPlace || '').toLowerCase().includes(q)
      );
    });
  }, [assessments, searchQuery, stageFilter]);

  const counsellorName = useMemo(() => {
    if (!selectedAssessment) return 'Unassigned';
    const match = staffDirectory.find((s) => s.uid === selectedAssessment.assignedCounsellorUid);
    return match ? match.displayName : selectedAssessment.ownerName || 'Assigned Staff';
  }, [selectedAssessment, staffDirectory]);

  const handleSaveClientInfo = async () => {
    if (!selectedAssessment) return;
    if (!clientName.trim()) {
      setSaveError('Client full name is required.');
      return;
    }
    setSaving(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      await AssessmentRepository.updateClientBasicDetails(
        selectedAssessment.id,
        {
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          clientPhone: clientPhone.trim(),
          gender,
          birthDate: birthDate.trim(),
          birthTime: birthTime.trim(),
          birthPlace: birthPlace.trim(),
          latitude: Number(latitude),
          longitude: Number(longitude),
          ...(altitude.trim() !== '' && Number.isFinite(Number(altitude))
            ? { altitude: Math.round(Number(altitude)) }
            : {}),
          timezoneOffset: Number(timezoneOffset),
          anniversaryDate: anniversaryDate.trim(),
          paymentStatus,
          paymentRef: paymentRef.trim(),
          onboardingVerified,
          assignedCounsellorUid: assignedCounsellorUid || selectedAssessment.assignedCounsellorUid,
          deliveryStatus,
          counsellingNotes,
          reportNotes,
        },
        currentUser,
        'Assessment Portal'
      );
      await onRefreshAssessments();
      setEditing(false);
      setSaveNotice('Client information updated and synced.');
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to save client information.');
    } finally {
      setSaving(false);
    }
  };

  // Empty state when no client is selected yet — full client selector inside Assessment Portal
  if (!selectedAssessment) {
    return (
      <div className="space-y-5">
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold text-slate-900">
                EKASA Assessment &amp; Report Creation Portal
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Select any client below to inspect full details, upload or verify photos, configure dynamic report pages, and build or add new report versions.
              </p>
            </div>
            {onOpenAddClient && (
              <button
                type="button"
                onClick={onOpenAddClient}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add New Client</span>
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any client by name, ID, email, phone, or birth city..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
              />
            </div>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All (${assessments.length})` },
                  {
                    id: 'needs_report',
                    label: `Needs Report (${assessments.filter((a) => a.stage !== 'core_locked' && a.stage !== 'finalized').length})`,
                  },
                  {
                    id: 'has_report',
                    label: `Has Report (${assessments.filter((a) => a.stage === 'core_locked' || a.stage === 'finalized').length})`,
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStageFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap ${
                    stageFilter === tab.id
                      ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredClients.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No clients match your search.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[62vh] overflow-y-auto ek-scroll pr-1">
              {filteredClients.map((item) => {
                const badge = STAGE_BADGE[item.stage];
                const hasReport = item.stage === 'core_locked' || item.stage === 'finalized';
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectClient(item)}
                    className="text-left p-4 rounded-lg border border-slate-200 bg-white hover:border-[#1E3A5F] hover:bg-[#F7FAFC] transition-colors flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {item.clientName}
                        </div>
                        <span
                          className={`px-2 py-0.5 text-[10.5px] font-semibold rounded border shrink-0 ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {item.clientCode} · {formatDateDDMMYYYY(item.birthDate)}
                      </div>
                      <div className="text-xs text-slate-600 truncate">
                        {item.clientEmail || item.clientPhone || item.birthPlace}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                      <span className="font-mono text-slate-500">
                        Skills: {Math.min(item.skillsConfirmedCount, 4)}/4
                      </span>
                      <span className="font-semibold text-[#1E3A5F]">
                        {hasReport ? 'Open / Add Version →' : 'Create Report →'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  const badge = STAGE_BADGE[selectedAssessment.stage];
  const uploadedCount = Object.keys(mediaMap).length;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
      {/* Top Switcher & Quick Summary Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] bg-[#EEF3F8] border border-[#1E3A5F]/25 rounded-md hover:bg-[#E2ECF6]"
          >
            <User className="w-3.5 h-3.5 shrink-0" />
            <span>Switch Client ({assessments.length})</span>
            {pickerOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <span className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${badge.cls}`}>
            {badge.label}
          </span>

          <span className="text-xs text-slate-600 flex items-center gap-1">
            <ImageIcon className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-mono tabular-nums">{uploadedCount} media</span>
          </span>

          <span className="text-xs text-slate-600 flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-mono tabular-nums">
              {versionsCount} {versionsCount === 1 ? 'version' : 'versions'}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap ${
              detailsOpen
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>{detailsOpen ? 'Hide Full Client Info' : 'Client Full Information'}</span>
            {detailsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          {onOpenAddClient && (
            <button
              type="button"
              onClick={onOpenAddClient}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Client</span>
            </button>
          )}
        </div>
      </div>

      {/* Expandable Searchable Client Switcher */}
      {pickerOpen && (
        <div className="pt-3 border-t border-slate-200 space-y-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search any client by name, ID, email, phone, or city..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'needs_report', label: 'Needs Report' },
                  { id: 'has_report', label: 'Has Report' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStageFilter(tab.id)}
                  className={`px-2.5 py-1.5 text-[11px] font-medium rounded border whitespace-nowrap ${
                    stageFilter === tab.id
                      ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-60 overflow-y-auto ek-scroll pr-1">
            {filteredClients.map((item) => {
              const isCurrent = item.id === selectedAssessment.id;
              const b = STAGE_BADGE[item.stage];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectClient(item);
                    setPickerOpen(false);
                  }}
                  className={`text-left px-3 py-2 rounded-md border transition-colors ${
                    isCurrent
                      ? 'bg-[#EEF3F8] border-[#1E3A5F] ring-1 ring-[#1E3A5F]/20'
                      : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 truncate">
                      {item.clientName}
                    </span>
                    <span className={`px-1.5 py-0.5 text-[10px] font-semibold rounded border ${b.cls}`}>
                      {b.label}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-500 mt-0.5 truncate">
                    {item.clientCode} · {Math.min(item.skillsConfirmedCount, 4)}/4 skills
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Expandable Full Client Information Hub + Inline Edit */}
      {detailsOpen && (
        <div className="pt-3 border-t border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Complete Client Dossier — {selectedAssessment.clientName} ({selectedAssessment.clientCode})
              </h3>
              <p className="text-[11px] text-slate-500">
                Inspect or update any client contact, birth chart coordinates, payment, counsellor assignment, or notes directly from the Assessment Portal.
              </p>
            </div>
            {!editing ? (
              <button
                type="button"
                onClick={() => {
                  setEditing(true);
                  setSaveNotice(null);
                  setSaveError(null);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E3A5F] bg-[#EEF3F8] border border-[#1E3A5F]/25 rounded-md hover:bg-[#E2ECF6]"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Client Info</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveClientInfo()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Saving...' : 'Save Info'}</span>
                </button>
              </div>
            )}
          </div>

          {saveNotice && (
            <div className="p-2.5 rounded-md bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{saveNotice}</span>
            </div>
          )}
          {saveError && (
            <div className="p-2.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
              {saveError}
            </div>
          )}

          {!editing ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Identity &amp; Contact
                </div>
                <div className="font-semibold text-slate-900">{selectedAssessment.clientName}</div>
                <div className="text-slate-600 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedAssessment.clientEmail || 'No email'}</span>
                </div>
                <div className="text-slate-600 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedAssessment.clientPhone || 'No phone'}</span>
                </div>
                <div className="text-slate-600">
                  Gender: <strong className="capitalize">{selectedAssessment.gender}</strong>
                  {selectedAssessment.anniversaryDate && (
                    <> · Anniversary: <strong>{formatDateDDMMYYYY(selectedAssessment.anniversaryDate)}</strong></>
                  )}
                </div>
              </div>

              <div className="p-3 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Birth &amp; Horoscope Coordinates
                </div>
                <div className="text-slate-800 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    {formatDateDDMMYYYY(selectedAssessment.birthDate)} at{' '}
                    {formatTime12Hour(selectedAssessment.birthTime)}
                  </span>
                </div>
                <div className="text-slate-800 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedAssessment.birthPlace}</span>
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  Lat {selectedAssessment.latitude} · Lon {selectedAssessment.longitude}
                  {typeof selectedAssessment.altitude === 'number'
                    ? ` · Alt ${Math.round(selectedAssessment.altitude)}m`
                    : ''}{' '}
                  · UTC
                  {selectedAssessment.timezoneOffset >= 0 ? '+' : ''}
                  {selectedAssessment.timezoneOffset}
                </div>
              </div>

              <div className="p-3 rounded-md bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Onboarding, Payment &amp; Delivery
                </div>
                <div className="text-slate-700 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-slate-400" />
                  <span>
                    Payment: <strong className="capitalize">{selectedAssessment.paymentStatus || 'pending'}</strong>
                    {selectedAssessment.paymentRef ? ` (${selectedAssessment.paymentRef})` : ''}
                  </span>
                </div>
                <div className="text-slate-700">
                  Counsellor: <strong>{counsellorName}</strong>
                </div>
                <div className="text-slate-700">
                  Delivery: <strong className="capitalize">{(selectedAssessment.deliveryStatus || 'not_sent').replace('_', ' ')}</strong>
                  {selectedAssessment.prStatus && (
                    <> · PR: <strong className="capitalize">{selectedAssessment.prStatus.replace('_', ' ')}</strong></>
                  )}
                </div>
                {selectedAssessment.counsellingNotes && (
                  <div className="text-[11px] text-slate-600 line-clamp-2 pt-1 border-t border-slate-200">
                    Notes: {selectedAssessment.counsellingNotes}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs bg-slate-50 p-4 rounded-md border border-slate-200">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Client Name</label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={clientPhone}
                  onChange={(e) => setClientPhone(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Gender</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as 'female' | 'male' | 'other')}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <DateInputDDMMYYYY
                  label="Date of Birth"
                  required
                  compact
                  value={birthDate}
                  onChange={setBirthDate}
                />
              </div>
              <div>
                <TimeInputAmPm
                  label="Time of Birth"
                  required
                  compact
                  value={birthTime}
                  onChange={setBirthTime}
                />
              </div>
              <div>
                <DateInputDDMMYYYY
                  label="Anniversary Date"
                  compact
                  value={anniversaryDate}
                  onChange={setAnniversaryDate}
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <BirthPlacePicker
                  value={{
                    birthPlace,
                    latitude: Number(latitude) || 26.9124,
                    longitude: Number(longitude) || 75.7873,
                    altitude: altitude.trim() !== '' && Number.isFinite(Number(altitude))
                      ? Number(altitude)
                      : undefined,
                    timezoneOffset: Number(timezoneOffset) || 5.5,
                  }}
                  birthDate={birthDate}
                  onChange={(loc) => {
                    setBirthPlace(loc.birthPlace);
                    setLatitude(String(loc.latitude));
                    setLongitude(String(loc.longitude));
                    setAltitude(
                      typeof loc.altitude === 'number' && Number.isFinite(loc.altitude)
                        ? String(Math.round(loc.altitude))
                        : ''
                    );
                    setTimezoneOffset(String(loc.timezoneOffset));
                  }}
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Latitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Longitude</label>
                <input
                  type="number"
                  step="0.0001"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Altitude (m)</label>
                <input
                  type="number"
                  step="1"
                  value={altitude}
                  onChange={(e) => setAltitude(e.target.value)}
                  placeholder="Auto from Maps"
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Timezone Offset (hrs)</label>
                <input
                  type="number"
                  step="0.5"
                  value={timezoneOffset}
                  onChange={(e) => setTimezoneOffset(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Payment Status</label>
                <select
                  value={paymentStatus}
                  onChange={(e) => setPaymentStatus(e.target.value as PaymentStatus)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="pending">Pending</option>
                  <option value="paid">Paid</option>
                  <option value="verified">Verified</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Payment Ref / UTR</label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Assigned Counsellor</label>
                <select
                  value={assignedCounsellorUid}
                  onChange={(e) => setAssignedCounsellorUid(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value={selectedAssessment.assignedCounsellorUid}>Current Assignee</option>
                  {staffDirectory.map((s) => (
                    <option key={s.uid} value={s.uid}>
                      {s.displayName} ({s.role.replace('_', ' ')})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Delivery Status</label>
                <select
                  value={deliveryStatus}
                  onChange={(e) => setDeliveryStatus(e.target.value as DeliveryStatus)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                >
                  <option value="not_sent">Not Sent</option>
                  <option value="emailed">Emailed</option>
                  <option value="counselled">Counselled &amp; Delivered</option>
                </select>
              </div>
              <div className="flex items-end pb-1.5">
                <label className="inline-flex items-center gap-2 cursor-pointer font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={onboardingVerified}
                    onChange={(e) => setOnboardingVerified(e.target.checked)}
                    className="rounded border-slate-300 text-[#1E3A5F]"
                  />
                  <span>Onboarding Verified</span>
                </label>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Counselling Notes (shown on Report Notes Page)</label>
                <textarea
                  rows={2}
                  value={counsellingNotes}
                  onChange={(e) => setCounsellingNotes(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Internal Report Notes</label>
                <textarea
                  rows={2}
                  value={reportNotes}
                  onChange={(e) => setReportNotes(e.target.value)}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded bg-white"
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
