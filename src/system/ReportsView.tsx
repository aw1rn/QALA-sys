import { Eye, FolderOpen, Mail } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ApiError, EMAIL_RE, api, fmtDate } from './api';
import type { CitizenRequest } from './api';
import { useSys } from './context';
import { REQUEST_CATEGORY_LABELS, STATUS_LABELS } from './i18n';
import { blobToBase64, reportToPdf, reportToXlsx, saveBlob } from './reportExport';
import type { Report } from './reportExport';
import type { StatsData } from './StatsView';
import { monthLabel } from './StatsView';
import { Field, Modal, btnGhost, btnPrimary, card, inputCls, useToast } from './ui';

type Part = 'stats' | 'compare' | 'requests';

export function ReportsView() {
  const { t, lang, user, lastCompare, districtName, smtp } = useSys();
  const toast = useToast();
  const [parts, setParts] = useState<Part[]>(['stats', 'compare']);
  const [format, setFormat] = useState<'pdf' | 'xlsx'>('pdf');
  const [stats, setStats] = useState<StatsData | null>(null);
  const [requests, setRequests] = useState<CitizenRequest[]>([]);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [mail, setMail] = useState({ to: user.email, subject: '', message: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<StatsData>('/api/sys/stats?months=12').then(setStats).catch(() => undefined);
    api<{ requests: CitizenRequest[] }>('/api/sys/requests').then((r) => setRequests(r.requests)).catch(() => undefined);
  }, []);
  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const report: Report = useMemo(() => {
    const r: Report = {
      title: lang === 'kk' ? 'QALA Жүйе — есеп' : 'QALA Система — отчёт',
      subtitle: `${t.generated}: ${new Date().toLocaleString(lang === 'kk' ? 'kk-KZ' : 'ru-RU')} · ${user.fullName} (${user.email})`,
      notes: [],
      tables: [],
    };
    if (parts.includes('stats') && stats) {
      r.tables.push({
        heading: t.byDistrict,
        head: [t.district, t.total, STATUS_LABELS.resolved[lang], t.open],
        rows: stats.byDistrict.map((d) => [districtName(d.district), d.total, d.resolved, d.open]),
      });
      r.tables.push({
        heading: t.byCategory,
        head: [t.category, t.total],
        rows: stats.byCategory.map((c) => [REQUEST_CATEGORY_LABELS[c.category]?.[lang] || c.category, c.total]),
      });
      r.tables.push({
        heading: t.monthly,
        head: [t.period, t.total],
        rows: stats.monthly.map((m) => [`${monthLabel(m.month, lang)} ${m.month.slice(0, 4)}`, m.total]),
      });
    }
    if (parts.includes('compare')) {
      if (lastCompare) {
        r.notes!.push(
          `${t.compareTitle}: ${lastCompare.method === 'ahp' ? t.methodAhp : t.methodWeighted}. ${t.bestDistrict}: ${lang === 'kk' ? lastCompare.best.name : lastCompare.best.nameRu} (${lastCompare.best.score.toFixed(3)}).${
            lastCompare.consistency ? ` CR = ${lastCompare.consistency.cr.toFixed(3)}.` : ''
          }`
        );
        r.tables.push({
          heading: t.compareTitle,
          head: ['#', t.district, t.infrastructure, t.transport, t.ecology, t.price, t.score],
          rows: lastCompare.ranking.map((x, i) => [i + 1, lang === 'kk' ? x.name : x.nameRu, x.infrastructure, x.transport, x.ecology, x.price, x.score]),
        });
        r.tables.push({
          heading: t.weights,
          head: [t.criteria, '%'],
          rows: Object.entries(lastCompare.weights).map(([k, v]) => [t[k as 'infrastructure'] || k, Math.round(v * 1000) / 10]),
        });
      } else r.notes!.push(t.noCompareYet);
    }
    if (parts.includes('requests')) {
      r.tables.push({
        heading: t.myRequests,
        head: ['#', t.category, t.district, t.address, t.status, t.created],
        rows: requests.slice(0, 200).map((q) => [q.id, REQUEST_CATEGORY_LABELS[q.category]?.[lang] || q.category, districtName(q.district), q.address, STATUS_LABELS[q.status]?.[lang] || q.status, fmtDate(q.created_at, lang, false)]),
      });
    }
    return r;
  }, [parts, stats, lastCompare, requests, lang, t, user, districtName]);

  const filename = `qala-report-${new Date().toISOString().slice(0, 10)}.${format}`;
  const build = () => (format === 'pdf' ? reportToPdf(report) : reportToXlsx(report));
  const logExport = (title: string) => api('/api/sys/history', { method: 'POST', body: { kind: 'export', title, details: { filename, parts } } }).catch(() => undefined);

  const preview = async () => {
    setShowPreview(true);
    if (format === 'pdf') {
      setBusy(true);
      try {
        const b = await reportToPdf(report);
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        setPreviewUrl(URL.createObjectURL(b));
      } finally {
        setBusy(false);
      }
    }
  };

  const save = async () => {
    if (!report.tables.length) return toast('warning', t.emptyField);
    setBusy(true);
    try {
      const r = await saveBlob(await build(), filename);
      if (r) {
        toast('success', `${t.fileSaved}: ${r.name}`);
        void logExport(`${format.toUpperCase()} ${lang === 'kk' ? 'есеп сақталды' : 'отчёт сохранён'}: ${r.name}`);
      }
    } catch (e) {
      toast('error', String((e as Error).message || e));
    } finally {
      setBusy(false);
    }
  };

  const sendEmail = async () => {
    if (!EMAIL_RE.test(mail.to.trim())) return toast('warning', t.badEmail);
    setBusy(true);
    try {
      const blob = await build();
      await api('/api/sys/report/email', {
        method: 'POST',
        body: {
          to: mail.to.trim(),
          subject: mail.subject || report.title,
          message: mail.message,
          filename,
          mime: blob.type,
          contentBase64: await blobToBase64(blob),
        },
      });
      toast('success', t.emailSent);
      setEmailOpen(false);
    } catch (e) {
      toast('error', (e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const partLabels: Record<Part, string> = { stats: t.reportStats, compare: t.reportCompare, requests: t.reportRequests };

  return (
    <div className="space-y-4">
      <div className={`${card} space-y-4`}>
        <div>
          <p className="mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{t.reportSource}</p>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(partLabels) as Part[]).map((p) => (
              <label key={p} className="flex items-center gap-2 rounded-xl bg-white/60 px-3 py-2 text-sm dark:bg-white/5">
                <input type="checkbox" checked={parts.includes(p)} onChange={() => setParts((xs) => (xs.includes(p) ? xs.filter((x) => x !== p) : [...xs, p]))} className="accent-orange-500" />
                {partLabels[p]}
              </label>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{t.format}</p>
          <div className="flex gap-2">
            {(['pdf', 'xlsx'] as const).map((f) => (
              <button key={f} type="button" onClick={() => setFormat(f)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${format === f ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white/60 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}>
                {f === 'pdf' ? 'PDF' : 'Excel (.xlsx)'}
              </button>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btnGhost} onClick={preview} disabled={busy}>
            <Eye className="h-4 w-4" /> {t.preview}
          </button>
          <button type="button" className={btnPrimary} onClick={save} disabled={busy}>
            <FolderOpen className="h-4 w-4" /> {t.chooseLocation}
          </button>
          <button type="button" className={btnGhost} onClick={() => setEmailOpen(true)} disabled={busy}>
            <Mail className="h-4 w-4" /> {t.sendEmail}
          </button>
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.saveLocationNote}</p>
      </div>

      {showPreview && (
        <Modal title={`${t.preview} · ${filename}`} onClose={() => setShowPreview(false)} wide>
          {format === 'pdf' ? (
            previewUrl && !busy ? <iframe title="PDF" src={previewUrl} className="h-[70vh] w-full rounded-xl border border-slate-200 dark:border-white/10" /> : <p>…</p>
          ) : (
            <div className="space-y-4 text-sm">
              <div>
                <p className="font-bold">{report.title}</p>
                <p className="text-xs text-slate-500">{report.subtitle}</p>
                {report.notes?.map((n) => <p key={n} className="mt-1 text-xs italic text-slate-600">{n}</p>)}
              </div>
              {report.tables.map((tb) => (
                <div key={tb.heading} className="overflow-x-auto">
                  <p className="mb-1 font-semibold text-indigo-800 dark:text-indigo-300">{tb.heading}</p>
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr>{tb.head.map((h) => <th key={h} className="border border-slate-300 bg-sky-50 px-2 py-1 text-left dark:border-white/10 dark:bg-sky-950">{h}</th>)}</tr>
                    </thead>
                    <tbody>
                      {tb.rows.map((row, i) => (
                        <tr key={i}>{row.map((c, j) => <td key={j} className="border border-slate-200 px-2 py-1 dark:border-white/10">{c}</td>)}</tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}
          <div className="mt-4 flex gap-2">
            <button type="button" className={btnPrimary} onClick={save} disabled={busy}>
              <FolderOpen className="h-4 w-4" /> {t.saveFile}
            </button>
            <button type="button" className={btnGhost} onClick={() => setShowPreview(false)}>{t.close}</button>
          </div>
        </Modal>
      )}

      {emailOpen && (
        <Modal title={t.sendEmail} onClose={() => setEmailOpen(false)}>
          <div className="space-y-3">
            {!smtp && <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">{t.smtpOff}</p>}
            <Field label={t.recipient} required>
              <input type="email" value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} className={inputCls} />
            </Field>
            <Field label={t.subject}>
              <input value={mail.subject} onChange={(e) => setMail({ ...mail, subject: e.target.value })} placeholder={report.title} className={inputCls} />
            </Field>
            <Field label={t.message}>
              <textarea rows={3} value={mail.message} onChange={(e) => setMail({ ...mail, message: e.target.value })} className={inputCls} />
            </Field>
            <p className="text-xs text-slate-500">📎 {filename}</p>
            <button type="button" className={btnPrimary} onClick={sendEmail} disabled={busy}>
              <Mail className="h-4 w-4" /> {t.submit}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
