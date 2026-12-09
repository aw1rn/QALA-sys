import { AlertTriangle, Bot, FlaskConical, LocateFixed, Send, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, api } from './api';
import type { CityObject } from './api';
import { useSys } from './context';
import { OBJECT_CATEGORY_LABELS, REQUEST_CATEGORY_LABELS, pickLang } from './i18n';
import { monthLabel } from './StatsView';
import { Badge, btnGhost, btnPrimary, card, inputCls, useToast } from './ui';

interface NearbyResp {
  categories: string[];
  results: Array<CityObject & { score: number }>;
  explanation: string[];
  summary: string | null;
  source: string;
}
interface ForecastResp {
  months: string[];
  districts: Array<{ district: string; history: number[]; slope: number; forecast: number; risk: number; level: string; unresolvedShare: number; topCategory: string | null }>;
  limitations: string[];
}
interface TestResp {
  passed: number;
  total: number;
  results: Array<{ id: string; kk: string; ru: string; expectTop: string; predictedTop: string; pass: boolean; ranking: Array<{ district: string; forecast: number; risk: number }> }>;
}

const Spark = ({ ys }: { ys: number[] }) => {
  const max = Math.max(1, ...ys);
  const pts = ys.map((y, i) => `${(i / Math.max(1, ys.length - 1)) * 80},${22 - (y / max) * 20}`).join(' ');
  return (
    <svg viewBox="0 0 80 24" className="h-6 w-20">
      <polyline points={pts} fill="none" stroke="#0f766e" strokeWidth="2" />
    </svg>
  );
};

