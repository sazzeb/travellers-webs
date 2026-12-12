export interface SearchStep {
  title: string;
  description: string;
  options?: string[];
}
export const searchSteps: SearchStep[] = [
  {
    title: 'Origin & destination',
    description: 'Every great trip starts with a little curiosity. Where would you like to go?',
  },
  {
    title: 'Dates & duration',
    description: 'Choose your dates, or leave some room for spontaneity.',
  },
  { title: 'Travel party', description: 'Who’s coming along for the adventure?' },
  {
    title: 'Budget & currency',
    description: 'A comfortable budget helps us find your kind of trip.',
  },
  {
    title: 'Accommodation',
    description: 'Find somewhere that feels like you.',
    options: ['Boutique hotel', 'Apartment', 'Guesthouse', 'Cabin', 'Villa', 'No preference'],
  },
  {
    title: 'Transportation',
    description: 'Getting there is part of the journey.',
    options: ['Train', 'Plane', 'Car', 'Public transit', 'Walkable neighborhoods'],
  },
  {
    title: 'Activities',
    description: 'How do you like to spend a day?',
    options: ['Guided walks', 'Museums', 'Local markets', 'Hidden gems', 'Family activities'],
  },
  {
    title: 'Shopping',
    description: 'Bring home a little piece of the place.',
    options: ['Independent shops', 'Vintage', 'Craft markets', 'Design stores', 'Not a priority'],
  },
  {
    title: 'Culture & history',
    description: 'Get to know the stories behind the streets.',
    options: ['Architecture', 'Historic sites', 'Art galleries', 'Local traditions'],
  },
  {
    title: 'Activities & recreation',
    description: 'Make a little room for adventure.',
    options: ['Cycling', 'Hiking', 'Water sports', 'Photography', 'Easy walks'],
  },
  {
    title: 'Food & drink',
    description: 'A place is best discovered around a table.',
    options: [
      'Street food',
      'Local restaurants',
      'Coffee shops',
      'Vegetarian',
      'Vegan',
      'Food tours',
    ],
  },
  {
    title: 'Events & nightlife',
    description: 'What would you stay up for?',
    options: ['Live music', 'Festivals', 'Theater', 'Quiet evenings', 'Night markets'],
  },
  {
    title: 'Nature & outdoors',
    description: 'A little fresh air changes everything.',
    options: ['Beaches', 'Mountains', 'Parks & gardens', 'Lakes', 'Wildlife'],
  },
  {
    title: 'Wellness & relaxation',
    description: 'Leave space to slow down.',
    options: ['Spa', 'Yoga', 'Hot springs', 'Quiet retreats', 'Unscheduled time'],
  },
  {
    title: 'Accessibility',
    description:
      'Tell us what helps you travel comfortably. Confirm specific access with providers.',
    options: [
      'Step-free access',
      'Accessible bathrooms',
      'Short walking distances',
      'Sensory-friendly',
      'No preference',
    ],
  },
  {
    title: 'Practical needs',
    description: 'The details that make a trip feel easy.',
    options: ['Reliable Wi-Fi', 'Laundry', 'Kitchen', 'Family-friendly', 'Pet-friendly'],
  },
  {
    title: 'Trip style',
    description: 'Choose a rhythm that feels right.',
    options: [
      'Slow & unhurried',
      'A little of everything',
      'Packed with adventure',
      'Local immersion',
      'Spontaneous',
    ],
  },
  {
    title: 'Must-haves & exclusions',
    description: 'Anything you wouldn’t want to miss—or would rather skip?',
  },
  {
    title: 'Search rules',
    description: 'How much flexibility would you like?',
    options: ['Stay within budget', 'Flexible destination', 'Flexible dates', 'Direct travel only'],
  },
  {
    title: 'Review your trip',
    description: 'Here’s the beginning of something good. You can change any detail.',
  },
];
