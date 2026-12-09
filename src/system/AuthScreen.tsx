import { ArrowRight, Eye, EyeOff, KeyRound, LogIn, Moon, Send, Sparkles, Sun, UserPlus, X } from 'lucide-react';
import qrcode from 'qrcode-generator';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, EMAIL_RE, api, formatPhone, isStrongPassword, isValidPhone } from './api';
import type { District, SysUser } from './api';
import { DICTS } from './i18n';
import type { SysLang } from './i18n';
import { Field, btnGhost, btnPrimary, inputCls, useToast } from './ui';

type Mode = 'login' | 'register' | 'forgot' | 'reset' | 'codeReq' | 'codeLogin';

const CL = {
  byCode: { kk: 'Email кодымен кіру', ru: 'Войти по коду из почты', en: 'Sign in with email code' },
  titleReq: { kk: 'Email кодымен кіру', ru: 'Вход по коду', en: 'Email code sign-in' },
  hintReq: { kk: 'Email енгізіңіз — поштаға бір реттік код жібереміз', ru: 'Введите email — пришлём одноразовый код', en: 'Enter email — we will send a one-time code' },
};

export function AuthScreen({
  lang,
  setLang,
  theme,
  toggleTheme,
  onAuthed,
  onOpenQuiz,
  uiLang,
}: {
  lang: SysLang;
  uiLang?: 'kk' | 'ru' | 'en';
  setLang: (l: SysLang | 'en') => void;
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  onAuthed: (u: SysUser) => void;
  onOpenQuiz?: () => void;
}) {
  const t = DICTS[lang];
  const toast = useToast();
  const [mode, setMode] = useState<Mode>('login');
  const [districts, setDistricts] = useState<District[]>([]);
  const [busy, setBusy] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [f, setF] = useState({ fullName: '', email: '', phone: '+7', district: '', password: '', password2: '', code: '' });
  const [devCode, setDevCode] = useState('');
  const [tgReady, setTgReady] = useState(false);

  useEffect(() => {
    api<{ districts: District[]; telegram?: { ready: boolean; bot: string } }>('/api/sys/meta', { auth: false })
      .then((m) => {
        setDistricts(m.districts);
        setTgReady(!!m.telegram?.ready);
      })
      .catch(() => toast('error', t.networkError));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof typeof f, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: '' }));
  };

  const validate = () => {
    const e: Record<string, string> = {};
    if (mode === 'register') {
      if (f.fullName.trim().length < 3) e.fullName = t.emptyField;
      if (!isValidPhone(f.phone)) e.phone = t.badPhone;
      if (!f.district) e.district = t.chooseDistrict;
      if (!isStrongPassword(f.password)) e.password = t.weakPassword;
      if (f.password !== f.password2) e.password2 = t.passwordsMismatch;
    }
    if (mode === 'login' && !f.password) e.password = t.emptyField;
    if (mode === 'codeLogin' && !/^\d{6}$/.test(f.code.trim())) e.code = t.emptyField;
    if (mode === 'reset') {
      if (!/^\d{6}$/.test(f.code.trim())) e.code = t.emptyField;
      if (!isStrongPassword(f.password)) e.password = t.weakPassword;
      if (f.password !== f.password2) e.password2 = t.passwordsMismatch;
    }
    if (!f.email.trim()) e.email = t.emptyField;
    else if (!EMAIL_RE.test(f.email.trim())) e.email = t.badEmail;
    setErrors(e);
    if (Object.keys(e).length) toast('warning', Object.values(e).includes(t.emptyField) ? t.emptyField : Object.values(e)[0]);
    return !Object.keys(e).length;
  };

  const submit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!validate()) return;
    setBusy(true);
    try {
      if (mode === 'login' || mode === 'register') {
        const body =
          mode === 'login'
            ? { email: f.email.trim(), password: f.password }
            : { fullName: f.fullName, email: f.email.trim(), phone: f.phone, district: f.district, password: f.password };
        const r = await api<{ user: SysUser }>(`/api/sys/auth/${mode}`, { method: 'POST', body, auth: false });
        toast('success', mode === 'login' ? `${t.welcome}, ${r.user.fullName}!` : t.registered);
        onAuthed(r.user);
      } else if (mode === 'forgot') {
        const r = await api<{ message: string; devCode?: string }>('/api/sys/auth/forgot', { method: 'POST', body: { email: f.email.trim() }, auth: false });
        setDevCode(r.devCode || '');
        toast(r.devCode ? 'warning' : 'success', r.message || t.codeSent);
        setMode('reset');
      } else if (mode === 'codeReq') {
        const r = await api<{ message: string; devCode?: string }>('/api/sys/auth/email-code', { method: 'POST', body: { email: f.email.trim() }, auth: false });
        setDevCode(r.devCode || '');
        toast(r.devCode ? 'warning' : 'success', r.message || t.codeSent);
        setMode('codeLogin');
      } else if (mode === 'codeLogin') {
        const r = await api<{ user: SysUser }>('/api/sys/auth/email-code/verify', { method: 'POST', body: { email: f.email.trim(), code: f.code.trim() }, auth: false });
        toast('success', `${t.welcome}, ${r.user.fullName}!`);
        onAuthed(r.user);
      } else {
        await api('/api/sys/auth/reset', { method: 'POST', body: { email: f.email.trim(), code: f.code.trim(), newPassword: f.password }, auth: false });
        toast('success', t.passwordResetDone);
        setF((x) => ({ ...x, password: '', password2: '', code: '' }));
        setDevCode('');
        setMode('login');
      }
    } catch (err) {
      const e = err as ApiError;
      if (e.field) setErrors((x) => ({ ...x, [e.field === 'newPassword' ? 'password' : e.field!]: e.message }));
      toast('error', e.message);
    } finally {
      setBusy(false);
    }
  };

  const title = { login: t.login, register: t.register, forgot: t.resetPassword, reset: t.resetPassword, codeReq: CL.titleReq[lang], codeLogin: CL.titleReq[lang] }[mode];
  const passInput = (k: 'password' | 'password2', label: string) => (
    <Field label={label} error={errors[k]} hint={k === 'password' && mode !== 'login' ? t.passwordRule : undefined} required>
      <div className="relative">
        <input
          type={showPass ? 'text' : 'password'}
          autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          value={f[k]}
          onChange={(e) => set(k, e.target.value)}
          className={`${inputCls} pr-10`}
        />
        <button type="button" onClick={() => setShowPass((v) => !v)} aria-label="show password" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700">
          {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </Field>
  );

  return (
    <div className="qala-liquid-canvas flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#334155] font-display text-xl font-extrabold text-white shadow-md">Q</span>
            <div>
              <h1 className="font-display text-xl font-extrabold text-slate-900 dark:text-slate-100">{t.appTitle}</h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">{t.appSubtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="flex rounded-xl bg-white/60 p-0.5 text-xs font-bold dark:bg-white/10">
              {(['kk', 'ru', 'en'] as const).map((l) => (
                <button
                  key={l}
                  type="button"
                  translate="no"
                  onClick={() => setLang(l)}
                  className={`rounded-lg px-2.5 py-1.5 ${(uiLang ?? lang) === l ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'text-slate-600 dark:text-slate-300'}`}
                >
                  {l === 'kk' ? 'ҚАЗ' : l === 'ru' ? 'РУС' : 'ENG'}
                </button>
              ))}
            </div>
            <button type="button" onClick={toggleTheme} aria-label="theme" className="rounded-xl bg-white/60 p-2 text-slate-700 dark:bg-white/10 dark:text-slate-200">
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {onOpenQuiz && mode === 'login' && (
          <button
            type="button"
            onClick={onOpenQuiz}
            className="mb-4 flex w-full items-center gap-3 rounded-3xl bg-gradient-to-r from-sky-500 via-indigo-500 to-orange-500 p-4 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5"
          >
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/20">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block font-display text-base font-extrabold">{lang === 'kk' ? 'Қай аудан саған лайық?' : 'Какой район тебе подходит?'}</span>
              <span className="block text-xs opacity-90">{lang === 'kk' ? '1 минуттық тест · тіркелусіз' : 'Тест на 1 минуту · без регистрации'}</span>
            </span>
            <ArrowRight className="h-5 w-5" />
          </button>
        )}

        <form onSubmit={submit} noValidate className="liquid-glass space-y-4 rounded-3xl p-6">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">{title}</h2>

          {mode === 'register' && (
            <Field label={t.fullName} error={errors.fullName} required>
              <input autoComplete="name" value={f.fullName} onChange={(e) => set('fullName', e.target.value)} className={inputCls} />
            </Field>
          )}

          {mode === 'codeReq' && (
            <p className="rounded-xl bg-sky-500/10 px-3 py-2 text-xs text-sky-900 dark:text-sky-200">{CL.hintReq[lang]}</p>
          )}

          <Field label={t.email} error={errors.email} required>
            <input type="email" autoComplete="email" value={f.email} onChange={(e) => set('email', e.target.value)} disabled={mode === 'reset' || mode === 'codeLogin'} className={inputCls} placeholder="name@mail.kz" />
          </Field>

          {mode === 'register' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t.phone} error={errors.phone} required>
                <input type="tel" autoComplete="tel" value={f.phone} onChange={(e) => set('phone', formatPhone(e.target.value))} className={inputCls} placeholder="+7 701 234 56 78" />
              </Field>
              <Field label={t.district} error={errors.district} required>
                <select value={f.district} onChange={(e) => set('district', e.target.value)} className={inputCls}>
                  <option value="">{t.chooseDistrict}</option>
                  {districts.map((d) => (
                    <option key={d.id} value={d.id}>
                      {lang === 'kk' ? d.kk : d.ru}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          )}

          {(mode === 'reset' || mode === 'codeLogin') && (
            <Field label={t.code} error={errors.code} hint={devCode ? `DEMO: ${devCode}` : undefined} required>
              <input inputMode="numeric" maxLength={6} value={f.code} onChange={(e) => set('code', e.target.value.replace(/\D/g, ''))} className={`${inputCls} font-mono tracking-[0.4em]`} />
            </Field>
          )}

          {(mode === 'login' || mode === 'register' || mode === 'reset') && passInput('password', mode === 'reset' ? t.newPassword : t.password)}
          {(mode === 'register' || mode === 'reset') && passInput('password2', t.passwordRepeat)}

          <button type="submit" disabled={busy} className={`${btnPrimary} w-full`}>
            {mode === 'login' || mode === 'codeLogin' ? <LogIn className="h-4 w-4" /> : mode === 'register' ? <UserPlus className="h-4 w-4" /> : mode === 'forgot' || mode === 'codeReq' ? <Send className="h-4 w-4" /> : <KeyRound className="h-4 w-4" />}
            {mode === 'login' || mode === 'codeLogin' ? t.login : mode === 'register' ? t.register : mode === 'forgot' || mode === 'codeReq' ? t.sendCode : t.save}
          </button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            {mode === 'login' ? (
              <>
                <button type="button" className="font-semibold text-sky-700 hover:underline dark:text-sky-400" onClick={() => setMode('forgot')}>
                  {t.forgot}
                </button>
                <button type="button" className="font-semibold text-sky-700 hover:underline dark:text-sky-400" onClick={() => { setDevCode(''); setF((x) => ({ ...x, code: '' })); setMode('codeReq'); }}>
                  {CL.byCode[lang]}
                </button>
                <span className="text-slate-600 dark:text-slate-400">
                  {t.noAccount}{' '}
                  <button type="button" className="font-semibold text-sky-700 hover:underline dark:text-sky-400" onClick={() => setMode('register')}>
                    {t.register}
                  </button>
                </span>
              </>
            ) : (
              <button type="button" className={btnGhost} onClick={() => setMode('login')}>
                {mode === 'register' ? `${t.haveAccount} ${t.login}` : t.backToLogin}
              </button>
            )}
          </div>
        </form>
        {mode === 'login' && tgReady && <TelegramLogin lang={lang} onAuthed={onAuthed} />}
        <p className="mt-3 text-center text-[11px] text-slate-500 dark:text-slate-400">{t.demoHint}</p>
      </div>
    </div>
  );
}

/** Әдепкі құпиясөзбен кірген әкімшіге құпиясөзді міндетті түрде ауыстыру терезесі */
export function ForcePasswordChange({ lang, user, onDone, onLogout }: { lang: SysLang; user: SysUser; onDone: (u: SysUser) => void; onLogout: () => void }) {
  const t = DICTS[lang];
  const toast = useToast();
  const [p, setP] = useState({ current: '', next: '', next2: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const er: Record<string, string> = {};
    if (!p.current) er.current = t.emptyField;
    if (!isStrongPassword(p.next)) er.next = t.weakPassword;
    if (p.next !== p.next2) er.next2 = t.passwordsMismatch;
    setErrors(er);
    if (Object.keys(er).length) return toast('warning', Object.values(er)[0]);
    setBusy(true);
    try {
      const r = await api<{ user: SysUser }>('/api/sys/profile/password', { method: 'PUT', body: { currentPassword: p.current, newPassword: p.next } });
      toast('success', t.passwordChanged);
      onDone(r.user);
    } catch (err) {
      const ae = err as ApiError;
      setErrors({ [ae.field === 'currentPassword' ? 'current' : 'next']: ae.message });
      toast('error', ae.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="qala-liquid-canvas flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} noValidate className="liquid-glass w-full max-w-md space-y-4 rounded-3xl p-6">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">{t.changePassword}</h2>
        <p className="rounded-xl bg-amber-500/15 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
          {lang === 'kk'
            ? `${user.email}: әдепкі құпиясөз қолданылуда. Жалғастыру үшін жаңа құпиясөз орнатыңыз.`
            : `${user.email}: используется пароль по умолчанию. Чтобы продолжить, задайте новый пароль.`}
        </p>
        <Field label={t.currentPassword} error={errors.current} required>
          <input type="password" autoComplete="current-password" value={p.current} onChange={(e) => setP({ ...p, current: e.target.value })} className={inputCls} />
        </Field>
        <Field label={t.newPassword} error={errors.next} hint={t.passwordRule} required>
          <input type="password" autoComplete="new-password" value={p.next} onChange={(e) => setP({ ...p, next: e.target.value })} className={inputCls} />
        </Field>
        <Field label={t.passwordRepeat} error={errors.next2} required>
          <input type="password" autoComplete="new-password" value={p.next2} onChange={(e) => setP({ ...p, next2: e.target.value })} className={inputCls} />
        </Field>
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={btnPrimary}>
            <KeyRound className="h-4 w-4" /> {t.save}
          </button>
          <button type="button" className={btnGhost} onClick={onLogout}>
            {t.logout}
          </button>
        </div>
      </form>
    </div>
  );
}

type TgLogin = { token: string; secret: string; url: string; expiresIn: number; botUsername: string };

/** Telegram арқылы кіру: QR / сілтеме → ботта растау → сеанс */
function TelegramLogin({ lang, onAuthed }: { lang: SysLang; onAuthed: (u: SysUser) => void }) {
  const t = DICTS[lang];
  const toast = useToast();
  const [s, setS] = useState<TgLogin | null>(null);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const done = useRef(false);

  const qrSvg = useMemo(() => {
    if (!s?.url) return '';
    const qr = qrcode(0, 'M');
    qr.addData(s.url);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }, [s?.url]);

  const begin = async () => {
    setBusy(true);
    try {
      const r = await api<TgLogin>('/api/sys/auth/telegram/start', { method: 'POST', body: {}, auth: false });
      done.current = false;
      setS(r);
      setLeft(r.expiresIn);
      // Телефонда/компьютерде Telegram бірден ашылады; QR — басқа құрылғыдан сканерлеу үшін
      if (window.matchMedia('(pointer: coarse)').matches) window.location.href = r.url;
    } catch (err) {
      toast('error', (err as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!s) return;
    const tick = window.setInterval(() => setLeft((x) => Math.max(0, x - 1)), 1000);
    const poll = window.setInterval(async () => {
      if (done.current) return;
      try {
        const r = await api<{ status: string; user?: SysUser }>('/api/sys/auth/telegram/poll', { method: 'POST', body: { token: s.token, secret: s.secret }, auth: false });
        if (r.status === 'approved' && r.user) {
          done.current = true;
          toast('success', `${t.welcome}, ${r.user.fullName}!`);
          onAuthed(r.user);
        } else if (r.status === 'denied' || r.status === 'expired') {
          done.current = true;
          toast(r.status === 'denied' ? 'warning' : 'info', r.status === 'denied' ? t.tgLoginDenied : t.tgLoginExpired);
          setS(null);
        }
      } catch {
        // желі уақытша үзілсе — келесі сұрауда қайталанады
      }
    }, 2000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(poll);
    };
  }, [s, onAuthed, toast, t]);

  if (!s) {
    return (
      <div className="mt-4">
        <div className="mb-3 flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="h-px flex-1 bg-slate-300/70 dark:bg-white/15" />
          {t.or}
          <span className="h-px flex-1 bg-slate-300/70 dark:bg-white/15" />
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={begin}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-[#229ED9] px-4 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#1b8cc2] disabled:opacity-60"
        >
          <Send className="h-4 w-4" /> {t.tgLogin}
        </button>
      </div>
    );
  }

  const mm = String(Math.floor(left / 60));
  const ss = String(left % 60).padStart(2, '0');
  return (
    <div className="liquid-glass mt-4 space-y-3 rounded-3xl p-5 text-center">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-slate-100">
          <Send className="h-4 w-4 text-[#229ED9]" /> {t.tgLogin}
        </h3>
        <button type="button" aria-label={t.cancel} onClick={() => setS(null)} className="rounded-lg p-1 text-slate-500 hover:bg-black/5 dark:hover:bg-white/10">
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="mx-auto w-44 rounded-2xl bg-white p-2 shadow-sm" translate="no" dangerouslySetInnerHTML={{ __html: qrSvg }} />
      <p className="text-xs text-slate-600 dark:text-slate-300">{t.tgLoginScan}</p>
      <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#229ED9] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#1b8cc2]">
        <Send className="h-4 w-4" /> {t.tgLoginOpen} <span translate="no">@{s.botUsername}</span>
      </a>
      <ol className="space-y-1 text-left text-xs text-slate-600 dark:text-slate-300">
        <li>1. {t.tgLoginStep1}</li>
        <li>2. {t.tgLoginStep2}</li>
        <li>3. {t.tgLoginStep3}</li>
      </ol>
      <p className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#229ED9]" /> {t.tgLoginWaiting} · <span translate="no" className="font-mono">{mm}:{ss}</span>
      </p>
    </div>
  );
}
