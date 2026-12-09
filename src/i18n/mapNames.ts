/*
 * Карта атауларын (көше, ғимарат, аудан, өзен) тілге бейімдеу.
 * OpenStreetMap деректерінде орысша атау (name) және көбіне қазақша атау (name:kk) бар,
 * ағылшынша атау жоқ — сондықтан ағылшын тілінде латынша транслитерация қолданылады,
 * ал «көше / даңғыл / бульвар…» сияқты жалпы сөздер ағылшынша қысқартумен ауыстырылады.
 */
import type { UiLang } from './index';
import { translateString } from './index';

const KK_LETTERS = /[әғқңөұүһіӘҒҚҢӨҰҮҺІ]/;

// Орысша жалпы сөз → қазақша (атаудан кейін қойылады)
const RU_TO_KK: Array<[RegExp, string]> = [
  [/^(?:улица|ул\.)\s+(.+)$/i, '$1 көшесі'],
  [/^(.+?)\s+(?:улица|ул\.)$/i, '$1 көшесі'],
  [/^(?:проспект|пр\.)\s+(.+)$/i, '$1 даңғылы'],
  [/^(.+?)\s+проспект$/i, '$1 даңғылы'],
  [/^(?:переулок|пер\.)\s+(.+)$/i, '$1 тұйық көшесі'],
  [/^(.+?)\s+переулок$/i, '$1 тұйық көшесі'],
  [/^(?:шоссе)\s+(.+)$/i, '$1 тасжолы'],
  [/^(.+?)\s+шоссе$/i, '$1 тасжолы'],
  [/^(?:бульвар)\s+(.+)$/i, '$1 бульвары'],
  [/^(.+?)\s+бульвар$/i, '$1 бульвары'],
  [/^(?:мост)\s+(.+)$/i, '$1 көпірі'],
  [/^(?:парк)\s+(.+)$/i, '$1 саябағы'],
  [/^(?:река)\s+(.+)$/i, '$1 өзені'],
  [/^(?:площадь)\s+(.+)$/i, '$1 алаңы'],
  [/^(?:микрорайон|мкр\.?)\s+(.+)$/i, '$1 шағынауданы'],
];

// Жалпы сөз (қазақша немесе орысша) → ағылшынша
const GENERIC_EN: Array<[RegExp, string]> = [
  [/\s*(?:тұйық көшесі)$/i, ' Ln'],
  [/\s*(?:көшесі|көше|улица)$/i, ' St'],
  [/^(?:улица|ул\.)\s+/i, ''],
  [/\s*(?:даңғылы|проспект)$/i, ' Ave'],
  [/^(?:проспект|пр\.)\s+/i, ''],
  [/\s*(?:тасжолы|шоссе)$/i, ' Hwy'],
  [/\s*(?:бульвары|бульвар)$/i, ' Blvd'],
  [/\s*(?:көпірі)$/i, ' Bridge'],
  [/\s*(?:саябағы)$/i, ' Park'],
  [/\s*(?:өзені)$/i, ' River'],
  [/\s*(?:алаңы)$/i, ' Square'],
  [/\s*(?:шағынауданы)$/i, ' District'],
];

const TR: Record<string, string> = {
  а: 'a', ә: 'a', б: 'b', в: 'v', г: 'g', ғ: 'g', д: 'd', е: 'e', ё: 'yo', ж: 'zh', з: 'z', и: 'i', й: 'y', к: 'k', қ: 'q',
  л: 'l', м: 'm', н: 'n', ң: 'ng', о: 'o', ө: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ұ: 'u', ү: 'u', ф: 'f', х: 'kh',
  һ: 'h', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', і: 'i', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

export function transliterate(s: string): string {
  let out = '';
  for (const ch of s) {
    const low = ch.toLowerCase();
    const t = TR[low];
    if (t === undefined) out += ch;
    else out += ch === low ? t : t.charAt(0).toUpperCase() + t.slice(1);
  }
  return out;
}

function ruToKk(ru: string): string {
  for (const [re, rep] of RU_TO_KK) if (re.test(ru)) return ru.replace(re, rep);
  return ru;
}

const memo = new Map<string, string>();

/** Картадағы атауды берілген тілге бейімдейді */
export function localizeMapName(ru: string, kk: string | undefined, lang: UiLang): string {
  if (!ru && !kk) return '';
  if (lang === 'ru') return ru || kk || '';
  const key = `${lang}|${ru}|${kk ?? ''}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  let out: string;
  if (lang === 'kk') {
    out = kk || (KK_LETTERS.test(ru) ? ru : translateString(ru) ?? ruToKk(ru));
  } else {
    const dict = translateString(ru);
    if (dict) out = dict;
    else {
      let base = (kk || ruToKk(ru)).trim();
      for (const [re, rep] of GENERIC_EN) base = base.replace(re, rep);
      out = transliterate(base).replace(/\s+/g, ' ').trim();
    }
  }
  memo.set(key, out);
  return out;
}
