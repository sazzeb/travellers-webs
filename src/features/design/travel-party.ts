import type { DesignVariables } from './types';

const familyFields = new Set(['Children', 'Infants', 'Children’s ages at time of travel']);
const soloDisabled = new Set(['Adults', 'Rooms', 'Rooms & beds']);

export function partyFieldDisabled(field: string, variables: DesignVariables) {
  if (field === 'Party type') return false;
  const party = variables['61:332'] ? variables['61:331'] : undefined;
  if (familyFields.has(field)) return party !== 'Family';
  return party === 'Solo' && soloDisabled.has(field);
}
