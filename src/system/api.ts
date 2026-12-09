import type { SysLang } from './i18n';

export interface SysUser {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  district: string;
  role: 'user' | 'admin' | 'executor';
  createdAt: string;
  mustChangePassword?: boolean;
  passwordSet?: boolean;
}

export interface District {
  id: string;
  kk: string;
  ru: string;
  lat: number;
  lng: number;
}

export interface CityObject {
  id: number;
  name: string;
  category: string;
  district: string;
  address: string;
  hours: string;
  phone: string;
  rating: number;
  lat: number;
  lng: number;
  description: string;
  distanceKm?: number;
}

export interface CitizenRequest {
  id: number;
  user_id: number;
  category: string;
  district: string;
  address: string;
  description: string;
  status: string;
  admin_comment: string;
  lat: number | null;
  lng: number | null;
  created_at: string;
  updated_at: string;
  author?: string;
  reg_no: string;
  kind: string;
  recipient: string;
  is_public: boolean;
  deadline: string | null;
  answered_at: string | null;
  rating: number | null;
  rating_comment: string;
  overdue: boolean;
  votes: number;
  voted: number | boolean;
  assigned_to: number | null;
  assigned_name: string;
}

export interface RequestEvent {
  status: string;
  comment: string;
  actor: 'system' | 'executor' | 'author' | string;
  actor_name?: string;
  created_at: string;
}

export interface RequestsSummary {
  total: number;
  review: number;
  in_progress: number;
  resolved: number;
  rejected: number;
  overdue: number;
}

export interface AppealPoint {
  id: number;
  reg_no: string;
  kind: string;
  category: string;
  district: string;
  address: string;
  description: string;
  status: string;
  lat: number;
  lng: number;
  created_at: string;
  mine: boolean;
  overdue: boolean;
  votes: number;
}

export interface HistoryItem {
  id: number;
  kind: string;
  title: string;
  details: string;
  created_at: string;
}

/**
 * Сеанс HttpOnly cookie арқылы сақталады (JavaScript оны оқи алмайды — XSS-тен қорғау).
 * tokenStore тек ескі нұсқадан қалған localStorage токенін тазалау үшін қалды.
 */
export const tokenStore = {
  clear: () => {
    try {
      window.localStorage.removeItem('qala_sys_token');
    } catch {
      // ignore
    }
  },
};

export class ApiError extends Error {
  status: number;
  field?: string;
  code?: string;
  constructor(status: number, message: string, field?: string, code?: string) {
    super(message);
    this.status = status;
    this.field = field;
    this.code = code;
  }
}

