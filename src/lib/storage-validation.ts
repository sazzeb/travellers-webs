import type { Expense, TravelerProfile, Trip, WorkspaceEntry } from '@/types/travel';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function isTrip(value: unknown): value is Trip {
  return (
    isRecord(value) &&
    ['id', 'title', 'destination', 'startDate', 'endDate', 'notes'].every(
      (key) => typeof value[key] === 'string',
    ) &&
    isStringArray(value.items) &&
    isStringArray(value.completedStops) &&
    typeof value.travelers === 'number' &&
    Number.isInteger(value.travelers) &&
    value.travelers > 0 &&
    value.travelers <= 20
  );
}

export function isExpense(value: unknown): value is Expense {
  return (
    isRecord(value) &&
    ['id', 'title', 'category'].every((key) => typeof value[key] === 'string') &&
    typeof value.amount === 'number' &&
    Number.isFinite(value.amount) &&
    value.amount > 0 &&
    typeof value.paid === 'boolean'
  );
}

export function isWorkspaceEntry(value: unknown): value is WorkspaceEntry {
  return (
    isRecord(value) &&
    ['id', 'section', 'title', 'detail'].every((key) => typeof value[key] === 'string') &&
    typeof value.completed === 'boolean'
  );
}

export function isProfile(value: unknown): value is TravelerProfile {
  return (
    isRecord(value) &&
    ['name', 'email', 'pace'].every((key) => typeof value[key] === 'string') &&
    typeof value.notifications === 'boolean'
  );
}
