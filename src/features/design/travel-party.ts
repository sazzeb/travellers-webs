import type { DesignVariables } from './types';

export const ageField = 'Children’s ages at time of travel';
export const countFields = ['Adults', 'Rooms', 'Children', 'Infants'];
export const familyFields = new Set(['Children', 'Infants', ageField]);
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
  const party = variables['61:332'] ? variables['61:331'] : undefined;
  return disabledForParty(field, party);
}

export function disabledForParty(field: string, party: unknown) {
  if (familyFields.has(field)) return party !== 'Family';
  return party === 'Solo' && soloDisabled.has(field);
}

export function partyIssue(choices: (field: string) => string[]) {
  const counts = countFields.map((key, i) => choices(key)[0] ?? (i < 2 ? '1' : '0'));
  if (counts.some((val, i) => !/^\d+$/.test(val) || +val < (i < 2 ? 1 : 0) || +val > 100))
    return 'Check Travel party: choose 1–100 adults and rooms, and whole numbers for children and infants.';
  if (+counts[0] + +counts[2] + +counts[3] > 100)
    return 'Travel party cannot exceed 100 travelers, including children and infants.';
  const ages = childAges(choices(ageField));
  if (!ages || ages.length > +counts[2])
    return 'In Travel party, check the child count and enter ages from 0 to 17, separated by commas.';
  return '';
}
