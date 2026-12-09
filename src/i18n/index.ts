/*
 * QALA интерфейсінің тілі: ru / kk / en.
 *
 * «Qala Жүйе» бөлімінің қазақша және орысша мәтіндері өз сөздіктерінде (src/system/i18n.ts).
 * Супер-қосымшаның қалған модульдері (ТВ, кино, карта, әмиян…) орысша жазылған, сондықтан
 * олар DOM деңгейінде аударылады: экранға шыққан әрбір мәтін, placeholder, title және aria-label
 * сөздік бойынша (dict.kk.ts / dict.en.ts) ауыстырылады. Тіл ауысқанда түпнұсқа қайта қалпына келеді.
 * translate="no" немесе data-i18n-skip белгіленген элементтер (тұрғындардың мәтіндері) аударылмайды.
 */
import { useSyncExternalStore } from 'react';

export type UiLang = 'ru' | 'kk' | 'en';
const KEY = 'qala_ui_lang';

function readStored(): UiLang {
  try {
    const v = window.localStorage.getItem(KEY);
    if (v === 'kk' || v === 'en' || v === 'ru') return v;
  } catch {
    // ignore
  }
  return 'ru';
}

let current: UiLang = readStored();
const listeners = new Set<() => void>();

export const getUiLang = () => current;

export function setUiLang(l: UiLang) {
  if (l === current) return;
  current = l;
  try {
    window.localStorage.setItem(KEY, l);
  } catch {
    // ignore
  }
  void applyLanguage(l);
  listeners.forEach((fn) => fn());
}

export function useUiLang(): UiLang {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => current
  );
}

/* ---------------- Аудару қозғалтқышы ---------------- */
type Dict = Record<string, string>;
interface Compiled {
  exact: Map<string, string>;
  templates: Array<{ re: RegExp; out: string; hint: string }>;
}

const CYR = /[А-Яа-яЁё]/;
const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'] as const;
const cache: Partial<Record<UiLang, Compiled>> = {};
let active: Compiled | null = null;
let activeLang: UiLang = 'ru';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compile(dict: Dict): Compiled {
  const exact = new Map<string, string>();
  const templates: Compiled['templates'] = [];
  for (const [k, v] of Object.entries(dict)) {
    if (k.startsWith('T:')) {
      const src = k.slice(2);
      const parts = src.split(/\{(\d)\}/);
      let re = '^';
      let hint = '';
      parts.forEach((p, i) => {
        if (i % 2) re += '(.+?)';
        else {
          re += escapeRe(p);
          if (p.trim().length > hint.length) hint = p.trim();
        }
      });
      // {n} нөмірлері ретімен келмеуі мүмкін — топтардың ретін сақтаймыз
      const order = [...src.matchAll(/\{(\d)\}/g)].map((m) => Number(m[1]));
      templates.push({ re: new RegExp(`${re}$`, 's'), out: JSON.stringify({ v, order }), hint });
    } else {
      exact.set(k.trim(), v);
    }
  }
  // Ұзын үлгілер бірінші тексеріледі
  templates.sort((a, b) => b.hint.length - a.hint.length);
  return { exact, templates };
}

const EDGE = /^([\s·•:;,.!?—–\-()«»"№/|+…⚠️🚫⭐🚌🅿️🏠💼🚘]*)([\s\S]*?)([\s·•:;,.!?—–\-()«»"/|…]*)$/u;

function translateCore(s: string, c: Compiled, depth = 0): string | null {
  const hit = c.exact.get(s);
  if (hit !== undefined) return hit;
  for (const t of c.templates) {
    if (t.hint && !s.includes(t.hint)) continue;
    const m = t.re.exec(s);
    if (!m) continue;
    const { v, order } = JSON.parse(t.out) as { v: string; order: number[] };
    const groups: Record<number, string> = {};
    order.forEach((n, i) => {
      const g = m[i + 1] ?? '';
      groups[n] = depth < 3 ? (translateString(g, c, depth + 1) ?? g) : g;
    });
    return v.replace(/\{(\d)\}/g, (_, n: string) => groups[Number(n)] ?? '');
  }
  return null;
}

