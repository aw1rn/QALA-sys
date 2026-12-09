import { Calculator, Trophy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError, api } from './api';
import { useSys } from './context';
import type { CompareResult } from './context';
import { Badge, CHART_COLORS, btnPrimary, card, inputCls, useToast } from './ui';

const CRIT = ['infrastructure', 'transport', 'ecology', 'price'] as const;
type Crit = (typeof CRIT)[number];
const SAATY = [1 / 9, 1 / 7, 1 / 5, 1 / 3, 1, 3, 5, 7, 9];
const saatyLabel = (v: number) => (v >= 1 ? String(v) : `1/${Math.round(1 / v)}`);
const PAIRS: Array<[number, number]> = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];

interface DistrictRow {
  id: string;
  name_kk: string;
  name_ru: string;
  infrastructure: number;
  transport: number;
  ecology: number;
  price: number;
}

export function CompareView() {
  const { t, lang, setLastCompare, lastCompare } = useSys();
  const toast = useToast();
  const [rows, setRows] = useState<DistrictRow[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [method, setMethod] = useState<'ahp' | 'weighted'>('ahp');
  // жоғарғы үшбұрыш: [инфра-көлік, инфра-эко, инфра-баға, көлік-эко, көлік-баға, эко-баға]
  const [pair, setPair] = useState<number[]>([3, 5, 1, 3, 1 / 3, 1 / 5]);
  const [weights, setWeights] = useState<Record<Crit, number>>({ infrastructure: 35, transport: 25, ecology: 15, price: 25 });
  const [result, setResult] = useState<CompareResult | null>(lastCompare);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ districts: DistrictRow[] }>('/api/sys/districts')
      .then((r) => {
        setRows(r.districts);
        setSelected(r.districts.map((d) => d.id));
      })
      .catch((e: ApiError) => toast('error', e.message));
  }, [toast]);

  const label: Record<Crit, string> = { infrastructure: t.infrastructure, transport: t.transport, ecology: t.ecology, price: t.price };
  const matrix = () => {
    const m = CRIT.map(() => CRIT.map(() => 1));
    PAIRS.forEach(([i, j], k) => {
      m[i][j] = pair[k];
      m[j][i] = 1 / pair[k];
    });
    return m;
  };

  const run = async () => {
    if (selected.length < 2) return toast('warning', lang === 'kk' ? 'Кемінде екі аудан таңдаңыз' : 'Выберите минимум два района');
    setBusy(true);
    try {
      const r = await api<CompareResult>('/api/sys/compare', {
        method: 'POST',
        body: { method, pairwise: matrix(), weights, selected, districts: rows },
      });
      setResult(r);
      setLastCompare(r);
      if (r.consistency && !r.consistency.ok) toast('warning', `CR = ${r.consistency.cr.toFixed(3)} — ${t.inconsistent}`);
      else toast('success', `${t.bestDistrict}: ${lang === 'kk' ? r.best.name : r.best.nameRu}`);
    } catch (e) {
      toast('error', (e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const updateCell = (id: string, c: Crit, v: number) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [c]: v } : r)));
  const wSum = CRIT.reduce((a, c) => a + weights[c], 0) || 1;

  return (
    <div className="space-y-4">
      <div className={card}>
        <h3 className="mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{t.selectDistricts}</h3>
        <div className="flex flex-wrap gap-1.5">
          {rows.map((r) => {
            const on = selected.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={on}
                onClick={() => setSelected((s) => (on ? s.filter((x) => x !== r.id) : [...s, r.id]))}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${on ? 'bg-slate-900 text-white dark:bg-orange-500 dark:text-slate-950' : 'bg-white/60 text-slate-600 dark:bg-white/10 dark:text-slate-300'}`}
              >
                {lang === 'kk' ? r.name_kk : r.name_ru}
              </button>
            );
          })}
        </div>

        <h3 className="mt-5 mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">{t.criteria}</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="text-left text-xs text-slate-500">
                <th className="py-1.5 pr-2">{t.district}</th>
                {CRIT.map((c) => (
                  <th key={c} className="px-1 py-1.5">
                    {label[c]}
                    <span className="block text-[10px] font-normal">{c === 'price' ? t.priceNote : '1–10'}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows
                .filter((r) => selected.includes(r.id))
                .map((r) => (
                  <tr key={r.id} className="border-t border-slate-200/60 dark:border-white/10">
                    <td className="py-1.5 pr-2 font-semibold text-slate-900 dark:text-slate-100">{lang === 'kk' ? r.name_kk : r.name_ru}</td>
                    {CRIT.map((c) => (
                      <td key={c} className="px-1 py-1">
                        <input
                          type="number"
                          min={c === 'price' ? 100 : 1}
                          max={c === 'price' ? 100000 : 10}
                          step={c === 'price' ? 100 : 0.5}
                          value={r[c]}
                          onChange={(e) => updateCell(r.id, c, Number(e.target.value))}
                          className={`${inputCls} !py-1.5 font-mono tabular-nums`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={card}>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-sm font-bold text-slate-900 dark:text-slate-100">{t.method}:</span>
          {(['ahp', 'weighted'] as const).map((m) => (
            <button key={m} type="button" onClick={() => setMethod(m)} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${method === m ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white/60 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}>
              {m === 'ahp' ? t.methodAhp : t.methodWeighted}
            </button>
          ))}
        </div>

        {method === 'ahp' ? (
          <>
            <p className="mb-2 text-xs text-slate-600 dark:text-slate-400">{t.pairwise}. {t.pairwiseHint}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PAIRS.map(([i, j], k) => (
                <label key={k} className="flex items-center justify-between gap-2 rounded-xl bg-white/60 px-3 py-2 text-xs dark:bg-white/5">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {label[CRIT[i]]} <span className="text-slate-400">vs</span> {label[CRIT[j]]}
                  </span>
                  <select value={pair[k]} onChange={(e) => setPair((p) => p.map((v, x) => (x === k ? Number(e.target.value) : v)))} className="rounded-lg bg-white px-2 py-1 font-mono dark:bg-slate-800">
                    {SAATY.map((v) => (
                      <option key={v} value={v}>{saatyLabel(v)}{v === 1 ? ` (${t.equallyImportant})` : ''}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {CRIT.map((c) => (
              <label key={c} className="block text-xs">
                <span className="flex justify-between font-semibold text-slate-800 dark:text-slate-200">
                  {label[c]} <span className="font-mono tabular-nums">{Math.round((weights[c] / wSum) * 100)}%</span>
                </span>
                <input type="range" min={0} max={100} value={weights[c]} onChange={(e) => setWeights((w) => ({ ...w, [c]: Number(e.target.value) }))} className="mt-1 w-full accent-orange-500" />
              </label>
            ))}
          </div>
        )}
        <button type="button" disabled={busy} onClick={run} className={`${btnPrimary} mt-4`}>
          <Calculator className="h-4 w-4" /> {t.calculate}
        </button>
      </div>

      {result && (
        <div className={card}>
          <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-r from-amber-400/20 to-orange-500/20 p-4">
            <Trophy className="h-8 w-8 text-amber-500" />
            <div>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">{t.bestDistrict}</p>
              <p className="font-display text-2xl font-extrabold text-slate-900 dark:text-slate-100">{lang === 'kk' ? result.best.name : result.best.nameRu}</p>
            </div>
            <span className="ml-auto font-mono text-lg font-bold tabular-nums">{result.best.score.toFixed(3)}</span>
          </div>

          <div className="mb-3 flex flex-wrap gap-2 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-300">{t.weights}:</span>
            {CRIT.map((c, i) => (
              <span key={c} className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART_COLORS[i] }} />
                {label[c]} <b className="font-mono">{(result.weights[c] * 100).toFixed(1)}%</b>
              </span>
            ))}
          </div>
          {result.consistency && (
            <p className="mb-3 text-xs">
              {t.consistency}: <b className="font-mono">{result.consistency.cr.toFixed(3)}</b> (λmax = {result.consistency.lambdaMax.toFixed(3)}) ·{' '}
              <Badge tone={result.consistency.ok ? 'emerald' : 'rose'}>{result.consistency.ok ? t.consistent : t.inconsistent}</Badge>
            </p>
          )}

          <ol className="space-y-2">
            {result.ranking.map((r, idx) => (
              <li key={r.id} className="flex items-center gap-3">
                <span className="w-5 text-right font-mono text-xs text-slate-500">{idx + 1}</span>
                <span className="w-28 shrink-0 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{lang === 'kk' ? r.name : r.nameRu}</span>
                <div className="flex h-5 flex-1 overflow-hidden rounded-lg bg-slate-200/60 dark:bg-white/10" title={CRIT.map((c) => `${label[c]}: ${r.parts[c]}`).join(' · ')}>
                  {CRIT.map((c, i) => (
                    <div key={c} style={{ width: `${r.parts[c] * 100}%`, background: CHART_COLORS[i] }} />
                  ))}
                </div>
                <span className="w-14 text-right font-mono text-sm tabular-nums">{r.score.toFixed(3)}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'kk'
              ? 'Нормализация: пайда критерийлері x / max, баға (шығын) min / x. Ұпай = Σ wᵢ · нормаланған мән. AHP салмақтары — жұптық матрицаның геометриялық орташасы.'
              : 'Нормализация: критерии выгоды x / max, цена (затраты) min / x. Балл = Σ wᵢ · норм. значение. Веса AHP — геометрическое среднее строк попарной матрицы.'}
          </p>
        </div>
      )}
    </div>
  );
}
