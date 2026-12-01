import { Injectable } from '@angular/core';

/** A place hit from OpenStreetMap Nominatim, trimmed to what the UI needs. */
export interface PlaceSearchResult {
  name: string;
  address?: string;
  lat: number;
  lng: number;
}

const NOMINATIM_BASE = 'https://nominatim.openstreetmap.org';
const SEARCH_LIMIT = 5;
/** Below this many characters a search is not worth a network round trip. */
export const GEOCODING_MIN_LENGTH = 3;

/** Address keys that make a good short label, most specific first. */
const NAME_KEYS = [
  'name',
  'amenity',
  'shop',
  'tourism',
  'leisure',
  'building',
  'road',
  'pedestrian',
  'footway',
  'neighbourhood',
  'suburb',
  'village',
  'town',
  'city',
  'county',
  'state',
  'country',
];

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }
  return value as Record<string, unknown>;
}

function asText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function shortName(feature: Record<string, unknown>): string | undefined {
  const direct = asText(feature['name']);
  if (direct) {
    return direct;
  }
  const display = asText(feature['display_name']);
  const head = display?.split(',')[0]?.trim();
  // A bare house number is a poor label; prefer the typed address keys then.
  if (head && !/^\d+[a-zA-Z]?$/.test(head)) {
    return head;
  }
  const address = asRecord(feature['address']);
  if (address) {
    for (const key of NAME_KEYS) {
      const candidate = asText(address[key]);
      if (candidate) {
        return candidate;
      }
    }
  }
  return head || undefined;
}

/** `display_name` without a leading repeat of the short name. */
function addressLabel(feature: Record<string, unknown>, name: string | undefined): string | undefined {
  const display = asText(feature['display_name']);
  if (!display) {
    return undefined;
  }
  if (!name) {
    return display;
  }
  const [head, ...tail] = display.split(',');
  const rest = tail.join(',').trim();
  if (rest && head?.trim().toLowerCase() === name.toLowerCase()) {
    return rest;
  }
  return display;
}

/**
 * Turns one raw Nominatim feature into a result, or `undefined` when the
 * coordinates are missing or out of range. Never throws on odd input.
 */
export function mapNominatimFeature(raw: unknown): PlaceSearchResult | undefined {
  const feature = asRecord(raw);
  if (!feature) {
    return undefined;
  }
  const lat = Number(feature['lat']);
  const lng = Number(feature['lon']);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return undefined;
  }
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return undefined;
  }
  const name = shortName(feature) ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  const address = addressLabel(feature, name);
  return address ? { name, address, lat, lng } : { name, lat, lng };
}

/**
 * OpenStreetMap Nominatim lookups for the place reminder screen.
 *
 * Every method is best effort: network failures, non-2xx answers, aborts and
 * malformed payloads all resolve to an empty result instead of throwing, so the
 * screen can stay usable offline.
 */
@Injectable({ providedIn: 'root' })
export class GeocodingService {
  async search(query: string, signal?: AbortSignal): Promise<PlaceSearchResult[]> {
    const term = query.trim();
    if (term.length < GEOCODING_MIN_LENGTH) {
      return [];
    }
    const url = `${NOMINATIM_BASE}/search?format=jsonv2&addressdetails=1&limit=${SEARCH_LIMIT}&q=${encodeURIComponent(
      term,
    )}`;
    const payload = await this.getJson(url, signal);
    if (!Array.isArray(payload)) {
      return [];
    }
    const results: PlaceSearchResult[] = [];
    for (const entry of payload) {
      const mapped = mapNominatimFeature(entry);
      if (mapped) {
        results.push(mapped);
      }
      if (results.length >= SEARCH_LIMIT) {
        break;
      }
    }
    return results;
  }

  async reverse(lat: number, lng: number, signal?: AbortSignal): Promise<PlaceSearchResult | undefined> {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return undefined;
    }
    const url = `${NOMINATIM_BASE}/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}`;
    const payload = await this.getJson(url, signal);
    return mapNominatimFeature(payload);
  }

  private async getJson(url: string, signal?: AbortSignal): Promise<unknown> {
    try {
      const response = await fetch(url, { signal, headers: this.headers() });
      if (!response.ok) {
        return undefined;
      }
      return await response.json();
    } catch {
      // Offline, aborted or a body that is not JSON: treat as "no answer".
      return undefined;
    }
  }

  /**
   * Nominatim asks for a language hint. Browsers forbid setting `User-Agent`
   * from script, and the fetch layer already sends its own.
   */
  private headers(): Record<string, string> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    const language = typeof navigator !== 'undefined' ? navigator.language : undefined;
    if (language) {
      headers['Accept-Language'] = language;
    }
    return headers;
  }
}
