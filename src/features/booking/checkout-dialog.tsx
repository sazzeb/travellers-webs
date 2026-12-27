import { createPortal } from 'react-dom';
import { BudgetInput } from './budget-input';
import { bookingItemId, formatUsd, type BookingHistory } from './orders';
import { type CheckoutProps, useCheckout } from './use-checkout';

export function TestNotice({ mode }: { mode: BookingHistory['mode'] }) {
  if (mode === 'live') return null;
  return (
    <p className="booking-notice">
      {mode === 'off'
        ? 'Stripe checkout is not connected. Payments are unavailable.'
        : 'Stripe sandbox · Test payments and bookings only.'}
    </p>
  );
}

const checkoutTitles = { booking: 'Book your trip', fund: 'Add a budget' };

export function Checkout(props: CheckoutProps) {
  const { kind, items = [], stay, close } = props;
  const {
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
  } = useCheckout(props);
  return createPortal(
    <dialog
      className="tw-checkout"
      ref={dialog}
      aria-label={checkoutTitles[kind]}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit(false);
        }}
      >
        <header>
          <div>
            <small>TRAVELWISE · {stay?.destination || 'WALLET'}</small>
            <h2>
              {completedOrder
                ? confirmed
                  ? history?.mode === 'test'
                    ? 'Test complete'
                    : 'Confirmed'
                  : 'Order status'
                : quote
                  ? kind === 'fund'
                    ? 'Holding cart'
                    : 'Review & pay'
                  : checkoutTitles[kind]}
            </h2>
          </div>
          <button type="button" aria-label="Close checkout" disabled={busy} onClick={close}>
            ×
          </button>
        </header>
        {history && (booking || history.mode === 'off' || completedOrder) && (
          <TestNotice mode={history.mode} />
        )}
        {!history && !error && <p role="status">Checking availability…</p>}
        {history &&
          history.mode !== 'off' &&
          (completedOrder ? (
            <>
              <p>
                {confirmed
                  ? booking
                    ? 'Booking confirmed · ' + completedOrder.reference
                    : formatUsd(total - (completedOrder.reversed_cents ?? 0)) +
                      ' added to your booking balance and trip budget.'
                  : 'Order: ' + completedOrder.status.replace('_', ' ')}
              </p>
              {booking && confirmed && !error && <p>Your recommendation is in Saved.</p>}
              <a href={booking ? '/account/trips?tab=booking' : '/account/wallet'}>
                {booking ? 'View Plan & booking' : 'View wallet'} →
              </a>
            </>
          ) : expired ? (
            <p role="status">This deposit expired. Close the holding cart and add funds again.</p>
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
                      {eligibleItems.length > 0 && (
                        <button
                          className="select-all"
                          type="button"
                          onClick={() =>
                            setSelectedItemIds(
                              selectedItems.length === eligibleItems.length
                                ? []
                                : eligibleItems.map(bookingItemId),
                            )
                          }
                        >
                          {selectedItems.length === eligibleItems.length
                            ? 'Clear selection'
                            : 'Select all'}{' '}
                          · {eligibleItems.length}
                        </button>
                      )}
                    </>
                  )}
                  <div className="booking-lines">
                    {(quote?.items ?? items).map((item) => {
                      const id = bookingItemId(item),
                        taken = reservedItemIds.has(id);
                      return (
                        <label key={id}>
                          {!quote && (
                            <input
                              type="checkbox"
                              disabled={busy || taken || requiresSupplierQuote(item)}
                              checked={
                                !taken &&
                                !requiresSupplierQuote(item) &&
                                selectedItemIds.includes(id)
                              }
                              onChange={(e) =>
                                setSelectedItemIds(
                                  e.target.checked
                                    ? [...selectedItemIds, id]
                                    : selectedItemIds.filter((k) => k !== id),
                                )
                              }
                            />
                          )}
                          <span>
                            <strong>
                              {item.name}
                              {item.room && ' · ' + item.room}
                            </strong>
                            <small>
                              {item.day}
                              {item.until ? ' – ' + item.until : ''} {item.start} · {item.guests}{' '}
                              {item.guests === 1 ? 'guest' : 'guests'}
                              {item.rooms
                                ? ' · ' + item.rooms + (item.rooms === 1 ? ' room' : ' rooms')
                                : ''}
                            </small>
                          </span>
                          <b>
                            {taken && !quote
                              ? 'Booked or pending'
                              : item.cents == null
                                ? 'Quote required'
                                : formatUsd(item.cents)}
                          </b>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
              {!booking && !quote && <BudgetInput disabled={busy} onAmount={setAmount} />}
              {!booking && (
                <p>
                  {quote
                    ? 'This deposit is pending. Your budget will update only after payment is collected.'
                    : 'Add your desired amount to your wallet to spend at your leisure.'}
                </p>
              )}
              <div className="booking-total" aria-live="polite">
                <span>
                  {!booking ? 'Wallet credit · USD' : quote ? 'Total · USD' : 'Estimated total'}
                </span>
                <strong>
                  {!booking && !total
                    ? '—'
                    : !quote && selectedItems.some((item) => item.cents == null)
                      ? 'Request quote'
                      : formatUsd(total)}
                </strong>
              </div>
              {(quote || !booking) && (
                <fieldset disabled={busy}>
                  <legend>Payment method</legend>
                  <label>
                    <input
                      type="radio"
                      name="method"
                      checked={method === 'stripe'}
                      onChange={() => setMethod('stripe')}
                    />
                    Card, Apple Pay or Google Pay
                  </label>
                  {booking && quote && (
                    <label>
                      <input
                        type="radio"
                        name="method"
                        disabled={quote.balance < total}
                        checked={method === 'wallet'}
                        onChange={() => setMethod('wallet')}
                      />
                      Wallet · {formatUsd(quote.balance)}
                      {quote.balance < total ? ' (insufficient funds)' : ''}
                    </label>
                  )}
                  {method === 'stripe' && (
                    <small>
                      Choose your payment method and review the final currency and amount on Stripe.
                      Wallets and local currencies depend on your device and region.
                    </small>
                  )}
                </fieldset>
              )}
              {quote && quote.status !== 'checkout' && (
                <small>
                  Review by {new Date(quote.expires).toLocaleTimeString()}.
                  {booking ? ' Confirmed bookings automatically save this recommendation.' : ''}
                </small>
              )}
              {quote && kind !== 'fund' && (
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
              {!booking && history.mode !== 'live' && (
                <small className="budget-test">Stripe sandbox · Test payments only.</small>
              )}
              <button
                type="submit"
                className="pay"
                disabled={busy || (booking ? !selectedItems.length : !total)}
              >
                {busy
                  ? 'Please wait…'
                  : !booking
                    ? 'Make payment now'
                    : !quote
                      ? 'Review booking'
                      : method === 'wallet'
                        ? 'Pay from wallet · ' + formatUsd(total)
                        : 'Continue to Stripe'}
              </button>
              {!booking && !quote && (
                <button
                  className="select-all"
                  type="button"
                  onClick={() => void submit(true)}
                  disabled={busy || !total}
                >
                  Add to holding cart
                </button>
              )}
            </>
          ))}
        {error && <p role="alert">{error}</p>}
      </form>
    </dialog>,
    document.body,
  );
}