// Сервер қазақша хабарлама қайтарады; орыс интерфейсі үшін аударма
const RU_MESSAGES: Record<string, string> = {
  'Бұл пошта тіркелген': 'Эта почта уже зарегистрирована',
  'Пошта немесе құпиясөз қате': 'Неверная почта или пароль',
  'Тым көп әрекет. 10 минуттан кейін қайталаңыз': 'Слишком много попыток. Повторите через 10 минут',
  'Жүйеге кіру қажет': 'Требуется вход в систему',
  'Сеанс аяқталды, қайта кіріңіз': 'Сеанс истёк, войдите снова',
  'Тек әкімшіге рұқсат етілген': 'Доступно только администратору',
  'Ағымдағы құпиясөз қате': 'Текущий пароль неверен',
  'Код жарамсыз немесе мерзімі өтті': 'Код недействителен или истёк',
  'Код қате': 'Неверный код',
  'Қаралып болған өтінішті өзгертуге болмайды': 'Рассмотренное обращение нельзя изменить',
  'Бұл сіздің өтінішіңіз емес': 'Это не ваше обращение',
  'Егер пошта тіркелген болса, растау коды жіберілді': 'Если почта зарегистрирована, код отправлен',
  'SMTP бапталмаған — демо-режим: код төменде көрсетілді': 'SMTP не настроен — демо-режим: код показан ниже',
  'Координаттар Астана шегінде болуы керек': 'Координаты должны быть в пределах Астаны',
  'Сипаттама кемінде 10 таңба': 'Описание — минимум 10 символов',
  'Мекенжайды енгізіңіз': 'Введите адрес',
  'Кемінде екі аудан таңдаңыз': 'Выберите минимум два района',
  'SMTP бапталмаған: .env файлында SMTP_HOST, SMTP_USER, SMTP_PASS орнатыңыз': 'SMTP не настроен: укажите SMTP_HOST, SMTP_USER, SMTP_PASS в файле .env',
  'SMTP бапталмаған': 'SMTP не настроен',
  'SMTP: логин немесе құпиясөз қате (EAUTH)': 'SMTP: неверный логин или пароль (EAUTH)',
  'SMTP серверіне қосылу мүмкін болмады': 'Не удалось подключиться к SMTP-серверу',
  'Алушының поштасы қабылданбады': 'Почта получателя отклонена сервером',
  'Алушының поштасы қате': 'Неверная почта получателя',
  'Пошта форматы қате': 'Неверный формат почты',
  'Телефон форматы: +7 7XX XXX XX XX': 'Формат телефона: +7 7XX XXX XX XX',
  'Ауданды таңдаңыз': 'Выберите район',
  'Санатты таңдаңыз': 'Выберите категорию',
  'Атауын енгізіңіз': 'Введите название',
  'Аты-жөніңізді толық енгізіңіз': 'Введите ФИО полностью',
  'Құпиясөз кемінде 8 таңба, әріп пен сан болуы керек': 'Пароль: минимум 8 символов, буквы и цифры',
  'Нысан табылмады': 'Объект не найден',
  'Өтініш табылмады': 'Обращение не найдено',
  'Өтініш түрін таңдаңыз': 'Выберите вид обращения',
  'Бұл өтініш жария емес': 'Это обращение не публичное',
  'Өз өтінішіңізді қолдай алмайсыз': 'Нельзя поддержать собственное обращение',
  'Жауап алынғаннан кейін бағалауға болады': 'Оценить можно после получения ответа',
  'Баға 1-ден 5-ке дейін': 'Оценка от 1 до 5',
  'Қаралып жатқан өтінішті кері шақыруға болмайды': 'Обращение уже рассматривается, отозвать его нельзя',
  'Қаралып жатқан өтінішті өзгертуге болмайды': 'Обращение уже рассматривается, изменить его нельзя',
  'Жауап мәтінін жазыңыз (кемінде 10 таңба)': 'Напишите текст ответа (минимум 10 символов)',
  'Пошта мен құпиясөзді енгізіңіз': 'Введите почту и пароль',
};

let currentLang: SysLang = 'kk';
export const setApiLang = (l: SysLang) => {
  currentLang = l;
};
const tr = (m: string) => (currentLang === 'ru' ? RU_MESSAGES[m] || m : m);

let onUnauthorized: (() => void) | null = null;
export const setUnauthorizedHandler = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(url, { method: opts.method || 'GET', headers, credentials: 'same-origin', body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined });
  } catch {
    throw new ApiError(0, currentLang === 'ru' ? 'Не удалось подключиться к серверу' : 'Серверге қосылу мүмкін болмады');
  }
  const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string; field?: string };
  if (!res.ok) {
    if (res.status === 401 && opts.auth !== false && (data.error === 'session_expired' || data.error === 'auth_required')) onUnauthorized?.();
    throw new ApiError(res.status, tr(data.message || data.error || `HTTP ${res.status}`), data.field, data.error);
  }
  if (data && typeof data === 'object' && 'message' in data && typeof data.message === 'string') {
    (data as { message: string }).message = tr(data.message);
  }
  return data as T;
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const isValidPhone = (raw: string) => {
  const d = raw.replace(/\D/g, '');
  return (d.length === 11 && (d.startsWith('7') || d.startsWith('8')) && d[1] === '7') || (d.length === 10 && d.startsWith('7'));
};
export const formatPhone = (raw: string) => {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('8')) d = `7${d.slice(1)}`;
  if (!d.startsWith('7')) d = `7${d}`;
  d = d.slice(0, 11);
  const p = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)].filter(Boolean);
  return `+7${p.length ? ` ${p.join(' ')}` : ''}`;
};
export const isStrongPassword = (p: string) => p.length >= 8 && /\p{L}/u.test(p) && /\d/.test(p);

