import { afterEach, expect, it } from 'vitest';
import { restorePlanner } from './planner-storage';
import { readTrips, savedPrefix } from './saved-trips';
import { inspiration, plannerAmount } from './planner';

afterEach(() => localStorage.clear());

it('keeps valid preferences and transactions when one stored field is damaged', () => {
  const expense = { name: 'Taxi', category: 'Transport', date: '2027-02-09', amount: 3500 };
  const restored = restorePlanner(
    JSON.stringify({
      preferences: { pace: 'Slow', interests: [] },
      friends: null,
      budget: 'invalid',
      expenses: [null, expense, { amount: 5 }],
      hidden: true,
    }),
  );
  expect(restored).toMatchObject({
    friends: [],
    preferences: { pace: 'Slow' },
    budget: 0,
    expenses: [expense],
  });
  expect(plannerAmount(restored.hidden)(expense.amount)).toBe('••••');
  expect(plannerAmount(false)(expense.amount)).toBe('$35.00');
});

it('ignores corrupt days without losing other saved trips', () => {
  const prefix = savedPrefix('traveler');
  localStorage.setItem(prefix + 'good', JSON.stringify(inspiration));
  localStorage.setItem(
    prefix + 'bad',
    JSON.stringify({ ...inspiration, days: [{ date: '', stops: [null] }] }),
  );
  localStorage.setItem(prefix + 'broken', '{');
  expect(readTrips('traveler')).toEqual([inspiration]);
});
