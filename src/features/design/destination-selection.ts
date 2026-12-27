import type { DesignAction, DesignVariables } from './types';

export type SelectedCity = { name: string; symbol?: string };

export type SearchedPlace = { code: string; city: string; region: string; label: string };

export function searchedPlaces(vars: DesignVariables): SearchedPlace[] {
  if (typeof vars.destinationSearches !== 'string') return [];
  try {
    const items = JSON.parse(vars.destinationSearches);
    if (!Array.isArray(items)) return [];
    return items.flatMap((item) => {
      if (
        !item ||
        !/^[A-Z]{2}$/.test(item.code) ||
        typeof item.city !== 'string' ||
        typeof item.region !== 'string' ||
        !(item.city || item.region)
      )
        return [];
      // Earlier drafts stored the display region and country separately.
      const label =
        item.label ||
        [item.city, item.region].filter(Boolean).join(', ') +
          ' (' +
          (item.country || item.code) +
          ')';
      return typeof label === 'string' ? [{ ...item, label }] : [];
    });
  } catch {
    return [];
  }
}

export function placeActions(places: SearchedPlace[]): DesignAction[] {
  const label = places.map((place) => place.label).join(' · ');
  const changes = {
    destinationSearches: JSON.stringify(places),
    '61:10': label || 'Search a city, region or country',
    '7:205': label,
    '61:11': !!places.length,
    '61:12': false,
    '61:13': false,
    '61:14': false,
    '61:15': !!places.length,
  };
  return Object.entries(changes).map(([variable, value]) => ({
    kind: 'SET_VARIABLE',
    variable,
    value,
  }));
}

export function selectedCities(vars: DesignVariables): SelectedCity[] {
  // Older saved briefs used one city and a separate image path.
  if (typeof vars.destinationCities !== 'string') {
    return vars.destinationCity
      ? [{ name: String(vars.destinationCity), symbol: String(vars.destinationCitySymbol || '') }]
      : [];
  }
  const cities = JSON.parse(vars.destinationCities);
  return Array.isArray(cities) ? cities : [];
}

export function destinationActions(
  country: string,
  region = '',
  cities: SelectedCity[] = [],
  regionSymbol = '',
): DesignAction[] {
  // Design variables are scalar. Store names and image paths together so
  // removing a city cannot shift its image to a different one.
  return [
    { kind: 'SET_VARIABLE', variable: 'destinationCountry', value: country },
    { kind: 'SET_VARIABLE', variable: 'destinationRegion', value: region },
    { kind: 'SET_VARIABLE', variable: 'destinationRegionSymbol', value: region && regionSymbol },
    { kind: 'SET_VARIABLE', variable: 'destinationCities', value: JSON.stringify(cities) },
  ];
}
