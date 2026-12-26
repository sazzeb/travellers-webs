import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { TravelerId } from '../recommendations/traveler-id';
import { refreshDraft } from '../recommendations/itinerary';
import { roomCards } from '../recommendations/accommodation-details';
import type { ItineraryDay, Recommendation, Visit } from '../recommendations/types';
import type { TripResult } from '../recommendations/search-result';
import { singleStay } from '../account/trip-archive';
import { destinationZone } from '../account/active-events';
import {
  bookable,
  bookings,
  itemId,
  stageBooking,
  syncSaved,
  usd,
  visitItem,
  type Order,
  type Quote,
  type History,
  type Item,
} from './orders';
import './checkout.scss';

const Booking = createContext<{
  items: Item[];
  open: (key: string) => void;
  draft?: ItineraryDay[];
  setDraft: (days?: ItineraryDay[]) => void;
  roomIndex: number;
  setRoomIndex: (index: number) => void;
} | null>(null);

export function useBookingDraft() {
  const context = useContext(Booking)!;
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
  const items = traveler ? bookable(plan, new Date(), room) : [];
  return (
    <Booking.Provider value={{ items, open, draft, setDraft, roomIndex, setRoomIndex }}>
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
    </Booking.Provider>
  );
}

export function BookButton({ stop, day }: { stop?: Visit; day?: string | null }) {
  const context = useContext(Booking);
  if (!context?.items.length) return null;
  const item = stop && day ? visitItem(stop, day, context.items[0].guests) : undefined;
  if (stop && (!item || !context.items.some((i) => itemId(i) === itemId(item)))) return null;
  return (
    <button
      type="button"
      className="pill book-choice"
      aria-label={item ? 'Book ' + item.name : 'Book trip'}
      onClick={() => context.open(item ? itemId(item) : 'trip')}
    >
      {item ? 'Book' : 'Book trip'}
    </button>
  );
}

export function TestNotice({ mode }: { mode: History['mode'] }) {
  if (mode === 'live') return null;
  return (
    <p className="booking-notice">
      {mode === 'off'
        ? 'Checkout is not connected. You can still plan your trip.'
        : (mode === 'demo' ? 'Simulation' : 'Stripe test mode') +
          ' · No real charges or reservations.'}
    </p>
  );
}

const names = { booking: 'Book your trip', fund: 'Add funds', card: 'Add a card' };
const methods = {
  card: 'Credit card',
  apple: 'Apple Pay',
  google: 'Google Pay',
  saved: 'Saved test card',
};

