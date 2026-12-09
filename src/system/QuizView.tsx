import { ArrowLeft, ArrowRight, Check, Copy, Download, Moon, RotateCcw, Share2, Sparkles, Sun } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ApiError, api } from './api';
import type { SysLang } from './i18n';
import { btnGhost, btnPrimary, useToast } from './ui';

type Txt = { kk: string; ru: string };
interface Question {
  id: string;
  title: Txt;
  options: Array<{ id: string; emoji: string; label: Txt }>;
}

const QUESTIONS: Question[] = [
  {
    id: 'household',
    title: { kk: 'Кіммен тұрасыз?', ru: 'С кем вы живёте?' },
    options: [
      { id: 'single', emoji: '🎒', label: { kk: 'Жалғыз / студентпін', ru: 'Один / студент' } },
      { id: 'couple', emoji: '💑', label: { kk: 'Жұбыммен', ru: 'С партнёром' } },
      { id: 'kids', emoji: '👨‍👩‍👧', label: { kk: 'Балаларыммен', ru: 'С детьми' } },
    ],
  },
  {
    id: 'budget',
    title: { kk: 'Баспанаға айлық бюджет?', ru: 'Бюджет на жильё в месяц?' },
    options: [
      { id: 'low', emoji: '🪙', label: { kk: '150 000 ₸-ге дейін', ru: 'До 150 000 ₸' } },
      { id: 'mid', emoji: '💳', label: { kk: '150–250 000 ₸', ru: '150–250 000 ₸' } },
      { id: 'high', emoji: '💎', label: { kk: '250 000 ₸-ден жоғары', ru: 'Больше 250 000 ₸' } },
    ],
  },
  {
    id: 'work',
    title: { kk: 'Жұмысыңыз / оқуыңыз қай жақта?', ru: 'Где работа / учёба?' },
    options: [
      { id: 'left', emoji: '🏙️', label: { kk: 'Сол жағалау (Бәйтерек, EXPO)', ru: 'Левый берег (Байтерек, EXPO)' } },
      { id: 'right', emoji: '🏛️', label: { kk: 'Оң жағалау (ескі орталық)', ru: 'Правый берег (старый центр)' } },
      { id: 'remote', emoji: '💻', label: { kk: 'Үйден / қашықтан', ru: 'Из дома / удалённо' } },
    ],
  },
  {
    id: 'commute',
    title: { kk: 'Қалай жүресіз?', ru: 'Как передвигаетесь?' },
    options: [
      { id: 'bus', emoji: '🚌', label: { kk: 'Автобуспен', ru: 'На автобусе' } },
      { id: 'car', emoji: '🚗', label: { kk: 'Өз көлігіммен', ru: 'На своей машине' } },
      { id: 'walk', emoji: '🚶', label: { kk: 'Жаяу / самокатпен', ru: 'Пешком / на самокате' } },
    ],
  },
  {
    id: 'leisure',
    title: { kk: 'Демалыс күнін қалай өткізесіз?', ru: 'Как проводите выходные?' },
    options: [
      { id: 'nature', emoji: '🌳', label: { kk: 'Саябақта, табиғатта', ru: 'В парке, на природе' } },
      { id: 'city', emoji: '☕', label: { kk: 'Кафе, ТРО, іс-шаралар', ru: 'Кафе, ТРЦ, мероприятия' } },
      { id: 'home', emoji: '🛋️', label: { kk: 'Үйде', ru: 'Дома' } },
    ],
  },
  {
    id: 'priority',
    title: { kk: 'Ең маңыздысы?', ru: 'Что важнее всего?' },
    options: [
      { id: 'quiet', emoji: '🤫', label: { kk: 'Тыныштық', ru: 'Тишина' } },
      { id: 'modern', emoji: '🏗️', label: { kk: 'Жаңа ЖК', ru: 'Новые ЖК' } },
      { id: 'center', emoji: '📍', label: { kk: 'Орталыққа жақын', ru: 'Близость к центру' } },
      { id: 'cheap', emoji: '💰', label: { kk: 'Арзан баға', ru: 'Низкая цена' } },
    ],
  },
];

