import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  FileText,
  Video,
  ShieldCheck,
  AlertCircle,
  Printer,
  ArrowLeft,
} from 'lucide-react';
import type {
  AssessmentMediaId,
  AssessmentMediaRecord,
  ClientFinalReportSnapshot,
  ClientStatusLink,
  ReportBrandConfig,
} from '../types/ekasa';
import { AssessmentRepository } from '../services/AssessmentRepository';
import { friendlyStageLabel } from '../utils/clientMessaging';
import { EkasaMainLogo, PoweredByApw } from './BrandMarks';
import { EkasaSeedReportBook } from './EkasaSeedReportBook';

interface ClientStatusViewProps {
  token: string;
}

const STEPS = [
  { key: 'submitted', label: 'Details Submitted', desc: 'Your intake details and photos are safely received.' },
  { key: 'verified', label: 'Onboarding & Payment Verified', desc: 'Client ID issued and payment confirmed.' },
  { key: 'processing', label: 'EKASA Analysis in Progress', desc: 'Our specialists are reviewing your profile inputs.' },
  { key: 'ready', label: 'Report Finalized', desc: 'Your personalized EKASA SEED report is ready.' },
  { key: 'delivered', label: 'Delivered & Counselled', desc: 'Report shared and counselling session completed.' },
] as const;

function stepIndexFor(link: ClientStatusLink): number {
  if (link.deliveryStatus === 'counselled') return 4;
  if (link.stage === 'finalized' || link.deliveryStatus === 'emailed') return 3;
  if (link.stage === 'core_locked' || link.stage === 'skill_verification' || link.stage === 'intake') return 2;
  if (link.onboardingVerified || link.stage === 'onboarding_verified') return 1;
  return 0;
}

