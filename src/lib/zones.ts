import type * as GeoJSON from 'geojson';

export interface MapZone {
  id: string;
  kind: 'point' | 'area';
  zone_type: string;
  title: string;
  description: string | null;
  color: string;
  geometry: GeoJSON.Geometry;
  province_code: string | null;
  status: 'active' | 'ended' | 'draft';
  created_at: string;
}

export const ZONE_TYPES = [
  { key: 'fire', label: 'Yangın', color: '#e53935' },
  { key: 'flood', label: 'Sel / Taşkın', color: '#1e88e5' },
  { key: 'earthquake', label: 'Deprem', color: '#8e24aa' },
  { key: 'protest', label: 'Protesto', color: '#fb8c00' },
  { key: 'accident', label: 'Kaza', color: '#fdd835' },
  { key: 'other', label: 'Diğer', color: '#2bb6a8' },
] as const;

export const PRESET_COLORS = ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#2bb6a8', '#1e88e5', '#8e24aa', '#6d4c41'];

export function zoneTypeMeta(key: string) {
  return ZONE_TYPES.find((z) => z.key === key) ?? ZONE_TYPES[ZONE_TYPES.length - 1];
}

export function zonesToFeatureCollection(zones: MapZone[]): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: zones.map((z) => ({
      type: 'Feature' as const,
      geometry: z.geometry,
      properties: { id: z.id, title: z.title, description: z.description ?? '', color: z.color, zone_type: z.zone_type, status: z.status },
    })),
  };
}