export function translateString(s: string, c: Compiled | null = active, depth = 0): string | null {
  if (!c || !CYR.test(s)) return null;
  const trimmed = s.trim();
  const lead = s.slice(0, s.indexOf(trimmed));
  const tail = s.slice(lead.length + trimmed.length);
  const direct = translateCore(trimmed, c, depth);
  if (direct !== null) return lead + direct + tail;
  const m = EDGE.exec(trimmed);
  if (m && m[2] && (m[1] || m[3])) {
    const core = translateCore(m[2], c, depth);
    if (core !== null) return lead + m[1] + core + m[3] + tail;
  }
  return null;
}

const textOrig = new WeakMap<Text, { orig: string; written: string }>();
const attrOrig = new WeakMap<Element, Record<string, { orig: string; written: string }>>();

function skipped(el: Element | null): boolean {
  if (!el) return true;
  if (el.closest('script,style,textarea,code,pre,[translate="no"],[contenteditable="true"]')) return true;
  // «Qala Жүйе» қазақ тілінде өз сөздігімен жұмыс істейді
  if (activeLang === 'kk') {
    const native = el.closest('[data-i18n-native]');
    if (native && !(el.closest('[data-i18n-force]') && native.contains(el.closest('[data-i18n-force]')))) return true;
  }
  return false;
}

function processText(node: Text) {
  const cur = node.nodeValue ?? '';
  let rec = textOrig.get(node);
  if (!rec || rec.written !== cur) {
    rec = { orig: cur, written: cur };
    textOrig.set(node, rec);
  }
  const out = activeLang === 'ru' || skipped(node.parentElement) ? rec.orig : (translateString(rec.orig) ?? rec.orig);
  if (out !== cur) node.nodeValue = out;
  rec.written = out;
}

function processAttr(el: Element, name: string) {
  const cur = el.getAttribute(name);
  if (cur === null) return;
  let recs = attrOrig.get(el);
  if (!recs) {
    recs = {};
    attrOrig.set(el, recs);
  }
  let rec = recs[name];
  if (!rec || rec.written !== cur) {
    rec = { orig: cur, written: cur };
    recs[name] = rec;
  }
  const out = activeLang === 'ru' || skipped(el) ? rec.orig : (translateString(rec.orig) ?? rec.orig);
  if (out !== cur) el.setAttribute(name, out);
  rec.written = out;
}

function processTree(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) {
    processText(root as Text);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE && root.nodeType !== Node.DOCUMENT_FRAGMENT_NODE) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let n: Node | null = root;
  while (n) {
    if (n.nodeType === Node.TEXT_NODE) {
      if (CYR.test(n.nodeValue ?? '') || textOrig.has(n as Text)) processText(n as Text);
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      const el = n as Element;
      for (const a of ATTRS) if (el.hasAttribute(a)) processAttr(el, a);
    }
    n = walker.nextNode();
  }
}

let observer: MutationObserver | null = null;

function ensureObserver() {
  if (observer || typeof document === 'undefined') return;
  observer = new MutationObserver((muts) => {
    if (activeLang === 'ru' && !active) return;
    for (const m of muts) {
      if (m.type === 'characterData') processText(m.target as Text);
      else if (m.type === 'attributes' && m.attributeName) processAttr(m.target as Element, m.attributeName);
      else m.addedNodes.forEach((nd) => processTree(nd));
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
}

async function loadDict(l: UiLang): Promise<Compiled | null> {
  if (l === 'ru') return null;
  if (!cache[l]) {
    const mod = l === 'kk' ? await import('./dict.kk') : await import('./dict.en');
    cache[l] = compile(mod.default);
  }
  return cache[l]!;
}

export async function applyLanguage(l: UiLang) {
  const compiled = await loadDict(l);
  if (l !== current) return; // тіл жүктеу кезінде қайта ауысты
  active = compiled;
  activeLang = l;
  document.documentElement.lang = l === 'kk' ? 'kk' : l;
  ensureObserver();
  processTree(document.body);
}

/** alert/confirm/prompt хабарламаларын да аударамыз */
function patchDialogs() {
  const tr = (msg: unknown) => (typeof msg === 'string' && activeLang !== 'ru' ? (translateString(msg) ?? msg) : msg);
  const { alert: a, confirm: c, prompt: p } = window;
  window.alert = (msg?: unknown) => a.call(window, tr(msg));
  window.confirm = (msg?: string) => c.call(window, tr(msg) as string);
  window.prompt = (msg?: string, def?: string) => p.call(window, tr(msg) as string, def);
}

export function startTranslator() {
  patchDialogs();
  void applyLanguage(current);
}
