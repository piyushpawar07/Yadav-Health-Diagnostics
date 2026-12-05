import { PatientReport, Booking } from '../types';
import { Download, ShieldCheck, AlertTriangle } from 'lucide-react';
import { motion } from 'motion/react';
import { useTranslation } from 'react-i18next';
import { formatDate } from '../lib/dates';

interface ReportViewerProps {
  report: PatientReport;
  booking?: Booking;
  onClose: () => void;
}

// Only the file the lab uploaded is shown. Nothing here creates or guesses test results.
// Other kinds of data URL (for example HTML) are never opened, so a bad upload cannot run code.
const SAFE_REPORT_URL = /^data:(application\/pdf|image\/(?:png|jpeg|webp));base64,/i;

export const getSafeReportUrl = (report: PatientReport): string | undefined =>
  SAFE_REPORT_URL.test(report.reportFileUrl || '') ? report.reportFileUrl : undefined;

export default function ReportViewer({ report, booking, onClose }: ReportViewerProps) {
  // Only the viewer controls are translated. The report file is a medical document and stays as issued.
  const { t, i18n } = useTranslation();
  const reportUrl = getSafeReportUrl(report);
  const isPdfReport = !!reportUrl && /^data:application\/pdf/i.test(reportUrl);
  const reportFilename = report.reportFileName || `${report.patientName}_Report`;
  const testNames = booking?.tests.map(test => test.testName).join(', ');
  const uploadedAt = formatDate(report.uploadedAt, i18n.language, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <div id="pathology-report-modal" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl relative my-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 bg-slate-950/80 border-b border-slate-800 text-slate-100">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <span className="font-sans font-semibold text-sm">{t('reportViewer.title')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {reportUrl && (
              <a
                href={reportUrl}
                download={reportFilename}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[36px] bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-xl transition cursor-pointer"
              >
                <Download className="h-4 w-4" />
                <span>{t('reportViewer.download')}</span>
              </a>
            )}
            <button
              onClick={onClose}
              className="inline-flex items-center gap-1 bg-rose-500 hover:bg-rose-400 text-white px-3 py-2 min-h-[36px] text-xs font-bold rounded-xl transition cursor-pointer"
            >
              <span>{t('reportViewer.close')}</span>
            </button>
          </div>
        </div>

        <div className="px-6 pt-4 pb-6 space-y-4">
          <div className="text-xs text-slate-400 space-y-0.5">
            <p className="font-semibold text-slate-200 break-all" lang="en">{reportFilename}</p>
            <p>{t('reportViewer.uploaded', { date: uploadedAt })}</p>
            {booking && <p>{t('reportViewer.booking', { date: formatDate(booking.appointmentDate, i18n.language), time: booking.appointmentTime })}</p>}
            {testNames && <p>{t('reportViewer.tests', { tests: testNames })}</p>}
            {i18n.language === 'mr' && <p className="text-slate-500">{t('reportViewer.englishNote')}</p>}
          </div>

          {reportUrl ? (
            isPdfReport ? (
              <div className="h-[520px] overflow-hidden rounded-3xl border border-slate-700 bg-slate-950">
                <iframe src={reportUrl} title={t('reportViewer.previewTitle')} className="w-full h-full" />
              </div>
            ) : (
              <img src={reportUrl} alt={t('reportViewer.imageAlt')} className="w-full rounded-3xl border border-slate-700 object-contain" />
            )
          ) : (
            <div className="flex items-start gap-3 rounded-3xl border border-amber-500/30 bg-amber-500/10 p-6 text-amber-200 text-sm">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <span>{t('reportViewer.unavailable')}</span>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
