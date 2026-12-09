import { ArrowDownLeft, ArrowUpRight, CheckCircle2, CreditCard, Loader2, Plus, Send, ShieldCheck, XCircle } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError, api } from '../system/api';

/*
 * Qala Pay — QALA балансы: толтыру (тестілік шлюз арқылы), тұрғындар арасындағы аударым, тарих.
 * Карта деректерін бұл компонент көрмейді: төлем шлюздің бетінде (/pay/checkout/...) енгізіледі.
 */

interface LedgerRow {
  id: number;
  amount: number;
  kind: 'topup' | 'transfer_in' | 'transfer_out';
  ref: string;
  note: string;
  counterparty: string;
  created_at: string;
}
interface PaymentRow {
  id: string;
  amount: number;
  status: 'created' | 'paid' | 'failed' | 'canceled';
  card_mask: string;
  fail_reason: string;
  created_at: string;
}
interface BalanceData {
  balance: number;
  ledger: LedgerRow[];
  payments: PaymentRow[];
  limits: { min: number; max: number };
}

const money = (n: number) => `${n.toLocaleString('ru-RU').replace(/,/g, ' ')} ₸`;
const when = (s: string) => {
  const d = new Date(`${s.replace(' ', 'T')}Z`);
  return Number.isNaN(d.getTime()) ? s : d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
};
const FAIL: Record<string, string> = {
  card_declined: 'Банк отклонил карту',
  insufficient_funds: 'Недостаточно средств на карте',
  expired_card: 'Срок действия карты истёк',
};

