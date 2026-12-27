import type { sections } from './sections';
import type { SavedTrip } from './saved-trips';
import type { TripFields } from '../design/trip-filter-selection';

export type Companion = { name: string; email: string };

export const empty = {
  budget: 0,
  spent: 0,
  hidden: false,
  dark: false,
  compact: false,
  reminders: true,
  friends: [] as Companion[],
  notes: [] as string[],
  plan: '',
  data: 0,
  left: 0,
  featured: '',
  collapsed: false,
  preferences: {} as Record<string, string>,
  interests: {} as TripFields,
  tripBasics: {} as TripFields,
  expenses: [] as { name: string; category: string; amount: number; date: string }[],
  bills: [] as { name: string; amount: number; date: string }[],
};
export type Planner = typeof empty;
export type Edit = (patch: Partial<Planner>) => void;
export type Section = (typeof sections)[number][0];
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const plannerAmount = (hidden: boolean) => (cents: number) =>
  hidden ? '••••' : currency.format(cents / 100);
const park = '/images/park-guell.jpg';
export const inspiration: SavedTrip = {
  id: 'example',
  destination: 'Barcelona',
  country: 'Spain',
  image: park,
  name: 'A day in Barcelona',
  savedAt: 0,
  website: undefined,
  days: [
    {
      date: '',
      stops: [
        { name: 'Park Güell', info: '09:00 · Timed entry · 2 hours', image: park },
        { name: 'Lunch in El Born', info: '12:30 · Tapas · 1 hour', image: '/images/lunch.jpg' },
        {
          name: 'Live jazz at Jamboree',
          info: '20:00 · Live music · 90 minutes',
          image: '/images/jazz.jpg',
        },
      ],
    },
  ],
};
