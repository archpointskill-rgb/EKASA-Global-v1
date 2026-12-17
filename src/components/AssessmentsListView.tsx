import { useState } from 'react';
import { Plus, Search, ArrowRight, X } from 'lucide-react';
import { VOLUMETRIC_LIMITS, type AssessmentStage, type ClientAssessment } from '../types/ekasa';

interface AssessmentsListViewProps {
  assessments: ClientAssessment[];
  loading: boolean;
  onSelectAssessment: (assessment: ClientAssessment) => void;
  onCreateAssessment: (input: {
    clientName: string;
    gender: 'female' | 'male' | 'other';
    birthDate: string;
    birthTime: string;
    birthPlace: string;
    latitude: number;
    longitude: number;
    timezoneOffset: number;
  }) => Promise<void>;
}

const CITY_PRESETS = [
  { label: 'Jaipur, India', lat: 26.9124, lon: 75.7873, tz: 5.5 },
  { label: 'New Delhi, India', lat: 28.6139, lon: 77.209, tz: 5.5 },
  { label: 'Mumbai, India', lat: 19.076, lon: 72.8777, tz: 5.5 },
  { label: 'Bengaluru, India', lat: 12.9716, lon: 77.5946, tz: 5.5 },
  { label: 'London, UK', lat: 51.5072, lon: -0.1276, tz: 0 },
  { label: 'New York, USA', lat: 40.7128, lon: -74.006, tz: -5 },
];

const STAGE_LABEL: Record<AssessmentStage, string> = {
  intake: 'Intake',
  skill_verification: 'Skill Review',
  core_locked: 'Core Locked',
  finalized: 'Finalized',
};

const STAGE_STYLE: Record<AssessmentStage, string> = {
  intake: 'text-slate-700',
  skill_verification: 'text-amber-700',
  core_locked: 'text-teal-700',
  finalized: 'text-emerald-700',
};

export function AssessmentsListView({
  assessments,
  loading,
  onSelectAssessment,
  onCreateAssessment,
}: AssessmentsListViewProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | AssessmentStage>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [clientName, setClientName] = useState('');
  const [gender, setGender] = useState<'female' | 'male' | 'other'>('female');
  const [birthDate, setBirthDate] = useState('2006-03-01');
  const [birthTime, setBirthTime] = useState('12:52');
  const [birthPlace, setBirthPlace] = useState('Jaipur, India');
  const [latitude, setLatitude] = useState('26.9124');
  const [longitude, setLongitude] = useState('75.7873');
  const [timezoneOffset, setTimezoneOffset] = useState('5.5');

  const filtered = assessments.filter((a) => {
    const matchesStage = stageFilter === 'all' || a.stage === stageFilter;
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch =
      !term ||
      a.clientName.toLowerCase().includes(term) ||
      a.clientCode.toLowerCase().includes(term) ||
      a.birthPlace.toLowerCase().includes(term);
    return matchesStage && matchesSearch;
  });

  const handleApplyPreset = (presetLabel: string) => {
    const found = CITY_PRESETS.find((c) => c.label === presetLabel);
    if (!found) return;
    setBirthPlace(found.label);
    setLatitude(String(found.lat));
    setLongitude(String(found.lon));
    setTimezoneOffset(String(found.tz));
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const lat = Number(latitude);
    const lon = Number(longitude);
    const tz = Number(timezoneOffset);

    if (!clientName.trim()) {
      setFormError('Client full name is required.');
      return;
    }
    if (Number.isNaN(lat) || lat < -90 || lat > 90 || Number.isNaN(lon) || lon < -180 || lon > 180) {
      setFormError('Latitude (-90 to 90) and Longitude (-180 to 180) must be valid numbers.');
      return;
    }
    if (Number.isNaN(tz) || tz < -12 || tz > 14) {
      setFormError('Timezone offset must be between -12 and +14.');
      return;
    }

    setSubmitting(true);
    try {
      await onCreateAssessment({
        clientName: clientName.trim(),
        gender,
        birthDate,
        birthTime,
        birthPlace: birthPlace.trim(),
        latitude: lat,
        longitude: lon,
        timezoneOffset: tz,
      });
      setShowCreateModal(false);
      setClientName('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
            Client Dossiers
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Manage intake records, five-skill practitioner confirmations, and finalized advisory reports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Assessment</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Total Dossiers</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {assessments.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">In Skill Review</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {assessments.filter((a) => a.stage === 'intake' || a.stage === 'skill_verification').length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Core Locked</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {assessments.filter((a) => a.stage === 'core_locked').length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs font-medium text-slate-500">Finalized Reports</div>
          <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">
            {assessments.filter((a) => a.stage === 'finalized').length}
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white border border-slate-200 rounded-lg">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="relative w-full lg:max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search client name, code, or city..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#1E3A5F]/20 focus:border-[#1E3A5F]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {(['all', 'intake', 'skill_verification', 'core_locked', 'finalized'] as const).map(
              (tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStageFilter(tab)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    stageFilter === tab
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab === 'all' ? 'All Cases' : STAGE_LABEL[tab]}
                </button>
              )
            )}
          </div>
        </div>

        {/* High-Density Data Table */}
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-10 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              No matching client dossiers
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Create a new client assessment to initiate the five-skill verification pipeline.
            </p>
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create First Dossier</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Case Code</th>
                  <th className="py-2.5 px-4">Client</th>
                  <th className="py-2.5 px-4">Birth Details</th>
                  <th className="py-2.5 px-4">Counsellor</th>
                  <th className="py-2.5 px-4 text-right">Skills Confirmed</th>
                  <th className="py-2.5 px-4">Stage</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filtered.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => onSelectAssessment(item)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {item.clientCode}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {item.clientName}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {item.birthDate} · {item.birthTime} · {item.birthPlace}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {item.ownerName}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-slate-700 tabular-nums">
                      {item.skillsConfirmedCount}/5
                    </td>
                    <td className={`py-2.5 px-4 text-xs font-medium whitespace-nowrap ${STAGE_STYLE[item.stage]}`}>
                      {STAGE_LABEL[item.stage]}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectAssessment(item);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                      >
                        <span>Open</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create Assessment Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-xl p-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h2 className="text-lg font-semibold text-slate-900">
                New Client Assessment Dossier
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitCreate} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Client Full Name
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={VOLUMETRIC_LIMITS.CLIENT_NAME_MAX}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="e.g. Divya Sharma"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Gender
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value as 'female' | 'male' | 'other')}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  >
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Birth Time (24h Local)
                  </label>
                  <input
                    type="time"
                    required
                    value={birthTime}
                    onChange={(e) => setBirthTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Birth Place &amp; Coordinate Preset
                  </label>
                  <select
                    onChange={(e) => handleApplyPreset(e.target.value)}
                    defaultValue=""
                    className="text-xs border border-slate-300 rounded px-2 py-0.5 text-slate-600"
                  >
                    <option value="" disabled>
                      Quick city preset...
                    </option>
                    {CITY_PRESETS.map((c) => (
                      <option key={c.label} value={c.label}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  maxLength={VOLUMETRIC_LIMITS.BIRTH_PLACE_MAX}
                  value={birthPlace}
                  onChange={(e) => setBirthPlace(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Latitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Longitude
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    required
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    UTC Offset (hrs)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    required
                    value={timezoneOffset}
                    onChange={(e) => setTimezoneOffset(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              {formError && (
                <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Create Dossier'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