interface QuizRank {
  id: string;
  kk: string;
  ru: string;
  match: number;
  reasons: Txt[];
}
interface QuizResult {
  ranking: QuizRank[];
  best: QuizRank;
  sameShare: number;
  total: number;
}

const L = {
  kk: {
    title: 'Астананың қай ауданы саған лайық?',
    subtitle: '6 сұрақ · 1 минут · нәтижесі бірден',
    start: 'Тестті бастау',
    taken: 'тест тапсырды',
    yourDistrict: 'Саған лайық аудан',
    match: 'сәйкестік',
    why: 'Неге дәл осы аудан',
    alsoFits: 'Тағы лайық',
    share: 'Бөлісу',
    image: 'Сурет',
    copy: 'Сілтеме',
    again: 'Қайта өту',
    copied: 'Сілтеме көшірілді',
    sameShare: (p: number) => `Тест тапсырғандардың ${p}%-ына да осы аудан шықты`,
    friend: (d: string) => `Досыңа ${d} ауданы шықты. Ал саған қайсысы лайық?`,
    ctaPublic: 'Тіркеліп, ауданның мектептері, емханалары мен пәтерлерін көру',
    login: 'Кіру',
    compare: 'Толық салыстыру (AHP)',
    homes: 'Пәтер іздеу',
    map: 'Картадан көру',
    back: 'Артқа',
    shareText: (d: string, m: number) => `Маған Астананың ${d} ауданы лайық екен (${m}%)! Ал саған қайсысы? 👉`,
    note: 'Нәтиже инфрақұрылым, көлік, экология және баға көрсеткіштері бойынша есептеледі (QALA демо-деректері).',
  },
  ru: {
    title: 'Какой район Астаны подходит тебе?',
    subtitle: '6 вопросов · 1 минута · результат сразу',
    start: 'Пройти тест',
    taken: 'уже прошли тест',
    yourDistrict: 'Тебе подходит район',
    match: 'совпадение',
    why: 'Почему именно он',
    alsoFits: 'Тоже подходят',
    share: 'Поделиться',
    image: 'Картинка',
    copy: 'Ссылка',
    again: 'Пройти заново',
    copied: 'Ссылка скопирована',
    sameShare: (p: number) => `Этот район выпал ${p}% прошедших тест`,
    friend: (d: string) => `Другу выпал район ${d}. А какой подходит тебе?`,
    ctaPublic: 'Зарегистрироваться и посмотреть школы, поликлиники и квартиры района',
    login: 'Войти',
    compare: 'Подробное сравнение (AHP)',
    homes: 'Найти квартиру',
    map: 'Смотреть на карте',
    back: 'Назад',
    shareText: (d: string, m: number) => `Мне подходит район ${d} в Астане (${m}%)! А тебе какой? 👉`,
    note: 'Результат считается по инфраструктуре, транспорту, экологии и ценам (демо-данные QALA).',
  },
};

