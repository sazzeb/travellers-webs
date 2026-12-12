import { afterEach, expect, it, vi } from 'vitest';
import { generalCulture, postcardCulture } from './postcard-culture';

afterEach(() => vi.unstubAllGlobals());

it.each([
  ['US', 'Texas', 'Dallas', 'Deep Ellum'],
  ['US', 'Texas', 'Sugar Land', 'conjunto'],
  ['US', 'Florida', 'Miami', 'Florida Folk Festival'],
  ['US', 'Louisiana', 'New Orleans', 'Brass bands'],
  ['JP', 'Kyoto', 'Kyoto', 'Gion Matsuri'],
  ['FR', 'Île-de-France', 'Paris', 'Seine'],
  ['PT', 'Lisboa', 'Lisboa', 'sardines'],
])('selects a local highlight for %s / %s / %s', async (countryCode, region, city, detail) => {
  const text = await postcardCulture({ countryCode, region, city, lat: 0, lon: 0 });
  expect(text).toContain(detail);
  expect(text.split(/\s+/).length).toBeGreaterThanOrEqual(14);
  expect(text.split(/\s+/).length).toBeLessThanOrEqual(18);
});

it('uses nearby cultural places and handles offline lookups without inventing a festival', async () => {
  const place = { countryCode: 'GB', city: 'Reading', region: 'England', lat: 51.45, lon: -0.97 };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({
          query: {
            pages: [
              { title: 'Reading Museum', terms: { description: ['museum in Reading, England'] } },
            ],
          },
        }),
      )
      .mockRejectedValue(new Error('Offline')),
  );
  expect(await postcardCulture(place)).toContain('Reading Museum');
  expect(await postcardCulture(place)).toContain('In Reading, ask');
  expect(await postcardCulture({ ...place, city: 'A very long city name', region: '' })).toBe(
    generalCulture,
  );
});
