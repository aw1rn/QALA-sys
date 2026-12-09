import { useRef, useState } from 'react';
import { Bot, MapPin, QrCode, Send } from 'lucide-react';
import { ApiError, chatAsk, qrGenerate } from './api';
import type { ChatReply } from './api';
import { useSys } from './context';
import { btnGhost, btnPrimary, card, inputCls, useToast } from './ui';

interface Msg { me: boolean; text: string; phone?: string }

export function AssistView() {
  const { lang, districts } = useSys();
  const toast = useToast();
  const tr = (kk: string, ru: string) => (lang === 'ru' ? ru : kk);

  // ---- AI чат ----
  const [msgs, setMsgs] = useState<Msg[]>([
    { me: false, text: tr('Сәлем! Мен — QALA-бот. Қала мәселесін сипаттаңыз, тиісті мекемені айтып, кеңес беремін.', 'Привет! Я — QALA-бот. Опишите городскую проблему — подскажу ведомство и совет.') },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const send = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setMsgs((m) => [...m, { me: true, text }]);
    setInput('');
    setBusy(true);
    try {
      const r: ChatReply = await chatAsk(text);
      setMsgs((m) => [...m, { me: false, text: r.answer_kk, phone: r.phone }]);
    } catch (e) {
      toast('error', (e as ApiError).message);
    } finally {
      setBusy(false);
      setTimeout(() => scroller.current?.scrollTo({ top: 1e9, behavior: 'smooth' }), 50);
    }
  };

  // ---- QR генератор ----
  const [loc, setLoc] = useState('');
  const [district, setDistrict] = useState(districts[0]?.id || '');
  const [qr, setQr] = useState<{ link: string; svg: string } | null>(null);
  const [qrBusy, setQrBusy] = useState(false);
  const makeQr = async () => {
    setQrBusy(true);
    try {
      const d = districts.find((x) => x.id === district);
      setQr(await qrGenerate({ loc, district, lat: d?.lat, lng: d?.lng }));
    } catch (e) {
      toast('error', (e as ApiError).message);
    } finally {
      setQrBusy(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* AI чат */}
      <section className={card}>
        <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-800 dark:text-slate-100">
          <Bot className="h-5 w-5 text-teal-600" /> {tr('QALA-бот — ақылды көмекші', 'QALA-бот — умный помощник')}
        </h3>
        <div ref={scroller} className="mb-3 flex max-h-[360px] min-h-[280px] flex-col gap-2 overflow-y-auto pr-1">
          {msgs.map((m, i) => (
            <div key={i} className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${m.me ? 'self-end bg-teal-600 text-white' : 'self-start bg-white/70 text-slate-800 dark:bg-white/10 dark:text-slate-100'}`}>
              {m.text}
              {m.phone && <div className="mt-1 text-xs font-semibold opacity-80">☎ {m.phone}</div>}
            </div>
          ))}
          {busy && <div className="self-start rounded-2xl bg-white/70 px-4 py-2.5 text-sm dark:bg-white/10">…</div>}
        </div>
        <div className="flex gap-2">
          <input
            className={inputCls}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && send()}
            placeholder={tr('Мысалы: ауламда шам жанбайды', 'Например: во дворе не горит фонарь')}
          />
          <button type="button" className={`${btnPrimary} shrink-0 px-4`} onClick={send} disabled={busy}>
            <Send className="h-4 w-4" />
          </button>
        </div>
      </section>

      {/* QR генератор */}
      <section className={card}>
        <h3 className="mb-3 flex items-center gap-2 text-lg font-bold text-slate-800 dark:text-slate-100">
          <QrCode className="h-5 w-5 text-teal-600" /> {tr('QR-код арқылы өтініш', 'Обращение по QR-коду')}
        </h3>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
          {tr('Нысанға (баған, қоқыс жәшігі) QR жапсырыңыз — тұрғын сканерлеп, сол жерге бірден өтініш береді.',
              'Наклейте QR на объект (столб, контейнер) — житель сканирует и сразу подаёт обращение по этому месту.')}
        </p>
        <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input className={inputCls} value={loc} onChange={(e) => setLoc(e.target.value)} placeholder={tr('Орны (мекенжай/нысан)', 'Место (адрес/объект)')} />
          <select className={inputCls} value={district} onChange={(e) => setDistrict(e.target.value)}>
            {districts.map((d) => <option key={d.id} value={d.id}>{lang === 'ru' ? d.ru : d.kk}</option>)}
          </select>
        </div>
        <button type="button" className={btnPrimary} onClick={makeQr} disabled={qrBusy}>
          <MapPin className="mr-1 h-4 w-4" /> {tr('QR жасау', 'Создать QR')}
        </button>
        {qr && (
          <div className="mt-4 flex flex-col items-center gap-2">
            <div className="rounded-2xl bg-white p-3 shadow" dangerouslySetInnerHTML={{ __html: qr.svg }} />
            <a href={qr.link} target="_blank" rel="noreferrer" className={`${btnGhost} text-xs`}>{tr('Сілтемені ашу', 'Открыть ссылку')}</a>
          </div>
        )}
      </section>
    </div>
  );
}
