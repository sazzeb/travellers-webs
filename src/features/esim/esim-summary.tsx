import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import {
  carrier,
  currentBundles,
  formatQuantity,
  getRemainingData,
  type EsimAccount,
} from './carrier';

export function EsimSummary() {
  const [account, setAccount] = useState<EsimAccount>();
  useEffect(() => {
    let active = true;
    void carrier<EsimAccount>()
      .then((a) => {
        if (active) setAccount(a);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const line =
    account?.profiles?.find((p) => p.snapshot?.state === 'active' && currentBundles(p).length) ??
    account?.profiles?.[0];
  const data = line && getRemainingData(line);
  const percent =
    data?.initialAmount && data.remainingAmount != null && !data.unlimited
      ? Math.max(0, Math.min(100, Math.round((data.remainingAmount / data.initialAmount) * 100)))
      : null;
  return (
    <div className="tw-row tw-data">
      <div
        className="tw-ring"
        style={{
          background: 'conic-gradient(var(--accent) ' + (percent ?? 0) + '%,var(--line) 0)',
        }}
      >
        <strong>{percent === null ? <Icon name="phone" size={30} /> : percent + '%'}</strong>
      </div>
      <div>
        <strong>
          {line
            ? (account?.test ? 'Test eSIM ••' : 'eSIM ••') +
              line.suffix +
              ' · ' +
              (line.synced ? line.snapshot?.state : 'Refresh required')
            : account?.profiles
              ? 'No eSIM yet'
              : 'Travel eSIM'}
        </strong>
        <small>
          {data?.unlimited
            ? 'Unlimited data'
            : data?.remainingAmount != null
              ? formatQuantity(data.remainingAmount, data.unit) + ' left at last sync'
              : line
                ? 'Open for usage and coverage'
                : 'Find a plan for your route.'}
        </small>
      </div>
    </div>
  );
}
