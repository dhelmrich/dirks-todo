import { GeocodingService, GEOCODING_MIN_LENGTH, mapNominatimFeature } from './geocoding.service';

interface FetchCall {
  url: string;
  init?: RequestInit;
}

function response(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: () => Promise.resolve(body),
  } as Response;
}

describe('GeocodingService', () => {
  const service = new GeocodingService();
  let calls: FetchCall[];

  beforeEach(() => {
    calls = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return Promise.resolve(response([]));
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('parses search hits into place results', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          response([
            {
              lat: '52.5162746',
              lon: '13.3777041',
              name: 'Brandenburger Tor',
              display_name: 'Brandenburger Tor, Pariser Platz, Mitte, Berlin, Deutschland',
              address: { amenity: 'Brandenburger Tor', road: 'Pariser Platz', city: 'Berlin' },
            },
            {
              lat: 'not-a-number',
              lon: '13.4',
              display_name: 'Broken entry',
            },
            {
              lat: '48.1374',
              lon: '11.5755',
              display_name: 'Marienplatz, Altstadt, München, Bayern, Deutschland',
            },
          ]),
        ),
      ),
    );

    const results = await service.search('Tor');

    expect(results).toHaveLength(2);
    expect(results[0]).toEqual({
      name: 'Brandenburger Tor',
      address: 'Pariser Platz, Mitte, Berlin, Deutschland',
      lat: 52.5162746,
      lng: 13.3777041,
    });
    expect(results[1].name).toBe('Marienplatz');
    expect(results[1].lat).toBe(48.1374);
  });

  it('asks Nominatim for jsonv2 with address details', async () => {
    await service.search('  Berlin Hauptbahnhof  ');

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain('https://nominatim.openstreetmap.org/search?');
    expect(calls[0].url).toContain('format=jsonv2');
    expect(calls[0].url).toContain('addressdetails=1');
    expect(calls[0].url).toContain(`q=${encodeURIComponent('Berlin Hauptbahnhof')}`);
    expect(calls[0].init?.headers).toMatchObject({ Accept: 'application/json' });
  });

  it('skips the request for very short queries', async () => {
    const results = await service.search('a'.repeat(GEOCODING_MIN_LENGTH - 1));

    expect(results).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it('returns [] for a non-2xx response', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(response({ error: 'rate limited' }, false, 429))),
    );

    await expect(service.search('Berlin')).resolves.toEqual([]);
  });

  it('returns [] for malformed JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.reject(new SyntaxError('Unexpected token <')),
        } as unknown as Response),
      ),
    );

    await expect(service.search('Berlin')).resolves.toEqual([]);
  });

  it('returns [] when the network call rejects', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );

    await expect(service.search('Berlin')).resolves.toEqual([]);
  });

  it('returns [] when the request is aborted', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: string, init?: RequestInit) => {
        const abortError = new DOMException('Aborted', 'AbortError');
        if (init?.signal?.aborted) {
          return Promise.reject(abortError);
        }
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(abortError));
        });
      }),
    );

    const controller = new AbortController();
    const pending = service.search('Berlin', controller.signal);
    controller.abort();

    await expect(pending).resolves.toEqual([]);
  });

  it('reverse geocodes coordinates into one result', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init?: RequestInit) => {
        calls.push({ url, init });
        return Promise.resolve(
          response({
            lat: '52.520008',
            lon: '13.404954',
            display_name: 'Alexanderplatz, Mitte, Berlin, Deutschland',
            address: { square: 'Alexanderplatz', suburb: 'Mitte', city: 'Berlin' },
          }),
        );
      }),
    );

    const result = await service.reverse(52.52, 13.404954);

    expect(result).toEqual({
      name: 'Alexanderplatz',
      address: 'Mitte, Berlin, Deutschland',
      lat: 52.520008,
      lng: 13.404954,
    });
    expect(calls[0].url).toContain('/reverse?');
    expect(calls[0].url).toContain('lat=52.52');
    expect(calls[0].url).toContain('lon=13.404954');
  });

  it('reverse resolves undefined for an incomplete payload', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(response({ error: 'Unable to geocode' }))),
    );

    await expect(service.reverse(0, 0)).resolves.toBeUndefined();
  });

  it('rejects invalid coordinates without a request', async () => {
    await expect(service.reverse(Number.NaN, 13)).resolves.toBeUndefined();
    expect(calls).toHaveLength(0);
  });
});

describe('mapNominatimFeature', () => {
  it('falls back to the display name head when the address has no known key', () => {
    const result = mapNominatimFeature({
      lat: '52.5',
      lon: '13.4',
      display_name: 'Somewhere Nice, Nowhere',
      address: { unknown_key: 'x' },
    });

    expect(result?.name).toBe('Somewhere Nice');
    expect(result?.address).toBe('Nowhere');
  });

  it('formats coordinates when there is no name at all', () => {
    const result = mapNominatimFeature({ lat: '52.5', lon: '13.4' });

    expect(result).toEqual({ name: '52.5000, 13.4000', lat: 52.5, lng: 13.4 });
  });

  it('rejects out of range and non-object input', () => {
    expect(mapNominatimFeature({ lat: '120', lon: '13' })).toBeUndefined();
    expect(mapNominatimFeature({ lat: '52', lon: '200' })).toBeUndefined();
    expect(mapNominatimFeature(null)).toBeUndefined();
    expect(mapNominatimFeature('52,13')).toBeUndefined();
  });
});
