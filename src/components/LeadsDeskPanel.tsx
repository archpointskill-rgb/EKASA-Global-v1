import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  Plus,
  Search,
  Trash2,
  UserPlus,
  ArrowRight,
  Calendar,
  X,
} from 'lucide-react';
import type {
  ClientLead,
  ClientLeadSource,
  ClientLeadStatus,
  TeamMember,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { DateInputDDMMYYYY } from './DateInputDDMMYYYY';
import {
  addDaysIsoDate,
  buildLeadIntakeLinkWhatsAppMessage,
  buildLeadIntroWhatsAppMessage,
  buildWhatsAppUrl,
  getPublicAppOrigin,
} from '../utils/clientMessaging';

interface LeadsDeskPanelProps {
  leads: ClientLead[];
  currentUser: TeamMember;
  onRefreshAll: () => Promise<void>;
  onConvertLeadToIntake?: (lead: ClientLead) => void;
}

const LEAD_SOURCE_LABELS: Record<ClientLeadSource, string> = {
  referral: 'Client Referral',
  whatsapp: 'WhatsApp',
  instagram: 'Instagram',
  website: 'Website',
  workshop: 'Workshop / Seminar',
  walk_in: 'Walk-In',
  corporate: 'Corporate',
  other: 'Other',
};

const LEAD_STATUS_META: Record<
  ClientLeadStatus,
  { label: string; badgeClass: string }
> = {
  new_lead: { label: 'New Lead', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  contacted: { label: 'Contacted', badgeClass: 'bg-sky-50 text-sky-800 border-sky-200' },
  link_sent: { label: 'Intake Link Sent', badgeClass: 'bg-teal-50 text-teal-800 border-teal-200' },
  converted: { label: 'Converted', badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  lost: { label: 'Closed / Lost', badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
};

const PACKAGE_OPTIONS = [
  'EKASA Seed Report + Counselling',
  'Student & Career Clarity Blueprint',
  'Executive & Leadership Advisory',
  'Family / Couple Synergy Pack',
];

export function LeadsDeskPanel({
  leads,
  currentUser,
  onRefreshAll,
  onConvertLeadToIntake,
}: LeadsDeskPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'active' | 'link_sent' | 'converted' | 'all'>('active');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add lead form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [city, setCity] = useState('');
  const [source, setSource] = useState<ClientLeadSource>('whatsapp');
  const [interestPackage, setInterestPackage] = useState(PACKAGE_OPTIONS[0]);
  const [nextFollowUpDate, setNextFollowUpDate] = useState(() => addDaysIsoDate(1));
  const [notes, setNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [busyLeadId, setBusyLeadId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [generatedLinkByLead, setGeneratedLinkByLead] = useState<Record<string, string>>({});
  const [copiedLeadId, setCopiedLeadId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      active: leads.filter((l) => l.status === 'new_lead' || l.status === 'contacted' || l.status === 'link_sent').length,
      link_sent: leads.filter((l) => l.status === 'link_sent').length,
      converted: leads.filter((l) => l.status === 'converted').length,
      all: leads.length,
    }),
    [leads]
  );

  const filteredLeads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return leads.filter((lead) => {
      if (statusFilter === 'active' && (lead.status === 'converted' || lead.status === 'lost')) return false;
      if (statusFilter === 'link_sent' && lead.status !== 'link_sent') return false;
      if (statusFilter === 'converted' && lead.status !== 'converted') return false;
      if (!q) return true;
      return (
        lead.fullName.toLowerCase().includes(q) ||
        (lead.phone || '').toLowerCase().includes(q) ||
        (lead.email || '').toLowerCase().includes(q) ||
        (lead.city || '').toLowerCase().includes(q) ||
        (lead.notes || '').toLowerCase().includes(q)
      );
    });
  }, [leads, search, statusFilter]);

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) {
      setError('Enter the prospect name.');
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await AssessmentRepository.createClientLead(
        {
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          city: city.trim(),
          source,
          interestPackage,
          nextFollowUpDate,
          notes: notes.trim(),
        },
        currentUser
      );
      setFullName('');
      setPhone('');
      setEmail('');
      setCity('');
      setNotes('');
      setNextFollowUpDate(addDaysIsoDate(1));
      setShowAddForm(false);
      await onRefreshAll();
      setFeedback('Lead captured. Send a WhatsApp intro or 10-minute intake link directly below.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save lead.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateLeadStatus = async (lead: ClientLead, nextStatus: ClientLeadStatus) => {
    setBusyLeadId(lead.id);
    setError(null);
    try {
      await AssessmentRepository.updateClientLead(lead.id, { status: nextStatus });
      await onRefreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update lead status.');
    } finally {
      setBusyLeadId(null);
    }
  };

  const handleGenerateIntakeLink = async (lead: ClientLead) => {
    setBusyLeadId(lead.id);
    setError(null);
    setFeedback(null);
    try {
      const invite = await AssessmentRepository.createClientFormInvite(
        {
          clientName: lead.fullName,
          clientEmail: lead.email,
          clientPhone: lead.phone,
        },
        currentUser
      );
      const url = `${getPublicAppOrigin()}/?intakeToken=${encodeURIComponent(invite.token)}&exp=${invite.expiresAtMs}`;
      setGeneratedLinkByLead((prev) => ({ ...prev, [lead.id]: url }));
      await AssessmentRepository.updateClientLead(lead.id, { status: 'link_sent' });
      try {
        await navigator.clipboard.writeText(url);
        setCopiedLeadId(lead.id);
        setTimeout(() => setCopiedLeadId(null), 2400);
      } catch {
        // Clipboard optional
      }
      await onRefreshAll();
      setFeedback(`10-minute intake link created and copied for ${lead.fullName}. Click "WhatsApp Link" to send.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate intake link.');
    } finally {
      setBusyLeadId(null);
    }
  };

  const handleDeleteLead = async (leadId: string) => {
    setBusyLeadId(leadId);
    setError(null);
    try {
      await AssessmentRepository.deleteClientLead(leadId);
      setConfirmDeleteId(null);
      await onRefreshAll();
      setFeedback('Lead removed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete lead.');
    } finally {
      setBusyLeadId(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Action Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white border border-slate-200 rounded-lg p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'active', label: `Active Leads (${counts.active})` },
              { id: 'link_sent', label: `Link Sent (${counts.link_sent})` },
              { id: 'converted', label: `Converted (${counts.converted})` },
              { id: 'all', label: `All (${counts.all})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-[#1E3A5F] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search leads..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#1E3A5F]"
            />
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] whitespace-nowrap shrink-0"
          >
            {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            <span>{showAddForm ? 'Close' : 'New Lead'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-md bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}

      {feedback && (
        <div className="p-3 rounded-md bg-teal-50 border border-teal-200 text-xs text-teal-800 flex items-center justify-between gap-2">
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-teal-700 hover:text-teal-900"
            aria-label="Dismiss message"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Quick Add Lead Drawer Form */}
      {showAddForm && (
        <form
          onSubmit={(e) => void handleCreateLead(e)}
          className="bg-white border border-[#1E3A5F]/25 rounded-lg p-5 space-y-4 shadow-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <UserPlus className="w-4 h-4 text-[#1E3A5F]" />
              <span>Capture New Prospective Client</span>
            </div>
            <span className="text-[11px] text-slate-500">Step 01 of Client Flow</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Ananya Deshmukh"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Phone / WhatsApp</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98..."
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@email.com"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Pune / Mumbai / Delhi"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Lead Source</label>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value as ClientLeadSource)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
              >
                {Object.entries(LEAD_SOURCE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Package Interest</label>
              <select
                value={interestPackage}
                onChange={(e) => setInterestPackage(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md bg-white"
              >
                {PACKAGE_OPTIONS.map((pkg) => (
                  <option key={pkg} value={pkg}>
                    {pkg}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Next Follow-Up (DD/MM/YYYY)
              </label>
              <DateInputDDMMYYYY
                value={nextFollowUpDate}
                onChange={setNextFollowUpDate}
                compact
                showPreview={false}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Referred by / goal / best call time"
                className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] disabled:opacity-50"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>{saving ? 'Saving...' : 'Save Lead'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Independently Scrollable Leads Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        {filteredLeads.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-slate-900">No leads in this view</p>
            <p className="text-xs text-slate-500">
              Click &quot;New Lead&quot; to log an incoming WhatsApp, referral, or workshop inquiry.
            </p>
          </div>
        ) : (
          <div className="max-h-[520px] overflow-y-auto overflow-x-auto ek-scroll">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10 bg-slate-50 shadow-[inset_0_-1px_0_#E2E8F0]">
                <tr className="text-xs font-medium text-slate-500">
                  <th className="py-2.5 px-4">Prospect</th>
                  <th className="py-2.5 px-4 hidden md:table-cell">Source &amp; Package</th>
                  <th className="py-2.5 px-4">Follow-Up</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4 text-right">Next Step</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredLeads.map((lead) => {
                  const statusMeta = LEAD_STATUS_META[lead.status] || LEAD_STATUS_META.new_lead;
                  const generatedUrl = generatedLinkByLead[lead.id];
                  const isBusy = busyLeadId === lead.id;
                  const todayIso = new Date().toISOString().slice(0, 10);
                  const isDue =
                    Boolean(lead.nextFollowUpDate) &&
                    lead.status !== 'converted' &&
                    lead.status !== 'lost' &&
                    (lead.nextFollowUpDate || '') <= todayIso;

                  return (
                    <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{lead.fullName}</div>
                        <div className="text-xs text-slate-500">
                          {lead.phone || '—'} {lead.city ? `· ${lead.city}` : ''}
                        </div>
                        {lead.notes && (
                          <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                            {lead.notes}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4 hidden md:table-cell">
                        <div className="text-xs font-medium text-slate-800">
                          {LEAD_SOURCE_LABELS[lead.source] || lead.source}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[220px]">
                          {lead.interestPackage || 'EKASA Assessment'}
                        </div>
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        {lead.nextFollowUpDate ? (
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums ${
                              isDue ? 'text-amber-700 font-semibold' : 'text-slate-600'
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            {lead.nextFollowUpDate}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Status for ${lead.fullName}`}
                          value={lead.status}
                          disabled={isBusy}
                          onChange={(e) =>
                            void handleUpdateLeadStatus(lead, e.target.value as ClientLeadStatus)
                          }
                          className={`px-2 py-1 text-xs font-medium rounded border cursor-pointer ${statusMeta.badgeClass}`}
                        >
                          {Object.entries(LEAD_STATUS_META).map(([k, m]) => (
                            <option key={k} value={k}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 justify-end">
                          <a
                            href={buildWhatsAppUrl(
                              lead.phone,
                              generatedUrl
                                ? buildLeadIntakeLinkWhatsAppMessage({
                                    fullName: lead.fullName,
                                    intakeUrl: generatedUrl,
                                  })
                                : buildLeadIntroWhatsAppMessage(lead)
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (lead.status === 'new_lead') {
                                void handleUpdateLeadStatus(lead, 'contacted');
                              }
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            <span>{generatedUrl ? 'WhatsApp Link' : 'WhatsApp'}</span>
                          </a>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleGenerateIntakeLink(lead)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E3A5F] bg-[#EEF3F8] border border-slate-200 rounded hover:bg-slate-200/70 disabled:opacity-50"
                            title="Generate and copy a 10-minute client intake link"
                          >
                            {copiedLeadId === lead.id ? (
                              <Check className="w-3.5 h-3.5 text-emerald-700" />
                            ) : generatedUrl ? (
                              <Copy className="w-3.5 h-3.5" />
                            ) : (
                              <Link2 className="w-3.5 h-3.5" />
                            )}
                            <span>{copiedLeadId === lead.id ? 'Copied' : '10m Link'}</span>
                          </button>

                          {onConvertLeadToIntake && lead.status !== 'converted' && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => onConvertLeadToIntake(lead)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-white bg-[#1E3A5F] rounded hover:bg-[#162C49] disabled:opacity-50"
                            >
                              <span>Onboard</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}

                          {confirmDeleteId === lead.id ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteLead(lead.id)}
                              className="px-2 py-1 text-[11px] font-semibold text-white bg-red-600 rounded hover:bg-red-700"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(lead.id)}
                              title="Delete lead"
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
