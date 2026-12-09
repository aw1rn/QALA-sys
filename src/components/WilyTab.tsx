/**
 * Qino ішіндегі Wily қойындысы: пайдаланушының Wily каталогы мен іздеуі.
 * Деректер QALA сервері арқылы келеді (/api/wily/*), токен тек серверде.
 * «Смотреть» — Wily қосымшасының өз плеерінде ашылады (жазылым мен ағын шектеуі сонда).
 */
import { CheckCircle2, ExternalLink, Film, Mail, Play, RefreshCw, Search, Tv, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface WilyTitle {
  id: string;
  title: string;
  originalTitle?: string;
  year?: number | string | null;
  kind: 'movie' | 'series';
  genres?: string[];
  rating?: number | string | null;
  ageRating?: number | string | null;
  poster?: string;
  seasonCount?: number | string | null;
}

function WilyPlayerModal({ title, url, fallbackUrl, onClose }: { title: string; url: string; fallbackUrl: string; onClose: () => void }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[120] flex flex-col bg-black/95 backdrop-blur-sm" role="dialog" aria-modal="true" translate="no">
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <div className="min-w-0">
          <div className="truncate text-sm font-bold">{title}</div>
          <div className="text-[11px] text-white/60">Qala Qino · Wily плеері</div>
        </div>
        <div className="flex items-center gap-2">
          <a
            href={fallbackUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-white/25"
          >
            <ExternalLink className="h-3 w-3" /> Wily-де ашу
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Жабу"
            className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="relative flex-1">
        <iframe
          src={url}
          title={title}
          className="h-full w-full border-0 bg-black"
          allow="encrypted-media; autoplay; fullscreen; picture-in-picture; clipboard-write"
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
      <div className="px-4 py-2 text-center text-[11px] text-white/50">
        Ойнатылмаса — Wily тіркелгіңізге браузерде кіргеніңізді тексеріңіз немесе «Wily-де ашу» басыңыз.
      </div>
    </div>
  );
}

function TitleCard({ t }: { t: WilyTitle }) {
  const [broken, setBroken] = useState(false);
  const [playerUrl, setPlayerUrl] = useState<string | null>(null);
  const fallbackUrl = `https://wily-app.com/#/player?titleId=${encodeURIComponent(t.id)}`;
  const watch = `/api/wily/title/${encodeURIComponent(t.id)}`;
  const openPlayer = async () => {
    // Плеер QALA-ның ІШІНДЕ (iframe-терезе) ашылады, жаңа бет ашпай
    let url = fallbackUrl;
    try {
      const r = await fetch(watch);
      const d = (await r.json()) as { watchUrl?: string };
      if (d.watchUrl) url = d.watchUrl;
    } catch {
      /* fallbackUrl қолданылады */
    }
    setPlayerUrl(url);
  };
  return (
    <div className="flex gap-3 rounded-2xl border border-white/70 bg-white/55 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:border-white/10 dark:bg-white/5" translate="no">
      <div className="relative h-32 w-[88px] shrink-0 overflow-hidden rounded-xl bg-slate-900">
        {t.poster && !broken ? (
          <img src={t.poster} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-slate-500">{t.kind === 'series' ? <Tv className="h-6 w-6" /> : <Film className="h-6 w-6" />}</div>
        )}
        {t.ageRating ? <span className="absolute top-1 left-1 rounded-md bg-slate-950/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">{t.ageRating}+</span> : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600 dark:text-rose-400">
            <span>{t.kind === 'series' ? 'Сериал' : 'Фильм'}</span>
            {t.year ? <span className="font-mono text-slate-500">· {t.year}</span> : null}
            {t.rating ? <span className="rounded bg-amber-400 px-1.5 text-slate-950">★ {t.rating}</span> : null}
          </div>
          <div className="mt-1 line-clamp-2 font-display text-sm font-extrabold leading-snug text-slate-900 dark:text-slate-100">{t.title}</div>
          {t.genres?.length ? <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">{t.genres.join(' · ')}</div> : null}
          {t.kind === 'series' && t.seasonCount ? <div className="text-[11px] text-slate-500">{t.seasonCount} сезон</div> : null}
        </div>
        <button type="button" onClick={openPlayer} className="flex w-fit items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-slate-800 dark:bg-orange-500 dark:text-slate-950">
          <Play className="h-3 w-3 fill-current" /> Смотреть
        </button>
      </div>

      {playerUrl ? <WilyPlayerModal title={t.title} url={playerUrl} fallbackUrl={fallbackUrl} onClose={() => setPlayerUrl(null)} /> : null}
    </div>
  );
}

type WilyStatus = { connected: boolean; mode: string; email?: string };

function WilyLogin({ onConnected }: { onConnected: () => void }) {
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const r = await fetch('/api/wily/connect/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim() }) });
      const d = (await r.json()) as { ok?: boolean; error?: string };
      if (!r.ok || !d.ok) setErr(d.error || 'Не удалось отправить код');
      else setStep('code');
    } catch {
      setErr('Нет связи с сервером QALA');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr('');
    try {
      const r = await fetch('/api/wily/connect/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: email.trim(), code: code.trim() }) });
      const d = (await r.json()) as { ok?: boolean; error?: string };
      if (!r.ok || !d.ok) setErr(d.error || 'Код неверный');
      else onConnected();
    } catch {
      setErr('Нет связи с сервером QALA');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-4 rounded-3xl border border-white/70 bg-white/55 p-6 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.7)] dark:border-white/10 dark:bg-white/5">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1b1a2e] text-white"><Film className="h-6 w-6" /></div>
      <div>
        <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">Подключить Wily</h3>
        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Фильмы и сериалы из вашего аккаунта Wily. Каталог бесплатный.</p>
      </div>
      {step === 'email' ? (
        <form onSubmit={send} className="space-y-3 text-left">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">Почта аккаунта Wily</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@mail.kz" className="w-full rounded-xl border border-white/80 bg-white/70 py-2.5 pr-3 pl-10 text-sm text-slate-900 focus:bg-white focus:outline-none dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-100" />
          </div>
          {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
          <button type="submit" disabled={busy} className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-orange-500 dark:text-slate-950">{busy ? 'Отправляем…' : 'Получить код'}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-3 text-left">
          <p className="text-xs text-slate-600 dark:text-slate-400">Код отправлен на <b translate="no">{email}</b>. Введите его из письма.</p>
          <input inputMode="numeric" required value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} placeholder="Код из письма" className="w-full rounded-xl border border-white/80 bg-white/70 py-2.5 px-3 text-center font-mono text-lg tracking-[0.3em] text-slate-900 focus:bg-white focus:outline-none dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-100" />
          {err && <p className="text-xs text-rose-600 dark:text-rose-400">{err}</p>}
          <button type="submit" disabled={busy} className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-orange-500 dark:text-slate-950">{busy ? 'Проверяем…' : 'Войти'}</button>
          <button type="button" onClick={() => { setStep('email'); setErr(''); }} className="w-full text-xs font-semibold text-slate-500 hover:underline">Изменить почту</button>
        </form>
      )}
    </div>
  );
}

export function WilyTab() {
  const [status, setStatus] = useState<WilyStatus | null>(null);
  const [q, setQ] = useState('');
  const [lastQuery, setLastQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [catalog, setCatalog] = useState<WilyTitle[]>([]);
  const [sections, setSections] = useState<Array<{ title: string; titles: WilyTitle[] }>>([]);
  const [results, setResults] = useState<{ movies: WilyTitle[]; series: WilyTitle[] } | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const r = await fetch('/api/wily/catalog');
      const d = (await r.json()) as { ok?: boolean; error?: string; titles?: WilyTitle[]; sections?: Array<{ title: string; titles: WilyTitle[] }> };
      if (!r.ok || !d.ok) setError(d.error || 'Не удалось загрузить каталог Wily');
      else {
        setCatalog(d.titles || []);
        setSections(d.sections || []);
      }
    } catch {
      setError('Нет связи с сервером QALA');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadStatus = useCallback(async () => {
    try {
      const r = await fetch('/api/wily/status');
      const d = (await r.json()) as WilyStatus;
      setStatus(d);
      return d.connected;
    } catch {
      setStatus({ connected: false, mode: 'none' });
      return false;
    }
  }, []);

  useEffect(() => {
    loadStatus().then((ok) => {
      if (ok) loadCatalog();
      else setLoading(false);
    });
  }, [loadStatus, loadCatalog]);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = q.trim();
    if (query.length < 2) {
      setResults(null);
      setLastQuery('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const r = await fetch(`/api/wily/search?q=${encodeURIComponent(query)}`);
      const d = (await r.json()) as { ok?: boolean; error?: string; movies?: WilyTitle[]; series?: WilyTitle[] };
      setLastQuery(query);
      if (!r.ok || !d.ok) {
        setError(d.error || 'Поиск недоступен');
        setResults(null);
      } else {
        setResults({ movies: d.movies || [], series: d.series || [] });
      }
    } catch {
      setError('Нет связи с сервером QALA');
    } finally {
      setLoading(false);
    }
  };

  const disconnect = async () => {
    await fetch('/api/wily/disconnect', { method: 'POST' }).catch(() => undefined);
    setCatalog([]);
    setSections([]);
    setResults(null);
    await loadStatus();
  };

  const shown = results ? [...results.movies, ...results.series] : catalog;

  if (status && !status.connected) {
    return <WilyLogin onConnected={() => { loadStatus(); setLoading(true); loadCatalog(); }} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
          <span className="font-bold text-slate-900 dark:text-slate-100">Wily</span> подключён
          {status?.email && <span translate="no" className="text-slate-500">· {status.email}</span>}
        </p>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={loadCatalog} disabled={loading} className="flex items-center gap-1.5 rounded-xl bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-white dark:bg-slate-800 dark:text-slate-200">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Обновить
          </button>
          <button type="button" onClick={disconnect} className="rounded-xl bg-white/70 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-white dark:bg-slate-800 dark:text-slate-300">Отключить</button>
        </div>
      </div>

      <form onSubmit={runSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Поиск в Wily: фильм или сериал…"
            className="w-full rounded-xl border border-white/80 bg-white/70 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder-slate-500 focus:bg-white focus:outline-none dark:border-white/15 dark:bg-slate-900/75 dark:text-slate-100"
          />
        </div>
        <button type="submit" className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-orange-500 dark:text-slate-950">Найти</button>
        {results && (
          <button type="button" onClick={() => { setResults(null); setQ(''); setLastQuery(''); }} className="rounded-xl bg-white/70 px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-white dark:bg-slate-800 dark:text-slate-200">Сброс</button>
        )}
      </form>

      {error && (
        <div className="rounded-2xl border border-amber-300/70 bg-amber-50/80 px-4 py-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-100">
          {error}
          {error.includes('WILY_TOKEN') && <div className="mt-1 opacity-80">Войдите в приложении Wily, скопируйте токен и впишите его в файл .env как WILY_TOKEN, затем перезапустите QALA.</div>}
        </div>
      )}

      {loading && !shown.length ? (
        <p className="py-10 text-center text-sm text-slate-600 dark:text-slate-400">Загружаем Wily…</p>
      ) : shown.length === 0 && !error ? (
        <p className="rounded-2xl bg-white/50 p-8 text-center text-sm text-slate-600 dark:bg-white/5 dark:text-slate-400">
          {lastQuery ? `По запросу «${lastQuery}» в Wily ничего не найдено.` : 'Каталог Wily пуст.'}
        </p>
      ) : results || !sections.length ? (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {shown.map((t) => (
            <TitleCard key={t.id} t={t} />
          ))}
        </div>
      ) : (
        <div className="space-y-5">
          {sections.map((sec, i) => (
            <section key={i} className="space-y-2">
              {sec.title && <h4 className="px-0.5 text-sm font-extrabold text-slate-900 dark:text-slate-100" translate="no">{sec.title}</h4>}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {sec.titles.map((t) => (
                  <TitleCard key={t.id} t={t} />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
