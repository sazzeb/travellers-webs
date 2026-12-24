import type { DesignVariables } from './types';

export const ageField = 'Children’s ages at time of travel';
const familyFields = new Set(['Children', 'Infants', ageField]);
const soloDisabled = new Set(['Adults', 'Rooms', 'Rooms & beds']);

// Presets use "6 years"; account users can also type "3, 6" for siblings.
export function childAges(values: string[]) {
  const ages = values
    .flatMap((value) => value.split(','))
    .map((value) => {
      const match = /^(\d{1,2})(?:\s*years?)?$/i.exec(value.trim());
      return match ? Number(match[1]) : NaN;
    });
  return ages.every((age) => Number.isInteger(age) && age <= 17) ? ages : null;
}

export function partyFieldDisabled(field: string, variables: DesignVariables) {
  if (field === 'Party type') return false;
  const party = variables['61:332'] ? variables['61:331'] : undefined;
  if (familyFields.has(field)) return party !== 'Family';
  return party === 'Solo' && soloDisabled.has(field);
}
