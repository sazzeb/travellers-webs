import type { ReactNode } from 'react';
import type { Traveler } from '@/features/auth/platform-session';
import type { Edit, Planner, Section } from './planner';
import type { SavedTrip } from './saved-trips';

export type PanelProps = {
  account: Traveler & { scope?: string };
  section: Section;
  data: Planner;
  edit: Edit;
  trip?: SavedTrip;
  trips: SavedTrip[];
  currentTrips: SavedTrip[];
  pastTrips: SavedTrip[];
  now: Date;
  today: string;
  children?: ReactNode;
};
