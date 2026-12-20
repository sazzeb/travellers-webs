import type { DesignAction, DesignVariables } from './types';

export type SelectedCity = { name: string; symbol?: string };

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
