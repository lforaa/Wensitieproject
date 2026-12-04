import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type * as GeoJSON from 'geojson';
import trCities from '@/data/tr-cities.json';
import { zonesToFeatureCollection, type MapZone } from '@/lib/zones';

export type DrawMode = 'point' | 'area' | 'province';
export interface ShapeState {
  count: number;
  closed: boolean;
}

interface Props {
  mode: DrawMode;
  color: string;
  zones: MapZone[];
  resetKey: number;
  undoKey: number;
  /** Artınca: köşeleri birleştir / birleştirmeyi aç */
  closeKey: number;
  /** 0-100: köşelerin yuvarlanma oranı */
  rounding: number;
  onDraft: (geometry: GeoJSON.Geometry | null, provinceCode: string | null) => void;
  onShape?: (s: ShapeState) => void;
}

const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
const POLY_FILTER: maplibregl.FilterSpecification = [
  'any',
  ['==', ['geometry-type'], 'Polygon'],
  ['==', ['geometry-type'], 'MultiPolygon'],
];

const cities = trCities as unknown as GeoJSON.FeatureCollection;

/** Köşeleri, Photoshop'taki "yuvarlatılmış köşe" gibi eğriyle yuvarlar. */
export function roundedRing(verts: number[][], rounding: number): number[][] {
  const n = verts.length;
  if (n < 3) return verts;
  if (rounding <= 0) return [...verts, verts[0]];
  const meanLat = verts.reduce((s, v) => s + v[1], 0) / n;
  const k = Math.cos((meanLat * Math.PI) / 180);
  const P = verts.map((v) => [v[0] * k, v[1]]);
  const t = Math.min(rounding, 100) / 100;
  const out: number[][] = [];
  const STEPS = 10;
  for (let i = 0; i < n; i++) {
    const prev = P[(i - 1 + n) % n];
    const cur = P[i];
    const next = P[(i + 1) % n];
    const lp = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]) || 1e-9;
    const ln = Math.hypot(next[0] - cur[0], next[1] - cur[1]) || 1e-9;
    const d = Math.min(lp, ln) * 0.5 * t;
    const a = [cur[0] + ((prev[0] - cur[0]) * d) / lp, cur[1] + ((prev[1] - cur[1]) * d) / lp];
    const b = [cur[0] + ((next[0] - cur[0]) * d) / ln, cur[1] + ((next[1] - cur[1]) * d) / ln];
    for (let s = 0; s <= STEPS; s++) {
      const u = s / STEPS;
      const x = (1 - u) * (1 - u) * a[0] + 2 * (1 - u) * u * cur[0] + u * u * b[0];
      const y = (1 - u) * (1 - u) * a[1] + 2 * (1 - u) * u * cur[1] + u * u * b[1];
      out.push([x / k, y]);
    }
  }
  return [...out, out[0]];
}

