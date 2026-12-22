/**
 * «Менің қалам» — үй, жұмыс және таңдаулы аялдамалар.
 * Құрылғыда сақталады (localStorage), сондықтан қонақ режимінде де жұмыс істейді.
 */
import { useCallback, useEffect, useState } from 'react';

export interface MyPlace {
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface MyStop {
  id: string;
  name: string;
  nameKk: string;
  lat: number;
  lng: number;
}

export interface MyPlaces {
  home: MyPlace | null;
  work: MyPlace | null;
  stops: MyStop[];
  /** соңғы маршруттар (Qala Avtobys «Қайда») */
  recent: MyPlace[];
}

export type PlaceKind = 'home' | 'work';

const KEY = 'qala_my_places_v1';
const EVT = 'qala-my-places';
const MAX_STOPS = 8;
const MAX_RECENT = 6;
const EMPTY: MyPlaces = { home: null, work: null, stops: [], recent: [] };

const isPlace = (p: unknown): p is MyPlace =>
  !!p && typeof (p as MyPlace).lat === 'number' && typeof (p as MyPlace).lng === 'number' && typeof (p as MyPlace).name === 'string';

function read(): MyPlaces {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const d = JSON.parse(raw) as Partial<MyPlaces>;
    return {
      home: isPlace(d.home) ? d.home : null,
      work: isPlace(d.work) ? d.work : null,
      stops: Array.isArray(d.stops) ? d.stops.filter((s) => s && typeof s.id === 'string').slice(0, MAX_STOPS) : [],
      recent: Array.isArray(d.recent) ? d.recent.filter(isPlace).slice(0, MAX_RECENT) : [],
    };
  } catch {
    return EMPTY;
  }
}

function write(next: MyPlaces) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(EVT));
}

export function useMyPlaces() {
  const [places, setPlaces] = useState<MyPlaces>(read);

  useEffect(() => {
    const sync = () => setPlaces(read());
    window.addEventListener(EVT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(EVT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  const setPlace = useCallback((kind: PlaceKind, p: MyPlace | null) => {
    write({ ...read(), [kind]: p ? { name: p.name, address: p.address, lat: p.lat, lng: p.lng } : null });
  }, []);

  const toggleStop = useCallback((s: MyStop) => {
    const cur = read();
    const has = cur.stops.some((x) => x.id === s.id);
    const stops = has
      ? cur.stops.filter((x) => x.id !== s.id)
      : [{ id: s.id, name: s.name, nameKk: s.nameKk, lat: s.lat, lng: s.lng }, ...cur.stops].slice(0, MAX_STOPS);
    write({ ...cur, stops });
  }, []);

  const addRecent = useCallback((p: MyPlace) => {
    const cur = read();
    const same = (a: MyPlace) => Math.abs(a.lat - p.lat) < 1e-5 && Math.abs(a.lng - p.lng) < 1e-5;
    const item = { name: p.name, address: p.address, lat: p.lat, lng: p.lng };
    write({ ...cur, recent: [item, ...cur.recent.filter((x) => !same(x))].slice(0, MAX_RECENT) });
  }, []);

  const clearRecent = useCallback(() => write({ ...read(), recent: [] }), []);

  const isFavStop = useCallback((id: string) => places.stops.some((x) => x.id === id), [places.stops]);

  return { places, setPlace, toggleStop, isFavStop, addRecent, clearRecent };
}