export function QalaPayPanel({ returnPaymentId, onReturnHandled }: { returnPaymentId?: string | null; onReturnHandled?: () => void }) {
  const [data, setData] = useState<BalanceData | null>(null);
  const [mode, setMode] = useState<'none' | 'topup' | 'transfer'>('none');
  const [amount, setAmount] = useState('5000');
  const [to, setTo] = useState('');
  const [recipient, setRecipient] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [banner, setBanner] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(() => {
    api<BalanceData>('/api/sys/pay/balance')
      .then(setData)
      .catch(() => undefined);
  }, []);
  useEffect(load, [load]);

  // Төлем бетінен оралғанда нәтижені көрсетеміз
  useEffect(() => {
    if (!returnPaymentId) return;
    api<{ payment: PaymentRow; balance: number }>(`/api/sys/pay/payments/${encodeURIComponent(returnPaymentId)}`)
      .then(({ payment }) => {
        if (payment.status === 'paid') setBanner({ ok: true, text: `Баланс пополнен на ${money(payment.amount)}` });
        else if (payment.status === 'failed') setBanner({ ok: false, text: `Оплата не прошла: ${FAIL[payment.fail_reason] || payment.fail_reason}` });
        else if (payment.status === 'canceled') setBanner({ ok: false, text: 'Оплата отменена, деньги не списаны' });
        load();
      })
      .catch(() => undefined)
      .finally(() => onReturnHandled?.());
  }, [returnPaymentId, load, onReturnHandled]);

  const amountNum = Number(amount.replace(/\s/g, '')) || 0;
  const limits = data?.limits ?? { min: 100, max: 500000 };
  const amountOk = amountNum >= limits.min && amountNum <= limits.max;

  const reset = () => {
    setMode('none');
    setError('');
    setConfirming(false);
    setRecipient(null);
    setTo('');
    setNote('');
  };

  const startTopup = async (e: FormEvent) => {
    e.preventDefault();
    if (!amountOk) return setError(`Сумма от ${money(limits.min)} до ${money(limits.max)}`);
    setBusy(true);
    setError('');
    try {
      const r = await api<{ checkoutUrl: string }>('/api/sys/pay/topup', { method: 'POST', body: { amount: amountNum } });
      window.location.assign(r.checkoutUrl);
    } catch (err) {
      setError((err as ApiError).message);
      setBusy(false);
    }
  };

  const checkRecipient = async () => {
    setRecipient(null);
    if (!to.trim()) return;
    try {
      const r = await api<{ name: string }>(`/api/sys/pay/recipient?q=${encodeURIComponent(to.trim())}`);
      setRecipient(r.name);
      setError('');
    } catch (err) {
      setError((err as ApiError).message);
    }
  };

  const submitTransfer = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (!recipient) return setError('Сначала проверьте получателя');
    if (!amountOk) return setError(`Сумма от ${money(limits.min)} до ${money(limits.max)}`);
    if (data && amountNum > data.balance) return setError('Недостаточно средств на балансе QALA');
    if (!confirming) return setConfirming(true);
    setBusy(true);
    try {
      const r = await api<{ to: string; balance: number }>('/api/sys/pay/transfer', { method: 'POST', body: { to: to.trim(), amount: amountNum, note } });
      setBanner({ ok: true, text: `Перевод ${money(amountNum)} отправлен: ${r.to}` });
      reset();
      load();
    } catch (err) {
      setError((err as ApiError).message);
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  // Тарих: кітап жазбалары + сәтсіз/бас тартылған төлемдер
  const history = useMemo(() => {
    if (!data) return [];
    const rows = data.ledger.map((l) => ({
      key: `l${l.id}`,
      at: l.created_at,
      amount: l.amount,
      ok: true,
      title: l.kind === 'topup' ? 'Пополнение картой' : l.kind === 'transfer_out' ? 'Перевод' : 'Входящий перевод',
      sub: l.kind === 'topup' ? l.note : `${l.kind === 'transfer_out' ? '→' : '←'} ${l.counterparty}${l.note ? ` · ${l.note}` : ''}`,
    }));
    const fails = data.payments
      .filter((p) => p.status === 'failed' || p.status === 'canceled')
      .map((p) => ({
        key: `p${p.id}`,
        at: p.created_at,
        amount: p.amount,
        ok: false,
        title: p.status === 'failed' ? 'Оплата не прошла' : 'Оплата отменена',
        sub: p.status === 'failed' ? `${FAIL[p.fail_reason] || p.fail_reason}${p.card_mask ? ` · ${p.card_mask}` : ''}` : 'Деньги не списаны',
      }));
    return [...rows, ...fails].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 25);
  }, [data]);

  const quick = [1000, 5000, 10000, 20000];

  return (
    <section className="liquid-glass rounded-3xl p-5 space-y-4" aria-label="Qala Pay">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-slate-100">
              Qala <span className="text-teal-600 dark:text-teal-400">Pay</span>
            </h2>
            <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">Тестовый режим</span>
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-400">Баланс QALA: пополнение картой и переводы жителям</p>
        </div>
        <div className="text-right">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Баланс</p>
          <p className="font-display text-3xl font-extrabold tabular-nums text-slate-900 dark:text-slate-100">{data ? money(data.balance) : '…'}</p>
        </div>
      </div>

      {banner && (
        <div className={`flex items-center gap-2 rounded-2xl px-3 py-2.5 text-sm font-semibold ${banner.ok ? 'bg-emerald-500/12 text-emerald-800 dark:text-emerald-200' : 'bg-rose-500/12 text-rose-800 dark:text-rose-200'}`} role="status">
          {banner.ok ? <CheckCircle2 className="h-4 w-4 shrink-0" /> : <XCircle className="h-4 w-4 shrink-0" />}
          <span className="flex-1">{banner.text}</span>
          <button type="button" className="text-xs underline opacity-70" onClick={() => setBanner(null)}>Закрыть</button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => { reset(); setMode(mode === 'topup' ? 'none' : 'topup'); }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${mode === 'topup' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-teal-600 text-white hover:bg-teal-700'}`}
        >
          <Plus className="h-4 w-4" /> Пополнить
        </button>
        <button
          type="button"
          onClick={() => { reset(); setMode(mode === 'transfer' ? 'none' : 'transfer'); }}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold ${mode === 'transfer' ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white/75 text-slate-900 hover:bg-white dark:bg-white/10 dark:text-slate-100'}`}
        >
          <Send className="h-4 w-4" /> Перевести
        </button>
      </div>

      {mode === 'topup' && (
        <form onSubmit={startTopup} noValidate className="space-y-3 rounded-2xl bg-white/60 p-4 dark:bg-white/5">
          <div className="flex flex-wrap gap-1.5">
            {quick.map((q) => (
              <button key={q} type="button" onClick={() => setAmount(String(q))} className={`rounded-xl px-3 py-1.5 text-xs font-bold ${amountNum === q ? 'bg-slate-900 text-white dark:bg-teal-500 dark:text-slate-950' : 'bg-white/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}>
                {money(q)}
              </button>
            ))}
          </div>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Сумма пополнения, ₸</span>
            <input id="pay-topup-amount" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ''))} className="w-full rounded-xl border border-white/80 bg-white/80 px-3 py-2.5 text-sm tabular-nums text-slate-900 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100" />
          </label>
          {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
          <button type="submit" disabled={busy} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60">
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />} Перейти к оплате {amountOk ? money(amountNum) : ''}
          </button>
          <p className="flex items-start gap-1.5 text-[11px] text-slate-500"><ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Данные карты вводятся на странице платёжного шлюза. QALA их не видит и не хранит.</p>
        </form>
      )}

      {mode === 'transfer' && (
        <form onSubmit={submitTransfer} noValidate className="space-y-3 rounded-2xl bg-white/60 p-4 dark:bg-white/5">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Получатель (почта или телефон жителя QALA)</span>
            <div className="flex gap-2">
              <input id="pay-transfer-to" value={to} onChange={(e) => { setTo(e.target.value); setRecipient(null); setConfirming(false); }} onBlur={checkRecipient} placeholder="name@mail.kz или +7 701 234 56 78" className="min-w-0 flex-1 rounded-xl border border-white/80 bg-white/80 px-3 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100" />
              <button type="button" onClick={checkRecipient} className="rounded-xl bg-white/80 px-3 text-xs font-bold text-slate-800 dark:bg-white/10 dark:text-slate-100">Проверить</button>
            </div>
            {recipient && <span className="block text-xs font-semibold text-emerald-700 dark:text-emerald-300">Получатель: <span translate="no">{recipient}</span></span>}
          </label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Сумма, ₸</span>
              <input id="pay-transfer-amount" inputMode="numeric" value={amount} onChange={(e) => { setAmount(e.target.value.replace(/[^\d]/g, '')); setConfirming(false); }} className="w-full rounded-xl border border-white/80 bg-white/80 px-3 py-2.5 text-sm tabular-nums text-slate-900 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100" />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Комментарий</span>
              <input id="pay-transfer-note" maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Например: за обед" className="w-full rounded-xl border border-white/80 bg-white/80 px-3 py-2.5 text-sm text-slate-900 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100" />
            </label>
          </div>
          {error && <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{error}</p>}
          {confirming && recipient && (
            <p className="rounded-xl bg-amber-500/12 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200">
              Подтвердите перевод {money(amountNum)} получателю <span translate="no">{recipient}</span>. Отменить его будет нельзя.
            </p>
          )}
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-3 text-sm font-bold text-white hover:bg-teal-700 disabled:opacity-60">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />} {confirming ? 'Подтвердить перевод' : 'Перевести'}
            </button>
            {confirming && (
              <button type="button" onClick={() => setConfirming(false)} className="rounded-xl bg-white/80 px-4 text-sm font-bold text-slate-800 dark:bg-white/10 dark:text-slate-100">Отмена</button>
            )}
          </div>
          <p className="text-[11px] text-slate-500">Переводы идут между балансами жителей внутри QALA. Вывод на банковскую карту в тестовом режиме недоступен.</p>
        </form>
      )}

      <div>
        <h3 className="mb-2 text-sm font-bold text-slate-900 dark:text-slate-100">История операций</h3>
        {history.length === 0 ? (
          <p className="rounded-2xl bg-white/50 p-4 text-center text-xs text-slate-500 dark:bg-white/5">Операций пока нет. Пополните баланс тестовой картой 4400 4300 0000 0000.</p>
        ) : (
          <ul className="divide-y divide-slate-200/60 dark:divide-white/10">
            {history.map((h) => (
              <li key={h.key} className="flex items-center gap-3 py-2.5">
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${!h.ok ? 'bg-slate-500/10 text-slate-500' : h.amount > 0 ? 'bg-emerald-500/12 text-emerald-600' : 'bg-rose-500/12 text-rose-600'}`}>
                  {!h.ok ? <XCircle className="h-4 w-4" /> : h.amount > 0 ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{h.title}</p>
                  <p className="truncate text-xs text-slate-500">{h.sub}</p>
                </div>
                <div className="text-right">
                  <p className={`font-mono text-sm font-bold tabular-nums ${!h.ok ? 'text-slate-400 line-through' : h.amount > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-900 dark:text-slate-100'}`}>
                    {h.ok && h.amount > 0 ? '+' : ''}{money(h.amount)}
                  </p>
                  <p className="text-[11px] text-slate-400">{when(h.at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
