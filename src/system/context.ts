import { createContext, useContext } from 'react';
import type { District, SysUser } from './api';
import type { SysDict, SysLang } from './i18n';

export type SysTab = 'home' | 'quiz' | 'profile' | 'requests' | 'work' | 'appeals_map' | 'map' | 'search' | 'stats' | 'compare' | 'ai' | 'history' | 'reports' | 'admin' | 'assist' | 'petitions' | 'gallery' | 'insights';

export interface CompareResult {
  method: 'ahp' | 'weighted';
  weights: Record<string, number>;
  consistency: { lambdaMax: number; ci: number; cr: number; ok: boolean } | null;
  ranking: Array<{ id: string; name: string; nameRu: string; infrastructure: number; transport: number; ecology: number; price: number; score: number; parts: Record<string, number> }>;
  best: { id: string; name: string; nameRu: string; score: number };
}

export interface SysContextValue {
  user: SysUser;
  setUser: (u: SysUser) => void;
  lang: SysLang;
  t: SysDict;
  districts: District[];
  districtName: (id: string) => string;
  go: (tab: SysTab, opts?: { focusObjectId?: number; focusAppealId?: number }) => void;
  logout: () => void;
  lastCompare: CompareResult | null;
  setLastCompare: (r: CompareResult) => void;
  focusObjectId: number | null;
  focusAppealId: number | null;
  smtp: boolean;
}

export const SysContext = createContext<SysContextValue | null>(null);
export const useSys = () => {
  const v = useContext(SysContext);
  if (!v) throw new Error('SysContext missing');
  return v;
};
