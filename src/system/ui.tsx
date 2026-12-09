import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { getUiLang } from '../i18n';

/* ---------------- Жүйелік хабарламалар (toast) ---------------- */
type ToastKind = 'success' | 'error' | 'warning' | 'info';
interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}
const ToastCtx = createContext<(kind: ToastKind, text: string) => void>(() => undefined);
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const seq = useRef(0);
  const push = useCallback((kind: ToastKind, text: string) => {
    const id = ++seq.current;
    setItems((xs) => [...xs.slice(-3), { id, kind, text }]);
    window.setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), kind === 'error' ? 6000 : 3500);
  }, []);
  const icon = { success: CheckCircle2, error: XCircle, warning: AlertTriangle, info: Info };
  const tone = {
    success: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-950/90 dark:text-emerald-100',
    error: 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-700 dark:bg-rose-950/90 dark:text-rose-100',
    warning: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/90 dark:text-amber-100',
    info: 'border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-700 dark:bg-sky-950/90 dark:text-sky-100',
  };
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed top-4 right-4 z-[3000] flex w-[min(380px,calc(100vw-2rem))] flex-col gap-2" role="status" aria-live="polite">
        {items.map((t) => {
          const Icon = icon[t.kind];
          return (
            <div key={t.id} className={`pointer-events-auto flex items-start gap-2.5 rounded-2xl border px-3.5 py-3 text-sm font-medium shadow-lg ${tone[t.kind]}`}>
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <span className="flex-1">{t.text}</span>
              <button type="button" aria-label={getUiLang() === 'kk' ? 'Жабу' : 'Закрыть'} onClick={() => setItems((xs) => xs.filter((x) => x.id !== t.id))} className="opacity-60 hover:opacity-100">
                <X className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------- Форма элементтері ---------------- */
export const inputCls =
  'w-full rounded-xl border border-white/80 bg-white/70 px-3 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#64748b] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#cbd5e1] dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100 dark:focus:ring-[#334155]';
export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#334155] hover:bg-[#1e293b] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed';
export const btnGhost =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-white/70 px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-white dark:bg-white/10 dark:text-slate-100 dark:hover:bg-white/15 disabled:opacity-50';
export const btnDanger =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-500/20 dark:text-rose-300';
export const card = 'liquid-glass rounded-3xl p-4 sm:p-5';

export function Field({ label, error, hint, children, required, group }: { label: string; error?: string; hint?: string; children: ReactNode; required?: boolean; group?: boolean }) {
  const Tag = group ? 'div' : 'label';
  return (
    <Tag className="block space-y-1.5" {...(group ? { role: 'group', 'aria-label': label } : {})}>
      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
        {label}
        {required && <span className="text-rose-500"> *</span>}
      </span>
      {children}
      {error ? <span className="block text-xs font-medium text-rose-600 dark:text-rose-400">{error}</span> : hint ? <span className="block text-xs text-slate-500 dark:text-slate-400">{hint}</span> : null}
    </Tag>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[2500] flex items-end sm:items-center justify-center bg-slate-950/40 p-0 sm:p-4 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-white/70 bg-white/95 p-5 shadow-2xl dark:border-white/10 dark:bg-slate-900/95 ${wide ? 'sm:max-w-4xl' : 'sm:max-w-lg'}`}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h3>
          <button type="button" onClick={onClose} aria-label={getUiLang() === 'kk' ? 'Жабу' : 'Закрыть'} className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'sky' | 'amber' | 'emerald' | 'rose' }) {
  const t = {
    slate: 'bg-slate-500/10 text-slate-700 dark:text-slate-300',
    sky: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    amber: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    emerald: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    rose: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  }[tone];
  return <span className={`inline-flex items-center rounded-lg px-2 py-0.5 text-[11px] font-semibold ${t}`}>{children}</span>;
}

export const statusTone = (s: string) => (s === 'resolved' ? 'emerald' : s === 'in_progress' ? 'sky' : s === 'rejected' ? 'rose' : 'amber') as 'emerald' | 'sky' | 'rose' | 'amber';

/* ---------------- SVG графиктер ---------------- */
export const CHART_COLORS = ['#0f766e', '#c2410c', '#f59e0b', '#0284c7', '#be123c', '#65a30d', '#7c3aed'];

export function BarChart({ data, height = 220, stacked }: { data: Array<{ label: string; values: number[] }>; height?: number; stacked?: string[] }) {
  const max = Math.max(1, ...data.map((d) => (stacked ? d.values.reduce((a, b) => a + b, 0) : Math.max(...d.values))));
  const w = 440;
  const pad = { l: 34, r: 8, t: 10, b: 38 };
  const bw = (w - pad.l - pad.r) / Math.max(1, data.length);
  const ih = height - pad.t - pad.b;
  const ticks = 4;
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${height}`} className="w-full" role="img">
        {Array.from({ length: ticks + 1 }, (_, i) => {
          const y = pad.t + (ih * i) / ticks;
          return (
            <g key={i}>
              <line x1={pad.l} x2={w - pad.r} y1={y} y2={y} className="stroke-slate-300/60 dark:stroke-white/10" />
              <text x={pad.l - 6} y={y + 3} textAnchor="end" className="fill-slate-500 text-[10px] dark:fill-slate-400">
                {Math.round(max - (max * i) / ticks)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const x = pad.l + i * bw + bw * 0.18;
          const bwi = bw * 0.64;
          let acc = 0;
          return (
            <g key={d.label}>
              {d.values.map((v, j) => {
                const h = (v / max) * ih;
                const y = pad.t + ih - acc - h;
                if (stacked) acc += h;
                return (
                  <rect key={j} x={x} y={y} width={bwi} height={Math.max(0, h)} rx={stacked ? 2 : 6} fill={CHART_COLORS[j % CHART_COLORS.length]}>
                    <title>{`${d.label}: ${v}`}</title>
                  </rect>
                );
              })}
              <text x={x + bwi / 2} y={height - pad.b + 14} textAnchor="middle" className="fill-slate-700 text-[10.5px] font-semibold dark:fill-slate-300">
                {d.label}
              </text>
              <text x={x + bwi / 2} y={height - pad.b + 27} textAnchor="middle" className="fill-slate-500 text-[10px] dark:fill-slate-400">
                {d.values.reduce((a, b) => a + b, 0)}
              </text>
            </g>
          );
        })}
      </svg>
      {stacked && (
        <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-600 dark:text-slate-300">
          {stacked.map((s, i) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: CHART_COLORS[i] }} />
              {s}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function DonutChart({ data }: { data: Array<{ label: string; value: number }> }) {
  const total = data.reduce((a, b) => a + b.value, 0) || 1;
  let acc = 0;
  const R = 70;
  const r = 44;
  const arc = (a0: number, a1: number) => {
    const p = (a: number, rad: number) => [100 + rad * Math.sin(a), 100 - rad * Math.cos(a)];
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = p(a0, R);
    const [x1, y1] = p(a1, R);
    const [x2, y2] = p(a1, r);
    const [x3, y3] = p(a0, r);
    return `M${x0},${y0} A${R},${R} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r},${r} 0 ${large} 0 ${x3},${y3} Z`;
  };
  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <svg viewBox="0 0 200 200" className="h-44 w-44 shrink-0" role="img">
        {data.map((d, i) => {
          const a0 = (acc / total) * Math.PI * 2;
          acc += d.value;
          const a1 = (acc / total) * Math.PI * 2 - 0.0001;
          return (
            <path key={d.label} d={arc(a0, a1)} fill={CHART_COLORS[i % CHART_COLORS.length]} className="stroke-white dark:stroke-slate-900" strokeWidth={2}>
              <title>{`${d.label}: ${d.value}`}</title>
            </path>
          );
        })}
        <text x="100" y="98" textAnchor="middle" className="fill-slate-900 text-[22px] font-bold dark:fill-slate-100">
          {total}
        </text>
        <text x="100" y="116" textAnchor="middle" className="fill-slate-500 text-[10px]">
          Σ
        </text>
      </svg>
      <ul className="w-full space-y-1.5 text-sm">
        {data.map((d, i) => (
          <li key={d.label} className="flex items-center gap-2">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
            <span className="flex-1 text-slate-700 dark:text-slate-300">{d.label}</span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">{d.value}</span>
            <span className="w-12 text-right font-mono tabular-nums text-xs text-slate-500">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function LineChart({ points, height = 220 }: { points: Array<{ label: string; value: number }>; height?: number }) {
  const w = 980;
  const pad = { l: 34, r: 12, t: 14, b: 28 };
  const max = Math.max(1, ...points.map((p) => p.value));
  const ih = height - pad.t - pad.b;
  const step = (w - pad.l - pad.r) / Math.max(1, points.length - 1);
  const xy = points.map((p, i) => [pad.l + i * step, pad.t + ih - (p.value / max) * ih]);
  const path = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const area = `${path} L${xy[xy.length - 1]?.[0] ?? pad.l},${pad.t + ih} L${pad.l},${pad.t + ih} Z`;
  return (
    <svg viewBox={`0 0 ${w} ${height}`} className="w-full" role="img">
      <defs>
        <linearGradient id="lc-grad" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#0f766e" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#0f766e" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 0.5, 1].map((f) => (
        <g key={f}>
          <line x1={pad.l} x2={w - pad.r} y1={pad.t + ih * f} y2={pad.t + ih * f} className="stroke-slate-300/60 dark:stroke-white/10" />
          <text x={pad.l - 6} y={pad.t + ih * f + 3} textAnchor="end" className="fill-slate-500 text-[10px]">
            {Math.round(max * (1 - f))}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#lc-grad)" />
      <path d={path} fill="none" stroke="#0f766e" strokeWidth={2.5} strokeLinejoin="round" />
      {xy.map(([x, y], i) => (
        <g key={points[i].label}>
          <circle cx={x} cy={y} r={3.5} fill="#0f766e" className="stroke-white dark:stroke-slate-900" strokeWidth={1.5}>
            <title>{`${points[i].label}: ${points[i].value}`}</title>
          </circle>
          <text x={x} y={height - 8} textAnchor="middle" className="fill-slate-500 text-[9.5px] dark:fill-slate-400">
            {points[i].label}
          </text>
        </g>
      ))}
    </svg>
  );
}