/** 1080×1350 карточка — Instagram/Threads үшін */
async function renderShareCard(r: QuizResult, lang: SysLang, url: string): Promise<Blob> {
  const t = L[lang];
  const c = document.createElement('canvas');
  c.width = 1080;
  c.height = 1350;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 1080, 1350);
  grad.addColorStop(0, '#0ea5e9');
  grad.addColorStop(0.55, '#6366f1');
  grad.addColorStop(1, '#f97316');
  g.fillStyle = grad;
  g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = 'rgba(255,255,255,0.14)';
  g.beginPath();
  g.arc(930, 170, 260, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(120, 1250, 220, 0, Math.PI * 2);
  g.fill();

  const font = (w: number, s: number) => `${w} ${s}px "Plus Jakarta Sans", "Manrope", "Segoe UI", Arial, sans-serif`;
  g.fillStyle = '#ffffff';
  g.font = font(800, 54);
  g.fillText('QALA', 80, 130);
  g.font = font(600, 40);
  g.globalAlpha = 0.9;
  g.fillText(t.yourDistrict, 80, 330);
  g.globalAlpha = 1;
  g.font = font(800, 150);
  g.fillText(lang === 'kk' ? r.best.kk : r.best.ru, 76, 490);
  g.font = font(800, 96);
  const pctW = g.measureText(`${r.best.match}%`).width;
  g.fillText(`${r.best.match}%`, 80, 620);
  g.font = font(500, 40);
  g.globalAlpha = 0.85;
  g.fillText(t.match, 80 + pctW + 24, 612);
  g.globalAlpha = 1;

  g.font = font(600, 42);
  let y = 750;
  for (const reason of r.best.reasons.slice(0, 3)) {
    g.fillText(`✓  ${reason[lang]}`, 80, y);
    y += 70;
  }
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.fillRect(80, 1010, 920, 2);
  g.fillStyle = '#ffffff';
  g.font = font(600, 36);
  g.globalAlpha = 0.9;
  g.fillText(`${t.alsoFits}: ${r.ranking.slice(1, 3).map((x) => `${lang === 'kk' ? x.kk : x.ru} ${x.match}%`).join(' · ')}`, 80, 1080);
  g.globalAlpha = 1;
  g.font = font(800, 44);
  g.fillText(t.title, 80, 1200);
  g.font = font(500, 34);
  g.globalAlpha = 0.85;
  g.fillText(url.replace(/^https?:\/\//, ''), 80, 1260);
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/png'));
}

export function QuizView({
  lang,
  uiLang,
  setLang,
  theme,
  toggleTheme,
  standalone,
  sharedDistrict,
  onRegister,
  onOpenCompare,
  onOpenHomes,
  onOpenMap,
}: {
  lang: SysLang;
  uiLang?: 'kk' | 'ru' | 'en';
  setLang?: (l: SysLang | 'en') => void;
  theme?: 'light' | 'dark';
  toggleTheme?: () => void;
  standalone?: boolean;
  sharedDistrict?: string | null;
  onRegister?: () => void;
  onOpenCompare?: () => void;
  onOpenHomes?: () => void;
  onOpenMap?: () => void;
}) {
  const t = L[lang];
  const toast = useToast();
  const [step, setStep] = useState(-1); // -1 — бастапқы экран
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [districtNames, setDistrictNames] = useState<Record<string, Txt>>({});

  useEffect(() => {
    api<{ total: number }>('/api/sys/quiz/stats', { auth: false })
      .then((r) => setTotal(r.total))
      .catch(() => undefined);
    api<{ districts: Array<{ id: string; kk: string; ru: string }> }>('/api/sys/meta', { auth: false })
      .then((m) => setDistrictNames(Object.fromEntries(m.districts.map((d) => [d.id, { kk: d.kk, ru: d.ru }]))))
      .catch(() => undefined);
  }, []);

  const shareUrl = useMemo(() => `${window.location.origin}/quiz${result ? `?d=${result.best.id}` : ''}`, [result]);

  const choose = async (qid: string, oid: string) => {
    const next = { ...answers, [qid]: oid };
    setAnswers(next);
    if (step < QUESTIONS.length - 1) {
      setStep(step + 1);
      return;
    }
    setBusy(true);
    try {
      const r = await api<QuizResult>('/api/sys/quiz', { method: 'POST', body: { answers: next }, auth: false });
      setResult(r);
      setTotal(r.total);
      try {
        window.localStorage.setItem('qala_last_quiz', JSON.stringify(r.best));
      } catch {
        // ignore
      }
      setStep(QUESTIONS.length);
    } catch (e) {
      toast('error', (e as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setAnswers({});
    setResult(null);
    setStep(0);
  };

  const shareImage = async (mode: 'share' | 'download') => {
    if (!result) return;
    const blob = await renderShareCard(result, lang, shareUrl);
    const file = new File([blob], `qala-${result.best.id}.png`, { type: 'image/png' });
    const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
    const text = t.shareText(lang === 'kk' ? result.best.kk : result.best.ru, result.best.match);
    if (mode === 'share' && nav.share) {
      try {
        if (nav.canShare?.({ files: [file] })) await nav.share({ files: [file], text: `${text} ${shareUrl}` });
        else await nav.share({ text, url: shareUrl });
        return;
      } catch (e) {
        if ((e as DOMException)?.name === 'AbortError') return;
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };

  const copyLink = async () => {
    if (!result) return;
    const text = `${t.shareText(lang === 'kk' ? result.best.kk : result.best.ru, result.best.match)} ${shareUrl}`;
    try {
      await navigator.clipboard.writeText(text);
      toast('success', t.copied);
    } catch {
      window.prompt('', text);
    }
  };

  const card = 'liquid-glass rounded-3xl p-5 sm:p-7';
  const q = step >= 0 && step < QUESTIONS.length ? QUESTIONS[step] : null;
  const friendName = sharedDistrict && districtNames[sharedDistrict] ? districtNames[sharedDistrict][lang] : null;

  const body = (
    <div className="mx-auto w-full max-w-xl space-y-4">
      {step === -1 && (
        <div className={`${card} text-center`}>
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-sky-500 via-indigo-500 to-orange-500 text-3xl shadow-lg">🏙️</div>
          {friendName && <p className="mb-3 rounded-2xl bg-orange-500/15 px-4 py-2 text-sm font-semibold text-orange-800 dark:text-orange-200">{t.friend(friendName)}</p>}
          <h1 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-100">{t.title}</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t.subtitle}</p>
          <button type="button" className={`${btnPrimary} mt-6 w-full !py-3.5 text-base`} onClick={() => setStep(0)}>
            <Sparkles className="h-5 w-5" /> {t.start}
          </button>
          {total !== null && total >= 10 && (
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              <b className="tabular-nums">{total}</b> {t.taken}
            </p>
          )}
        </div>
      )}

      {q && (
        <div className={card}>
          <div className="mb-4 flex items-center gap-3">
            <button type="button" aria-label={t.back} onClick={() => setStep(step - 1)} className="rounded-xl p-1.5 text-slate-500 hover:bg-white/70 dark:hover:bg-white/10">
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
              <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-orange-500 transition-all" style={{ width: `${((step + 1) / QUESTIONS.length) * 100}%` }} />
            </div>
            <span className="font-mono text-xs tabular-nums text-slate-500">
              {step + 1}/{QUESTIONS.length}
            </span>
          </div>
          <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-slate-100">{q.title[lang]}</h2>
          <div className="mt-4 grid gap-2.5">
            {q.options.map((o) => {
              const active = answers[q.id] === o.id;
              return (
                <button
                  key={o.id}
                  type="button"
                  disabled={busy}
                  onClick={() => choose(q.id, o.id)}
                  className={`flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left text-sm font-semibold transition-all ${
                    active
                      ? 'border-orange-400 bg-orange-500/10 text-orange-900 dark:text-orange-100'
                      : 'border-white/80 bg-white/70 text-slate-800 hover:-translate-y-0.5 hover:bg-white hover:shadow-md dark:border-white/10 dark:bg-white/5 dark:text-slate-100'
                  }`}
                >
                  <span className="text-2xl">{o.emoji}</span>
                  <span className="flex-1">{o.label[lang]}</span>
                  {active ? <Check className="h-4 w-4" /> : <ArrowRight className="h-4 w-4 opacity-40" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {result && step === QUESTIONS.length && (
        <>
          <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500 via-indigo-500 to-orange-500 p-6 text-white shadow-xl sm:p-8">
            <p className="text-sm font-semibold opacity-90">{t.yourDistrict}</p>
            <p className="font-display text-5xl font-extrabold sm:text-6xl">{lang === 'kk' ? result.best.kk : result.best.ru}</p>
            <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">
              {result.best.match}% <span className="text-base font-semibold opacity-85">{t.match}</span>
            </p>
            <p className="mt-4 text-xs font-bold uppercase tracking-wide opacity-80">{t.why}</p>
            <ul className="mt-1 space-y-1 text-sm font-semibold">
              {result.best.reasons.map((r) => (
                <li key={r.kk} className="flex items-center gap-2">
                  <Check className="h-4 w-4" /> {r[lang]}
                </li>
              ))}
            </ul>
            {result.total >= 20 && <p className="mt-4 text-xs opacity-85">{t.sameShare(result.sameShare)}</p>}
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button type="button" className={`${btnPrimary} !px-2`} onClick={() => shareImage('share')}>
              <Share2 className="h-4 w-4" /> {t.share}
            </button>
            <button type="button" className={`${btnGhost} !px-2`} onClick={() => shareImage('download')}>
              <Download className="h-4 w-4" /> {t.image}
            </button>
            <button type="button" className={`${btnGhost} !px-2`} onClick={copyLink}>
              <Copy className="h-4 w-4" /> {t.copy}
            </button>
          </div>

          <div className={card}>
            <p className="mb-3 text-sm font-bold text-slate-900 dark:text-slate-100">{t.alsoFits}</p>
            <ol className="space-y-2.5">
              {result.ranking.map((r, i) => (
                <li key={r.id} className="flex items-center gap-3 text-sm">
                  <span className="w-4 font-mono text-xs text-slate-500">{i + 1}</span>
                  <span className="w-24 shrink-0 font-semibold text-slate-900 dark:text-slate-100">{lang === 'kk' ? r.kk : r.ru}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500" style={{ width: `${r.match}%` }} />
                  </div>
                  <span className="w-10 text-right font-mono tabular-nums">{r.match}%</span>
                </li>
              ))}
            </ol>
            <p className="mt-3 text-[11px] text-slate-500 dark:text-slate-400">{t.note}</p>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {standalone ? (
              <button type="button" className={`${btnPrimary} sm:col-span-3 !py-3.5`} onClick={onRegister}>
                {t.ctaPublic}
              </button>
            ) : (
              <>
                {onOpenHomes && (
                  <button type="button" className={btnPrimary} onClick={onOpenHomes}>
                    {t.homes}
                  </button>
                )}
                {onOpenMap && (
                  <button type="button" className={btnGhost} onClick={onOpenMap}>
                    {t.map}
                  </button>
                )}
                {onOpenCompare && (
                  <button type="button" className={btnGhost} onClick={onOpenCompare}>
                    {t.compare}
                  </button>
                )}
              </>
            )}
          </div>
          <button type="button" className={`${btnGhost} w-full`} onClick={restart}>
            <RotateCcw className="h-4 w-4" /> {t.again}
          </button>
        </>
      )}
    </div>
  );

  if (!standalone) return body;
  return (
    <div className="qala-liquid-canvas min-h-screen px-4 py-6">
      <div className="mx-auto mb-5 flex max-w-xl items-center justify-between">
        <a href="/" className="flex items-center gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#334155] font-display text-lg font-extrabold text-white">Q</span>
          <span className="font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">QALA</span>
        </a>
        <div className="flex items-center gap-1.5">
          {setLang && (
            <div className="flex rounded-xl bg-white/60 p-0.5 text-xs font-bold dark:bg-white/10">
              {(['kk', 'ru', 'en'] as const).map((l) => (
                <button key={l} type="button" translate="no" onClick={() => setLang(l)} className={`rounded-lg px-2.5 py-1.5 ${(uiLang ?? lang) === l ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-300'}`}>
                  {l === 'kk' ? 'ҚАЗ' : l === 'ru' ? 'РУС' : 'ENG'}
                </button>
              ))}
            </div>
          )}
          {toggleTheme && (
            <button type="button" onClick={toggleTheme} aria-label="theme" className="rounded-xl bg-white/60 p-2 text-slate-700 dark:bg-white/10 dark:text-slate-200">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          )}
          {onRegister && (
            <button type="button" onClick={onRegister} className={`${btnGhost} !py-2 text-xs`}>
              {t.login}
            </button>
          )}
        </div>
      </div>
      {body}
    </div>
  );
}
