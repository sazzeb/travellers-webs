import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { Checkout } from './checkout-dialog';
import {
  bookings,
  inHoldingCart,
  pendingBookings,
  syncSaved,
  type BookingHistory,
  type BookingOrder,
  type BookingQuote,
} from './orders';

export const orderTitles = {
  booking: 'Booking',
  fund: 'Wallet deposit',
  card: 'Card setup',
  esim: 'eSIM plan',
};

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

export function useOrderLedger(user: string, scope: 'overview' | 'wallet' | 'bookings') {
  const params = useSearchParams();
  const id = scope === 'overview' ? null : params.get('order');
  const cancelled = params.get('cancel') === '1';
  const [history, setHistory] = useState<BookingHistory>();
  const [checked, setChecked] = useState<BookingOrder>();
  const latest = checked && (history?.orders.find((o) => o.id === checked.id) ?? checked);
  const notice = latest && orderTitles[latest.kind] + ' · ' + latest.status.replace('_', ' ');
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);
  const [busy, setBusy] = useState(false);
  const pending = history?.orders.some(inHoldingCart);
  useEffect(() => {
    if (scope === 'bookings') return;
    function refreshVisible() {
      if (!document.hidden) setVersion((v) => v + 1);
    }
    window.addEventListener('focus', refreshVisible);
    const timer = pending ? window.setInterval(refreshVisible, 15000) : undefined;
    return () => {
      window.removeEventListener('focus', refreshVisible);
      window.clearInterval(timer);
    };
  }, [pending, scope]);
  useEffect(() => {
    let active = true;
    async function load() {
      let verificationError = '';
      if (id && !version) {
        try {
          const order = await bookings<BookingOrder>('/refresh', { id, cancel: cancelled });
          if (active) setChecked(order);
        } catch {
          verificationError =
            'Payment not verified yet. Check the order status before trying again.';
        }
      }
      const result = await bookings();
      if (!active) return;
      setHistory(result);
      setError(verificationError);
      if (scope === 'bookings') await syncSaved(user, result.orders);
    }
    void load().catch((e) => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
    };
  }, [user, id, cancelled, version, scope]);
  async function update(order: BookingOrder, cancel = false) {
    setBusy(true);
    setError('');
    try {
      const result = await bookings<BookingOrder>('/refresh', { id: order.id, cancel });
      setChecked(result);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Order pending.');
    } finally {
      setBusy(false);
    }
  }
  return { history, id, busy, notice, error, reload, update };
}

export const WalletContext = createContext<
  | (ReturnType<typeof useOrderLedger> & {
      openBudget: (resume?: BookingQuote) => void;
    })
  | null
>(null);

export function WalletProvider({
  user,
  section,
  children,
}: {
  user: string;
  section: string;
  children: ReactNode;
}) {
  if (section !== 'wallet' && section !== 'overview') return children;
  return (
    <WalletLedger key={user} user={user} scope={section}>
      {children}
    </WalletLedger>
  );
}

function WalletLedger({
  user,
  scope,
  children,
}: {
  user: string;
  scope: 'wallet' | 'overview';
  children: ReactNode;
}) {
  const ledger = useOrderLedger(user, scope);
  const [action, setAction] = useState<{ resume?: BookingQuote }>();
  return (
    <WalletContext.Provider value={{ ...ledger, openBudget: (resume) => setAction({ resume }) }}>
      {children}
      {action && (
        <Checkout
          kind="fund"
          user={user}
          resume={action.resume}
          close={() => setAction(undefined)}
          onChange={ledger.reload}
        />
      )}
    </WalletContext.Provider>
  );
}

export function BudgetButton({
  children,
  resume,
}: {
  children?: ReactNode;
  resume?: BookingQuote;
}) {
  const { openBudget, busy } = useContext(WalletContext)!;
  return (
    <button
      type="button"
      className={resume ? 'account-control' : 'tw-btn'}
      aria-haspopup="dialog"
      disabled={busy}
      onClick={() => openBudget(resume)}
    >
      {children}
      {resume ? 'Continue payment' : 'Add a budget'}
    </button>
  );
}

export function useBudget(manualExpenses: number) {
  const ledger = useContext(WalletContext);
  const history = ledger?.history;
  if (!history || history.mode === 'off') return;
  return {
    mode: history.mode,
    funded: history.funded,
    reserved: history.reserved,
    spent: history.funded - history.balance - history.reserved + manualExpenses,
    remaining: history.balance - manualExpenses,
  };
}
