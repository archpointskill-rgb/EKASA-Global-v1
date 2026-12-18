import { useEffect, useState } from 'react';
import { User, FileText, Upload, Save, Download, CheckCircle2, AlertCircle } from 'lucide-react';
import type { TeamMember, TeamMemberCV } from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';

interface ProfileSettingsViewProps {
  currentUser: TeamMember;
  onProfileUpdated: (updated: TeamMember) => void;
}

export function ProfileSettingsView({
  currentUser,
  onProfileUpdated,
}: ProfileSettingsViewProps) {
  const [displayName, setDisplayName] = useState(currentUser.displayName || '');
  const [phone, setPhone] = useState(currentUser.phone || '');
  const [designation, setDesignation] = useState(currentUser.designation || '');
  const [specialty, setSpecialty] = useState(currentUser.specialty || '');
  const [qualifications, setQualifications] = useState(currentUser.qualifications || '');
  const [experienceYears, setExperienceYears] = useState(currentUser.experienceYears ?? 0);
  const [bio, setBio] = useState(currentUser.bio || '');

  const [cvFileName, setCvFileName] = useState(currentUser.cvFileName || '');
  const [cvMimeType, setCvMimeType] = useState('text/plain');
  const [cvSummaryText, setCvSummaryText] = useState('');
  const [loadedCv, setLoadedCv] = useState<TeamMemberCV | null>(null);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(currentUser.displayName || '');
    setPhone(currentUser.phone || '');
    setDesignation(currentUser.designation || '');
    setSpecialty(currentUser.specialty || '');
    setQualifications(currentUser.qualifications || '');
    setExperienceYears(currentUser.experienceYears ?? 0);
    setBio(currentUser.bio || '');
    setCvFileName(currentUser.cvFileName || '');

    AssessmentRepository.getMemberCV(currentUser.uid)
      .then((cv) => {
        setLoadedCv(cv);
        if (cv) {
          setCvFileName(cv.fileName);
          setCvMimeType(cv.mimeType || 'text/plain');
          setCvSummaryText(cv.summaryText);
        }
      })
      .catch(() => {
        // CV not uploaded yet
      });
  }, [currentUser.uid]);

  const handleCvUpload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setCvFileName(file.name);
    setCvMimeType(file.type || 'text/plain');

    if (
      file.type.startsWith('text/') ||
      /\.(txt|md|csv|json|rtf)$/i.test(file.name)
    ) {
      const txt = await file.text();
      setCvSummaryText(txt.slice(0, 12000));
    } else {
      setCvSummaryText(
        `Uploaded CV document: ${file.name} (${Math.round(file.size / 1024)} KB) on ${new Date().toLocaleDateString()}.\n\n[Paste structured career summary or highlights below so HR & Super Admin can review your credentials inside the portal.]`
      );
    }
  };

  const handleDownloadCvSummary = () => {
    const content = cvSummaryText || `${displayName}\n${designation}\n${qualifications}\n\n${bio}`;
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${displayName.replace(/\s+/g, '_')}_CV.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    if (!displayName.trim()) {
      setError('Full Name is required.');
      return;
    }

    setSaving(true);
    try {
      const hasCv = Boolean(cvFileName.trim() || cvSummaryText.trim());
      await AssessmentRepository.saveOwnProfileAndCV(
        currentUser.uid,
        {
          displayName: displayName.trim(),
          phone: phone.trim(),
          designation: designation.trim(),
          specialty: specialty.trim(),
          qualifications: qualifications.trim(),
          bio: bio.trim(),
          experienceYears: Number(experienceYears) || 0,
          ...(cvFileName.trim() ? { cvFileName: cvFileName.trim() } : {}),
        },
        hasCv
          ? {
              fileName: cvFileName.trim() || `${displayName.trim()}_CV.txt`,
              mimeType: cvMimeType,
              summaryText: cvSummaryText.trim(),
            }
          : undefined
      );

      onProfileUpdated({
        ...currentUser,
        displayName: displayName.trim(),
        phone: phone.trim(),
        designation: designation.trim(),
        specialty: specialty.trim(),
        qualifications: qualifications.trim(),
        bio: bio.trim(),
        experienceYears: Number(experienceYears) || 0,
        cvFileName: cvFileName.trim(),
      });
      setFeedback('Personal details and CV saved to your Firebase practitioner profile.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">
          Personal Profile Settings &amp; CV Record
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Maintain your Arch Point Wellness Pvt. Ltd. contact information, role credentials, qualifications, and curriculum vitae.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-md bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="p-3.5 rounded-md bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback}</span>
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-[#1E3A5F]" />
              <h2 className="text-sm font-semibold text-slate-900">
                Personal Details ({currentUser.email})
              </h2>
            </div>
            <span className="text-xs font-mono text-slate-500 uppercase">
              Role: {currentUser.role.replace('_', ' ')}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Phone / WhatsApp
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Designation
              </label>
              <input
                type="text"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="e.g. Senior EKASA Counsellor"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Department Specialty
              </label>
              <input
                type="text"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                placeholder="e.g. Vedic Astrology & Career Counselling"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Qualifications / Certifications
              </label>
              <input
                type="text"
                value={qualifications}
                onChange={(e) => setQualifications(e.target.value)}
                placeholder="M.Sc Psychology, Certified EKASA Analyst"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Years of Experience
              </label>
              <input
                type="number"
                min={0}
                max={70}
                value={experienceYears}
                onChange={(e) => setExperienceYears(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Professional Bio
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Summary of clinical, wellness, or analytical expertise..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>
        </div>

        {/* CV Management Section */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1E3A5F]" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Curriculum Vitae (CV) Upload &amp; Record
                </h2>
                <p className="text-xs text-slate-500">
                  {loadedCv
                    ? `Active CV saved: ${loadedCv.fileName}`
                    : 'Upload a CV file (.txt, .md, .pdf, .docx) or enter your structured CV text below.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {(cvSummaryText || loadedCv) && (
                <button
                  type="button"
                  onClick={handleDownloadCvSummary}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CV</span>
                </button>
              )}
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{cvFileName ? 'Replace CV File' : 'Upload CV File'}</span>
                <input
                  type="file"
                  accept=".txt,.md,.pdf,.doc,.docx,.rtf"
                  className="hidden"
                  onChange={(e) => void handleCvUpload(e.target.files?.[0])}
                />
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                CV Document Title / File Name
              </label>
              <input
                type="text"
                value={cvFileName}
                onChange={(e) => setCvFileName(e.target.value)}
                placeholder="e.g. Dr_Sharma_CV_2026.pdf"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                CV Contents / Experience &amp; Education Summary
              </label>
              <textarea
                rows={7}
                value={cvSummaryText}
                onChange={(e) => setCvSummaryText(e.target.value)}
                placeholder="Paste or edit your full CV experience, education, and certifications..."
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md leading-relaxed"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving Profile & CV...' : 'Save Profile & CV'}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
