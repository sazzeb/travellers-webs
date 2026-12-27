import { afterEach, expect, it, vi } from 'vitest';
import { lookupVisitor } from './visitor-conditions';

const place = {
  city: 'Sugar Land',
  region: 'Texas',
  country: 'United States',
  country_code: 'US',
  latitude: '29.62',
  longitude: '-95.63',
};
afterEach(() => vi.unstubAllGlobals());

it('recovers from both a blocked location provider and a missing weather observation', async () => {
  const fetcher = vi
    .fn()
    .mockRejectedValueOnce(new TypeError('CORS'))
    .mockResolvedValueOnce(Response.json(place))
    .mockResolvedValueOnce(Response.json({ current: {} }))
    .mockResolvedValueOnce(
      Response.json({
        properties: { timeseries: [{ data: { instant: { details: { air_temperature: 10 } } } }] },
      }),
    );
  vi.stubGlobal('fetch', fetcher);
  expect(await lookupVisitor()).toEqual({
    city: 'Sugar Land',
    country: 'United States',
    countryCode: 'US',
    culture:
      'Listen for the accordion and bajo sexto playing together, the signature sound of Texas conjunto music.',
    region: 'Texas, United States',
    temperature: '50 °F',
    weatherSource: 'MET Norway',
  });
  expect(fetcher.mock.calls[3][0]).toContain('lat=29.62&lon=-95.63');
});

it('uses device coordinates instead of IP and displays Celsius outside the US', async () => {
  vi.stubGlobal('navigator', {
    permissions: { query: async () => ({ state: 'granted' }) },
    geolocation: {
      getCurrentPosition: (success: PositionCallback) =>
        success({
          coords: { latitude: 48.86, longitude: 2.35 },
        } as GeolocationPosition),
    },
  });
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        city: 'Paris',
        principalSubdivision: 'Île-de-France',
        countryName: 'France',
        countryCode: 'FR',
        latitude: 48.86,
        longitude: 2.35,
      }),
    )
    .mockResolvedValueOnce(Response.json({ current: { temperature_2m: 0 } }));
  vi.stubGlobal('fetch', fetcher);
  expect(await lookupVisitor()).toMatchObject({
    city: 'Paris',
    region: 'Île-de-France, France',
    countryCode: 'FR',
    temperature: '0 °C',
  });
  expect(fetcher.mock.calls[0][0]).toContain('latitude=48.86&longitude=2.35');
});

it('uses a network country without asking for device permission or requiring weather data', async () => {
  const getCurrentPosition = vi.fn();
  vi.stubGlobal('navigator', {
    permissions: { query: async () => ({ state: 'prompt' }) },
    geolocation: { getCurrentPosition },
  });
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ country_code: ' jp ' }));
  vi.stubGlobal('fetch', fetcher);
  expect(await lookupVisitor()).toMatchObject({ country: 'Japan', countryCode: 'JP' });
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(fetcher).toHaveBeenCalledOnce();
});

it('preserves the city if both weather providers are offline', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValueOnce(Response.json(place)).mockRejectedValue(new Error('Offline')),
  );
  expect(await lookupVisitor()).toMatchObject({
    city: 'Sugar Land',
    temperature: 'Weather unavailable',
  });
});
