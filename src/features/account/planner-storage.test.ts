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

it('restores only valid interest groups and keeps repeated labels separate by category', () => {
  const { interests } = restorePlanner(
    JSON.stringify({
      interests: {
        'Origin & destination': { 'Going to': ['Paris'] },
        Shopping: {
          'Store or market': ['Farmers markets', '  farmers MARKETS ', 'Books | music', ''],
          'Purchase budget': ['Under $50', 'Under $100'],
          'What to buy': [null],
          unknown: ['Not a filter'],
        },
        'Food & drink': { 'Food experiences': ['Farmers markets'] },
      },
    }),
  );
  expect(interests).toEqual({
    Shopping: {
      'Store or market': ['Farmers markets', 'Books | music'],
      'Purchase budget': ['Under $50'],
    },
    'Food & drink': { 'Food experiences': ['Farmers markets'] },
  });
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