export function Checkout({
  user,
  kind,
  items = [],
  initial,
  stay,
  details,
  close,
  onComplete,
}: {
  user: string;
  kind: Order['kind'];
  items?: Item[];
  initial?: string;
  stay?: Recommendation;
  details?: TripResult;
  close: () => void;
  onComplete?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [history, setHistory] = useState<History>();
  const [chosen, setChosen] = useState<string[]>(initial && initial !== 'trip' ? [initial] : []);
  const [amount, setAmount] = useState('');
  const [quote, setQuote] = useState<Quote>();
  const [method, setMethod] = useState('');
  const [done, setDone] = useState<Order>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    let active = true;
    bookings()
      .then((value) => {
        if (active) setHistory(value);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
      el.close();
    };
  }, []);
  const demo = history?.mode === 'demo';
  const reserved = new Set(
    history?.orders
      .filter((o) => ['checkout', 'processing', 'confirmed'].includes(o.status))
      .flatMap((o) => o.items.map(itemId)),
  );
  const needsSupplier = (i: Item) => i.cents == null && history?.mode !== 'live';
  const eligible = items.filter((i) => !reserved.has(itemId(i)) && !needsSupplier(i));
  const selected = eligible.filter((i) => chosen.includes(itemId(i)));
  const total = quote?.amount ?? selected.reduce((sum, i) => sum + (i.cents ?? 0), 0);
  const setup = kind === 'card';
  const booking = kind === 'booking';
  async function submit() {
    setError('');
    setBusy(true);
    try {
      if (!quote) {
        const result = await bookings<Quote>('/quote', {
          kind,
          ...(booking
            ? { items: selected, trip: stay?.id, zone: stay && destinationZone(stay) }
            : setup
              ? {}
              : { amount: Math.round(Number(amount) * 100) }),
        });
        if (result.mode !== history?.mode)
          throw new Error('Checkout settings changed. Reopen checkout.');
        setQuote(result);
        setMethod(demo ? 'card' : 'stripe');
        return;
      }
      if (booking && details) await stageBooking(user, quote, details);
      const order = await bookings<Order>('/checkout', { id: quote.id, method });
      if (order.url) {
        if (new URL(order.url).origin !== 'https://checkout.stripe.com')
          throw new Error('Invalid checkout address.');
        window.location.assign(order.url);
        return;
      }
      setDone(order);
      if (booking) await syncSaved(user, [order]);
      onComplete?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to complete checkout.');
    } finally {
      setBusy(false);
    }
  }
  const confirmed = done?.status === 'confirmed';
  return createPortal(
    <dialog
      className="tw-checkout"
      ref={dialog}
      aria-label={names[kind]}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <header>
          <div>
            <small>TRAVELWISE · {stay?.destination || 'WALLET'}</small>
            <h2>
              {done
                ? confirmed
                  ? demo
                    ? 'Simulation complete'
                    : 'Confirmed'
                  : 'Order status'
                : quote
                  ? 'Review & pay'
                  : names[kind]}
            </h2>
          </div>
          <button type="button" aria-label="Close checkout" disabled={busy} onClick={close}>
            ×
          </button>
        </header>
        {history && <TestNotice mode={history.mode} />}
        {!history && !error && <p role="status">Checking availability…</p>}
        {history &&
          history.mode !== 'off' &&
          (done ? (
            <>
              <p>
                {confirmed
                  ? booking
                    ? 'Booking confirmed · ' + done.reference
                    : setup
                      ? 'Card added.'
                      : usd(total) + ' added to your booking balance.'
                  : 'Order: ' + done.status.replace('_', ' ')}
              </p>
              {booking && confirmed && !error && <p>Your recommendation is in Saved.</p>}
              <a href={booking ? '/account/trips?tab=booking' : '/account/wallet'}>
                {booking ? 'View Plan & booking' : 'View wallet'} →
              </a>
            </>
          ) : (
            <>
              {booking && (
                <>
                  {!quote && (
                    <>
                      <p>
                        Choose individual items or select all priced options. Free and unpriced
                        stops stay on your itinerary.
                        {history.mode !== 'live' &&
                          ' Ranges and non-USD prices need a live supplier quote.'}
                      </p>
                      {eligible.length > 0 && (
                        <button
                          className="select-all"
                          type="button"
                          onClick={() =>
                            setChosen(
                              selected.length === eligible.length ? [] : eligible.map(itemId),
                            )
                          }
                        >
                          {selected.length === eligible.length ? 'Clear selection' : 'Select all'} ·{' '}
                          {eligible.length}
                        </button>
                      )}
                    </>
                  )}
                  <div className="booking-lines">
                    {(quote?.items ?? items).map((i) => {
                      const id = itemId(i),
                        taken = reserved.has(id);
                      return (
                        <label key={id}>
                          {!quote && (
                            <input
                              type="checkbox"
                              disabled={busy || taken || needsSupplier(i)}
                              checked={!taken && !needsSupplier(i) && chosen.includes(id)}
                              onChange={(e) =>
                                setChosen(
                                  e.target.checked
                                    ? [...chosen, id]
                                    : chosen.filter((k) => k !== id),
                                )
                              }
                            />
                          )}
                          <span>
                            <strong>
                              {i.name}
                              {i.room && ' · ' + i.room}
                            </strong>
                            <small>
                              {i.day}
                              {i.until ? ' – ' + i.until : ''} {i.start} · {i.guests}{' '}
                              {i.guests === 1 ? 'guest' : 'guests'}
                              {i.rooms
                                ? ' · ' + i.rooms + (i.rooms === 1 ? ' room' : ' rooms')
                                : ''}
                            </small>
                          </span>
                          <b>
                            {taken && !quote
                              ? 'Booked or pending'
                              : i.cents == null
                                ? 'Quote required'
                                : usd(i.cents)}
                          </b>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
              {kind === 'fund' && !quote && (
                <label>
                  Amount (USD)
                  <input
                    required
                    type="number"
                    min="1"
                    max="5000"
                    step="0.01"
                    placeholder="0.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                  />
                </label>
              )}
              {setup && (
                <p>
                  {demo
                    ? 'Add a simulated card for future test checkouts.'
                    : 'Save a card with Stripe for future TravelWise checkouts. No payment will be taken.'}
                </p>
              )}
              {!setup && (quote || booking) && (
                <div className="booking-total">
                  <span>{quote ? 'Total · USD' : 'Estimated total'}</span>
                  <strong>
                    {!quote && selected.some((i) => i.cents == null) ? 'Request quote' : usd(total)}
                  </strong>
                </div>
              )}
              {quote && !setup && (
                <fieldset>
                  <legend>Payment method</legend>
                  {demo ? (
                    Object.entries(methods)
                      .filter(
                        ([key]) =>
                          key !== 'saved' ||
                          history.orders.some((o) => o.kind === 'card' && o.status === 'confirmed'),
                      )
                      .map(([key, label]) => (
                        <label key={key}>
                          <input
                            type="radio"
                            name="method"
                            checked={method === key}
                            onChange={() => setMethod(key)}
                          />
                          {label}
                        </label>
                      ))
                  ) : (
                    <label>
                      <input
                        type="radio"
                        name="method"
                        checked={method === 'stripe'}
                        onChange={() => setMethod('stripe')}
                      />
                      Card, Apple Pay or Google Pay
                    </label>
                  )}
                  {booking && (
                    <label>
                      <input
                        type="radio"
                        name="method"
                        disabled={quote.balance < total}
                        checked={method === 'wallet'}
                        onChange={() => setMethod('wallet')}
                      />
                      Wallet · {usd(quote.balance)}
                      {quote.balance < total ? ' (insufficient funds)' : ''}
                    </label>
                  )}
                  {!demo && method === 'stripe' && (
                    <small>
                      Choose a card or supported wallet on Stripe’s secure page. Options depend on
                      your device.
                    </small>
                  )}
                </fieldset>
              )}
              {quote && (
                <small>
                  Review by {new Date(quote.expires).toLocaleTimeString()}.
                  {booking ? ' Confirmed bookings automatically save this recommendation.' : ''}
                </small>
              )}
              {quote && (
                <button
                  className="select-all"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setQuote(undefined);
                    setError('');
                  }}
                >
                  Back
                </button>
              )}
              <button
                type="submit"
                className="pay"
                disabled={busy || (booking && !selected.length)}
              >
                {busy
                  ? 'Please wait…'
                  : !quote
                    ? 'Review ' + (booking ? 'booking' : setup ? 'card setup' : 'deposit')
                    : demo
                      ? setup
                        ? 'Add test card'
                        : 'Simulate payment · ' + usd(total)
                      : method === 'wallet'
                        ? 'Pay from wallet · ' + usd(total)
                        : 'Continue to Stripe'}
              </button>
            </>
          ))}
        {error && <p role="alert">{error}</p>}
      </form>
    </dialog>,
    document.body,
  );
}