export default function ZoneEditor({ mode, color, zones, resetKey, undoKey, closeKey, rounding, onDraft, onShape }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const readyRef = useRef(false);

  const modeRef = useRef(mode);
  const colorRef = useRef(color);
  const roundingRef = useRef(rounding);
  const zonesRef = useRef(zones);
  const onDraftRef = useRef(onDraft);
  const onShapeRef = useRef(onShape);
  const vertsRef = useRef<number[][]>([]);
  const closedRef = useRef(false);
  const provRef = useRef<{ code: string; geometry: GeoJSON.Geometry } | null>(null);
  const dragRef = useRef<{ idx: number; moved: boolean } | null>(null);
  const suppressClickUntil = useRef(0);

  modeRef.current = mode;
  colorRef.current = color;
  roundingRef.current = rounding;
  zonesRef.current = zones;
  onDraftRef.current = onDraft;
  onShapeRef.current = onShape;

  function refresh() {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const c = colorRef.current;
    const verts = vertsRef.current;
    const m = modeRef.current;
    const features: GeoJSON.Feature[] = [];
    let geometry: GeoJSON.Geometry | null = null;
    let provinceCode: string | null = null;

    if (m === 'point' && verts.length === 1) {
      geometry = { type: 'Point', coordinates: verts[0] };
      features.push({ type: 'Feature', geometry, properties: { color: c, role: 'marker' } });
    } else if (m === 'area') {
      if (closedRef.current && verts.length >= 3) {
        geometry = { type: 'Polygon', coordinates: [roundedRing(verts, roundingRef.current)] };
        features.push({ type: 'Feature', geometry, properties: { color: c } });
      } else if (verts.length >= 2) {
        features.push({ type: 'Feature', geometry: { type: 'LineString', coordinates: verts }, properties: { color: c } });
      }
      verts.forEach((v, i) =>
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: v },
          properties: { color: c, role: 'vertex', idx: i },
        }),
      );
    } else if (m === 'province' && provRef.current) {
      geometry = provRef.current.geometry;
      provinceCode = provRef.current.code;
      features.push({ type: 'Feature', geometry, properties: { color: c } });
    }

    (map.getSource('draft') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features,
    });
    onDraftRef.current(geometry, provinceCode);
    onShapeRef.current?.({ count: m === 'area' ? verts.length : 0, closed: m === 'area' && closedRef.current });
  }

  function vertexAt(map: maplibregl.Map, point: maplibregl.PointLike) {
    return map
      .queryRenderedFeatures(point, { layers: ['draft-pts'] })
      .find((f) => f.properties?.role === 'vertex');
  }

  // Harita bir kez kurulur
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DARK_STYLE,
      center: [35.5, 39.0],
      zoom: 5.4,
      minZoom: 4,
      maxZoom: 14,
      doubleClickZoom: false,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.on('load', () => {
      map.getCanvas().style.cursor = 'crosshair';

      // İl seçimi için görünmez katman
      map.addSource('provinces', { type: 'geojson', data: cities });
      map.addLayer({ id: 'prov-hit', type: 'fill', source: 'provinces', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.01 } });
      map.addLayer({ id: 'prov-line', type: 'line', source: 'provinces', paint: { 'line-color': '#5b6877', 'line-width': 0.5 } });

      // Kayıtlı bölgeler
      map.addSource('zones', { type: 'geojson', data: zonesToFeatureCollection(zonesRef.current) });
      map.addLayer({
        id: 'zones-fill', type: 'fill', source: 'zones', filter: POLY_FILTER,
        paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['case', ['==', ['get', 'status'], 'ended'], 0.15, 0.35] },
      });
      map.addLayer({
        id: 'zones-line', type: 'line', source: 'zones', filter: POLY_FILTER,
        paint: { 'line-color': ['get', 'color'], 'line-width': 1.5 },
      });
      map.addLayer({
        id: 'zones-pts', type: 'circle', source: 'zones', filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': 8, 'circle-color': ['get', 'color'],
          'circle-stroke-width': 2, 'circle-stroke-color': '#0b0f14',
          'circle-opacity': ['case', ['==', ['get', 'status'], 'ended'], 0.45, 1],
        },
      });

      // Taslak (çizilmekte olan)
      map.addSource('draft', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({
        id: 'draft-fill', type: 'fill', source: 'draft', filter: POLY_FILTER,
        paint: { 'fill-color': ['get', 'color'], 'fill-opacity': 0.45 },
      });
      map.addLayer({
        id: 'draft-line', type: 'line', source: 'draft',
        filter: ['!=', ['geometry-type'], 'Point'],
        paint: { 'line-color': ['get', 'color'], 'line-width': 2.5 },
      });
      map.addLayer({
        id: 'draft-pts', type: 'circle', source: 'draft', filter: ['==', ['geometry-type'], 'Point'],
        paint: {
          'circle-radius': ['case', ['==', ['get', 'role'], 'marker'], 7, ['==', ['get', 'idx'], 0], 9, 6],
          'circle-color': ['case', ['==', ['get', 'role'], 'marker'], ['get', 'color'], ['==', ['get', 'idx'], 0], ['get', 'color'], '#ffffff'],
          'circle-stroke-width': 3,
          'circle-stroke-color': ['case', ['==', ['get', 'role'], 'marker'], '#ffffff', ['==', ['get', 'idx'], 0], '#ffffff', ['get', 'color']],
        },
      });

      readyRef.current = true;
      refresh();
    });

    // Köşeyi sürükle
    map.on('mousedown', 'draft-pts', (e) => {
      if (modeRef.current !== 'area') return;
      const f = e.features?.find((x) => x.properties?.role === 'vertex');
      if (!f) return;
      e.preventDefault();
      dragRef.current = { idx: Number(f.properties?.idx), moved: false };
      map.dragPan.disable();
    });
    map.on('mousemove', (e) => {
      const d = dragRef.current;
      if (!d) return;
      d.moved = true;
      vertsRef.current = vertsRef.current.map((v, i) => (i === d.idx ? [e.lngLat.lng, e.lngLat.lat] : v));
      refresh();
    });
    map.on('mouseup', () => {
      const d = dragRef.current;
      if (!d) return;
      dragRef.current = null;
      map.dragPan.enable();
      if (d.moved) suppressClickUntil.current = performance.now() + 200;
    });
    map.on('mouseenter', 'draft-pts', () => {
      if (modeRef.current === 'area') map.getCanvas().style.cursor = 'grab';
    });
    map.on('mouseleave', 'draft-pts', () => {
      map.getCanvas().style.cursor = 'crosshair';
    });

    // Köşeyi sil (çift tıklama)
    map.on('dblclick', (e) => {
      if (modeRef.current !== 'area') return;
      const v = vertexAt(map, e.point);
      if (!v) return;
      const idx = Number(v.properties?.idx);
      vertsRef.current = vertsRef.current.filter((_, i) => i !== idx);
      if (vertsRef.current.length < 3) closedRef.current = false;
      refresh();
    });

    map.on('click', (e) => {
      if (!readyRef.current) return;
      if (performance.now() < suppressClickUntil.current) return;
      const m = modeRef.current;
      if (m === 'point') {
        vertsRef.current = [[e.lngLat.lng, e.lngLat.lat]];
      } else if (m === 'area') {
        const v = vertexAt(map, e.point);
        if (v) {
          // İlk noktaya tıklayınca şekli birleştir
          if (!closedRef.current && Number(v.properties?.idx) === 0 && vertsRef.current.length >= 3) {
            closedRef.current = true;
            refresh();
          }
          return;
        }
        if (closedRef.current) return; // birleştirilmişken yeni nokta eklenmez
        vertsRef.current = [...vertsRef.current, [e.lngLat.lng, e.lngLat.lat]];
      } else {
        const hit = map.queryRenderedFeatures(e.point, { layers: ['prov-hit'] })[0];
        if (!hit) return;
        const num = String(hit.properties?.number).padStart(2, '0');
        const f = cities.features.find((x) => String(x.properties?.number).padStart(2, '0') === num);
        if (!f) return;
        provRef.current = { code: num, geometry: f.geometry };
      }
      refresh();
    });

    return () => {
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Mod değişince / temizleyince taslağı sıfırla
  useEffect(() => {
    vertsRef.current = [];
    closedRef.current = false;
    provRef.current = null;
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, resetKey]);

  // Renk ya da yuvarlama değişince yeniden çiz
  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [color, rounding]);

  // Geri al: birleştirilmişse aç, değilse son noktayı sil
  useEffect(() => {
    if (undoKey === 0) return;
    if (closedRef.current) closedRef.current = false;
    else vertsRef.current = vertsRef.current.slice(0, -1);
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [undoKey]);

  // Birleştir / birleştirmeyi aç
  useEffect(() => {
    if (closeKey === 0) return;
    if (closedRef.current) closedRef.current = false;
    else if (vertsRef.current.length >= 3) closedRef.current = true;
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closeKey]);

  // Kayıtlı bölgeler güncellenince
  useEffect(() => {
    const src = mapRef.current?.getSource('zones') as maplibregl.GeoJSONSource | undefined;
    src?.setData(zonesToFeatureCollection(zones));
  }, [zones]);

  return <div ref={containerRef} className="h-[480px] w-full overflow-hidden rounded-lg bg-ink-900" />;
}