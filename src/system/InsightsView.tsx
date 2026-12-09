import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, ShieldCheck, ShieldX } from 'lucide-react';
import { ApiError, fetchAnomalies, fetchHeatmap, fetchLedger } from './api';
import type { Anomaly, DistrictHealth, HeatCell, LedgerEntry, LedgerVerify } from './api';
import { REQUEST_CATEGORY_LABELS } from './i18n';
import { useSys } from './context';
import { Badge, card, useToast } from './ui';

const CATS = ['road', 'light', 'garbage', 'water', 'heating', 'transport', 'other'];

export function InsightsView() {
  const { lang, districts, districtName } = useSys();
  const toast = useToast();
  const tr = (kk: string, ru: string) => (lang === 'ru' ? ru : kk);
  const [cells, setCells] = useState<HeatCell[]>([]);
  const [health, setHealth] = useState<DistrictHealth[]>([]);
  const [alerts, setAlerts] = useState<Anomaly[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [verify, setVerify] = useState<LedgerVerify | null>(null);

  useEffect(() => {
    fetchHeatmap(90).then((d) => { setCells(d.cells); setHealth(d.districts); }).catch((e: ApiError) => toast('error', e.message));
    fetchAnomalies().then((d) => setAlerts(d.alerts)).catch(() => {});
    fetchLedger().then((d) => { setLedger(d.entries); setVerify(d.verify); }).catch(() => {});
  }, []);

  const at = (dist: string, cat: string) => cells.find((c) => c.district === dist && c.category === cat);
  const catLabel = (c: string) => REQUEST_CATEGORY_LABELS[c]?.[lang] || c;

  return (
    <div className="flex flex-col gap-4">
      {/* Аномалия дабылы */}
      {alerts.length > 0 && (
        <section className={`${card} border-2 border-rose-400/50`}>
          <h3 className="mb-2 flex items-center gap-2 text-lg font-bold text-rose-600">
            <AlertTriangle className="h-5 w-5" /> {tr('Аномалия дабылы', 'Сигнал аномалии')}
          </h3>
          <div className="flex flex-col gap-2">
            {alerts.map((a, i) => (
              <div key={i} className="flex items-center justify-between rounded-xl bg-rose-500/10 px-3 py-2 text-sm">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  {districtName(a.district)} · {catLabel(a.category)}
                </span>
                <span className="text-rose-600">
                  {tr('24 сағатта', 'за 24 ч')}: <b>{a.count_24h}</b> ({tr('орташа', 'в среднем')} {a.daily_avg}/{tr('күн', 'день')}
                  {a.ratio ? `, ×${a.ratio}` : ''})
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Жылу картасы */}
      <section className={card}>
        <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-800 dark:text-slate-100">
          <Activity className="h-5 w-5 text-teal-600" /> {tr('Жылу картасы — аудан × санат (90 күн)', 'Тепловая карта — район × категория (90 дн.)')}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr>
                <th className="p-2 text-left text-slate-500">{tr('Аудан', 'Район')}</th>
                {CATS.map((c) => <th key={c} className="p-2 text-center text-xs text-slate-500">{catLabel(c)}</th>)}
              </tr>
            </thead>
            <tbody>
              {districts.map((d) => (
                <tr key={d.id}>
                  <td className="p-2 font-semibold text-slate-700 dark:text-slate-200">{lang === 'ru' ? d.ru : d.kk}</td>
                  {CATS.map((c) => {
                    const cell = at(d.id, c);
                    const w = cell?.weight || 0;
                    return (
                      <td key={c} className="p-1 text-center">
                        <div
                          className="mx-auto flex h-10 w-12 items-center justify-center rounded-lg text-xs font-bold"
                          style={{ background: w ? `rgba(225,29,42,${0.12 + w * 0.8})` : 'rgba(148,163,184,0.12)', color: w > 0.5 ? '#fff' : '#334155' }}
                          title={cell ? `${cell.count} ${tr('өтініш', 'обр.')}, ${cell.solved} ${tr('шешілді', 'реш.')}` : ''}
                        >
                          {cell?.count || ''}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Аудан денсаулық индексі */}
      <section className={card}>
        <h3 className="mb-3 text-lg font-bold text-slate-800 dark:text-slate-100">{tr('Аудан денсаулық индексі', 'Индекс здоровья района')}</h3>
        <div className="flex flex-col gap-2">
          {health.map((h) => (
            <div key={h.district} className="flex items-center gap-3">
              <span className="w-28 shrink-0 text-sm font-semibold text-slate-700 dark:text-slate-200">{districtName(h.district)}</span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                <div className="h-full rounded-full" style={{ width: `${h.index}%`, background: h.index >= 70 ? '#10b981' : h.index >= 45 ? '#f59e0b' : '#e11d2a' }} />
              </div>
              <span className="w-10 text-right text-sm font-bold text-slate-700 dark:text-slate-200">{h.index}</span>
              <span className="w-32 text-xs text-slate-500">{h.solved_pct}% {tr('шешілді', 'реш.')} · {h.avg_days} {tr('күн', 'дн')}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Өзгермейтін журнал */}
      <section className={card}>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">{tr('Өзгермейтін журнал (hash-chain)', 'Неизменяемый журнал (hash-chain)')}</h3>
          {verify && (
            verify.ok
              ? <Badge tone="emerald"><ShieldCheck className="mr-1 inline h-3.5 w-3.5" /> {tr('Тұтастық расталды', 'Целостность подтверждена')} ({verify.count})</Badge>
              : <Badge tone="rose"><ShieldX className="mr-1 inline h-3.5 w-3.5" /> {tr('Бұрмаланған!', 'Нарушено!')} #{verify.broken_at}</Badge>
          )}
        </div>
        <div className="max-h-[320px] overflow-y-auto">
          <table className="w-full text-xs">
            <tbody>
              {ledger.map((e) => (
                <tr key={e.id} className="border-b border-slate-200/40 dark:border-white/5">
                  <td className="py-1.5 pr-2 font-mono text-slate-400">#{e.id}</td>
                  <td className="py-1.5 pr-2 font-semibold text-teal-700 dark:text-teal-400">{e.action}</td>
                  <td className="py-1.5 pr-2 text-slate-600 dark:text-slate-300">{e.target}</td>
                  <td className="py-1.5 pr-2 text-slate-500">{e.details}</td>
                  <td className="py-1.5 font-mono text-slate-400" title={e.hash}>{e.hash.slice(0, 8)}…</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
