import type { Place, PlaceTrigger } from '../../core/models';

/** Radius the geofence UI offers, in metres. */
export const RADIUS_MIN = 50;
export const RADIUS_MAX = 2000;
export const RADIUS_STEP = 25;
export const RADIUS_CHOICES = [100, 200, 500, 1000] as const;
export const DEFAULT_RADIUS = 200;

/** Fallback view: Germany, so the map is never stuck on the ocean. */
export const DEFAULT_CENTER: [number, number] = [51.1657, 10.4515];
export const DEFAULT_ZOOM = 6;
export const PLACE_ZOOM = 16;

/** A place the user has picked on the map but not saved yet. */
export interface PlaceDraft {
  name: string;
  address?: string | null;
  lat: number;
  lng: number;
  radiusMeters: number;
  trigger: PlaceTrigger;
}

/** Snaps a radius to the 25 m grid and clamps it to 50–2000 m. */
export function clampRadius(meters: number): number {
  if (!Number.isFinite(meters)) {
    return DEFAULT_RADIUS;
  }
  const snapped = Math.round(meters / RADIUS_STEP) * RADIUS_STEP;
  return Math.min(RADIUS_MAX, Math.max(RADIUS_MIN, snapped));
}

/** `100 m`, `1 km`, `1.25 km` — the label used by chips and the readout. */
export function formatRadius(meters: number): string {
  const value = Math.round(Number.isFinite(meters) ? meters : DEFAULT_RADIUS);
  if (value < 1000) {
    return `${value} m`;
  }
  const km = value / 1000;
  const digits = value % 1000 === 0 ? 0 : value % 100 === 0 ? 1 : 2;
  return `${km.toFixed(digits)} km`;
}

/**
 * Builds the emitted place, or `undefined` when the draft is not saveable.
 * Keeping this pure makes the save gate testable without Leaflet.
 */
export function buildPlace(draft: PlaceDraft): Place | undefined {
  const name = draft.name.trim();
  if (!name) {
    return undefined;
  }
  if (!Number.isFinite(draft.lat) || !Number.isFinite(draft.lng)) {
    return undefined;
  }
  if (Math.abs(draft.lat) > 90 || Math.abs(draft.lng) > 180) {
    return undefined;
  }
  const place: Place = {
    name,
    lat: draft.lat,
    lng: draft.lng,
    radiusMeters: clampRadius(draft.radiusMeters),
    trigger: draft.trigger,
  };
  const address = draft.address?.trim();
  if (address) {
    place.address = address;
  }
  return place;
}
