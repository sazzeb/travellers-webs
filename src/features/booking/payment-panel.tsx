import { useContext } from 'react';
import Link from 'next/link';
import { SectionCard } from '../account/section-controls';
import { TestNotice } from './checkout-dialog';
import { inHoldingCart, formatUsd } from './orders';
import { orderTitles, useOrderLedger, WalletContext, BudgetButton } from './wallet-context';

type PanelProps = { user: string; hidden?: boolean };

export function PaymentPanel(props: PanelProps) {
  const ledger = useOrderLedger(props.user, 'bookings');
  return <OrderHistoryPanel {...props} ledger={ledger} />;
}

export function WalletPayments(props: PanelProps) {
  const ledger = useContext(WalletContext)!;
  return <OrderHistoryPanel {...props} ledger={ledger} wallet />;
}

function OrderHistoryPanel({
  hidden,
  wallet,
  ledger,
}: PanelProps & { wallet?: boolean; ledger: ReturnType<typeof useOrderLedger> }) {
  const { history, id, busy, notice, error, update } = ledger;
  const money = (n: number) => (hidden ? '••••' : formatUsd(n));
  const cart = history?.orders.filter(inHoldingCart) ?? [];
  const rows =
    history?.orders.filter((o) =>
      wallet
        ? !inHoldingCart(o) && (o.kind !== 'booking' || o.method === 'wallet')
        : o.kind === 'booking',
    ) ?? [];
  return (
    <SectionCard title={wallet ? 'Booking balance' : 'Bookings'}>
      <div className="booking-history" id={wallet ? 'funds' : undefined}>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {history && (
          <>
            <TestNotice mode={history.mode} />
            {wallet && history.mode !== 'off' && (
              <>
                <strong className="credit">{money(history.balance)}</strong>
                <p>Available for bookings.</p>
                {!!history.allocated && (
                  <p>
                    {money(history.allocated)} reserved for shared trips. Manage reservations in
                    Friends.
                  </p>
                )}
                <div>
                  <BudgetButton />
                </div>
                <small>Credit card, Apple Pay or Google Pay where supported.</small>
                {history.mode === 'test' && (
                  <details>
                    <summary>Stripe sandbox checks</summary>
                    <p>Complete a deposit with each method. Only captured Stripe payments count.</p>
                    {['Card', 'Apple Pay', 'Google Pay'].map((method) => {
                      const verified = rows.some(
                        (order) =>
                          order.kind === 'fund' &&
                          order.method === 'stripe' &&
                          order.status === 'confirmed' &&
                          order.reference === method &&
                          !order.reversed_cents,
                      );
                      return (
                        <p key={method}>
                          {method} · {verified ? 'Verified' : 'Not verified'}
                        </p>
                      );
                    })}
                  </details>
                )}
                {cart.length > 0 && (
                  <section className="holding-cart" aria-label="Holding cart">
                    <div className="tw-between">
                      <h3>Holding cart</h3>
                      <strong>{money(cart.reduce((n, o) => n + o.amount, 0))} pending</strong>
                    </div>
                    <p>Deposits only count toward your budget after payment is collected.</p>
                    {cart.map((o) => (
                      <div className="deposit" key={o.id}>
                        <strong>
                          {money(o.amount)} ·{' '}
                          {o.status === 'processing' ? 'Verifying payment' : 'Awaiting payment'}
                        </strong>
                        {o.status === 'quoted' && (
                          <small>Review by {new Date(o.expires).toLocaleTimeString()}</small>
                        )}
                        <div>
                          {o.status !== 'processing' && (
                            <>
                              <BudgetButton
                                resume={{ ...o, mode: history.mode, balance: history.balance }}
                              />
                              <button
                                className="account-control"
                                disabled={busy}
                                onClick={() => update(o, true)}
                              >
                                {o.status === 'quoted' ? 'Remove' : 'Cancel checkout'}
                              </button>
                            </>
                          )}
                          {o.status !== 'quoted' && (
                            <button
                              className="account-control"
                              disabled={busy}
                              onClick={() => update(o)}
                            >
                              Check payment
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </section>
                )}
              </>
            )}
            {!wallet && !rows.length && (
              <p>No bookings yet. Choose Book trip on a recommendation to get started.</p>
            )}
            {rows.map((o) => (
              <details key={o.id} open={o.id === id || undefined}>
                <summary>
                  {o.items[0]?.name ?? orderTitles[o.kind]}
                  {o.items.length > 1 ? ' + ' + (o.items.length - 1) : ''} ·{' '}
                  {o.status.replace('_', ' ')} {o.amount > 0 && '· ' + money(o.amount)}
                </summary>
                {!!o.reversed_cents && <p>Reversed or on hold: {money(o.reversed_cents)}</p>}
                <small>
                  {new Date(o.created).toLocaleString()} ·{' '}
                  {o.method === 'wallet' ? 'Wallet' : 'Stripe'}
                  {o.reference ? ' · ' + o.reference : ''}
                </small>
                {o.items.map((i, n) => (
                  <p key={n}>
                    {i.day}
                    {i.until ? ' – ' + i.until : ''} {i.start} · {i.name}
                    {i.room && ' · ' + i.room} · {money(i.cents!)}
                  </p>
                ))}
                {o.kind === 'esim' && <Link href="/account/esim">Manage eSIM →</Link>}
                {o.kind !== 'esim' &&
                  ['checkout', 'processing', 'refund_pending'].includes(o.status) && (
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
    </SectionCard>
  );
}
