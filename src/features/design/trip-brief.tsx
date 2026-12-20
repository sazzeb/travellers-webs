import { DestinationIcon } from './destination-icon';
import { destinationActions, selectedCities } from './destination-selection';
import { evaluateExpression } from './expressions';
import { partyFieldDisabled } from './travel-party';
import { missingTripBasics } from './trip-requirements';
import type { DesignAction, DesignLayer, DesignVariables } from './types';

type Choice = { row: DesignLayer; label: string; flag?: string; code?: string };
type Subgroup = { continent?: Choice; choices: Choice[] };

export function selectedGroups(layer: DesignLayer, variables: DesignVariables) {
  const groups = new Map<string, Map<string, Subgroup>>();
  for (const row of layer.children ?? []) {
    const visible = row.bindings?.find(binding => binding.field === 'VISIBLE');
    if (visible && !evaluateExpression(visible.value, variables)) continue;
    const value = row.children?.find(child => child.type === 'TEXT' && child.name !== row.name && child.text !== '×');
    if (!value) continue;
    const bound = value.bindings?.find(binding => binding.field === 'TEXT_DATA');
    const label = bound ? String(evaluateExpression(bound.value, variables)) : value.text;
    if (!label) continue;
    const country = row.name.trim().match(/^(.+?)\s*›\s*Country$/);
    const isContinent = row.name === 'Continent';
    const [category, field = ''] = row.name.split(' · ');
    if (category === 'Travel party' && partyFieldDisabled(field, variables)) continue;
    const title = country || isContinent ? 'Destinations' : category;
    const subtitle = country ? country[1].trim() : isContinent ? label : field;
    const sections = groups.get(title) ?? new Map<string, Subgroup>();
    groups.set(title, sections);
    const group = sections.get(subtitle) ?? { choices: [] };
    sections.set(subtitle, group);
    const code = row.children?.find(child => child.name.startsWith('country-map-'))?.name.slice(-2);
    const flag = code && Array.from(code, letter => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65)).join('');
    const choice = { row, label, flag, code: code?.toUpperCase() };
    if (isContinent) group.continent = choice;
    else group.choices.push(choice);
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

export function TripBrief({ layer, variables, onAction }: {
  layer: DesignLayer; variables: DesignVariables; onAction: (actions: DesignAction[]) => void;
}) {
  const groups = selectedGroups(layer, variables);
  const country = singleCountry(groups);
  const region = String(variables.destinationRegion || '');
  const cities = selectedCities(variables);
  const regionSymbol = String(variables.destinationRegionSymbol || '');
  function remove({row, label}: Choice) {
    const actions = row.children?.find(child => child.name.startsWith('Remove '))?.interactions?.find(action => action.event === 'ON_CLICK')?.actions;
    return actions && <button type="button" aria-label={'Remove ' + label} onClick={() => onAction(actions)}>×</button>;
  }

  return <div className="grouped-trip-brief">
    {Array.from(groups, ([title, sections]) =>
      Array.from(sections, ([subtitle, group]) => group.choices.length > 0 && <section key={title + ':' + subtitle}>
        {subtitle && <div className="brief-line brief-subtitle"><h4>{subtitle}</h4>{group.continent && remove(group.continent)}</div>}
        {group.choices.length > 0 && <ul>{group.choices.map(choice => <li key={choice.row.key} className="brief-line">
          <span>{choice.flag && <span aria-hidden="true">{choice.flag} </span>}{choice.label}</span>{remove(choice)}
        </li>)}</ul>}
        {country && country.code === variables.destinationCountry && group.choices.some(c => c.code === country.code) &&
          <>
            {region && <div>
              <div className="brief-line brief-subtitle"><h4>State or region</h4></div>
              <ul><li className="brief-line">
                {regionSymbol && <DestinationIcon key={regionSymbol} symbol={regionSymbol} credit={region} />}
                <span>{region}</span>
                <button type="button" aria-label={'Remove ' + region}
                  onClick={() => onAction(destinationActions(country.code))}>×</button>
              </li></ul>
            </div>}
            {cities.length > 0 && <div>
              <div className="brief-line brief-subtitle"><h4>{cities.length === 1 ? 'City' : 'Cities'}</h4></div>
              <ul>{cities.map(({name, symbol}) => <li className="brief-line" key={name}>
                {symbol && <DestinationIcon key={symbol} symbol={symbol} credit={name} />}
                <span>{name}</span>
                <button type="button" aria-label={'Remove ' + name}
                  onClick={() => onAction(destinationActions(country.code, region,
                    cities.filter(city => city.name !== name), regionSymbol))}>×</button>
              </li>)}</ul>
            </div>}
          </>}
      </section>))}
  </div>;
}
export function findBrief(layer: DesignLayer): DesignLayer | undefined {
  if (layer.name === 'Selected choices · automatic vertical layout') return layer;
  for (const child of layer.children ?? []) {
    const found = findBrief(child);
    if (found) return found;
  }
}

const interests = new Set(['Shopping', 'Culture & history', 'Activities & recreation',
  'Food & drink', 'Events & nightlife', 'Nature & outdoors', 'Wellness & relaxation',
  'Accessibility', 'Practical needs', 'Trip style', 'Must-haves & exclusions', 'Search rules']);

export function searchBlockReason(screen: DesignLayer, variables: DesignVariables) {
  const brief = findBrief(screen);
  if (!brief) return 'Trip selections are unavailable.';
  const groups = selectedGroups(brief, variables);
  const choices = (category: string, field: string) =>
    groups.get(category)?.get(field)?.choices.map(choice => choice.label) ?? [];
  const origin = (field: string) => choices('Origin & destination', field);
  const airports = origin('Departure airports');
  const airport = airports.length === 1 && airports[0].match(/^([A-Z]{3})\b/)?.[1];
  const missing = missingTripBasics({
    departure_from: airport || origin('Leaving from')[0],
    countries: Array.from(groups.get('Destinations')?.values() ?? [])
      .flatMap(group => group.choices.map(choice => choice.code)),
    city: origin('Region, city or neighborhood')[0] || origin('Going to')[0],
    start_date: variables['61:289'] && variables.departureISO,
    end_date: variables['61:293'] && variables.returnISO,
    party: choices('Travel party', 'Party type')[0],
    selections: { ACCOMMODATION: { 'Stay type': choices('Accommodation', 'Stay type') } },
  });
  let count = 0;
  for (const [category, sections] of groups) {
    if (!interests.has(category)) continue;
    for (const group of sections.values()) count += group.choices.length;
  }
  if (count < 2) missing.push(count ? '1 more interest' : '2 interests');
  return missing.length ? 'Still needed: ' + missing.join(', ') + '.' : '';
}
