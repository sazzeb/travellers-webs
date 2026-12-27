import {
  findBrief,
  searchBlockReason,
  selectedGroups,
  type TripFields,
} from './trip-filter-selection';
import { missingTripBasics } from './trip-requirements';
import { searchedPlaces, selectedCities } from './destination-selection';
import { ageField, childAges } from './travel-party';
import type { DesignLayer, DesignVariables } from './types';
import { validateResult } from '../recommendations/search-result';

const endpoint = '/api/platform/api/v1/trips/search';
const continents: Record<string, string> = {
  Africa: 'AF',
  Asia: 'AS',
  Europe: 'EU',
  Oceania: 'OC',
  Antarctica: 'AN',
  'North America': 'NA',
  'South America': 'SA',
};
type Filters = TripFields;
type Options = {
  filters: Filters;
  countries: { code: string; name: string; continent?: string }[];
};

export function searchRequest(
  screen: DesignLayer,
  vars: DesignVariables,
  options: Options,
  accountFields?: TripFields,
) {
  const brief = findBrief(screen);
  if (!brief) throw new Error('Trip selections are unavailable.');
  const selections: Filters = {};
  const fields = new Map<string, string[]>();
  const countries = new Set<string>();
  const regions = new Set<string>();
  for (const [title, sections] of selectedGroups(brief, vars, accountFields)) {
    const key =
      title === 'Activities' ? 'ACTIVITY_TIMES' : title.toUpperCase().replace(/[^A-Z]+/g, '_');
    for (const [field, group] of sections) {
      if (title === 'Destinations') {
        if (group.continent && continents[field]) regions.add(continents[field]);
        for (const { code: mapCode, label } of group.choices) {
          const code = mapCode ?? options.countries.find((c) => c.name === label)?.code;
          if (!code) throw new Error('Unknown destination: ' + label);
          countries.add(code);
        }
        continue;
      }
      for (const choice of group.choices) {
        const label = choice.label.trim();
        const time =
          key === 'ACTIVITY_TIMES' &&
          ['Earliest start', 'Latest start'].includes(field) &&
          /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(label);
        if (time || options.filters[key]?.[field]?.includes(label)) {
          ((selections[key] ??= {})[field] ??= []).push(label);
        } else {
          const name = field || title;
          fields.set(name, [...(fields.get(name) ?? []), label]);
        }
      }
    }
  }
  function take(name: string) {
    const value = fields.get(name)?.[0];
    fields.delete(name);
    return value;
  }
  function count(name: string) {
    const raw = take(name);
    if (!raw) return undefined;
    const value = raw
      .replace(/[$,]/g, '')
      .trim()
      .replace(/ (adults?|children|child|infants?|rooms?|days?|nights?)$/i, '');
    if (!/^\d+$/.test(value)) {
      fields.set(name, [raw]);
      return undefined;
    }
    return Number(value);
  }
  const origin = take('Leaving from');
  const airport = fields.get('Departure airports');
  const iata = airport?.length === 1 && airport[0].match(/^([A-Z]{3})\b/)?.[1];
  if (iata) fields.delete('Departure airports');
  if (!iata && !origin) throw new Error('Enter a city or airport under Leaving from.');
  const destination = take('Going to');
  const searchedDestinations = searchedPlaces(vars);
  for (const item of searchedDestinations) countries.add(item.code);
  const country = options.countries.find(
    (c) => c.name.toLowerCase() === destination?.toLowerCase(),
  );
  if (country) countries.add(country.code);
  if (
    options.countries.length &&
    [...countries].some((code) => !options.countries.some((c) => c.code === code))
  )
    throw new Error('Check Origin & destination. Select a country available in the trip planner.');
  // The design groups some territories differently from the planner's GeoNames catalog.
  // Explicit country selections take precedence over the currently open continent.
  if (countries.size) {
    regions.clear();
    for (const code of countries) {
      const continent = options.countries.find((entry) => entry.code === code)?.continent;
      if (!continent) {
        regions.clear();
        break;
      }
      regions.add(continent);
    }
  }
  if (vars.departureISO) fields.delete('Departure date');
  if (vars.returnISO) fields.delete('Return date');
  const length = fields.get('Trip length')?.[0];
  const days =
    length && /^\d+ (days?|nights?)$/i.test(length)
      ? Number.parseInt(take('Trip length')!, 10) + (/night/i.test(length) ? 1 : 0)
      : undefined;
  const nights =
    vars['61:289'] && vars['61:293']
      ? (Date.parse(String(vars.returnISO)) - Date.parse(String(vars.departureISO))) / 86400000
      : days === undefined
        ? undefined
        : days - 1;
  if (nights !== undefined) {
    for (const name of ['Minimum nights', 'Maximum nights']) {
      const raw = fields.get(name)?.[0];
      const bound = count(name);
      if (
        raw &&
        bound !== undefined &&
        (name === 'Minimum nights' ? nights < bound : nights > bound)
      )
        throw new Error('Trip duration conflicts with ' + name.toLowerCase() + '.');
    }
  }
  const ages = childAges(fields.get(ageField) ?? []);
  const children = count('Children') ?? 0;
  const suppliedAges = ages?.length ? ages : undefined;
  if (suppliedAges) fields.delete(ageField);
  const scoped =
    !searchedDestinations.length &&
    countries.size === 1 &&
    countries.has(String(vars.destinationCountry));
  const cities = scoped ? selectedCities(vars).map((item) => item.name) : [];
  const city = searchedDestinations.length
    ? undefined
    : (take('Region, city or neighborhood') ?? (country ? undefined : destination));
  const builder = {
    destination_choices: searchedDestinations.length
      ? searchedDestinations.map(({ code, region, city }) => ({ code, region, city }))
      : undefined,
    departure_from: iata || origin,
    regions: scoped && vars.destinationRegion ? [String(vars.destinationRegion)] : undefined,
    city: cities.length > 1 ? undefined : (cities[0] ?? city),
    cities: cities.length > 1 ? cities : undefined,
    continents: [...regions],
    countries: [...countries],
    selections,
    days,
    start_date: vars['61:289'] ? vars.departureISO : undefined,
    end_date: vars['61:293'] ? vars.returnISO : undefined,
    party: take('Party type'),
    adults: count('Adults'),
    rooms: count('Rooms'),
    children: children + (count('Infants') ?? 0),
    total_budget_usd: count('Maximum budget'),
    include_alternatives: true,
    exact_matches_only: true,
    additional_preferences: Object.fromEntries(fields),
  };
  return {
    builder,
    constraints: suppliedAges ? { child_ages: suppliedAges } : undefined,
    limit: 10,
  };
}

async function read(response: Response) {
  if (response.status === 504) throw new Error('Trip search timed out. Please try again.');
  if (response.status === 401) throw new Error('Please sign in again to search.');
  if (response.status === 422) {
    const problem = await response.json().catch(() => null);
    throw new Error(problem?.error || 'Check your departure, dates, party and budget selections.');
  }
  if (!response.ok) throw new Error('Trip search is unavailable. Please try again.');
  return response.json();
}

export async function submitTrip(
  screen: DesignLayer,
  vars: DesignVariables,
  signal: AbortSignal,
  accountFields?: TripFields,
) {
  const reason = searchBlockReason(screen, vars, accountFields);
  if (reason) throw new Error(reason);
  signal = AbortSignal.any([signal, AbortSignal.timeout(75000)]);
  const options = await read(await fetch(endpoint + '/options', { signal }));
  const request = searchRequest(screen, vars, options, accountFields);
  const missing = missingTripBasics(request.builder);
  if (missing.length) throw new Error('Still needed: ' + missing.join(', ') + '.');
  const body = JSON.stringify(request);
  const result = await read(
    await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      signal,
    }),
  );
  return validateResult(result);
}
