import { flagEmoji } from '@/components/ui/country-flag';
import { searchedPlaces, selectedCities } from './destination-selection';
import { evaluateExpression } from './expressions';
import { partyIssue, partyFieldDisabled } from './travel-party';
import { missingTripBasics, selected } from './trip-requirements';
import type { DesignLayer, DesignVariables } from './types';

export type FilterChoice = {
  row?: DesignLayer;
  label: string;
  flag?: string;
  code?: string;
  placeIndex?: number;
};

export type TripFields = Record<string, Record<string, string[]>>;

type SelectedGroup = { continent?: FilterChoice; choices: FilterChoice[] };

export function selectedGroups(
  layer: DesignLayer,
  variables: DesignVariables,
  fields?: TripFields,
) {
  const groups = new Map<string, Map<string, SelectedGroup>>();
  for (const row of layer.children ?? []) {
    const visible = row.bindings?.find((binding) => binding.field === 'VISIBLE');
    if (visible && !evaluateExpression(visible.value, variables)) continue;
    const value = row.children?.find(
      (child) => child.type === 'TEXT' && child.name !== row.name && child.text !== '×',
    );
    if (!value) continue;
    const bound = value.bindings?.find((binding) => binding.field === 'TEXT_DATA');
    const label = bound ? String(evaluateExpression(bound.value, variables)) : value.text;
    if (!label) continue;
    const country = row.name.trim().match(/^(.+?)\s*›\s*Country$/);
    const isContinent = row.name === 'Continent';
    const [category, field = ''] = row.name.split(' · ');
    if (category === 'Travel party' && partyFieldDisabled(field, variables)) continue;
    const title = country || isContinent ? 'Destinations' : category;
    const subtitle = country ? country[1].trim() : isContinent ? label : field;
    const sections = groups.get(title) ?? new Map<string, SelectedGroup>();
    groups.set(title, sections);
    const group = sections.get(subtitle) ?? { choices: [] };
    sections.set(subtitle, group);
    const code = row.children
      ?.find((child) => child.name.startsWith('country-map-'))
      ?.name.slice(-2);
    const flag = code && flagEmoji(code);
    const choice = { row, label, flag, code: code?.toUpperCase() };
    if (isContinent) group.continent = choice;
    else group.choices.push(choice);
  }

  // Native account filters share the same grouped brief and API mapping as the public forms.
  for (const [category, entries] of Object.entries(fields ?? {})) {
    const sections = new Map<string, SelectedGroup>();
    for (const [field, values] of Object.entries(entries)) {
      if (values.length) sections.set(field, { choices: values.map((label) => ({ label })) });
    }
    if (sections.size) groups.set(category, sections);
    else groups.delete(category);
  }
  const places = searchedPlaces(variables);
  if (places.length) {
    // Preserve previous browse selections for when the last searched place is removed.
    groups.delete('Destinations');
    const section = groups.get('Origin & destination') ?? new Map<string, SelectedGroup>();
    section.delete('Region, city or neighborhood');
    section.set('Going to', {
      choices: places.map(({ label }, placeIndex) => ({ label, placeIndex })),
    });
    groups.set('Origin & destination', section);
  }
  return groups;
}

export function singleCountry(groups: ReturnType<typeof selectedGroups>) {
  const countries = new Map<string, string>();
  for (const group of groups.get('Destinations')?.values() ?? []) {
    for (const { code, label } of group.choices) {
      if (!code) return;
      countries.set(code, label);
    }
  }
  if (countries.size !== 1) return;
  const [code, name] = Array.from(countries)[0];
  return { code, name };
}

export function findBrief(layer: DesignLayer): DesignLayer | undefined {
  if (layer.name === 'Selected choices · automatic vertical layout') return layer;
  for (const child of layer.children ?? []) {
    const found = findBrief(child);
    if (found) return found;
  }
}

const interestLabels = new Set([
  'Shopping',
  'Culture & history',
  'Activities & recreation',
  'Food & drink',
  'Events & nightlife',
  'Nature & outdoors',
  'Wellness & relaxation',
  'Accessibility',
  'Practical needs',
  'Trip style',
  'Must-haves & exclusions',
  'Search rules',
]);

export function locationStep(
  groups: ReturnType<typeof selectedGroups>,
  variables: DesignVariables,
) {
  const origin = (field: string) => groups.get('Origin & destination')?.get(field)?.choices ?? [];
  const airports = origin('Departure airports');
  const airport = airports.length === 1 && airports[0].label.match(/^([A-Z]{3})\b/)?.[1];
  const departure_from = airport || origin('Leaving from')[0]?.label;
  const city = origin('Region, city or neighborhood')[0]?.label || origin('Going to')[0]?.label;
  const uniqueCountries = Array.from(groups.get('Destinations')?.values() ?? []).flatMap((group) =>
    group.choices.map((choice) => choice.code),
  );
  const country = singleCountry(groups);
  const needsCity =
    country &&
    !selected(city) &&
    (country.code !== variables.destinationCountry ||
      !selectedCities(variables).some((item) => selected(item.name)));
  let issue = '';
  let picker: typeof country;
  if (!selected(departure_from)) issue = 'Enter an origin under Leaving from.';
  else if (departure_from.trim().length > 100)
    issue = 'Leaving from must be a city or airport code of 100 characters or fewer.';
  else if (!selected(city) && !uniqueCountries.some(selected))
    issue = 'Select a destination country or enter a city or state under Going to.';
  else if (needsCity) {
    issue = 'Choose a destination region where available and at least one city.';
    picker = country;
  }
  return { departure_from, city, countries: uniqueCountries, issue, picker };
}

export function searchBlockReason(
  screen: DesignLayer,
  variables: DesignVariables,
  fields?: TripFields,
) {
  const brief = findBrief(screen);
  if (!brief) return 'Trip selections are unavailable.';
  const groups = selectedGroups(brief, variables, fields);
  const choices = (category: string, field: string) =>
    groups
      .get(category)
      ?.get(field)
      ?.choices.map((choice) => choice.label) ?? [];
  const locations = locationStep(groups, variables);
  if (locations.issue) return locations.issue;
  if (variables['61:382']) {
    const budget = Number(variables['61:381']);
    if (!Number.isSafeInteger(budget) || budget < 1 || budget > 100_000_000)
      return 'Set a total trip budget between $1 and $100,000,000 or clear the budget.';
  }
  const earliest = choices('Activities', 'Earliest start')[0];
  const latest = choices('Activities', 'Latest start')[0];
  if (earliest && latest && earliest > latest)
    return 'In Activities, set Latest start at or after Earliest start.';
  if (groups.has('Travel party')) {
    const issue = partyIssue((key) => choices('Travel party', key));
    if (issue) return issue;
  }
  const missing = missingTripBasics({
    ...locations,
    start_date: variables['61:289'] && variables.departureISO,
    end_date: variables['61:293'] && variables.returnISO,
    party: choices('Travel party', 'Party type')[0],
    selections: { ACCOMMODATION: { 'Stay type': choices('Accommodation', 'Stay type') } },
  });
  let count = 0;
  for (const [category, sections] of groups) {
    if (!interestLabels.has(category)) continue;
    for (const group of sections.values()) count += group.choices.length;
  }
  if (count < 2) missing.push(count ? '1 more interest' : '2 interests');
  return missing.length ? 'Still needed: ' + missing.join(', ') + '.' : '';
}
