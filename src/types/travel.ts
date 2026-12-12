export type ContentKind = 'destination' | 'guide' | 'event' | 'stay';

export interface TravelContent {
  id: string;
  kind: ContentKind;
  title: string;
  city: string;
  country: string;
  image: string;
  description: string;
  category: string;
  duration?: string;
  date?: string;
  price?: number;
  stops?: string[];
}

export interface Trip {
  id: string;
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  travelers: number;
  items: string[];
  completedStops: string[];
  notes: string;
}

export interface Expense {
  id: string;
  title: string;
  amount: number;
  category: string;
  paid: boolean;
}

export interface WorkspaceEntry {
  id: string;
  section: string;
  title: string;
  detail: string;
  completed: boolean;
}

export interface TravelerProfile {
  name: string;
  email: string;
  notifications: boolean;
  pace: string;
}

export interface TravelState {
  version: 1;
  theme: 'light' | 'dark';
  profile: TravelerProfile | null;
  savedIds: string[];
  trips: Trip[];
  expenses: Expense[];
  entries: WorkspaceEntry[];
  brief: Record<string, string>;
}
