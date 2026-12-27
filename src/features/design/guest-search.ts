import {
  findBrief,
  searchBlockReason,
  selectedGroups,
  type TripFields,
} from './trip-filter-selection';
import type { DesignLayer, DesignVariables } from './types';
import steps from '../account/trip-filters.json';

const pendingKey = 'travelwise:pending-search';
export const filterKey = 'travelwise:trip-filters';
export const firstForm = '61:58378';
const lifetime = 30 * 60_000;
const extraKeys = new Set([
  '7:206',
  'originInitialized',
  'departureISO',
  'returnISO',
  'destinationCountry',
  'destinationRegion',
  'destinationRegionSymbol',
  'destinationCities',
  'destinationSearches',
]);

// The account builder uses the original destination, dates and budget bindings.
// Its remaining controls use the labels from the same trip brief.
export function stageGuestSearch(screen: DesignLayer, variables: DesignVariables) {
  const issue = searchBlockReason(screen, variables);
  if (issue) throw new Error(issue);
  const groups = selectedGroups(findBrief(screen)!, variables);
  const fields: TripFields = {};
  for (const step of steps) {
    if (!step.fields.length) continue;
    const entries = groups.get(step.name);
    if (entries)
      fields[step.name] = Object.fromEntries(
        Array.from(entries, ([field, group]) => [
          field,
          group.choices.map((choice) => choice.label),
        ]),
      );
  }
  const filters = Object.fromEntries(
    Object.entries(variables).filter(([key]) => /^61:\d+$/.test(key) || extraKeys.has(key)),
  );
  try {
    sessionStorage.setItem(
      pendingKey,
      JSON.stringify({
        created: Date.now(),
        variables: filters,
        fields,
      }),
    );
  } catch {
    throw new Error('Allow tab storage to keep your filters while you sign in.');
  }
}

// Only called on the server-verified account landing page. Never authorize a
// request from storage; the server checks the session again at submission.
export function claimGuestSearch(scope: string) {
  if (!scope) return false;
  try {
    const raw = sessionStorage.getItem(pendingKey);
    if (!raw) return false;
    sessionStorage.removeItem(pendingKey);
    const { created, variables, fields } = JSON.parse(raw);
    const age = Date.now() - created;
    if (!Number.isFinite(age) || age < 0 || age >= lifetime || !variables || !fields) return false;
    sessionStorage.setItem(
      filterKey,
      JSON.stringify({
        scope,
        screen: firstForm,
        step: steps.length,
        variables,
        fields,
        resume: true,
      }),
    );
    return true;
  } catch {
    return false;
  }
}
