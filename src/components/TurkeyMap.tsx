import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ArrowRight, MapPin, Loader2 } from 'lucide-react';
import { supabase, type News, type Province, type MapEvent, eventTypeMeta, categoryLabel, timeAgo } from '@/lib/supabase';
import { findProvinceByCode } from '@/hooks/useProvinces';
import trCities from '@/data/tr-cities.json';
import type * as GeoJSON from 'geojson';
import { zonesToFeatureCollection, type MapZone } from '@/lib/zones';
import { RECENT_DAYS, recentSince } from '@/lib/recent';

interface Props {
  provinces: Province[];
  className?: string;
}

interface NewsPoint {
  id: string;
  title: string;
  category: string;
  province_code: string | null;
  created_at: string;
  lon: number;
  lat: number;
}

// İl ağırlık merkezi (basit centroid hesabı)
const provinceCentroids: Record<string, [number, number]> = {};
(trCities as unknown as GeoJSON.FeatureCollection).features.forEach((f) => {
  const props = (f.properties ?? {}) as Record<string, unknown>;
  const code = String(props.number).padStart(2, '0');
  const geom = f.geometry as GeoJSON.Polygon | GeoJSON.MultiPolygon;
  let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
  const all = (
    geom.type === 'Polygon'
      ? (geom.coordinates as number[][][]).flat(1)
      : (geom.coordinates as number[][][][]).flat(2)
  ) as number[][];
  for (const [lon, lat] of all) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  provinceCentroids[code] = [(minLon + maxLon) / 2, (minLat + maxLat) / 2];
});

// CARTO Dark Matter altlık — OSM verisi, CC BY 3.0 atıf gerekli
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

