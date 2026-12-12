export interface AccountSection {
  id: string;
  label: string;
  icon: string;
  title: string;
  description: string;
  action: string;
  fields: [string, string];
  suggestions: string[];
}
export const accountSections: AccountSection[] = [
  {
    id: 'wallet',
    label: 'Wallet',
    icon: 'wallet',
    title: 'A little peace of mind.',
    description:
      'Keep a clear view of your travel money. This is a planning ledger, not a bank account.',
    action: 'Add an envelope',
    fields: ['Envelope name', 'Budget and purpose'],
    suggestions: [
      'Daily spending envelope',
      'Emergency buffer',
      'Local cash checklist',
      'Payment method reminder',
    ],
  },
  {
    id: 'bills',
    label: 'Bills',
    icon: 'calendar',
    title: 'Nothing left to remember.',
    description: 'Deposits, shared costs, and the things to take care of before you go.',
    action: 'Add a bill',
    fields: ['Bill name', 'Due date and reminder'],
    suggestions: ['Stay deposit', 'Transport tickets', 'Shared dinner', 'Reimbursement reminder'],
  },
  {
    id: 'spending',
    label: 'Spending',
    icon: 'wallet',
    title: 'Make every little moment count.',
    description: 'Log travel expenses and keep your budget in perspective.',
    action: 'Add an expense',
    fields: ['Expense name', 'Notes'],
    suggestions: ['Food & drink', 'Transport', 'Accommodation', 'Activities'],
  },
  {
    id: 'goals',
    label: 'Goals',
    icon: 'sparkles',
    title: 'A dream, with a little plan.',
    description: 'Set aside a little today for somewhere you want to be tomorrow.',
    action: 'Create a goal',
    fields: ['Goal name', 'Target amount and date'],
    suggestions: [
      'Next summer in Japan',
      'Weekend getaway fund',
      'Travel emergency buffer',
      'A special anniversary',
    ],
  },
  {
    id: 'check-ins',
    label: 'Check-ins',
    icon: 'shield',
    title: 'A small check-in goes a long way.',
    description:
      'Keep a personal record before, during, and after your trip. No messages are sent to other people.',
    action: 'Record a check-in',
    fields: ['Check-in title', 'Location and update'],
    suggestions: ['Before departure', 'Arrived safely', 'A note from the road', 'Home again recap'],
  },
  {
    id: 'advisors',
    label: 'Advisors',
    icon: 'user',
    title: 'Good questions. Better journeys.',
    description: 'Prepare questions for a travel specialist. Requests remain local drafts.',
    action: 'Draft a question',
    fields: ['Question topic', 'What would you like to know?'],
    suggestions: [
      'Accessibility questions',
      'A local recommendation',
      'Booking advice',
      'Plan an introduction',
    ],
  },
  {
    id: 'profile',
    label: 'Profile',
    icon: 'user',
    title: 'A little more you.',
    description: 'Your preferences help keep your plans personal.',
    action: 'Edit profile',
    fields: ['Preference', 'Details'],
    suggestions: [
      'Travel pace',
      'Food preferences',
      'Accessibility needs',
      'Notification preferences',
    ],
  },
  {
    id: 'weekend',
    label: 'Weekend',
    icon: 'sun',
    title: 'Small escapes. Big reset.',
    description: 'Make a little more of the time between Friday and Monday.',
    action: 'Add a weekend idea',
    fields: ['Weekend plan', 'Day, time, and details'],
    suggestions: [
      'Saturday morning',
      'Sunday afternoon',
      'A rainy-day alternative',
      'Packing checklist',
    ],
  },
  {
    id: 'friends',
    label: 'Friends',
    icon: 'user',
    title: 'Better with good company.',
    description:
      'Keep companion notes and draft plans together. Invites are local drafts and are not sent.',
    action: 'Add a companion',
    fields: ['Companion name', 'Role and availability'],
    suggestions: [
      'Draft an invitation',
      'Trip availability',
      'Vote on a plan',
      'Shared expense notes',
    ],
  },
  {
    id: 'plans',
    label: 'Plans',
    icon: 'compass',
    title: 'Let the good ideas come together.',
    description: 'Keep your day-by-day plans, notes, and little alternatives close.',
    action: 'Add a plan',
    fields: ['Plan title', 'Date, route, and notes'],
    suggestions: [
      'Morning itinerary',
      'Calendar reminder',
      'Offline packing list',
      'Alternative route',
    ],
  },
  {
    id: 'book',
    label: 'Book',
    icon: 'bag',
    title: 'The details, taken care of.',
    description:
      'Organize booking requests and confirmation notes. Nothing here makes a live reservation.',
    action: 'Add booking note',
    fields: ['Booking title', 'Reference and details'],
    suggestions: [
      'Stay reservation note',
      'Transport confirmation',
      'Restaurant request',
      'Cancellation reminder',
    ],
  },
  {
    id: 'saved',
    label: 'Saved',
    icon: 'heart',
    title: 'Keep a little inspiration.',
    description: 'Your favorite places, plus the ideas you’ve collected along the way.',
    action: 'Add a note',
    fields: ['Saved idea', 'Link or notes'],
    suggestions: [
      'A place for someday',
      'A recommendation',
      'A favorite café',
      'Something to share',
    ],
  },
];