/** UTC "YYYY-MM-DD HH:MM:SS" → жергілікті уақыт (дд.ММ.жжжж сс:мм) */
export const fmtDate = (s: string, _lang: SysLang, withTime = true) => {
  const d = new Date(`${s.replace(' ', 'T')}Z`);
  if (Number.isNaN(d.getTime())) return s;
  const p = (n: number) => String(n).padStart(2, '0');
  const date = `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`;
  return withTime ? `${date} ${p(d.getHours())}:${p(d.getMinutes())}` : date;
};

// ============================================================================
// «Вау» функциялар — API көмекшілері
// ============================================================================
export interface ClassifyResult { category: string; category_confidence: number; urgency: 'low' | 'normal' | 'high'; scores: Record<string, number>; }
export const classifyAppeal = (text: string) => api<ClassifyResult>('/api/sys/classify', { method: 'POST', body: { text } });

export interface ChatReply { answer_kk: string; category?: string; phone?: string; matched: boolean; urgency?: string; }
export const chatAsk = (text: string) => api<ChatReply>('/api/sys/chat', { method: 'POST', body: { text } });

export interface QrResult { link: string; svg: string; }
export const qrGenerate = (p: { lat?: number; lng?: number; loc?: string; category?: string; district?: string }) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== '') q.set(k, String(v));
  return api<QrResult>(`/api/sys/qr?${q}`);
};

export interface HeatCell { district: string; category: string; count: number; solved: number; lat: number; lng: number; weight: number; }
export interface DistrictHealth { district: string; total: number; solved: number; solved_pct: number; avg_days: number; overdue: number; index: number; }
export const fetchHeatmap = (days = 90) => api<{ cells: HeatCell[]; max: number; days: number; districts: DistrictHealth[] }>(`/api/sys/heatmap?days=${days}`);

export interface Anomaly { district: string; category: string; count_24h: number; daily_avg: number; ratio: number | null; severity: 'high' | 'medium'; }
export const fetchAnomalies = () => api<{ alerts: Anomaly[] }>('/api/sys/anomalies');

export interface LedgerEntry { id: number; actor_id: number | null; actor_name: string; action: string; target: string; details: string; created_at: string; prev_hash: string; hash: string; }
export interface LedgerVerify { ok: boolean; count: number; broken_at: number | null; head: string; }
export const fetchLedger = () => api<{ entries: LedgerEntry[]; verify: LedgerVerify }>('/api/sys/ledger');

export interface GalleryItem { id: number; reg_no: string; category: string; district: string; address: string; description: string; status: string; photo_before: string; photo_after: string; updated_at: string; }
export const fetchGallery = () => api<{ items: GalleryItem[] }>('/api/sys/gallery');
export const uploadPhoto = (rid: number, which: 'before' | 'after', dataUrl: string) => api<{ ok: boolean }>(`/api/sys/requests/${rid}/photo`, { method: 'POST', body: { which, dataUrl } });

export interface Petition { id: number; author_name: string; title: string; body: string; district: string; target_votes: number; status: string; created_at: string; votes: number; signed: boolean; }
export const fetchPetitions = () => api<{ petitions: Petition[] }>('/api/sys/petitions');
export const createPetition = (p: { title: string; body: string; district?: string; targetVotes?: number }) => api<{ id: number }>('/api/sys/petitions', { method: 'POST', body: p });
export const signPetition = (id: number) => api<{ votes: number; forwarded: boolean }>(`/api/sys/petitions/${id}/sign`, { method: 'POST' });
