export const sections = [
  ['overview', 'Overview', 'grid'],
  ['trips', 'Your trips', 'suitcase'],
  ['wallet', 'Wallets', 'wallet'],
  ['friends', 'Friends', 'friends'],
  ['esim', 'eSIM', 'phone'],
  ['profile', 'Personal information', 'user'],
  ['preferences', 'Personal preferences', 'prefs'],
  ['notifications', 'Notifications', 'bell'],
  ['privacy', 'Privacy', 'lock'],
  ['connections', 'Connected services', 'plug'],
  ['security', 'Account security', 'shield'],
  ['help', 'Help & support', 'help'],
  ['journal', 'Trip journal', 'pin'],
] as const;

export const sectionDescriptions: Record<(typeof sections)[number][0], string> = {
  overview: 'Your travel plans, spending and connections in one place.',
  trips: 'Explore your saved stays and daily itineraries.',
  wallet: 'Manage spending, bills and savings across your trips.',
  friends: 'Plan together and choose what to share.',
  esim: 'Stay connected wherever you land.',
  profile: 'Manage your identity and travel information.',
  preferences: 'Shape future recommendations around how you travel.',
  notifications: 'Choose when and where TravelWise reaches you.',
  privacy: 'Control who sees your information.',
  connections: 'Manage integrations and offline access.',
  security: 'Review devices and sign-in options.',
  help: 'Get answers to your travel planning questions.',
  journal: 'Record favorite moments from your travels.',
};

export const aliases: Record<string, string> = {
  bills: 'wallet',
  spending: 'wallet',
  goals: 'wallet',
  'check-ins': 'journal',
  advisors: 'help',
  weekend: 'trips',
  plans: 'trips',
  book: 'trips',
  saved: 'trips',
};
export function accountPath(id: string) {
  return id === 'overview' ? '/account' : '/account/' + id;
}

export function currentSearchesPath(resultId?: string) {
  return '/account/trips?tab=searches' + (resultId ? '&result=' + encodeURIComponent(resultId) : '');
}
