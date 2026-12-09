import { useEffect, useState } from 'react';
import { ApiError, api } from './api';
import { useSys } from './context';
import { REQUEST_CATEGORY_LABELS, STATUS_LABELS } from './i18n';
import type { SysLang } from './i18n';
import { BarChart, DonutChart, LineChart, card, useToast } from './ui';

export interface StatsData {
  months: string[];
  byDistrict: Array<{ district: string; total: number; resolved: number; open: number }>;
  byCategory: Array<{ category: string; total: number }>;
  byStatus: Array<{ status: string; total: number }>;
  monthly: Array<{ month: string; total: number }>;
}

const MONTHS: Record<SysLang, string[]> = {
  kk: ['Қаң', 'Ақп', 'Нау', 'Сәу', 'Мам', 'Мау', 'Шіл', 'Там', 'Қыр', 'Қаз', 'Қар', 'Жел'],
  ru: ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'],
};
export const monthLabel = (m: string, lang: SysLang) => MONTHS[lang][Number(m.split('-')[1]) - 1] || m;

export function StatsView() {
  const { t, lang, districts, districtName } = useSys();
  const toast = useToast();
  const [months, setMonths] = useState(12);
  const [data, setData] = useState<StatsData | null>(null);

  useEffect(() => {
    api<StatsData>(`/api/sys/stats?months=${months}`)
      .then(setData)
      .catch((e: ApiError) => toast('error', e.message));
  }, [months, toast]);

  if (!data) return <div className={card}>…</div>;

  const total = data.byDistrict.reduce((a, b) => a + b.total, 0);
  const resolved = data.byDistrict.reduce((a, b) => a + b.resolved, 0);
  const open = data.byDistrict.reduce((a, b) => a + b.open, 0);
  const rows = districts.map((d) => data.byDistrict.find((x) => x.district === d.id) || { district: d.id, total: 0, resolved: 0, open: 0 });

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex gap-6">
          {[
            [t.total, total],
            [t.resolvedShare, `${total ? Math.round((resolved / total) * 100) : 0}%`],
            [t.open, open],
          ].map(([k, v]) => (
            <div key={String(k)}>
              <p className="text-xs text-slate-500">{k}</p>
              <p className="font-display text-2xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">{v}</p>
            </div>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
          {t.period}
          <select value={months} onChange={(e) => setMonths(Number(e.target.value))} className="rounded-xl bg-white/70 px-2 py-1.5 dark:bg-white/10">
            {[3, 6, 12, 24].map((m) => (
              <option key={m} value={m}>{m} {t.months}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className={card}>
          <h3 className="mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{t.byDistrict}</h3>
          <BarChart
            data={rows.map((r) => ({ label: districtName(r.district), values: [r.resolved, r.open, Math.max(0, r.total - r.resolved - r.open)] }))}
            stacked={[STATUS_LABELS.resolved[lang], t.open, STATUS_LABELS.rejected[lang]]}
          />
        </div>
        <div className={card}>
          <h3 className="mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{t.byCategory}</h3>
          <DonutChart data={data.byCategory.map((c) => ({ label: REQUEST_CATEGORY_LABELS[c.category]?.[lang] || c.category, value: c.total }))} />
        </div>
        <div className={`${card} xl:col-span-2`}>
          <h3 className="mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{t.monthly}</h3>
          <LineChart points={data.monthly.map((m) => ({ label: monthLabel(m.month, lang), value: m.total }))} />
        </div>
      </div>
    </div>
  );
}
