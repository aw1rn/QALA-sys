import { Globe, KeyRound, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, fmtDate } from './api';
import type { CitizenRequest, CityObject } from './api';
import { useSys } from './context';
import { OBJECT_CATEGORY_LABELS, REQUEST_CATEGORY_LABELS, STATUS_LABELS } from './i18n';
import { ObjectForm } from './ObjectsView';
import { AppealDetail } from './RequestsView';
import { APPEAL_T, KIND_LABELS } from './appealsI18n';
import { Badge, btnDanger, btnGhost, btnPrimary, card, inputCls, statusTone, useToast } from './ui';

export function AdminView() {
  const { t, lang, districtName } = useSys();
  const toast = useToast();
  const [tab, setTab] = useState<'requests' | 'objects' | 'users' | 'audit'>('requests');
  const [requests, setRequests] = useState<CitizenRequest[]>([]);
  const [users, setUsers] = useState<Array<{ id: number; full_name: string; email: string; district?: string; role: 'user' | 'executor' | 'admin' }>>([]);
  const [audit, setAudit] = useState<Array<{ id: number; actor_name: string; action: string; target: string; details: string; created_at: string }>>([]);
  const [userBusy, setUserBusy] = useState<number | null>(null);
  const [status, setStatus] = useState('review');
  const [objects, setObjects] = useState<CityObject[]>([]);
  const [q, setQ] = useState('');
  const [editing, setEditing] = useState<Partial<CityObject> | null>(null);
  const [comments, setComments] = useState<Record<number, string>>({});
  const [importing, setImporting] = useState(false);
  const [openAppeal, setOpenAppeal] = useState<number | null>(null);
  const a = APPEAL_T[lang];

  const importOsm = async () => {
    if (!window.confirm(t.importOsmConfirm)) return;
    setImporting(true);
    try {
      const r = await api<{ imported: number; byCategory: Record<string, number> }>('/api/sys/objects/import-osm', { method: 'POST' });
      toast('success', `${t.importOsmDone}: ${r.imported} (${Object.entries(r.byCategory).map(([k, v]) => `${OBJECT_CATEGORY_LABELS[k]?.[lang] || k} ${v}`).join(', ')})`);
      loadObjects();
    } catch (e) {
      toast('error', (e as ApiError).message);
    } finally {
      setImporting(false);
    }
  };

  const loadRequests = useCallback(() => {
    api<{ requests: CitizenRequest[] }>(`/api/sys/requests?all=1${status ? `&status=${status}` : ''}`)
      .then((r) => setRequests(r.requests))
      .catch((e: ApiError) => toast('error', e.message));
  }, [status, toast]);
  const loadObjects = useCallback(() => {
    api<{ objects: CityObject[] }>(`/api/sys/objects?q=${encodeURIComponent(q)}`)
      .then((r) => setObjects(r.objects))
      .catch((e: ApiError) => toast('error', e.message));
  }, [q, toast]);
  const loadUsers = useCallback(() => {
    api<{ users: typeof users }>('/api/sys/users')
      .then((r) => setUsers(r.users))
      .catch((e: ApiError) => toast('error', e.message));
  }, [toast]);
  const loadAudit = useCallback(() => {
    api<{ entries: typeof audit }>('/api/sys/audit')
      .then((r) => setAudit(r.entries))
      .catch((e: ApiError) => toast('error', e.message));
  }, [toast]);
  useEffect(() => {
    if (tab === 'requests') loadRequests();
    else if (tab === 'objects') loadObjects();
    else if (tab === 'users') loadUsers();
    else loadAudit();
  }, [tab, loadRequests, loadObjects, loadUsers, loadAudit]);

  const AUDIT_ACTION: Record<string, Record<string, string>> = {
    user_role: { kk: 'Рөл өзгертілді', ru: 'Изменена роль', en: 'Role changed' },
    request_status: { kk: 'Мәртебе өзгертілді', ru: 'Изменён статус', en: 'Status changed' },
    request_assign: { kk: 'Орындаушы тағайындалды', ru: 'Назначен исполнитель', en: 'Assigned' },
    request_unassign: { kk: 'Тағайындау алынды', ru: 'Снято назначение', en: 'Unassigned' },
  };

  const [showAdd, setShowAdd] = useState(false);
  const [nu, setNu] = useState({ fullName: '', email: '', phone: '', district: 'yesil', role: 'user' as 'user' | 'executor' | 'admin' });
  const UT = {
    add: { kk: 'Пайдаланушы қосу', ru: 'Добавить пользователя', en: 'Add user' },
    name: { kk: 'Аты-жөні', ru: 'ФИО', en: 'Full name' },
    create: { kk: 'Құру', ru: 'Создать', en: 'Create' },
    cancel: { kk: 'Болдырмау', ru: 'Отмена', en: 'Cancel' },
    reset: { kk: 'Парольді қайта орнату', ru: 'Сбросить пароль', en: 'Reset password' },
    del: { kk: 'Өшіру', ru: 'Удалить', en: 'Delete' },
    tempPw: { kk: 'Уақытша пароль', ru: 'Временный пароль', en: 'Temp password' },
    confirmDel: { kk: 'Пайдаланушыны өшіру?', ru: 'Удалить пользователя?', en: 'Delete user?' },
  } as const;

  const createUser = async () => {
    try {
      const r = await api<{ tempPassword: string }>('/api/sys/users', { method: 'POST', body: nu });
      toast('success', `${UT.tempPw[lang]}: ${r.tempPassword}`);
      setShowAdd(false);
      setNu({ fullName: '', email: '', phone: '', district: 'yesil', role: 'user' });
      loadUsers();
    } catch (e) {
      toast('error', (e as ApiError).message);
    }
  };
  const resetPw = async (id: number) => {
    try {
      const r = await api<{ tempPassword: string }>(`/api/sys/users/${id}/reset-password`, { method: 'POST', body: {} });
      toast('success', `${UT.tempPw[lang]}: ${r.tempPassword}`);
    } catch (e) {
      toast('error', (e as ApiError).message);
    }
  };
  const deleteUser = async (id: number, name: string) => {
    if (!window.confirm(`${UT.confirmDel[lang]}\n${name}`)) return;
    try {
      await api(`/api/sys/users/${id}`, { method: 'DELETE' });
      toast('success', t.deleted);
      loadUsers();
    } catch (e) {
      toast('error', (e as ApiError).message);
    }
  };

  const changeRole = async (id: number, role: 'user' | 'executor' | 'admin') => {
    setUserBusy(id);
    try {
      await api(`/api/sys/users/${id}/role`, { method: 'POST', body: { role } });
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, role } : u)));
      toast('success', { kk: 'Рөл жаңартылды', ru: 'Роль обновлена', en: 'Role updated' }[lang]);
    } catch (e) {
      toast('error', (e as ApiError).message);
      loadUsers();
    } finally {
      setUserBusy(null);
    }
  };
  const ROLE_LABEL = {
    user: { kk: 'Тұрғын', ru: 'Житель', en: 'Resident' },
    executor: { kk: 'Орындаушы', ru: 'Исполнитель', en: 'Executor' },
    admin: { kk: 'Әкімші', ru: 'Админ', en: 'Admin' },
  } as const;

  const setReqStatus = async (r: CitizenRequest, s: string) => {
    try {
      await api(`/api/sys/requests/${r.id}`, { method: 'PUT', body: { status: s, adminComment: comments[r.id] ?? r.admin_comment } });
      toast('success', `#${r.id} → ${STATUS_LABELS[s][lang]}`);
      loadRequests();
    } catch (e) {
      toast('error', (e as ApiError).message);
    }
  };

  const delObject = async (o: CityObject) => {
    if (!window.confirm(`${t.confirmDelete}\n${o.name}`)) return;
    try {
      await api(`/api/sys/objects/${o.id}`, { method: 'DELETE' });
      toast('success', t.deleted);
      loadObjects();
    } catch (e) {
      toast('error', (e as ApiError).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className={`${card} flex flex-wrap gap-2`}>
        {(['requests', 'objects', 'users', 'audit'] as const).map((x) => (
          <button key={x} type="button" onClick={() => setTab(x)} className={`rounded-xl px-4 py-2 text-sm font-semibold ${tab === x ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900' : 'bg-white/60 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}>
            {x === 'requests' ? t.adminRequests : x === 'objects' ? t.adminObjects : x === 'users' ? { kk: 'Пайдаланушылар', ru: 'Пользователи', en: 'Users' }[lang] : a.auditTab}
          </button>
        ))}
      </div>

      {tab === 'requests' ? (
        <div className={card}>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {['review', 'in_progress', 'overdue', 'resolved', 'rejected', ''].map((s) => (
              <button key={s || 'all'} type="button" onClick={() => setStatus(s)} className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${status === s ? 'bg-slate-900 text-white dark:bg-orange-500 dark:text-slate-950' : 'bg-white/60 text-slate-700 dark:bg-white/10 dark:text-slate-300'}`}>
                {s === 'overdue' ? a.overdue : s ? STATUS_LABELS[s][lang] : t.allKinds}
              </button>
            ))}
          </div>
          <ul className="divide-y divide-slate-200/60 dark:divide-white/10">
            {requests.slice(0, 100).map((r) => (
              <li key={r.id} className="py-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <button type="button" onClick={() => setOpenAppeal(r.id)} className="font-mono font-bold text-sky-700 hover:underline dark:text-sky-400">{r.reg_no}</button>
                  <Badge>{KIND_LABELS[r.kind]?.[lang].title}</Badge>
                  <Badge>{REQUEST_CATEGORY_LABELS[r.category]?.[lang]}</Badge>
                  <Badge tone={statusTone(r.status)}>{STATUS_LABELS[r.status]?.[lang]}</Badge>
                  {r.overdue && <Badge tone="rose">{a.overdue}</Badge>}
                  <span className="text-slate-500">{districtName(r.district)} · {r.address} · {r.author} · {fmtDate(r.created_at, lang)}</span>
                </div>
                <p className="mt-1 text-sm text-slate-900 dark:text-slate-100" translate="no">{r.description}</p>
                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                  <input
                    value={comments[r.id] ?? r.admin_comment}
                    onChange={(e) => setComments((c) => ({ ...c, [r.id]: e.target.value }))}
                    placeholder={a.answerText}
                    className={`${inputCls} !py-1.5 flex-1`}
                  />
                  <div className="flex flex-wrap gap-1">
                    {['in_progress', 'resolved', 'rejected'].map((s) => (
                      <button key={s} type="button" disabled={r.status === s} onClick={() => setReqStatus(r, s)} className={`${btnGhost} !px-2.5 !py-1.5 text-xs`}>
                        {STATUS_LABELS[s][lang]}
                      </button>
                    ))}
                  </div>
                </div>
              </li>
            ))}
            {!requests.length && <li className="py-6 text-center text-sm text-slate-500">{t.noRequests}</li>}
          </ul>
          {openAppeal !== null && <AppealDetail id={openAppeal} adminActions onClose={() => setOpenAppeal(null)} onChanged={loadRequests} />}
        </div>
      ) : tab === 'objects' ? (
        <div className={card}>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row">
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchPlaceholder} className={`${inputCls} flex-1`} />
            <button type="button" className={btnPrimary} onClick={() => setEditing({ category: 'park', rating: 4.5 })}>
              <Plus className="h-4 w-4" /> {t.add}
            </button>
            <button type="button" className={btnGhost} disabled={importing} onClick={importOsm}>
              <Globe className={`h-4 w-4 ${importing ? 'animate-spin' : ''}`} /> {t.importOsm}
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500">
                  <th className="py-1.5">{t.objectName}</th>
                  <th>{t.category}</th>
                  <th>{t.district}</th>
                  <th>{t.rating}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {objects.slice(0, 150).map((o) => (
                  <tr key={o.id} className="border-t border-slate-200/60 dark:border-white/10">
                    <td className="py-1.5 font-semibold text-slate-900 dark:text-slate-100">{o.name}</td>
                    <td>{OBJECT_CATEGORY_LABELS[o.category]?.[lang]}</td>
                    <td>{districtName(o.district)}</td>
                    <td className="font-mono">{o.rating || '—'}</td>
                    <td className="space-x-1 text-right">
                      <button type="button" className={`${btnGhost} !px-2.5 !py-1 text-xs`} onClick={() => setEditing(o)}>{t.edit}</button>
                      <button type="button" className={`${btnDanger} !px-2.5 !py-1 text-xs`} onClick={() => delObject(o)}>{t.delete}</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : tab === 'users' ? (
        <div className={card}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {{ kk: 'Рөл беру: Тұрғын · Орындаушы · Әкімші', ru: 'Назначение ролей: Житель · Исполнитель · Админ', en: 'Assign roles: Resident · Executor · Admin' }[lang]}
            </span>
            <button type="button" className={`${btnPrimary} !py-1.5 text-xs`} onClick={() => setShowAdd((v) => !v)}>
              <Plus className="h-4 w-4" /> {UT.add[lang]}
            </button>
          </div>
          {showAdd && (
            <div className="mb-3 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 dark:border-white/10">
              <input value={nu.fullName} onChange={(e) => setNu({ ...nu, fullName: e.target.value })} placeholder={UT.name[lang]} className={`${inputCls} !py-1.5`} />
              <input value={nu.email} onChange={(e) => setNu({ ...nu, email: e.target.value })} placeholder="email@qala.kz" className={`${inputCls} !py-1.5`} />
              <input value={nu.phone} onChange={(e) => setNu({ ...nu, phone: e.target.value })} placeholder="+7 7XX XXX XX XX" className={`${inputCls} !py-1.5`} />
              <select value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value as 'user' | 'executor' | 'admin' })} className={`${inputCls} !py-1.5`}>
                <option value="user">{ROLE_LABEL.user[lang]}</option>
                <option value="executor">{ROLE_LABEL.executor[lang]}</option>
                <option value="admin">{ROLE_LABEL.admin[lang]}</option>
              </select>
              <div className="flex gap-2 sm:col-span-2">
                <button type="button" className={`${btnPrimary} !py-1.5 text-xs`} onClick={createUser}>{UT.create[lang]}</button>
                <button type="button" className={`${btnGhost} !py-1.5 text-xs`} onClick={() => setShowAdd(false)}>{UT.cancel[lang]}</button>
              </div>
            </div>
          )}
          <div className="space-y-2">
            {users.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200/60 p-3 dark:border-white/10">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-white" style={{ backgroundColor: ['#0f766e', '#be123c', '#7c3aed', '#b45309', '#1d4ed8'][u.id % 5] }}>
                  {(u.full_name || u.email || '?').trim().charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{u.full_name || '—'}</div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">{u.email}{u.district ? ` · ${districtName(u.district)}` : ''}</div>
                </div>
                <select
                  value={u.role}
                  disabled={userBusy === u.id}
                  onChange={(e) => changeRole(u.id, e.target.value as 'user' | 'executor' | 'admin')}
                  className={`${inputCls} !w-auto !py-2 text-xs font-semibold`}
                >
                  <option value="user">{ROLE_LABEL.user[lang]}</option>
                  <option value="executor">{ROLE_LABEL.executor[lang]}</option>
                  <option value="admin">{ROLE_LABEL.admin[lang]}</option>
                </select>
                <button type="button" title={UT.reset[lang]} disabled={userBusy === u.id} onClick={() => resetPw(u.id)} className={`${btnGhost} !px-2.5 !py-1.5 text-xs`}>
                  <KeyRound className="h-3.5 w-3.5" />
                </button>
                <button type="button" title={UT.del[lang]} disabled={userBusy === u.id} onClick={() => deleteUser(u.id, u.full_name || u.email)} className={`${btnDanger} !px-2.5 !py-1.5 text-xs`}>
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {users.length === 0 && <div className="py-6 text-center text-sm text-slate-500">—</div>}
          </div>
        </div>
      ) : (
        <div className={card}>
          <div className="mb-3 text-sm font-semibold text-slate-700 dark:text-slate-300">{a.auditTitle}</div>
          <ul className="divide-y divide-slate-200/60 dark:divide-white/10">
            {audit.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 py-2 text-sm">
                <Badge tone="sky">{AUDIT_ACTION[e.action]?.[lang] || e.action}</Badge>
                <span className="font-semibold text-slate-900 dark:text-slate-100" translate="no">{e.target}</span>
                {e.details && <span className="text-slate-500" translate="no">· {e.details}</span>}
                <span className="ml-auto text-xs text-slate-400" translate="no">{e.actor_name} · {fmtDate(e.created_at, lang)}</span>
              </li>
            ))}
            {audit.length === 0 && <li className="py-6 text-center text-sm text-slate-500">{a.auditEmpty}</li>}
          </ul>
        </div>
      )}

      {editing && (
        <ObjectForm
          value={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            loadObjects();
          }}
        />
      )}
    </div>
  );
}
