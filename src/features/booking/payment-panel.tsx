import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Box } from '../account/section-controls';
import { Checkout, TestNotice } from './checkout';
import { bookings, pendingBookings, syncSaved, usd, type History, type Order } from './orders';

export function useBookingSync(user: string) {
  useEffect(() => {
    if (!pendingBookings(user)) return;
    void bookings()
      .then((h) => syncSaved(user, h.orders))
      .catch(() => {
        /* Retry on next visit or from Plan & booking. */
      });
  }, [user]);
}

const titles = { booking: 'Booking', fund: 'Wallet deposit', card: 'Card setup' };
export function PaymentPanel({
  user,
  wallet = false,
  hidden = false,
}: {
  user: string;
  wallet?: boolean;
  hidden?: boolean;
}) {
  const params = useSearchParams();
  const id = params.get('order');
  const cancelled = params.get('cancel') === '1';
  const [history, setHistory] = useState<History>();
  const [action, setAction] = useState<'fund' | 'card'>();
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [version, reload] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      if (id && !version) {
        try {
          const order = await bookings<Order>('/refresh', { id, cancel: cancelled });
          if (active) setNotice(titles[order.kind] + ' · ' + order.status.replace('_', ' '));
        } catch {
          if (active) setError('Payment not verified yet. Refresh the order to check its status.');
        }
      }
      const result = await bookings();
      if (!active) return;
      setHistory(result);
      if (!wallet) await syncSaved(user, result.orders);
    }
    void load().catch((e) => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
    };
  }, [user, id, cancelled, version, wallet]);
  const money = (n: number) => (hidden ? '••••' : usd(n));
  async function update(order: Order, cancel = false) {
    setBusy(true);
    setError('');
    try {
      const result = await bookings<Order>('/refresh', { id: order.id, cancel });
      setNotice(titles[result.kind] + ' · ' + result.status.replace('_', ' '));
      reload((v) => v + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Order pending.');
    } finally {
      setBusy(false);
    }
  }
  const rows =
    history?.orders.filter((o) =>
      wallet ? o.kind !== 'booking' || o.method === 'wallet' : o.kind === 'booking',
    ) ?? [];
  return (
    <Box title={wallet ? 'Booking balance' : 'Bookings'}>
      <div className="booking-history" id={wallet ? 'funds' : undefined}>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {history && (
          <>
            <TestNotice mode={history.mode} />
            {wallet && history.mode !== 'off' && (
              <>
                <strong className="credit">{money(history.balance)}</strong>
                <p>Spendable on bookings only. Your planning budget is separate.</p>
                <div>
                  <button className="tw-btn" onClick={() => setAction('fund')}>
                    Add funds
                  </button>
                  <button className="account-control" onClick={() => setAction('card')}>
                    Add card
                  </button>
                </div>
                <small>Credit card, Apple Pay or Google Pay where supported.</small>
                {action && (
                  <Checkout
                    kind={action}
                    user={user}
                    close={() => setAction(undefined)}
                    onComplete={() => reload((v) => v + 1)}
                  />
                )}
              </>
            )}
            {!wallet && !rows.length && (
              <p>No bookings yet. Choose Book trip on a recommendation to get started.</p>
            )}
            {rows.map((o) => (
              <details key={o.id} open={o.id === id || undefined}>
                <summary>
                  {o.items[0]?.name ?? titles[o.kind]}
                  {o.items.length > 1 ? ' + ' + (o.items.length - 1) : ''} ·{' '}
                  {o.status.replace('_', ' ')} {o.amount > 0 && '· ' + money(o.amount)}
                </summary>
                {!!o.reversed_cents && <p>Reversed or on hold: {money(o.reversed_cents)}</p>}
                <small>
                  {new Date(o.created).toLocaleString()} ·{' '}
                  {o.method === 'wallet'
                    ? 'Wallet'
                    : o.method === 'stripe'
                      ? 'Stripe'
                      : 'Simulation'}
                  {o.reference ? ' · ' + o.reference : ''}
                </small>
                {o.items.map((i, n) => (
                  <p key={n}>
                    {i.day}
                    {i.until ? ' – ' + i.until : ''} {i.start} · {i.name}
                    {i.room && ' · ' + i.room} · {money(i.cents!)}
                  </p>
                ))}
                {['checkout', 'processing', 'refund_pending'].includes(o.status) && (
                  <button className="account-control" disabled={busy} onClick={() => update(o)}>
                    Refresh order
                  </button>
                )}
                {o.status === 'checkout' && (
                  <button
                    className="account-control"
                    disabled={busy}
                    onClick={() => update(o, true)}
                  >
                    Cancel checkout
                  </button>
                )}
              </details>
            ))}
          </>
        )}
      </div>
    </Box>
  );
}