export default function TurkeyMap({ provinces, className }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const popRef = useRef<maplibregl.Popup | null>(null);
  const hoverCodeRef = useRef<string | null>(null);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error] = useState<string | null>(null);
  const [focusedCode, setFocusedCode] = useState<string | null>(null);

  // Erişilebilir il seçici (klavye)
  const [accessibilityList, setAccessibilityList] = useState<Province[]>([]);
  const [a11yOpen, setA11yOpen] = useState(false);

  useEffect(() => {
    setAccessibilityList(provinces);
  }, [provinces]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: DARK_STYLE,
      center: [35.5, 39.0],
      zoom: 5.4,
      pitch: 12,
      maxZoom: 12,
      minZoom: 4,
      attributionControl: { compact: true },
    });
    mapRef.current = map;

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

    map.on('style.load', () => {
      setupLayers(map);
    });

    map.on('load', () => {
      setLoading(false);
      setupLayers(map);
      loadZones(map);
      loadNewsPoints(map);
      loadEvents(map);
    });

    map.on('error', (e) => {
      console.error('map error', e);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setupLayers(map: maplibregl.Map) {
    if (map.getSource('provinces')) return;

    map.addSource('provinces', {
      type: 'geojson',
      data: trCities as unknown as GeoJSON.GeoJSON,
    });

    map.addLayer({
      id: 'province-fill',
      type: 'fill',
      source: 'provinces',
      paint: {
        'fill-color': '#1a212b',
        'fill-opacity': [
          'case',
          ['==', ['get', '__focused'], true],
          0.55,
          0.18,
        ],
      },
    });

    map.addLayer({
      id: 'province-border',
      type: 'line',
      source: 'provinces',
      paint: {
        'line-color': '#5b6877',
        'line-width': 0.6,
        'line-dasharray': [2, 1.5],
      },
    });

    map.addLayer({
      id: 'province-border-hover',
      type: 'line',
      source: 'provinces',
      filter: ['==', ['get', '__focused'], true],
      paint: {
        'line-color': '#2bb6a8',
        'line-width': 2,
      },
    });

    // Etkileşim
    map.on('mousemove', 'province-fill', (e) => {
      if (!e.features || e.features.length === 0) return;
      const f = e.features[0];
      const code = String(f.properties?.number).padStart(2, '0');
      setHighlight(map, code);
    });

    map.on('mouseleave', 'province-fill', () => {
      setHighlight(map, null);
    });

    map.on('click', 'province-fill', (e) => {
      if (!e.features || e.features.length === 0) return;
      const zl = ['zones-fill', 'zones-pts'].filter((id) => map.getLayer(id));
      if (zl.length && map.queryRenderedFeatures(e.point, { layers: zl }).length) return;
      const code = String(e.features[0].properties?.number).padStart(2, '0');
      const prov = findProvinceByCode(provinces, code);
      if (prov) showProvincePopover(map, prov);
    });
  }

  function setHighlight(map: maplibregl.Map, code: string | null) {
    if (hoverCodeRef.current === code) return;
    hoverCodeRef.current = code;
    setFocusedCode(code);
    const src = map.getSource('provinces') as maplibregl.GeoJSONSource | undefined;
    if (!src) return;
    const data = trCities as unknown as GeoJSON.FeatureCollection;
    const updated: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: data.features.map((f) => ({
        ...f,
        properties: {
          ...f.properties,
          __focused: String(f.properties?.number).padStart(2, '0') === code,
        },
      })),
    };
    src.setData(updated);
  }

  function showProvincePopover(map: maplibregl.Map, prov: Province) {
    const center = provinceCentroids[prov.code];
    if (!center) return;

    popRef.current?.remove();
    const pop = new maplibregl.Popup({
      closeButton: true,
      closeOnClick: true,
      offset: 18,
      maxWidth: '320px',
      anchor: 'bottom',
    })
      .setLngLat(center)
      .setHTML(
        `<div id="pop-${prov.code}" class="w-[300px]"><div class="flex items-center gap-2 border-b border-ink-600 px-4 py-3"><span class="grid h-6 w-6 place-items-center rounded bg-neon-500 text-ink-900"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></span><span class="font-display text-sm font-bold text-cream-50">${prov.name}</span><a href="/il/${prov.code}" class="ml-auto text-xs font-medium text-neon-400 hover:text-neon-500">Tümü →</a></div><div id="pop-list-${prov.code}" class="px-2 py-2"><div class="flex items-center gap-2 px-2 py-4 text-sm text-ink-400"><span class="inline-block h-4 w-4 animate-spin rounded-full border-2 border-ink-500 border-t-neon-500"></span> Yükleniyor...</div></div></div>`,
      )
      .addTo(map);
    popRef.current = pop;

    void loadProvinceTopNews(prov.code);
  }

  async function loadProvinceTopNews(code: string) {
    const { data } = await supabase
      .from('news')
      .select('id, title, category, created_at')
      .eq('status', 'approved')
      .eq('province_code', code)
      .gte('created_at', recentSince())
      .order('created_at', { ascending: false });

    const el = document.getElementById(`pop-list-${code}`);
    if (!el) return;

    const list = (data as Pick<News, 'id' | 'title' | 'category' | 'created_at'>[]) ?? [];
    if (list.length === 0) {
      el.innerHTML = `<div class="px-3 py-6 text-center text-sm text-ink-400"><p class="font-medium text-cream-100/70">Son ${RECENT_DAYS} günde haber yok</p><p class="mt-1 text-xs">${findProvinceByCode(provinces, code)?.name ?? ''} ili için son ${RECENT_DAYS} günde yayınlanmış haber yok. Eskiler için “Tümü”ne tıkla.</p></div>`;
      return;
    }
    el.innerHTML =
      `<div class="max-h-[220px] overflow-y-auto scrollbar-dark">` +
      list
        .map(
          (n) =>
            `<a href="/haber/${n.id}" class="block rounded-md px-3 py-2 hover:bg-ink-700"><p class="line-clamp-2 text-sm font-medium text-cream-50">${escapeHtml(n.title)}</p><p class="mt-1 text-xs text-ink-400">${categoryLabel(n.category)} · ${timeAgo(n.created_at)}</p></a>`,
        )
        .join('') +
      `</div>`;
  }

  async function loadNewsPoints(map: maplibregl.Map) {
    if (map.getSource('news-points')) return;
    const { data } = await supabase
      .from('news')
      .select('id, title, category, province_code, created_at, lat, lon')
      .eq('status', 'approved')
      .gte('created_at', recentSince())
      .not('province_code', 'is', null);

    const rows =
      (data as (Pick<News, 'id' | 'title' | 'category' | 'province_code' | 'created_at'> & { lat: number | null; lon: number | null })[]) ?? [];
    const points: NewsPoint[] = [];
    rows.forEach((r) => {
      // Tam konum varsa onu, yoksa il merkezini kullan
      const c: [number, number] | undefined =
        r.lat != null && r.lon != null ? [r.lon, r.lat] : provinceCentroids[r.province_code!];
      if (c) points.push({ ...r, lon: c[0], lat: c[1] });
    });

    const fc: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: points.map((p) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [p.lon, p.lat] },
        properties: { id: p.id, title: p.title, category: p.category, created: p.created_at },
      })),
    };

    map.addSource('news-points', { type: 'geojson', data: fc, cluster: true, clusterRadius: 42, clusterMaxZoom: 11 });

    // Tekil haber noktası
    map.addLayer({
      id: 'news-single',
      type: 'circle',
      source: 'news-points',
      filter: ['!', ['has', 'point_count']],
      paint: {
        'circle-radius': 5,
        'circle-color': '#2bb6a8',
        'circle-stroke-width': 1.5,
        'circle-stroke-color': '#11161d',
      },
    });

    // Küçük kümeler (mavi)
    map.addLayer({
      id: 'news-cluster-small',
      type: 'circle',
      source: 'news-points',
      filter: ['all', ['has', 'point_count'], ['<=', ['get', 'point_count'], 5]],
      paint: {
        'circle-radius': 16,
        'circle-color': '#2bb6a8',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#11161d',
      },
    });

    // Yoğun kümeler (kırmızı/terracotta)
    map.addLayer({
      id: 'news-cluster-large',
      type: 'circle',
      source: 'news-points',
      filter: ['all', ['has', 'point_count'], ['>', ['get', 'point_count'], 5]],
      paint: {
        'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 6, 20, 50, 30],
        'circle-color': '#c85a3e',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#11161d',
      },
    });

    // Küme sayı etiketi
    map.addLayer({
      id: 'news-cluster-label',
      type: 'symbol',
      source: 'news-points',
      filter: ['has', 'point_count'],
      layout: {
        'text-field': ['get', 'point_count_abbreviated'],
        'text-size': 12,
        'text-font': ['Noto Sans Regular'],
      },
      paint: {
        'text-color': '#ffffff',
      },
    });

    // Küme tıklayınca yakınlaş
    map.on('click', 'news-cluster-small', (e: maplibregl.MapLayerMouseEvent) => flyToCluster(map, e));
    map.on('click', 'news-cluster-large', (e: maplibregl.MapLayerMouseEvent) => flyToCluster(map, e));

    // Tekil nokta tıklayınca detay
    map.on('click', 'news-single', (e) => {
      if (!e.features || !e.features.length) return;
      const id = e.features[0].properties?.id as string;
      if (id) navigate(`/haber/${id}`);
    });

    // İmleç
    const cursor = (layer: string, cur: string) => {
      map.on('mouseenter', layer, () => { map.getCanvas().style.cursor = cur; });
      map.on('mouseleave', layer, () => { map.getCanvas().style.cursor = ''; });
    };
    cursor('news-single', 'pointer');
    cursor('news-cluster-small', 'pointer');
    cursor('news-cluster-large', 'pointer');
    cursor('province-fill', 'pointer');
  }

  function flyToCluster(map: maplibregl.Map, e: maplibregl.MapLayerMouseEvent) {
    if (!e.features || !e.features.length) return;
    const id = e.features[0].properties?.cluster_id as number;
    const src = map.getSource('news-points') as maplibregl.GeoJSONSource;
    src.getClusterExpansionZoom(id).then((zoom) => {
      map.flyTo({
        center: [e.lngLat.lng, e.lngLat.lat],
        zoom: Math.max(zoom, map.getZoom() + 1),
        duration: 600,
      });
    });
  }

  async function loadEvents(map: maplibregl.Map) {
    if (map.getSource('events')) return;
    const { data } = await supabase.from('events').select('*').in('status', ['active', 'ended']);
    const rows = (data as MapEvent[]) ?? [];
    const fc: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: rows.map((e) => ({
        type: 'Feature' as const,
        geometry: { type: 'Point' as const, coordinates: [e.lon, e.lat] },
        properties: { id: e.id, type: e.type, title: e.title, status: e.status },
      })),
    };
    map.addSource('events', { type: 'geojson', data: fc });
    map.addLayer({
      id: 'event-markers',
      type: 'circle',
      source: 'events',
      paint: {
        'circle-radius': 9,
        'circle-color': ['match', ['get', 'type'], 'fire', '#e07a5f', 'protest', '#f2cc8f', 'earthquake', '#c85a3e', 'flood', '#5ad1c7', 'accident', '#a8472f', '#9aa7b5'],
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#0b0f14',
        'circle-opacity': ['match', ['get', 'status'], 'ended', 0.5, 1],
      },
    });
    map.on('click', 'event-markers', (e) => {
      if (!e.features || !e.features.length) return;
      const f = e.features[0];
      const type = f.properties?.type as string;
      const title = f.properties?.title as string;
      const meta = eventTypeMeta(type);
      new maplibregl.Popup({ offset: 14, maxWidth: '260px' })
        .setLngLat(e.lngLat)
        .setHTML(
          `<div class="px-4 py-3"><div class="flex items-center gap-2"><span style="background:${meta.color}" class="h-2.5 w-2.5 rounded-full"></span><span class="text-xs font-semibold uppercase tracking-wide text-ink-400">${meta.label}</span></div><p class="mt-1 text-sm font-medium text-cream-50">${escapeHtml(title)}</p><p class="mt-2 text-xs text-ink-400">Harita olayı</p></div>`,
        )
        .addTo(map);
    });
    map.on('mouseenter', 'event-markers', () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'event-markers', () => (map.getCanvas().style.cursor = ''));
  }

  async function loadZones(map: maplibregl.Map) {
    if (map.getSource('zones')) return;
    const { data } = await supabase.from('map_zones').select('*').in('status', ['active', 'ended']);
    const zones = (data as MapZone[]) ?? [];
    if (map.getSource('zones')) return;
    map.addSource('zones', { type: 'geojson', data: zonesToFeatureCollection(zones) });
    const before = map.getLayer('province-border') ? 'province-border' : undefined;
    const polys: maplibregl.FilterSpecification = [
      'any',
      ['==', ['geometry-type'], 'Polygon'],
      ['==', ['geometry-type'], 'MultiPolygon'],
    ];
    map.addLayer(
      {
        id: 'zones-fill',
        type: 'fill',
        source: 'zones',
        filter: polys,
        paint: {
          'fill-color': ['get', 'color'],
          'fill-opacity': ['case', ['==', ['get', 'status'], 'ended'], 0.15, 0.4],
        },
      },
      before,
    );
    map.addLayer(
      {
        id: 'zones-line',
        type: 'line',
        source: 'zones',
        filter: polys,
        paint: { 'line-color': ['get', 'color'], 'line-width': 1.5 },
      },
      before,
    );
    map.addLayer({
      id: 'zones-pts',
      type: 'circle',
      source: 'zones',
      filter: ['==', ['geometry-type'], 'Point'],
      paint: {
        'circle-radius': 9,
        'circle-color': ['get', 'color'],
        'circle-stroke-width': 2.5,
        'circle-stroke-color': '#0b0f14',
        'circle-opacity': ['case', ['==', ['get', 'status'], 'ended'], 0.5, 1],
      },
    });
    const onZoneClick = (e: maplibregl.MapLayerMouseEvent) => {
      if (!e.features || !e.features.length) return;
      const p = e.features[0].properties ?? {};
      const ended = p.status === 'ended';
      popRef.current?.remove();
      popRef.current = new maplibregl.Popup({ offset: 14, maxWidth: '280px' })
        .setLngLat(e.lngLat)
        .setHTML(
          `<div class="px-4 py-3"><div class="flex items-center gap-2"><span style="background:${escapeHtml(String(p.color))}" class="h-2.5 w-2.5 rounded-full"></span><span class="text-xs font-semibold uppercase tracking-wide text-ink-400">${ended ? 'Sona erdi' : 'Aktif'}</span></div><p class="mt-1 text-sm font-medium text-cream-50">${escapeHtml(String(p.title ?? ''))}</p>${p.description ? `<p class="mt-2 text-xs text-ink-400">${escapeHtml(String(p.description))}</p>` : ''}</div>`,
        )
        .addTo(map);
    };
    map.on('click', 'zones-fill', onZoneClick);
    map.on('click', 'zones-pts', onZoneClick);
    map.on('mouseenter', 'zones-pts', () => { map.getCanvas().style.cursor = 'pointer'; });
    map.on('mouseleave', 'zones-pts', () => { map.getCanvas().style.cursor = ''; });
  }

  function selectProvinceByKeyboard(code: string) {
    const prov = findProvinceByCode(provinces, code);
    if (!prov) return;
    const map = mapRef.current;
    if (map) {
      const center = provinceCentroids[prov.code];
      if (center) {
        map.flyTo({ center, zoom: 7.2, duration: 900 });
        setHighlight(map, prov.code);
        showProvincePopover(map, prov);
      }
    }
    setA11yOpen(false);
  }

  return (
    <section className={className ?? 'relative'}>
      <div className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-lg border border-ink-600 bg-ink-900/85 px-3 py-2 text-xs text-cream-100 backdrop-blur">
        <MapPin className="h-4 w-4 text-neon-500" />
        <span className="hidden sm:inline">Bir ile tıkla — haberleri gör. «Tümü →» ile il sayfasına git.</span>
        <span className="sm:hidden">İle dokun</span>
      </div>

      <div className="absolute right-4 top-4 z-20 hidden md:block">
        <div className="relative">
          <button
            onClick={() => setA11yOpen((v) => !v)}
            className="rounded-lg border border-ink-600 bg-ink-900/85 px-3 py-2 text-xs font-medium text-cream-50 backdrop-blur hover:border-neon-500"
            aria-expanded={a11yOpen}
            aria-haspopup="listbox"
          >
            Klavye ile il seç
          </button>
          {a11yOpen && (
            <div className="absolute right-0 mt-2 max-h-72 w-56 overflow-y-auto rounded-lg border border-ink-600 bg-ink-800 py-1 shadow-card scrollbar-dark">
              {accessibilityList.map((p) => (
                <button
                  key={p.code}
                  onClick={() => selectProvinceByKeyboard(p.code)}
                  className="flex w-full items-center justify-between px-3 py-1.5 text-sm text-cream-100 hover:bg-ink-700"
                >
                  <span>{p.name}</span>
                  <span className="text-xs text-ink-400">{p.code}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div ref={containerRef} className="h-full w-full bg-ink-900" aria-label="Türkiye etkileşimli haritası" />

      {loading && (
        <div className="pointer-events-none absolute inset-0 grid place-items-center bg-ink-900/40">
          <div className="flex items-center gap-2 rounded-lg bg-ink-800 px-4 py-2 text-sm text-cream-50">
            <Loader2 className="h-4 w-4 animate-spin text-neon-500" /> Harita hazırlanıyor...
          </div>
        </div>
      )}
      {error && (
        <div className="absolute inset-0 grid place-items-center bg-ink-900">
          <p className="text-sm text-terracotta-400">{error}</p>
        </div>
      )}

      <div className="pointer-events-none absolute bottom-2 left-2 right-2 z-10 flex justify-center">
        <p className="rounded bg-ink-900/70 px-2 py-1 text-[10px] text-ink-400 backdrop-blur">
          Harita altlığı: CARTO Dark Matter · © OpenStreetMap katkıda bulunanları (CC BY 3.0) · İl sınırları: OpenStreetMap
        </p>
      </div>
    </section>
  );
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
}

export { ArrowRight };