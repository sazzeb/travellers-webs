import { useState, useEffect } from 'react';
import { CountryFlag, flagEmoji } from '@/components/ui/country-flag';
import { SectionCard } from '../account/section-controls';
import { PlanDetails } from './plan-details';
import {
  carrier,
  getLineCoverage,
  formatPlanPrice,
  formatQuantity,
  getRemainingData,
  type EsimProfile,
  type EsimAccount,
  type EsimInstallation,
} from './carrier';
import { UsageMeter } from './usage-meter';
import { InstallationDetails } from './installation-details';

type LineProps = {
  hidden: boolean;
  account: EsimAccount;
  line: EsimProfile;
  busy: boolean;
  run: (task: () => Promise<void>) => Promise<void>;
  reload: () => Promise<EsimAccount>;
  setSelected: (id: string) => void;
};

export function Line({ account, line, busy, run, reload, setSelected, hidden }: LineProps) {
  const [country, select] = useState('');
  const [install, show] = useState<EsimInstallation>();
  const [syncError, setSyncError] = useState(false);
  const id = line.id;
  const info = line.snapshot;
  const location = info?.location;
  const plans = getLineCoverage(account, line);
  const code = country || location?.country;
  const covered = plans.filter((p) => code && p.countries.includes(code));
  const networks = Array.from(new Set(covered.flatMap((p) => p.networks[code!] ?? [])));
  const data = getRemainingData(line);
  const suspended = info?.state === 'suspended';
  const active = info?.state === 'active';
  async function sync() {
    setSyncError(false);
    await carrier('/sync', { id });
    await reload();
  }
  useEffect(() => {
    if (!install) return;
    const hide = () => show(undefined);
    const timer = window.setTimeout(hide, 120000);
    document.addEventListener('visibilitychange', hide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [install]);
  useEffect(() => {
    if (!account.connected || busy) return;
    const due = (line.synced ? Date.parse(line.synced) : 0) + 300000;
    const wait = Math.max(0, due - Date.now());
    let active = true;
    let running = false;
    const refresh = () => {
      if (!active || running || document.hidden || Date.now() < due) return;
      running = true;
      void carrier('/sync', { id })
        .then(async () => {
          if (active) {
            setSyncError(false);
            await reload();
          }
        })
        .catch(() => {
          if (active) setSyncError(true);
        })
        .finally(() => {
          running = false;
        });
    };
    const timer = window.setTimeout(refresh, wait + 100);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', refresh);
      window.clearTimeout(timer);
    };
  }, [account.connected, id, line.synced, busy, reload]);
  return (
    <SectionCard
      title={(account.test ? 'My test eSIM · ••' : 'My eSIM · ••') + line.suffix}
      action={
        <button className="account-control" disabled={busy} onClick={() => void run(sync)}>
          Refresh usage
        </button>
      }
    >
      <div className="tw-panel">
        {account.profiles.length > 1 && (
          <label>
            Manage line
            <select value={line.id} disabled={busy} onChange={(e) => setSelected(e.target.value)}>
              {account.profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  eSIM ••{p.suffix}
                </option>
              ))}
            </select>
          </label>
        )}
        <div>
          <strong>
            {line.synced ? info?.state : 'Awaiting carrier status'}{' '}
            {info?.installation && '· ' + info.installation}
          </strong>
          {info?.number && <p>{info.number}</p>}
          {line.synced && <small>Last sync: {new Date(line.synced).toLocaleString()}</small>}
          {syncError && <p role="alert">Carrier refresh failed. Readings may be outdated.</p>}
        </div>
        <div className="sim-chips">
          {!account.test && (info?.installation === 'Released' || !info) && (
            <button
              className="account-control"
              disabled={busy}
              onClick={() =>
                install
                  ? show(undefined)
                  : void run(async () => show(await carrier<EsimInstallation>('/install', { id })))
              }
            >
              {install ? 'Hide installation details' : 'Install eSIM'}
            </button>
          )}
          {(active || suspended) && line.synced && (
            <button
              className="account-control"
              disabled={busy}
              onClick={() => {
                if (
                  active &&
                  !confirm(
                    'Turn off network service? Use Wi-Fi or another line to reconnect. Plan expiry continues.',
                  )
                )
                  return;
                void run(async () => {
                  await carrier('/service', { id, suspend: active });
                  await reload();
                  await sync();
                });
              }}
            >
              {suspended ? 'Turn service on' : 'Turn service off'}
            </button>
          )}
        </div>
        {install && <InstallationDetails details={install} />}
        <section className="sim-offer">
          <strong>Roaming</strong>
          <p>
            {location ? (
              <>
                Last connected: <CountryFlag code={location.country} />
                {account.countries[location.country] || location.country}
                {location.network ? ' · ' + location.network : ''}
              </>
            ) : (
              'No network reported yet.'
            )}
          </p>
          {location?.seen && <small>{new Date(location.seen).toLocaleString()}</small>}
          <label>
            Check country
            <select value={country} onChange={(e) => select(e.target.value)}>
              <option value="">Automatic · last network</option>
              {Object.entries(account.countries)
                .sort((a, b) => a[1].localeCompare(b[1]))
                .map(([c, name]) => (
                  <option key={c} value={c} aria-label={name}>
                    {flagEmoji(c)} {name}
                  </option>
                ))}
            </select>
          </label>
          {suspended && <p>Service is off. Turn it on to connect.</p>}
          {code && (
            <p>
              {covered.length
                ? 'Covered by ' +
                  covered.map((p) => p.name).join(', ') +
                  (networks.length ? ' · ' + networks.join(', ') : '')
                : 'No active or queued coverage confirmed here.'}
            </p>
          )}
          <small>
            This checks coverage only. Your phone selects the network. No additional plan is
            purchased.
          </small>
        </section>
        {!info?.bundles.length && <p>No bundle usage reported yet.</p>}
        {info?.bundles.map((b, i) => {
          const receipt = account.orders.find(
            (o) =>
              o.profile === id &&
              o.status === 'confirmed' &&
              (b.order ? o.id === b.order : o.plan.code === b.code),
          );
          return (
            <details
              className="sim-offer"
              key={b.code + i}
              open={['active', 'queued'].includes(b.state)}
            >
              <summary>
                {receipt?.plan.name ?? b.code} · {b.state}
              </summary>
              {b.starts && (
                <small>
                  {b.state === 'queued' ? 'Starts' : 'Started'}{' '}
                  {new Date(b.starts).toLocaleString()}
                </small>
              )}
              {b.ends && <small>Ends {new Date(b.ends).toLocaleString()}</small>}
              {b.meters.map((meter, j) => (
                <UsageMeter key={j} meter={meter} />
              ))}
              {!b.meters.some((m) => m.type === 'VOICE') && (
                <small>No cellular voice counter reported. App calls use data.</small>
              )}
              {receipt && (
                <PlanDetails
                  plan={receipt.plan}
                  total={!hidden && b.order ? formatPlanPrice(receipt.amount) : undefined}
                  names={account.countries}
                  route={code ? [code] : []}
                />
              )}
            </details>
          );
        })}
        <details className="sim-offer">
          <summary>Audio & video usage</summary>
          <p>
            Music and video share the data allowance. The carrier doesn’t separate them. Enter the
            usage shown by your device for this line. These readings do not reduce the balance
            again.
          </p>
          {line.readings_at && (
            <small>Device readings · {new Date(line.readings_at).toLocaleString()}</small>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const values = new FormData(e.currentTarget);
              void run(async () => {
                await carrier('/media', {
                  id,
                  audio: Number(values.get('audio')),
                  video: Number(values.get('video')),
                });
                await reload();
              });
            }}
          >
            <label>
              Audio used (MB)
              <input
                required
                type="number"
                min="0"
                max="1000000000"
                name="audio"
                defaultValue={line.readings_at ? line.audio_mb : ''}
              />
            </label>
            <label>
              Video used (MB)
              <input
                required
                type="number"
                min="0"
                max="1000000000"
                name="video"
                defaultValue={line.readings_at ? line.video_mb : ''}
              />
            </label>
            <button disabled={busy} className="account-control">
              Save device readings
            </button>
          </form>
          {data && !data.unlimited && data.remainingAmount != null && data.remainingAmount >= 0 && (
            <p>
              Estimate for {formatQuantity(data.remainingAmount, 'MB')} on one bundle:{' '}
              {Math.floor((data.remainingAmount * 8) / 0.128 / 60)} min of audio at 128 kbps or{' '}
              {Math.floor((data.remainingAmount * 8) / 3 / 60)} min of video at 3 Mbps. Actual usage
              varies.
            </p>
          )}
        </details>
      </div>
    </SectionCard>
  );
}
