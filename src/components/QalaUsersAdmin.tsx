/**
 * Әкімшіге арналған пайдаланушыларды басқару: тізім + рөл беру (user/executor/admin).
 * API: GET /api/sys/users, POST /api/sys/users/:id/role (тек admin).
 */
import { ShieldCheck, UserCog, Users, Wrench } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface SysUserRow {
  id: number;
  full_name: string;
  email: string;
  phone?: string;
  district?: string;
  role: 'user' | 'executor' | 'admin';
  created_at?: string;
}

type Lang = 'kk' | 'ru' | 'en';

const T = {
  title: { kk: 'Пайдаланушылар', ru: 'Пользователи', en: 'Users' },
  subtitle: {
    kk: 'Тұтынушылар тізімі және рөл беру',
    ru: 'Список пользователей и назначение ролей',
    en: 'User list and role assignment',
  },
  roleUser: { kk: 'Тұрғын', ru: 'Житель', en: 'Resident' },
  roleExecutor: { kk: 'Орындаушы', ru: 'Исполнитель', en: 'Executor' },
  roleAdmin: { kk: 'Әкімші', ru: 'Админ', en: 'Admin' },
  search: { kk: 'Аты немесе email бойынша іздеу…', ru: 'Поиск по имени или email…', en: 'Search by name or email…' },
  empty: { kk: 'Пайдаланушы табылмады', ru: 'Пользователи не найдены', en: 'No users found' },
  saved: { kk: 'Рөл жаңартылды', ru: 'Роль обновлена', en: 'Role updated' },
  total: { kk: 'Барлығы', ru: 'Всего', en: 'Total' },
};

const ROLE_META: Record<SysUserRow['role'], { icon: typeof Users; cls: string; key: keyof typeof T }> = {
  admin: { icon: ShieldCheck, cls: 'bg-rose-500/15 text-rose-600 dark:text-rose-400', key: 'roleAdmin' },
  executor: { icon: Wrench, cls: 'bg-amber-500/15 text-amber-600 dark:text-amber-400', key: 'roleExecutor' },
  user: { icon: Users, cls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300', key: 'roleUser' },
};

export function QalaUsersAdmin({ lang = 'ru', onNotify }: { lang?: Lang; onNotify?: (m: string) => void }) {
  const [users, setUsers] = useState<SysUserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await fetch('/api/sys/users');
      if (r.ok) {
        const d = (await r.json()) as { users?: SysUserRow[] };
        setUsers(d.users || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const changeRole = async (u: SysUserRow, role: SysUserRow['role']) => {
    if (role === u.role) return;
    setBusyId(u.id);
    try {
      const r = await fetch(`/api/sys/users/${u.id}/role`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role }),
      });
      const d = (await r.json()) as { ok?: boolean; message?: string };
      if (r.ok && d.ok) {
        setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, role } : x)));
        onNotify?.(T.saved[lang]);
      } else {
        onNotify?.(d.message || 'Ошибка');
      }
    } finally {
      setBusyId(null);
    }
  };

  const q = query.trim().toLowerCase();
  const shown = q
    ? users.filter((u) => `${u.full_name} ${u.email} ${u.phone ?? ''}`.toLowerCase().includes(q))
    : users;

  return (
    <div className="liquid-glass rounded-3xl p-5 sm:p-7 space-y-4" translate="no">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white dark:bg-rose-500">
            <UserCog className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-slate-100">{T.title[lang]}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">{T.subtitle[lang]}</p>
          </div>
        </div>
        <span className="rounded-full bg-white/70 px-3 py-1 text-xs font-semibold text-slate-700 dark:bg-slate-800/70 dark:text-slate-300">
          {T.total[lang]}: {users.length}
        </span>
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={T.search[lang]}
        className="w-full rounded-xl border border-white/80 bg-white/75 px-4 py-2.5 text-sm text-slate-900 focus:outline-none dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100"
      />

      {loading ? (
        <div className="py-8 text-center text-sm text-slate-500">…</div>
      ) : shown.length === 0 ? (
        <div className="rounded-2xl bg-white/55 p-6 text-center text-sm text-slate-600 dark:bg-slate-800/50 dark:text-slate-400">
          {T.empty[lang]}
        </div>
      ) : (
        <div className="space-y-2.5">
          {shown.map((u) => {
            const meta = ROLE_META[u.role];
            const RoleIcon = meta.icon;
            return (
              <div
                key={u.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/70 bg-white/55 p-3.5 dark:border-white/10 dark:bg-white/5"
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white"
                  style={{ backgroundColor: ['#0f766e', '#be123c', '#7c3aed', '#b45309', '#1d4ed8'][u.id % 5] }}
                >
                  {(u.full_name || u.email || '?').trim().charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-display text-sm font-bold text-slate-900 dark:text-slate-100">
                    {u.full_name || '—'}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">{u.email}</div>
                </div>
                <span className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${meta.cls}`}>
                  <RoleIcon className="h-3 w-3" /> {T[meta.key][lang]}
                </span>
                <select
                  value={u.role}
                  disabled={busyId === u.id}
                  onChange={(e) => changeRole(u, e.target.value as SysUserRow['role'])}
                  className="rounded-xl border border-white/80 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-900 focus:outline-none disabled:opacity-50 dark:border-white/15 dark:bg-slate-900/70 dark:text-slate-100"
                >
                  <option value="user">{T.roleUser[lang]}</option>
                  <option value="executor">{T.roleExecutor[lang]}</option>
                  <option value="admin">{T.roleAdmin[lang]}</option>
                </select>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default QalaUsersAdmin;
