import { generalCulture, postcardCulture } from './postcard-culture';
import photos from './postcard-photos.json';

type CountryCode = keyof typeof photos | '';

export type Postcard = {
  city: string;
  country: string;
  countryCode: CountryCode;
  region: string;
  temperature: string;
  culture: string;
  weatherSource?: string;
};
type Place = {
  city: string;
  region: string;
  country: string;
  countryCode: CountryCode;
  lat: number;
  lon: number;
};

export const noLocation: Postcard = {
  city: 'your corner of the world',
  culture: generalCulture,
  country: '',
  countryCode: '',
  region: 'Location unavailable',
  temperature: 'Weather unavailable',
};

async function json(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(5000), credentials: 'omit' });
  if (!response.ok) throw new Error('Service unavailable');
  return response.json();
}

function name(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function coordinate(value: unknown, limit: number) {
  const number = typeof value === 'number' || name(value) ? Number(value) : NaN;
  if (!Number.isFinite(number) || Math.abs(number) > limit) throw new Error('Invalid coordinates');
  return number;
}

const codes = Object.keys(photos) as (keyof typeof photos)[];

function countryInfo(data: Record<string, unknown>) {
  const label = name(data.countryName) || name(data.country_name) || name(data.country);
  const code = (name(data.countryCode) || name(data.country_code) || label).toUpperCase();
  const names = new Intl.DisplayNames('en', { type: 'region' });
  const countryCode: CountryCode =
    codes.find((key) => key === code) ??
    codes.find((key) => names.of(key)?.toLowerCase() === label.toLowerCase()) ??
    '';
  const country =
    countryCode && (!label || label.length === 2) ? (names.of(countryCode) ?? label) : label;
  return { countryCode, country };
}

function parsePlace(data: Record<string, unknown>): Place {
  const city = name(data.city) || name(data.locality);
  const { country, countryCode } = countryInfo(data);
  if (!city || !country || data.error) throw new Error('Incomplete location');
  return {
    city,
    country,
    region: name(data.principalSubdivision) || name(data.region),
    countryCode,
    lat: coordinate(data.latitude, 90),
    lon: coordinate(data.longitude, 180),
  };
}

async function devicePlace() {
  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    // The native timeout need not include time spent waiting on the permission prompt.
    const timer = window.setTimeout(() => reject(new Error('Location timed out')), 7000);
    navigator.geolocation.getCurrentPosition(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      },
      { timeout: 6000, maximumAge: 300000 },
    );
  });
  const lat = position.coords.latitude.toFixed(2);
  const lon = position.coords.longitude.toFixed(2);
  return parsePlace(
    await json(
      'https://api.bigdatacloud.net/data/reverse-geocode-client?' +
        new URLSearchParams({ latitude: lat, longitude: lon, localityLanguage: 'en' }),
    ),
  );
}

async function findPlace(mode: 'origin'): Promise<Place>;
async function findPlace(mode: 'postcard'): Promise<Place | Postcard>;
async function findPlace(mode: 'origin' | 'postcard'): Promise<Place | Postcard> {
  let permission: PermissionState | undefined;
  try {
    permission = (await navigator.permissions.query({ name: 'geolocation' })).state;
  } catch {
    /* Some browsers do not expose geolocation permission state. */
  }
  if (
    navigator.geolocation &&
    (permission === 'granted' || (mode === 'origin' && permission !== 'denied'))
  ) {
    try {
      return await devicePlace();
    } catch {
      /* Fall back to the visitor's network. */
    }
  }
  for (const url of ['https://get.geojs.io/v1/ip/geo.json', 'https://ipapi.co/json/']) {
    try {
      const data = await json(url);
      try {
        return parsePlace(data);
      } catch {
        // A country alone is enough for a postcard, but not for a trip origin.
        const { country, countryCode } = countryInfo(data);
        if (mode === 'postcard' && !data.error && countryCode) {
          return {
            ...noLocation,
            city: name(data.city) || country,
            country,
            countryCode,
            region: country,
          };
        }
      }
    } catch {
      /* Try the next independent source. */
    }
  }
  throw new Error('No location source available');
}

export function locate() {
  return findPlace('origin');
}

async function conditions(place: Place) {
  const fahrenheit = place.countryCode === 'US';
  const lat = place.lat.toFixed(2);
  const lon = place.lon.toFixed(2);
  const params = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    current: 'temperature_2m',
    temperature_unit: fahrenheit ? 'fahrenheit' : 'celsius',
  });
  const format = (value: number) => Math.round(value) + (fahrenheit ? ' °F' : ' °C');
  try {
    const forecast = await json('https://api.open-meteo.com/v1/forecast?' + params);
    const value = forecast?.current?.temperature_2m;
    if (!Number.isFinite(value)) throw new Error('Missing temperature');
    return { temperature: format(value), weatherSource: 'Open-Meteo' };
  } catch {
    const forecast = await json(
      'https://api.met.no/weatherapi/locationforecast/2.0/compact?' +
        new URLSearchParams({ lat, lon }),
    );
    const celsius = forecast?.properties?.timeseries?.[0]?.data?.instant?.details?.air_temperature;
    if (!Number.isFinite(celsius)) throw new Error('Missing temperature');
    return {
      temperature: format(fahrenheit ? (celsius * 9) / 5 + 32 : celsius),
      weatherSource: 'MET Norway',
    };
  }
}

export async function lookupVisitor(onLocation?: (card: Postcard) => void): Promise<Postcard> {
  const place = await findPlace('postcard');
  if (!('lat' in place)) return place;
  const card = {
    ...noLocation,
    city: place.city,
    country: place.country,
    countryCode: place.countryCode,
    region: [place.region, place.country].filter(Boolean).join(', '),
    temperature: '…',
  };
  onLocation?.(card);
  const [weather, culture] = await Promise.all([
    conditions(place).catch(() => ({ temperature: noLocation.temperature })),
    postcardCulture(place),
  ]);
  return { ...card, culture, ...weather };
}
