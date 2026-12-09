import { useEffect, useState } from 'react';
import { CheckCircle2, Megaphone, Plus, Send } from 'lucide-react';
import { ApiError, createPetition, fetchPetitions, signPetition } from './api';
import type { Petition } from './api';
import { useSys } from './context';
import { Badge, Field, Modal, btnGhost, btnPrimary, card, inputCls, useToast } from './ui';

export function PetitionsView() {
  const { lang, districts, districtName } = useSys();
  const toast = useToast();
  const tr = (kk: string, ru: string) => (lang === 'ru' ? ru : kk);
  const [items, setItems] = useState<Petition[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ title: '', body: '', district: '', targetVotes: 100 });
  const [busy, setBusy] = useState(false);

  const load = () => fetchPetitions().then((d) => setItems(d.petitions)).catch((e: ApiError) => toast('error', e.message));
  useEffect(() => { load(); }, []);

  const create = async () => {
    if (form.title.trim().length < 5 || form.body.trim().length < 10) {
      toast('error', tr('Тақырып пен мәтінді толық жазыңыз', 'Заполните заголовок и текст'));
      return;
    }
    setBusy(true);
    try {
      await createPetition(form);
      toast('success', tr('Петиция жарияланды', 'Петиция опубликована'));
      setOpen(false);
      setForm({ title: '', body: '', district: '', targetVotes: 100 });
      load();
    } catch (e) {
      toast('error', (e as ApiError).message);
    } finally { setBusy(false); }
  };

  const sign = async (p: Petition) => {
    try {
      const r = await signPetition(p.id);
      if (r.forwarded) toast('success', tr('Мақсатқа жетті — әкімдікке жіберілді!', 'Цель достигнута — отправлено в акимат!'));
      load();
    } catch (e) { toast('error', (e as ApiError).message); }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h3 className="flex items-center gap-2 text-lg font-bold text-slate-800 dark:text-slate-100">
          <Megaphone className="h-5 w-5 text-teal-600" /> {tr('Азаматтық бастамалар', 'Гражданские инициативы')}
        </h3>
        <button type="button" className={btnPrimary} onClick={() => setOpen(true)}>
          <Plus className="mr-1 h-4 w-4" /> {tr('Жаңа петиция', 'Новая петиция')}
        </button>
      </div>

      {items.length === 0 && <div className={card}>{tr('Әзірге петиция жоқ. Алғашқысын сіз жасаңыз!', 'Пока нет петиций. Создайте первую!')}</div>}

      <div className="grid gap-3 md:grid-cols-2">
        {items.map((p) => {
          const pct = Math.min(100, Math.round((p.votes / p.target_votes) * 100));
          const done = p.status === 'forwarded' || p.votes >= p.target_votes;
          return (
            <article key={p.id} className={card}>
              <div className="mb-1 flex items-start justify-between gap-2">
                <h4 className="font-bold text-slate-800 dark:text-slate-100">{p.title}</h4>
                {done ? <Badge tone="emerald">{tr('Жіберілді', 'Отправлено')}</Badge> : <Badge tone="sky">{tr('Ашық', 'Открыта')}</Badge>}
              </div>
              <p className="mb-2 text-sm text-slate-600 dark:text-slate-300">{p.body}</p>
              <div className="mb-1 text-xs text-slate-500">
                {p.author_name}{p.district ? ` · ${districtName(p.district)}` : ''}
              </div>
              <div className="mb-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10">
                <div className={`h-full rounded-full ${done ? 'bg-emerald-500' : 'bg-teal-500'}`} style={{ width: `${pct}%` }} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">{p.votes} / {p.target_votes} {tr('дауыс', 'голосов')}</span>
                {p.signed ? (
                  <span className="flex items-center gap-1 text-sm font-semibold text-emerald-600"><CheckCircle2 className="h-4 w-4" /> {tr('Қолдадыңыз', 'Вы поддержали')}</span>
                ) : (
                  <button type="button" className={`${btnGhost} text-sm`} onClick={() => sign(p)} disabled={done}>
                    <Send className="mr-1 h-4 w-4" /> {tr('Қолдау', 'Поддержать')}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {open && (
        <Modal title={tr('Жаңа петиция', 'Новая петиция')} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-3">
            <Field label={tr('Тақырып', 'Заголовок')} required>
              <input className={inputCls} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={200} />
            </Field>
            <Field label={tr('Мәтін', 'Текст')} required>
              <textarea className={`${inputCls} min-h-[100px]`} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} maxLength={4000} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr('Аудан', 'Район')}>
                <select className={inputCls} value={form.district} onChange={(e) => setForm({ ...form, district: e.target.value })}>
                  <option value="">—</option>
                  {districts.map((d) => <option key={d.id} value={d.id}>{lang === 'ru' ? d.ru : d.kk}</option>)}
                </select>
              </Field>
              <Field label={tr('Мақсат (дауыс)', 'Цель (голосов)')}>
                <input type="number" className={inputCls} value={form.targetVotes} min={10} max={100000} onChange={(e) => setForm({ ...form, targetVotes: Number(e.target.value) })} />
              </Field>
            </div>
            <button type="button" className={btnPrimary} onClick={create} disabled={busy}>{tr('Жариялау', 'Опубликовать')}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
