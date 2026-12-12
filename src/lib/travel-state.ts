import type { TravelState, Trip } from '@/types/travel';
import {
  isRecord,
  isStringArray,
  isTrip,
  isExpense,
  isWorkspaceEntry,
  isProfile,
} from './storage-validation';

export const STORAGE_KEY = 'travelwise.workspace.v1';
export const initialState: TravelState = {
  version: 1,
  theme: 'light',
  profile: null,
  savedIds: [],
  trips: [],
  expenses: [],
  entries: [],
  brief: {},
};

export function toggleId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id];
}

export function addTripItem(trip: Trip, itemId: string): Trip {
  return { ...trip, items: [...new Set([...trip.items, itemId])] };
}

export function tripNights(start: string, end: string): number {
  const difference = Date.parse(end) - Date.parse(start);
  return Number.isFinite(difference) ? Math.max(0, Math.round(difference / 86_400_000)) : 0;
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function restoreState(raw: string | null): TravelState {
  if (!raw) return initialState;
  try {
    const value: unknown = JSON.parse(raw);
    if (
      !isRecord(value) ||
      value.version !== 1 ||
      !Array.isArray(value.trips) ||
      !Array.isArray(value.savedIds) ||
      !Array.isArray(value.expenses) ||
      !Array.isArray(value.entries)
    )
      return initialState;
    return {
      version: 1,
      theme: value.theme === 'dark' ? 'dark' : 'light',
      profile: isProfile(value.profile) ? value.profile : null,
      trips: value.trips.filter(isTrip),
      savedIds: isStringArray(value.savedIds) ? [...new Set(value.savedIds)] : [],
      expenses: value.expenses.filter(isExpense),
      entries: value.entries.filter(isWorkspaceEntry),
      brief: isRecord(value.brief)
        ? Object.fromEntries(
            Object.entries(value.brief).filter(
              (entry): entry is [string, string] => typeof entry[1] === 'string',
            ),
          )
        : {},
    };
  } catch {
    return initialState;
  }
}

export function createTrip(
  input: Omit<Trip, 'id' | 'items' | 'completedStops' | 'notes'>,
  id: string,
): Trip {
  if (!input.title.trim() || !input.destination.trim())
    throw new Error('Enter a trip name and destination.');
  if (input.startDate && input.endDate && input.endDate < input.startDate)
    throw new Error('The return date must be on or after departure.');
  if (!Number.isInteger(input.travelers) || input.travelers < 1 || input.travelers > 20)
    throw new Error('Choose between 1 and 20 travelers.');
  return {
    ...input,
    title: input.title.trim(),
    destination: input.destination.trim(),
    id,
    items: [],
    completedStops: [],
    notes: '',
  };
}
