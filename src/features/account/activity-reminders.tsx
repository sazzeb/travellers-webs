import { useState, useEffect } from 'react';
import Link from 'next/link';
import { currentSearch } from '../recommendations/search-result';
import { restoreArchive } from './trip-archive';
import { reminderPlan, reminders, rememberSchedule, type ReminderStatus } from './reminder-api';
import type { PanelProps } from './section-props';
import { SectionCard, SettingsRow } from './section-controls';
import { tripTitle } from './trip-history';

import './activity-reminders.scss';

export function ActivityReminders({
  account,
  trips,
  trip,
}: Pick<PanelProps, 'account' | 'trips' | 'trip'>) {
  const [status, setStatus] = useState<ReminderStatus>();
  const [selected, select] = useState('');
  const [email, setEmail] = useState(false);
  const [sms, setSms] = useState(false);
  const [phone, setPhone] = useState('');
  const [challenge, setChallenge] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const chosen = trips.find((t) => t.id === selected) ?? trip;
  const existing = status?.trips.find((t) => t.trip_id === chosen?.id);
  useEffect(() => {
    let active = true;
    reminders()
      .then((value) => {
        if (active) {
          setStatus(value);
          if (!value.last4) setPhone(account.phone ?? '');
        }
      })
      .catch(() => {
        if (active) setError('Could not load activity reminders. Refresh to try again.');
      });
    return () => {
      active = false;
    };
  }, [account.id, account.phone]);

  async function run(action: () => Promise<string>) {
    setBusy(true);
    setMessage('');
    setError('');
    try {
      setMessage(await action());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  }
  async function schedule() {
    if (!chosen) throw new Error('Choose a saved trip.');
    const { result } = await restoreArchive(
      account.id,
      'saved',
      { id: chosen.id, created: chosen.savedAt, stays: [chosen] },
      currentSearch(account.scope ?? ''),
    );
    const stay = result.recommendations[0] ?? result.alternatives?.[0];
    if (!stay) throw new Error('This itinerary is unavailable.');
    const updated = await reminders('', reminderPlan(stay, { email, sms }));
    setStatus(updated);
    rememberSchedule(account.id, chosen.id, true);
    return 'Activity reminders scheduled for ' + chosen.name + '.';
  }
  return (
    <SectionCard title="Activity reminders">
      {!status && !error && <p role="status">Loading delivery options…</p>}
      {status && (
        <>
          <p>
            Get your daily itinerary at 00:15, then reminders 1 hour before each activity and again
            15 minutes before it starts.
          </p>
          {trips.length ? (
            <fieldset disabled={busy} className="reminder-controls">
              <label>
                Saved trip
                <select
                  value={chosen?.id}
                  onChange={(e) => {
                    select(e.target.value);
                    setMessage('');
                    setError('');
                    setEmail(false);
                    setSms(false);
                  }}
                >
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {tripTitle(t)} · {t.days[0]?.date || 'Flexible'}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={email}
                  disabled={!status.available.email}
                  onChange={(e) => setEmail(e.target.checked)}
                />{' '}
                Email · {account.email}
                {!status.available.email && ' (unavailable)'}
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={!status.available.sms}
                  checked={sms}
                  onChange={(e) => setSms(e.target.checked)}
                />{' '}
                Text messages {status.last4 && '· ending in ' + status.last4}
              </label>
              {!status.available.sms && <small>SMS delivery is not configured yet.</small>}
              {sms && (
                <>
                  <small>Message and data rates may apply. Cancel below to stop reminders.</small>
                  {!status.last4 || phone || challenge ? (
                    <>
                      <label>
                        Mobile number with country code
                        <input
                          type="tel"
                          autoComplete="tel"
                          placeholder="+1 555 123 4567"
                          value={phone}
                          onChange={(e) => {
                            setPhone(e.target.value);
                            setChallenge('');
                            setCode('');
                          }}
                        />
                      </label>
                      {status.last4 && (
                        <small>Verifying a different number cancels existing text schedules.</small>
                      )}
                      <button
                        className="account-control"
                        type="button"
                        disabled={!/^\+[1-9]\d{7,14}$/.test(phone.replace(/[\s()-]/g, ''))}
                        onClick={() =>
                          run(async () => {
                            const result = await reminders<{ challenge: string }>('/phone', {
                              phone: phone.replace(/[\s()-]/g, ''),
                            });
                            setChallenge(result.challenge);
                            setCode('');
                            return 'Enter the six-digit code sent to your phone.';
                          })
                        }
                      >
                        {challenge ? 'Resend code' : 'Send verification code'}
                      </button>
                      {challenge && (
                        <>
                          <label>
                            Verification code
                            <input
                              inputMode="numeric"
                              autoComplete="one-time-code"
                              maxLength={6}
                              value={code}
                              onChange={(e) => setCode(e.target.value)}
                            />
                          </label>
                          <button
                            className="account-control"
                            disabled={!/^\d{6}$/.test(code)}
                            onClick={() =>
                              run(async () => {
                                setStatus(await reminders('/verify', { challenge, code }));
                                setChallenge('');
                                setCode('');
                                setPhone('');
                                return 'Phone verified. Save your reminders below.';
                              })
                            }
                          >
                            Verify phone
                          </button>
                        </>
                      )}
                    </>
                  ) : (
                    <button
                      className="account-control"
                      onClick={() => setPhone(account.phone || '+')}
                    >
                      Change number
                    </button>
                  )}
                </>
              )}
              <small>
                TravelWise stores the saved trip’s activities, times and locations to send
                reminders. The daily list includes optional ideas. Only timed activities get
                reminders. Temporary edits aren’t included.
              </small>
              <button
                type="button"
                className="tw-btn"
                disabled={(!email && !sms) || (sms && (!status.last4 || !!phone || !!challenge))}
                onClick={() => run(schedule)}
              >
                {existing ? 'Replace reminders' : 'Schedule reminders'}
              </button>
            </fieldset>
          ) : (
            <p>
              <Link href="/account/trips?tab=search">Save a trip</Link> to schedule activity
              reminders.
            </p>
          )}
          {status.trips.length > 0 && <h3 className="reminder-list-title">Scheduled trips</h3>}
          {status.trips.map((t) => (
            <SettingsRow
              key={t.trip_id}
              title={t.title}
              info={[
                [t.email ? 'Email' : '', t.sms ? 'SMS' : ''].filter(Boolean).join(' + '),
                'Next: ' +
                  new Date(t.next_at).toLocaleString(undefined, {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }) +
                  ' (device time)',
              ].join(' · ')}
            >
              <button
                className="account-control"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    setStatus(await reminders('/cancel', { trip_id: t.trip_id }));
                    rememberSchedule(account.id, t.trip_id, false);
                    return 'Reminders canceled for ' + t.title + '.';
                  })
                }
              >
                Cancel reminders
              </button>
            </SettingsRow>
          ))}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </SectionCard>
  );
}
