import { isRecord, isStringArray } from '@/lib/storage-validation';
import type { TripFields } from '../design/trip-filter-selection';
import { disabledForParty, familyFields, partyIssue } from '../design/travel-party';
import { preferenceSteps } from './trip-steps';

export type PreferenceSection = keyof typeof preferenceSteps;
type Group = TripFields[string];

export function preferenceIssue(name: string, group: Group) {
  if (name === 'Travel party') return partyIssue((field) => group[field] ?? []);
  if (name === 'Activities') {
    const start = group['Earliest start']?.[0];
    const end = group['Latest start']?.[0];
    if ([start, end].some((time) => time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)))
      return 'Choose a valid start time.';
    if (start && end && start > end) return 'Latest start cannot be before earliest start.';
  }
  return '';
}

export function changeGroup(group: Group, label: string, items: string[]) {
  const next = { ...group };
  if (items.length) next[label] = items;
  else delete next[label];
  if (label === 'Party type') {
    if (items[0] !== 'Family') for (const key of familyFields) delete next[key];
    if (items[0] === 'Solo') {
      next.Adults = ['1'];
      next.Rooms = ['1'];
      delete next['Rooms & beds'];
    } else if (group[label]?.[0] === 'Solo') {
      delete next.Adults;
      delete next.Rooms;
    }
  }
  return next;
}

export const choiceKey = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase();

// Only import known fields from the requested section. Explicit single-choice
// answers in a trip take priority over saved defaults.
export function applyPreferences(
  draft: TripFields,
  saved: unknown,
  section: PreferenceSection,
): TripFields {
  if (!isRecord(saved)) return draft;
  let result = draft;
  for (const { name, fields } of preferenceSteps[section]) {
    const group = saved[name];
    if (!isRecord(group)) continue;
    if (name === 'Travel party') {
      const party = draft[name]?.['Party type']?.[0];
      const preset = group['Party type'];
      if (party && isStringArray(preset) && preset[0] !== party) continue;
      if (
        !party &&
        isStringArray(preset) &&
        preset[0] === 'Solo' &&
        (draft[name]?.['Rooms & beds']?.length ||
          ['Adults', 'Rooms'].some((field) => Number(draft[name]?.[field]?.[0]) > 1))
      )
        continue;
    }
    for (const { label, kind } of fields) {
      const choices = group[label];
      if (!isStringArray(choices)) continue;
      if (name === 'Travel party' && disabledForParty(label, result[name]?.['Party type']?.[0]))
        continue;
      const selected = draft[name]?.[label] ?? [];
      if (kind !== 'multi' && selected.length) continue;
      const seen = new Set(selected.map(choiceKey));
      const next = [...selected];
      for (const choice of choices) {
        const key = choiceKey(choice);
        if (!key || seen.has(key)) continue;
        next.push(choice.trim());
        seen.add(key);
        if (kind !== 'multi') break;
      }
      if (next.length === selected.length) continue;
      const updated = changeGroup(result[name] ?? {}, label, next);
      if (preferenceIssue(name, updated)) continue;
      if (result === draft) result = { ...draft };
      result[name] = updated;
    }
  }
  return result;
}
