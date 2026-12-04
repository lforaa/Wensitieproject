import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type * as GeoJSON from 'geojson';
import trCities from '@/data/tr-cities.json';

export type LonLat = [number, number];

interface Props {
  provinceCode: string;
  point: LonLat | null;
  onChange: (provinceCode: string, point: LonLat | null) => void;
}

const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';
const cities = trCities as unknown as GeoJSON.FeatureCollection;

function codeOf(f: GeoJSON.Feature): string {
  return String(f.properties?.number).padStart(2, '0');
}

function boundsOf(geometry: GeoJSON.Geometry): maplibregl.LngLatBounds | null {
  let pts: number[][] = [];
  if (geometry.type === 'Polygon') pts = geometry.coordinates.flat(1);
  else if (geometry.type === 'MultiPolygon') pts = geometry.coordinates.flat(2);
  if (!pts.length) return null;
  const b = new maplibregl.LngLatBounds([pts[0][0], pts[0][1]], [pts[0][0], pts[0][1]]);
  pts.forEach((p) => b.extend([p[0], p[1]]));
  return b;
}

export default function LocationPicker({ provinceCode, point, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const readyRef = useRef(false);
  const fromClickRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const provRef = useRef(provinceCode);
  const pointRef = useRef(point);
  onChangeRef.current = onChange;
  provRef.current = provinceCode;
  pointRef.current = point;

  function applyProvince(map: maplibregl.Map, code: string, fit: boolean) {
    const filter: maplibregl.FilterSpecification = ['==', ['get', 'number'], code ? Number(code) : -1];
    if (map.getLayer('sel-fill')) map.setFilter('sel-fill', filter);
    if (map.getLayer('sel-line')) map.setFilter('sel-line', filter);
    if (fit && code) {
      const f = cities.features.find((x) => codeOf(x) === code);
      const b = f ? boundsOf(f.geometry) : null;
      if (b) map.fitBounds(b, { padding: 30, duration: 700, maxZoom: 9 });
    }
  }

  function applyPoint(map: maplibregl.Map, p: LonLat | null) {
    (map.getSource('pt') as maplibregl.GeoJSONSource | undefined)?.setData({
      type: 'FeatureCollection',
      features: p ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: p }, properties: {} }] : [],
    });
  }

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DARK_STYLE,
      center: [35.5, 39.0],
      zoom: 4.9,
      minZoom: 4,
      maxZoom: 14,
      attributionControl: { compact: true },
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');

    map.on('load', () => {
      map.getCanvas().style.cursor = 'crosshair';
      map.addSource('provinces', { type: 'geojson', data: cities });
      map.addLayer({ id: 'prov-hit', type: 'fill', source: 'provinces', paint: { 'fill-color': '#ffffff', 'fill-opacity': 0.01 } });
      map.addLayer({ id: 'prov-line', type: 'line', source: 'provinces', paint: { 'line-color': '#5b6877', 'line-width': 0.5 } });
      map.addLayer({
        id: 'sel-fill', type: 'fill', source: 'provinces', filter: ['==', ['get', 'number'], -1],
        paint: { 'fill-color': '#2bb6a8', 'fill-opacity': 0.25 },
      });
      map.addLayer({
        id: 'sel-line', type: 'line', source: 'provinces', filter: ['==', ['get', 'number'], -1],
        paint: { 'line-color': '#5ad1c7', 'line-width': 2 },
      });
      map.addSource('pt', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
      map.addLayer({
        id: 'pt-dot', type: 'circle', source: 'pt',
        paint: { 'circle-radius': 8, 'circle-color': '#e53935', 'circle-stroke-width': 3, 'circle-stroke-color': '#ffffff' },
      });
      readyRef.current = true;
      applyProvince(map, provRef.current, true);
      applyPoint(map, pointRef.current);
    });

    map.on('click', (e) => {
      if (!readyRef.current) return;
      const hit = map.queryRenderedFeatures(e.point, { layers: ['prov-hit'] })[0];
      if (!hit) return; // deniz ya da ülke dışı
      const code = String(hit.properties?.number).padStart(2, '0');
      fromClickRef.current = true;
      onChangeRef.current(code, [e.lngLat.lng, e.lngLat.lat]);
    });

    return () => {
      readyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    const fit = !fromClickRef.current;
    fromClickRef.current = false;
    applyProvince(map, provinceCode, fit);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provinceCode]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !readyRef.current) return;
    applyPoint(map, point);
  }, [point]);

  return <div ref={containerRef} className="h-[320px] w-full overflow-hidden rounded-lg bg-ink-900" />;
}