import { useEffect, useRef, useState } from 'react';
import type { Recommendation } from '../recommendations/types';
import type { TripResult } from '../recommendations/search-result';
import { destinationZone } from '../account/active-events';
import {
  bookings,
  bookingItemId,
  stageBooking,
  syncSaved,
  type BookingOrder,
  type BookingQuote,
  type BookingHistory,
  type BookingItem,
} from './orders';

export type CheckoutProps = {
  user: string;
  kind: 'fund' | 'booking';
  items?: BookingItem[];
  initial?: string;
  stay?: Recommendation;
  details?: TripResult;
  close: () => void;
  resume?: BookingQuote;
  onChange?: () => void;
};

export function useCheckout({
  user,
  kind,
  items = [],
  initial,
  stay,
  details,
  resume,
  onChange,
}: CheckoutProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [history, setHistory] = useState<BookingHistory>();
  const [selectedItemIds, setSelectedItemIds] = useState<string[]>(
    initial && initial !== 'trip' ? [initial] : [],
  );
  const [amount, setAmount] = useState(0);
  const [quote, setQuote] = useState<BookingQuote | undefined>(resume);
  const [method, setMethod] = useState<'stripe' | 'wallet'>('stripe');
  const [completedOrder, setCompletedOrder] = useState<BookingOrder>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);
  useEffect(() => {
    if (quote?.kind !== 'fund' || quote.status !== 'quoted' || completedOrder) return;
    const timer = window.setTimeout(
      () => setExpired(true),
      Math.max(0, Date.parse(quote.expires) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [quote, completedOrder]);
  useEffect(() => {
    const dialogElement = dialog.current!;
    dialogElement.showModal();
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
      dialogElement.close();
    };
  }, []);
  const reservedItemIds = new Set(
    history?.orders
      .filter((o) => ['checkout', 'processing', 'confirmed'].includes(o.status))
      .flatMap((o) => o.items.map(bookingItemId)),
  );
  const requiresSupplierQuote = (item: BookingItem) =>
    item.cents == null && history?.mode !== 'live';
  const eligibleItems = items.filter(
    (item) => !reservedItemIds.has(bookingItemId(item)) && !requiresSupplierQuote(item),
  );
  const selectedItems = eligibleItems.filter((item) =>
    selectedItemIds.includes(bookingItemId(item)),
  );
  const booking = kind === 'booking';
  const total =
    quote?.amount ??
    (booking ? selectedItems.reduce((sum, item) => sum + (item.cents ?? 0), 0) : amount);
  async function submit(hold: boolean) {
    if (!history || busy || completedOrder || expired || (!booking && !total)) return;
    setError('');
    setBusy(true);
    try {
      let checkoutQuote = quote;
      if (!checkoutQuote) {
        const result = await bookings<BookingQuote>('/quote', {
          kind,
          ...(booking
            ? { items: selectedItems, trip: stay?.id, zone: stay && destinationZone(stay) }
            : { amount }),
        });
        if (
          result.mode !== history.mode ||
          result.kind !== kind ||
          (!booking && result.amount !== amount)
        )
          throw new Error('Checkout details changed. Reopen checkout.');
        setQuote(result);
        if (booking) {
          setMethod('stripe');
          return;
        }
        onChange?.();
        if (hold) return;
        checkoutQuote = result;
      }
      if (checkoutQuote.mode !== history.mode)
        throw new Error('Checkout settings changed. Reopen checkout.');
      if (booking && details) await stageBooking(user, checkoutQuote, details);
      const order = await bookings<BookingOrder>('/checkout', { id: checkoutQuote.id, method });
      if (order.url) {
        if (new URL(order.url).origin !== 'https://checkout.stripe.com')
          throw new Error('Invalid checkout address.');
        window.location.assign(order.url);
        return;
      }
      setCompletedOrder(order);
      if (booking) await syncSaved(user, [order]);
      onChange?.();
    } catch (e) {
      if (kind === 'fund') onChange?.();
      setError(e instanceof Error ? e.message : 'Unable to complete checkout.');
    } finally {
      setBusy(false);
    }
  }
  const confirmed = completedOrder?.status === 'confirmed';

  return {
    dialog,
    history,
    selectedItemIds,
    setSelectedItemIds,
    setAmount,
    quote,
    setQuote,
    method,
    setMethod,
    completedOrder,
    busy,
    error,
    setError,
    expired,
    reservedItemIds,
    requiresSupplierQuote,
    eligibleItems,
    selectedItems,
    booking,
    total,
    submit,
    confirmed,
  };
}
