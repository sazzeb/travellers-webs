import Link from 'next/link';
import { formatPlanPrice, type EsimQuote, type PricedPlan } from './carrier';
import { activation } from './plan-details';

type PlanCheckoutReviewProps = {
  plan: PricedPlan;
  quote: EsimQuote;
  profileLabel: string;
  testMode: boolean;
  hidden: boolean;
  busy: boolean;
  paymentDisabled: boolean;
  onCancel: () => void;
  onWalletPayment: () => void;
  onStripePayment: () => void;
};

export function PlanCheckoutReview({
  plan,
  quote,
  profileLabel,
  testMode,
  hidden,
  busy,
  paymentDisabled,
  onCancel,
  onWalletPayment,
  onStripePayment,
}: PlanCheckoutReviewProps) {
  return (
    <div className="sim-review">
      <strong>
        {formatPlanPrice(quote.amount)} · {profileLabel}
      </strong>
      {plan.price?.currency === 'USD' && Math.round(plan.price.amount * 100) !== quote.amount && (
        <p role="alert">The price has changed. Review the new total before paying.</p>
      )}
      <p>
        {plan.days} days · {plan.countries.length} covered{' '}
        {plan.countries.length === 1 ? 'destination' : 'destinations'} ·{' '}
        {plan.autorenew ? 'Auto-renewal enabled' : 'One-time payment'}
      </p>
      <p>{activation(plan)} Expiration continues during suspension.</p>
      <small>
        Price valid until {new Date(quote.expires).toLocaleTimeString()}.
        {testMode
          ? ' No real charges or device installation.'
          : ' Use an unlocked eSIM-compatible phone.'}
      </small>
      {!hidden && <small>Available wallet balance: {formatPlanPrice(quote.balance)}</small>}
      {testMode && quote.amount >= 50 && (
        <>
          <button className="tw-btn" disabled={paymentDisabled} onClick={onStripePayment}>
            Pay {formatPlanPrice(quote.amount)} with Stripe · Test
          </button>
          <small>
            Use a Stripe test card. Apple Pay and Google Pay appear on eligible devices.
          </small>
        </>
      )}
      {quote.balance < quote.amount ? (
        <Link href="/account/wallet">Add funds to your wallet →</Link>
      ) : (
        <button className="tw-btn" disabled={paymentDisabled} onClick={onWalletPayment}>
          Pay {formatPlanPrice(quote.amount)} from {testMode ? 'test wallet' : 'wallet'}
        </button>
      )}
      <button disabled={busy} onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
