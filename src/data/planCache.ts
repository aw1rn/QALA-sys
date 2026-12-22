/**
 * Сақталған орындарға (үй, жұмыс, таңдаулы) соңғы құрылған маршрут — желі жоқта көрсету үшін.
 * Кілт — баратын нүкте (5 таңбаға дейін дөңгелектелген), мән — жоспар және уақыты.
 */
const KEY = 'qala_plan_cache_v1';
const MAX = 12;

interface Entry<T> {
  plan: T;
  at: number;
}

const keyOf = (lat: number, lng: number) => `${lat.toFixed(4)},${lng.toFixed(4)}`;

function readAll(): Record<string, Entry<unknown>> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') as Record<string, Entry<unknown>>;
  } catch {
    return {};
  }
}

export function savePlan<T>(to: { lat: number; lng: number }, plan: T) {
  try {
    const all = readAll();
    all[keyOf(to.lat, to.lng)] = { plan, at: Date.now() };
    const trimmed = Object.entries(all)
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(trimmed)));
  } catch {
    // ignore quota
  }
}

export function loadPlan<T>(to: { lat: number; lng: number }): Entry<T> | null {
  const e = readAll()[keyOf(to.lat, to.lng)];
  return e ? (e as Entry<T>) : null;
}

/** «вчера 18:40» сияқты қысқа уақыт белгісі */
export function savedAgo(at: number, lang: 'kk' | 'ru' | 'en') {
  const d = new Date(at);
  const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const y = new Date(today);
  y.setDate(today.getDate() - 1);
  if (sameDay) return hm;
  if (d.toDateString() === y.toDateString()) return lang === 'kk' ? `кеше ${hm}` : lang === 'en' ? `yesterday ${hm}` : `вчера ${hm}`;
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')} ${hm}`;
}
