import { isRecord, isStringArray } from '@/lib/storage-validation';
import { empty, type Planner } from './planner';
import { applyPreferences } from './preference-fields';

export const plannerKey = (user: string) => 'travelwise:planner:' + user;

function isBill(value: unknown): value is Planner['bills'][number] {
  return (
    isRecord(value) &&
    typeof value.name === 'string' &&
    typeof value.date === 'string' &&
    Number.isFinite(value.amount)
  );
}

// Keep valid fields from older snapshots and ignore damaged entries independently.
export function restorePlanner(raw: string | null): Planner {
  const value: unknown = JSON.parse(raw || '{}');
  if (!isRecord(value)) return empty;
  const data = { ...empty };
  for (const key of Object.keys(empty) as (keyof Planner)[]) {
    const field = value[key];
    const expected = typeof empty[key];
    if (
      expected !== 'object' &&
      typeof field === expected &&
      (expected !== 'number' || Number.isFinite(field))
    ) {
      Object.assign(data, { [key]: field });
    }
  }
  if (Array.isArray(value.friends)) {
    data.friends = value.friends.flatMap((entry: unknown) => {
      // Earlier versions stored names only.
      if (typeof entry === 'string') return [{ name: entry, email: '' }];
      if (!isRecord(entry) || typeof entry.name !== 'string') return [];
      return [{ name: entry.name, email: typeof entry.email === 'string' ? entry.email : '' }];
    });
  }
  if (isStringArray(value.notes)) data.notes = value.notes;
  data.interests = applyPreferences({}, value.interests, 'interests');
  data.tripBasics = applyPreferences({}, value.tripBasics, 'tripBasics');
  if (isRecord(value.preferences))
    data.preferences = Object.fromEntries(
      Object.entries(value.preferences).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string',
      ),
    );
  if (Array.isArray(value.bills)) data.bills = value.bills.filter(isBill);
  if (Array.isArray(value.expenses))
    data.expenses = value.expenses.filter(
      (entry) => isBill(entry) && 'category' in entry && typeof entry.category === 'string',
    );
  return data;
}
