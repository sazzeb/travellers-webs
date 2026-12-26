import steps from './trip-filters.json';
export const labels = [...steps.map((step) => step.name), 'Review your trip'];
export const icons = [
  'pin',
  'calendar',
  'friends',
  'wallet',
  'bed',
  'train',
  'clock',
  'bag',
  'landmark',
  'bike',
  'utensils',
  'music',
  'trees',
  'heart',
  'access',
  'suitcase',
  'compass',
  'list',
  'prefs',
  'check',
];
export type ReviewField = { label: string; value: string };
