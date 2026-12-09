import type * as Leaflet from 'leaflet';
import { useEffect, useRef, useState } from 'react';

// Leaflet тек карта көрінгенде жүктеледі (басты бетті жеңілдетеді)
let leafletPromise: Promise<typeof Leaflet> | null = null;
const loadLeaflet = () => (leafletPromise ??= import('leaflet').then((m) => ((m as unknown as { default?: typeof Leaflet }).default ?? m) as typeof Leaflet));

export interface MapPoint {
  id: string | number;
  lat: number;
  lng: number;
  color: string;
  title: string;
  html?: string;
  radius?: number;
  stroke?: string;
}

const ASTANA: [number, number] = [51.135, 71.43];

export function SysMap({
  points,
  focus,
  onPick,
  picked,
  onSelect,
  height = 420,
}: {
  points: MapPoint[];
  focus?: { lat: number; lng: number } | null;
  onPick?: (lat: number, lng: number) => void;
  picked?: { lat: number; lng: number } | null;
  onSelect?: (id: string | number) => void;
  height?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<Leaflet.Map | null>(null);
  const layer = useRef<Leaflet.LayerGroup | null>(null);
  const pickLayer = useRef<Leaflet.LayerGroup | null>(null);
  const [L, setL] = useState<typeof Leaflet | null>(null);
  const pickRef = useRef(onPick);
  const selectRef = useRef(onSelect);
  pickRef.current = onPick;
  selectRef.current = onSelect;

  useEffect(() => {
    let alive = true;
    void loadLeaflet().then((mod) => alive && setL(mod));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!L || !el.current || map.current) return;
    const m = L.map(el.current, { zoomControl: true, attributionControl: true }).setView(ASTANA, 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    pickLayer.current = L.layerGroup().addTo(m);
    m.on('click', (e: Leaflet.LeafletMouseEvent) => pickRef.current?.(Math.round(e.latlng.lat * 1e6) / 1e6, Math.round(e.latlng.lng * 1e6) / 1e6));
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(el.current);
    return () => {
      ro.disconnect();
      m.remove();
      map.current = null;
    };
  }, [L]);

  useEffect(() => {
    const g = layer.current;
    if (!g || !L) return;
    g.clearLayers();
    for (const p of points) {
      const mk = L.circleMarker([p.lat, p.lng], { radius: p.radius ?? 7, color: p.stroke ?? '#ffffff', weight: p.stroke ? 3 : 2, fillColor: p.color, fillOpacity: 0.95 });
      mk.bindTooltip(p.title, { direction: 'top', offset: [0, -6] });
      if (p.html) mk.bindPopup(p.html, { maxWidth: 280 });
      mk.on('click', () => selectRef.current?.(p.id));
      mk.addTo(g);
    }
  }, [points, L]);

  useEffect(() => {
    if (focus && map.current) map.current.flyTo([focus.lat, focus.lng], Math.max(map.current.getZoom(), 15), { duration: 0.6 });
  }, [focus, L]);

  useEffect(() => {
    const g = pickLayer.current;
    if (!g || !L) return;
    g.clearLayers();
    if (picked) L.circleMarker([picked.lat, picked.lng], { radius: 10, color: '#f97316', weight: 3, fillColor: '#fdba74', fillOpacity: 0.7 }).addTo(g);
  }, [picked, L]);

  return <div ref={el} style={{ height }} className={`w-full overflow-hidden rounded-2xl ${onPick ? 'cursor-crosshair' : ''}`} />;
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
