import { useCallback, useEffect, useState } from 'react';
import { bookings } from '../booking/orders';
import { carrier, type EsimAccount } from './carrier';

export function useEsimAccount() {
  const [account, setAccount] = useState<EsimAccount>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState('');
  const line = account?.profiles.find((p) => p.id === selected) ?? account?.profiles[0];
  const reload = useCallback(async function reload() {
    const loadedAccount = await carrier<EsimAccount>();
    setAccount(loadedAccount);
    return loadedAccount;
  }, []);
  async function run(task: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await task();
    } catch (e) {
      setError((e as Error).message || 'Please refresh your account.');
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    let active = true;
    async function load() {
      let loadedAccount = await carrier<EsimAccount>();
      if (!active) return;
      const query = new URLSearchParams(window.location.search);
      const id = query.get('order');
      const order =
        loadedAccount.test &&
        loadedAccount.orders.find((o) => o.id === id && o.method === 'stripe');
      if (order) {
        try {
          if (order.status === 'checkout' || order.status === 'processing') {
            await bookings('/refresh', { id, cancel: query.get('cancel') === '1' });
            loadedAccount = await carrier<EsimAccount>();
          }
          if (!active) return;
          const receipt = loadedAccount.orders.find((o) => o.id === id);
          if (receipt?.status === 'confirmed' && receipt.profile) {
            setSelected(receipt.profile);
            setNotice('Test subscription confirmed. Your test line and receipt are ready.');
          } else {
            setNotice(
              receipt?.status === 'cancelled'
                ? 'Checkout cancelled. No subscription added.'
                : 'Payment not confirmed. Check Plan history before trying again.',
            );
          }
          window.history.replaceState(window.history.state, '', window.location.pathname);
        } catch {
          if (active)
            setError('Could not verify the payment. Check Plan history before paying again.');
        }
      }
      if (active) setAccount(loadedAccount);
    }
    void load().catch(() => {
      if (active) setError('Could not load your eSIM account.');
    });
    return () => {
      active = false;
    };
  }, []);
  async function buy(id: string) {
    let result;
    try {
      result = await carrier<{ status: string }>('/purchase', { id });
    } catch (e) {
      await reload();
      throw e;
    }
    const loadedAccount = await reload();
    const profile = loadedAccount.orders.find((o) => o.id === id)?.profile;
    if (result.status === 'confirmed' && profile) {
      setSelected(profile);
      if (loadedAccount.test) {
        setNotice('Test subscription confirmed. Your test line and receipt are ready.');
        return;
      }
      setNotice('Plan purchased. Check your line for installation and usage.');
      try {
        await carrier('/sync', { id: profile });
        await reload();
      } catch {
        setNotice(
          'Purchase confirmed. Usage is not available yet. Refresh the line instead of buying again.',
        );
      }
    } else
      setNotice(
        result.status === 'failed'
          ? 'Order declined. The wallet reservation was released.'
          : 'Waiting for carrier confirmation. Do not place another order.',
      );
  }

  return { account, busy, error, notice, setSelected, line, reload, run, buy };
}