export function ClientStatusView({ token }: ClientStatusViewProps) {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<ClientStatusLink | null>(null);
  const [finalSnapshot, setFinalSnapshot] = useState<ClientFinalReportSnapshot | null>(null);
  const [brandConfig, setBrandConfig] = useState<ReportBrandConfig | undefined>(undefined);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [showReportViewer, setShowReportViewer] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    AssessmentRepository.getClientStatusLink(token)
      .then((res) => {
        if (!cancelled) setStatus(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleOpenClientReport = async () => {
    if (!status?.clientDownloadEnabled) return;
    setLoadingPdf(true);
    try {
      const [snap, brand] = await Promise.all([
        AssessmentRepository.getClientFinalReport(token),
        AssessmentRepository.getReportBrandConfig().catch(() => undefined),
      ]);
      if (snap) {
        setFinalSnapshot(snap);
        setBrandConfig(brand);
        setShowReportViewer(true);
      }
    } finally {
      setLoadingPdf(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Loading your EKASA report status...</div>
      </div>
    );
  }

  if (!status) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-lg p-7 text-center space-y-3">
          <AlertCircle className="w-8 h-8 text-amber-600 mx-auto" />
          <h1 className="text-lg font-semibold text-slate-900">Tracking Link Not Found</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            This status link may have expired or been entered incorrectly. Please contact Team Arch Point Wellness Pvt. Ltd. for your latest update.
          </p>
        </div>
      </div>
    );
  }

  if (showReportViewer && finalSnapshot) {
    const clientMedia: Partial<Record<AssessmentMediaId, AssessmentMediaRecord>> = {};
    if (finalSnapshot.facePhotoDataUrl) {
      clientMedia.face = {
        mediaId: 'face',
        fileName: 'portrait.jpg',
        mimeType: 'image/jpeg',
        dataUrl: finalSnapshot.facePhotoDataUrl,
      };
    }
    if (finalSnapshot.handwritingPhotoDataUrl) {
      clientMedia.handwriting = {
        mediaId: 'handwriting',
        fileName: 'handwriting.jpg',
        mimeType: 'image/jpeg',
        dataUrl: finalSnapshot.handwritingPhotoDataUrl,
      };
    }
    if (finalSnapshot.geniusInsightsPhotoDataUrl) {
      clientMedia.genius_insights = {
        mediaId: 'genius_insights',
        fileName: 'chakra-scan.jpg',
        mimeType: 'image/jpeg',
        dataUrl: finalSnapshot.geniusInsightsPhotoDataUrl,
      };
    }

    return (
      <div className="min-h-screen bg-slate-100 py-6 px-4">
        <div className="no-print max-w-4xl mx-auto mb-4 bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <button
            type="button"
            onClick={() => setShowReportViewer(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Status Tracker</span>
          </button>
          <div className="text-xs font-semibold text-slate-800">
            {finalSnapshot.clientSummary.clientName} · {finalSnapshot.clientSummary.clientCode}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49]"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Save / Download A4 PDF</span>
          </button>
        </div>

        <div className="ekasa-report-book overflow-x-auto pb-8">
          <EkasaSeedReportBook
            assessment={finalSnapshot.clientSummary}
            report={finalSnapshot.report}
            mediaMap={clientMedia}
            includeBrandPages={true}
            brandConfig={brandConfig}
          />
        </div>
      </div>
    );
  }

  const activeIdx = stepIndexFor(status);

  return (
    <div className="ekasa-app-surface min-h-screen py-8 px-4 sm:px-6">
      <div className="max-w-xl mx-auto space-y-6">
        <header className="ek-card-highlight p-6 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <EkasaMainLogo size="sm" tone="light-bg" />
              <h1 className="text-base font-bold text-[#1E3A5F] mt-1">
                Report Progress Tracker
              </h1>
            </div>
            <PoweredByApw variant="light" />
          </div>
          <div className="pt-2.5 border-t border-[var(--ek-border)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--ek-charcoal)]">{status.clientName}</span>
            <span className="font-mono text-[var(--ek-primary)] font-semibold tabular-nums">
              {status.clientCode}
            </span>
          </div>
          <div className="text-xs text-[var(--ek-muted)]">
            Current Status:{' '}
            <span className="font-semibold text-[var(--ek-primary)]">
              {friendlyStageLabel(status.stage)}
            </span>
          </div>
        </header>

        {status.clientDownloadEnabled && (
          <section className="bg-emerald-50 border border-emerald-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Your Final Report is Ready
              </div>
              <p className="text-xs text-emerald-900 mt-1">
                Open your verified EKASA SEED report below and save a clean A4 PDF copy for your records.
              </p>
            </div>
            <button
              type="button"
              disabled={loadingPdf}
              onClick={() => void handleOpenClientReport()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1E3A5F] rounded-md hover:bg-[#162C49] shrink-0 disabled:opacity-60"
            >
              <FileText className="w-4 h-4" />
              <span>{loadingPdf ? 'Loading Report...' : 'View & Download Final PDF'}</span>
            </button>
          </section>
        )}

        <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
          <div className="space-y-4">
            {STEPS.map((step, idx) => {
              const done = idx < activeIdx;
              const current = idx === activeIdx;
              return (
                <div key={step.key} className="flex items-start gap-3.5">
                  <div className="mt-0.5 shrink-0">
                    {done || (current && idx === 4) ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                    ) : current ? (
                      <Clock className="w-5 h-5 text-[#1E3A5F]" />
                    ) : (
                      <div className="w-5 h-5 rounded-full border-2 border-slate-200 bg-slate-50" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold ${
                        done || current ? 'text-slate-900' : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{step.desc}</div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <div>
                <div className="text-slate-500">Payment</div>
                <div className="font-semibold text-slate-900 capitalize">
                  {status.paymentStatus}
                </div>
              </div>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1E3A5F] shrink-0" />
              <div>
                <div className="text-slate-500">Delivery</div>
                <div className="font-semibold text-slate-900 capitalize">
                  {status.deliveryStatus.replace('_', ' ')}
                </div>
              </div>
            </div>
          </div>

          {status.meetScheduledLabel && (
            <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-md flex items-center gap-2.5 text-xs text-teal-900">
              <Video className="w-4 h-4 text-teal-700 shrink-0" />
              <span>
                Counselling session scheduled for{' '}
                <strong className="tabular-nums">{status.meetScheduledLabel}</strong>. Check your Gmail or WhatsApp for the meeting link.
              </span>
            </div>
          )}
        </section>

        <footer className="text-center text-[11px] text-slate-500">
          Private progress tracker · Arch Point Wellness Pvt. Ltd. · EKASA Global
        </footer>
      </div>
    </div>
  );
}