export function AiView() {
  const { t, lang, districtName, go } = useSys();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [nearby, setNearby] = useState<NearbyResp | null>(null);
  const [forecast, setForecast] = useState<ForecastResp | null>(null);
  const [test, setTest] = useState<TestResp | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<ForecastResp>('/api/sys/ai/forecast')
      .then(setForecast)
      .catch((e: ApiError) => toast('error', e.message));
  }, [toast]);

  const ask = async (e: FormEvent) => {
    e.preventDefault();
    if (q.trim().length < 2) return toast('warning', t.emptyField);
    setBusy(true);
    try {
      setNearby(await api<NearbyResp>('/api/sys/ai/nearby', { method: 'POST', body: { query: q, lang, ...(geo || {}) } }));
    } catch (err) {
      toast('error', (err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const levelTone = (l: string) => (l === 'high' ? 'rose' : l === 'medium' ? 'amber' : 'emerald') as 'rose' | 'amber' | 'emerald';
  const levelLabel = (l: string) => (l === 'high' ? t.levelHigh : l === 'medium' ? t.levelMedium : t.levelLow);

  return (
    <div className="space-y-4">
      <form onSubmit={ask} className={card}>
        <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Bot className="h-4 w-4" /> {t.aiNearby}
        </h3>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.aiNearbyPlaceholder} className={`${inputCls} flex-1`} />
          <button
            type="button"
            className={`${btnGhost} ${geo ? '!bg-emerald-500/15 !text-emerald-700' : ''}`}
            onClick={() =>
              navigator.geolocation?.getCurrentPosition(
                (p) => setGeo({ lat: p.coords.latitude, lng: p.coords.longitude }),
                () => toast('warning', lang === 'kk' ? 'Геопозиция қолжетімсіз' : 'Геопозиция недоступна')
              )
            }
          >
            <LocateFixed className="h-4 w-4" /> {t.useMyLocation}
          </button>
          <button type="submit" disabled={busy} className={btnPrimary}>
            <Send className="h-4 w-4" /> {t.ask}
          </button>
        </div>

        {nearby && (
          <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
            <ol className="space-y-2">
              {nearby.results.map((o, i) => (
                <li key={o.id} className="flex items-center gap-3 rounded-2xl bg-white/60 p-3 dark:bg-white/5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-indigo-500 text-xs font-bold text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{o.name}</p>
                    <p className="text-xs text-slate-500">
                      {OBJECT_CATEGORY_LABELS[o.category]?.[lang]} · {o.distanceKm} {t.km} · ★ {o.rating || '—'} · {t.score} {o.score}
                    </p>
                  </div>
                  <button type="button" className="text-xs font-semibold text-sky-700 dark:text-sky-400" onClick={() => go('map', { focusObjectId: o.id })}>
                    {t.showOnMap}
                  </button>
                </li>
              ))}
            </ol>
            <div className="space-y-2 text-sm">
              {nearby.summary && <p className="rounded-2xl bg-indigo-500/10 p-3 text-slate-800 dark:text-slate-200">{nearby.summary}</p>}
              <p className="text-xs font-bold text-slate-700 dark:text-slate-300">{t.explanation}</p>
              <ul className="list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
                {nearby.explanation.map((x) => <li key={x}>{x}</li>)}
              </ul>
              <p className="text-[11px] text-slate-500">
                {t.aiSource}: {nearby.source === 'rules' ? (lang === 'kk' ? 'ережелерге негізделген алгоритм (Gemini кілті жоқ)' : 'алгоритм на правилах (ключ Gemini не задан)') : 'rules + Gemini'} · {t.aiDisclaimer}
              </p>
            </div>
          </div>
        )}
      </form>

      <div className={card}>
        <h3 className="mb-1 flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          <TrendingUp className="h-4 w-4" /> {t.aiForecast}
        </h3>
        <p className="mb-3 text-xs text-slate-600 dark:text-slate-400">
          {lang === 'kk'
            ? 'Әдіс: соңғы 6 толық айдағы өтініштерге сызықтық регрессия → келесі айға болжам. Тәуекел = 55% болжам (норм.) + 25% өсу қарқыны + 20% шешілмеген үлесі.'
            : 'Метод: линейная регрессия по обращениям за 6 полных месяцев → прогноз на следующий. Риск = 55% прогноз (норм.) + 25% темп роста + 20% доля нерешённых.'}
        </p>
        {forecast ? (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500">
                    <th className="py-1.5">{t.district}</th>
                    <th>{forecast.months.length ? `${monthLabel(forecast.months[0], lang)}–${monthLabel(forecast.months[forecast.months.length - 1], lang)}` : ''}</th>
                    <th>{t.trend}</th>
                    <th>{t.forecastNext}</th>
                    <th>{t.unresolved}</th>
                    <th>{t.topCategory}</th>
                    <th>{t.risk}</th>
                  </tr>
                </thead>
                <tbody>
                  {forecast.districts.map((d) => (
                    <tr key={d.district} className="border-t border-slate-200/60 dark:border-white/10">
                      <td className="py-2 font-semibold text-slate-900 dark:text-slate-100">{districtName(d.district)}</td>
                      <td><Spark ys={d.history} /></td>
                      <td className={`font-mono tabular-nums ${d.slope > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>{d.slope > 0 ? '+' : ''}{d.slope}/{t.months}</td>
                      <td className="font-mono tabular-nums">{d.forecast}</td>
                      <td className="font-mono tabular-nums">{Math.round(d.unresolvedShare * 100)}%</td>
                      <td className="text-xs">{d.topCategory ? REQUEST_CATEGORY_LABELS[d.topCategory]?.[lang] : '—'}</td>
                      <td>
                        <Badge tone={levelTone(d.level)}>{levelLabel(d.level)} · {d.risk}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 rounded-2xl bg-amber-500/10 p-3">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5" /> {t.limitations}
              </p>
              <ul className="list-disc space-y-0.5 pl-5 text-xs text-amber-900 dark:text-amber-200">
                {forecast.limitations.map((l) => <li key={l}>{pickLang(l, lang)}</li>)}
              </ul>
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-500">…</p>
        )}
      </div>

      <div className={card}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
            <FlaskConical className="h-4 w-4" /> {t.aiTest}
          </h3>
          <button
            type="button"
            className={btnGhost}
            onClick={() =>
              api<TestResp>('/api/sys/ai/test')
                .then((r) => {
                  setTest(r);
                  toast(r.passed === r.total ? 'success' : 'warning', `${r.passed}/${r.total}`);
                })
                .catch((e: ApiError) => toast('error', e.message))
            }
          >
            {t.runTest}
          </button>
        </div>
        {test && (
          <ul className="mt-3 space-y-2">
            {test.results.map((r) => (
              <li key={r.id} className="rounded-2xl bg-white/60 p-3 text-sm dark:bg-white/5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{lang === 'kk' ? r.kk : r.ru}</span>
                  <Badge tone={r.pass ? 'emerald' : 'rose'}>{r.pass ? t.passed : t.failed}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {t.expected}: <b>{districtName(r.expectTop)}</b> · {t.predicted}: <b>{districtName(r.predictedTop)}</b> · {r.ranking.slice(0, 3).map((x) => `${districtName(x.district)} ${x.risk}`).join(', ')}
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
