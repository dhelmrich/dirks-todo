import {
  DEFAULT_RADIUS,
  RADIUS_CHOICES,
  RADIUS_MAX,
  RADIUS_MIN,
  RADIUS_STEP,
  buildPlace,
  clampRadius,
  formatRadius,
} from './place-draft';

describe('location picker radius helpers', () => {
  it('labels metres below a kilometre', () => {
    expect(formatRadius(50)).toBe('50 m');
    expect(formatRadius(100)).toBe('100 m');
    expect(formatRadius(200)).toBe('200 m');
    expect(formatRadius(999)).toBe('999 m');
  });

  it('labels kilometres without trailing zeros', () => {
    expect(formatRadius(1000)).toBe('1 km');
    expect(formatRadius(1500)).toBe('1.5 km');
    expect(formatRadius(1250)).toBe('1.25 km');
    expect(formatRadius(2000)).toBe('2 km');
  });

  it('falls back to the default rather than printing NaN', () => {
    expect(formatRadius(Number.NaN)).toBe('200 m');
  });

  it('offers four radius presets inside the slider range', () => {
    expect(RADIUS_CHOICES.map(formatRadius)).toEqual(['100 m', '200 m', '500 m', '1 km']);
    for (const choice of RADIUS_CHOICES) {
      expect(choice).toBeGreaterThanOrEqual(RADIUS_MIN);
      expect(choice).toBeLessThanOrEqual(RADIUS_MAX);
      expect(choice % RADIUS_STEP).toBe(0);
    }
  });

  it('snaps to the 25 m grid and clamps both ends', () => {
    expect(clampRadius(212)).toBe(200);
    expect(clampRadius(213)).toBe(225);
    expect(clampRadius(10)).toBe(RADIUS_MIN);
    expect(clampRadius(9000)).toBe(RADIUS_MAX);
    expect(clampRadius(Number.NaN)).toBe(DEFAULT_RADIUS);
  });
});

describe('buildPlace', () => {
  it('trims the name and keeps the chosen radius and trigger', () => {
    const place = buildPlace({
      name: '  Rewe Mitte  ',
      address: '  Torstraße 1, Berlin  ',
      lat: 52.529,
      lng: 13.401,
      radiusMeters: 213,
      trigger: 'leave',
    });

    expect(place).toEqual({
      name: 'Rewe Mitte',
      address: 'Torstraße 1, Berlin',
      lat: 52.529,
      lng: 13.401,
      radiusMeters: 225,
      trigger: 'leave',
    });
  });

  it('drops an empty address instead of storing a blank string', () => {
    const place = buildPlace({
      name: 'Home',
      address: '   ',
      lat: 52,
      lng: 13,
      radiusMeters: 200,
      trigger: 'arrive',
    });

    expect(place).toEqual({ name: 'Home', lat: 52, lng: 13, radiusMeters: 200, trigger: 'arrive' });
    expect(place?.address).toBeUndefined();
  });

  it('refuses drafts without a name, so Save stays gated', () => {
    expect(buildPlace({ name: '   ', lat: 52, lng: 13, radiusMeters: 200, trigger: 'arrive' })).toBeUndefined();
  });

  it('refuses coordinates that cannot be a place', () => {
    expect(buildPlace({ name: 'X', lat: 120, lng: 13, radiusMeters: 200, trigger: 'arrive' })).toBeUndefined();
    expect(buildPlace({ name: 'X', lat: 52, lng: 200, radiusMeters: 200, trigger: 'arrive' })).toBeUndefined();
    expect(buildPlace({ name: 'X', lat: Number.NaN, lng: 13, radiusMeters: 200, trigger: 'arrive' })).toBeUndefined();
  });
});
