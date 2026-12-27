import { createContext, useContext, useState, type ReactNode } from 'react';
import { TravelerId } from '../recommendations/traveler-id';
import { refreshDraft } from '../recommendations/itinerary';
import { roomCards } from '../recommendations/room-rates';
import type { ItineraryDay, Recommendation, Visit } from '../recommendations/types';
import type { TripResult } from '../recommendations/search-result';
import { singleStay } from '../account/trip-archive';
import { getBookableItems, bookingItemId, createVisitItem, type BookingItem } from './orders';
import { Checkout } from './checkout-dialog';

import './checkout.scss';

const BookingContext = createContext<{
  items: BookingItem[];
  open: (key: string) => void;
  draft?: ItineraryDay[];
  setDraft: (days?: ItineraryDay[]) => void;
  roomIndex: number;
  setRoomIndex: (index: number) => void;
} | null>(null);

export function useBookingDraft() {
  const context = useContext(BookingContext)!;
  return context;
}

export function BookingScope({
  stay,
  source,
  alternative,
  children,
}: {
  stay: Recommendation;
  source?: TripResult;
  alternative?: boolean;
  children: ReactNode;
}) {
  const traveler = useContext(TravelerId);
  const [roomIndex, setRoomIndex] = useState(0);
  const [draft, setDraft] = useState<ItineraryDay[]>();
  const [selection, open] = useState<string>();
  const plan = draft ? { ...stay, itinerary: refreshDraft(stay.itinerary ?? [], draft) } : stay;
  const room = stay.accommodation && roomCards(stay.accommodation)[roomIndex];
  const items = traveler ? getBookableItems(plan, new Date(), room) : [];
  return (
    <BookingContext.Provider value={{ items, open, draft, setDraft, roomIndex, setRoomIndex }}>
      {children}
      {traveler && selection && (
        <Checkout
          user={traveler}
          kind="booking"
          items={items}
          initial={selection}
          stay={plan}
          details={singleStay(plan, source, alternative)}
          close={() => open(undefined)}
        />
      )}
    </BookingContext.Provider>
  );
}

export function BookButton({ stop, day }: { stop?: Visit; day?: string | null }) {
  const context = useContext(BookingContext);
  if (!context?.items.length) return null;
  const item = stop && day ? createVisitItem(stop, day, context.items[0].guests) : undefined;
  if (stop && (!item || !context.items.some((i) => bookingItemId(i) === bookingItemId(item))))
    return null;
  return (
    <button
      type="button"
      className="pill book-choice"
      aria-label={item ? 'Book ' + item.name : 'Book trip'}
      onClick={() => context.open(item ? bookingItemId(item) : 'trip')}
    >
      {item ? 'Book' : 'Book trip'}
    </button>
  );
}
