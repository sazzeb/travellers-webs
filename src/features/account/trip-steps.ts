import steps from './trip-filters.json';

export const firstInterest = 7;
export const interestSteps = steps.slice(firstInterest);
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

// Keep the account's existing titles and order, but use the actual filter keys
// when storing choices and applying them to a trip.
const basicTitles = {
  Accommodation: 'Accommodations',
  'Travel party': 'Travel party',
  Activities: 'Activities',
  Transportation: 'Getting around',
};
export const preferenceSteps = {
  tripBasics: Object.entries(basicTitles).map(([name, title]) => ({
    ...steps[labels.indexOf(name)],
    title,
  })),
  interests: interestSteps.map((step) => ({ ...step, title: step.name })),
};
