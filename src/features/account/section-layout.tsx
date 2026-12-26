import Link from 'next/link';
import type { ReactNode } from 'react';
import { Box, Row, Pair, Options, dialog } from './section-controls';
import { TripsSection } from './trips-section';
import { WalletSection } from './wallet-section';
import { ActivityReminders } from './activity-reminders';
import type { PanelProps } from './section-props';
import './section-layout.scss';
const interests = [
  'Art & culture',
  'Local food',
  'Markets',
  'Shopping',
  'Nature',
  'Nightlife',
  'Live events',
  'History',
  'Wellness',
  'Sports',
];
export function SectionLayout(props: PanelProps & { content: ReactNode; side: ReactNode }) {
  const { section, data, edit, account, trip, content, side } = props;
  const prefs = data.preferences;
  const set = (key: string, value: string) => edit({ preferences: { ...prefs, [key]: value } });
  const field = (key: string, type = 'text', label = 'Edit') =>
    dialog(
      label,
      key,
      <form
        onSubmit={(e) => {
          e.preventDefault();
          set(key, String(new FormData(e.currentTarget).get('value')).trim());
        }}
      >
        <label>
          {key}
          <input name="value" type={type} defaultValue={prefs[key]} maxLength={100} />
        </label>
        <button className="tw-btn">Save</button>
      </form>,
    );
  function setting(title: string, info: string, enabled = false) {
    const payment = title === 'Payment reminders';
    return (
      <Row key={title} title={title} info={info}>
        <button
          role="switch"
          aria-label={title}
          aria-checked={payment ? data.reminders : prefs[title] === 'yes'}
          disabled={!enabled}
          title={enabled ? 'Saved on this device' : 'Not connected'}
          onClick={() =>
            payment
              ? edit({ reminders: !data.reminders })
              : set(title, prefs[title] === 'yes' ? '' : 'yes')
          }
        />
      </Row>
    );
  }
  const panel = <div className="tw-card tw-panel">{content}</div>;
  const secondary = <div className="tw-card tw-panel">{side}</div>;
  const controls = (label: string, title: string) =>
    dialog(label, title, content, section !== 'friends' && section !== 'esim');
  const tripLink = (
    <Link className="account-control" href="/account/trips">
      Open
    </Link>
  );
  if (section === 'trips') return <TripsSection {...props} panel={panel} />;
  if (section === 'wallet')
    return (
      <WalletSection
        {...props}
        panel={panel}
        goalEditor={field('Savings goal (USD)', 'number', 'Edit goal')}
      />
    );
  if (section === 'profile')
    return (
      <Pair
        left={
          <Box title="Personal details" action={controls('Edit profile', 'Edit profile')}>
            <Row title={account.name} info={account.email} icon="user" />
            <Row title="Home city" info={prefs['Home city'] || 'Not set'} icon="pin">
              {field('Home city')}
            </Row>
            <Row title="Display currency" info="USD" icon="wallet" />
          </Box>
        }
        right={
          <Box title="Travel documents">
            <Row
              icon="list"
              title={prefs['Expiration date'] ? 'Document expiration' : 'No document added'}
              info={prefs['Expiration date'] || 'Track expiration dates only'}
            >
              {field('Expiration date', 'date')}
            </Row>
            <p>Never enter real document numbers.</p>
          </Box>
        }
      />
    );
  if (section === 'preferences') {
    const selected = (prefs.interests || '').split('|').filter(Boolean);
    const basics = ['Accommodations', 'Travel party', 'Activities', 'Getting around'];
    return (
      <>
        <Pair
          left={
            <Box title="Your travel pace">
              <Options
                labels={['Slow', 'Balanced', 'Busy']}
                selected={[prefs.pace || 'Balanced']}
                choose={(x) => set('pace', x)}
              />
              <hr />
              <h3>Interests</h3>
              <Options
                labels={[
                  ...new Set([...interests, ...selected, prefs['Custom interest']].filter(Boolean)),
                ]}
                selected={selected}
                choose={(x) =>
                  set(
                    'interests',
                    (selected.includes(x)
                      ? selected.filter((v) => v !== x)
                      : [...selected, x]
                    ).join('|'),
                  )
                }
              />
              {field('Custom interest', 'text', '+ Add interests')}
            </Box>
          }
          right={
            <Box title="Travel needs">
              {setting('Step-free access', 'Prioritize accessible routes', true)}
              {setting('Quiet rooms', 'Prefer quieter accommodation', true)}
              <Row title="Food & allergies" info={prefs['Food & allergies'] || 'No preferences'}>
                {field('Food & allergies')}
              </Row>
              <p>Confirm accessibility and allergens with the venue before booking.</p>
            </Box>
          }
        />
        <Pair
          left={
            <>
              <Box title="Trip basics">
                {basics.map((x) => (
                  <Row key={x} icon="suitcase" title={x} info={prefs[x] || 'No preference'}>
                    {field(x, 'text', prefs[x] ? 'Edit' : '+ Add')}
                  </Row>
                ))}
              </Box>
              {panel}
            </>
          }
          right={
            <Box title="Your selections">
              <p>Saved on this device. Apply these preferences when searching.</p>
              <Row
                title="Trip basics"
                icon="suitcase"
                info={basics.filter((x) => prefs[x]).length + ' selections'}
              />
              <Row title="Interests & needs" icon="heart" info={selected.length + ' selections'} />
            </Box>
          }
        />
      </>
    );
  }
  if (section === 'notifications')
    return (
      <Pair
        left={
          <>
            <ActivityReminders account={account} trips={props.currentTrips} trip={trip} />
            <Box title="Other notifications">
              {setting('Booking changes', 'Schedule changes and cancellations')}
              {setting('Payment reminders', 'Show upcoming bills on the overview', true)}
              {setting('Travel check-ins', 'Reminders during your trip')}
              {setting('Weekend ideas', 'Suggestions based on your interests')}
              {setting('Push notifications', 'Device alerts')}
            </Box>
          </>
        }
        right={
          <Box title="Delivery schedule">
            <Row
              title="00:15"
              info="All activities for the day, with times and locations"
              icon="calendar"
            />
            <Row title="1 hour before" info="Next activity, location and directions" icon="clock" />
            <Row title="15 minutes before" info="Final reminder with directions" icon="bell" />
            <p>
              Times follow the destination. Activity reminders include overnight alerts and are not
              silenced by quiet hours.
            </p>
            <Row title="Quiet hours" info={prefs['Quiet hours'] || 'Off'} icon="moon">
              {field('Quiet hours')}
            </Row>
          </Box>
        }
      />
    );
  if (section === 'privacy')
    return (
      <Pair
        left={
          <Box title="Privacy">
            {setting('Shared itinerary', 'Default for new trip invitations')}
            {setting('Share check-ins', 'Let companions see shared stops')}
            {setting('Share saved lists', 'Include saved places in guest view')}
            {setting('Recap links', 'Allow link sharing for future recaps')}
            {setting('Share balances', 'Show group expenses only')}
            {setting('Use my preferences', 'Give the assistant access to travel preferences')}
            {content}
          </Box>
        }
        right={secondary}
      />
    );
  if (section === 'security')
    return (
      <Pair
        left={
          <Box title="Account security">
            <Row title="Passkey" info="Sign in with a trusted device">
              {controls('Manage', 'Passkey')}
            </Row>
            {setting('Two-step verification', 'Require a second sign-in check')}
            {setting('Confirm payments', 'Verify identity before each payment')}
          </Box>
        }
        right={secondary}
      />
    );
  if (section === 'connections')
    return (
      <Pair
        left={
          <Box title="Connected services">
            {setting('Calendar', 'Sync itinerary and booking dates')}
            {setting('Device wallet', 'Add tickets and passes')}
            {setting('Offline records', 'Keep a travel copy on this device')}
            <Row title="Google" info={account.googleLinked ? 'Connected' : 'Not connected'}>
              {controls('Manage', 'Google')}
            </Row>
          </Box>
        }
        right={secondary}
      />
    );
  if (section === 'friends')
    return (
      <Pair
        left={
          <>
            <Box title="Travel companions" action={controls('+ Add', 'Add companion')}>
              {data.friends.map((x, i) => (
                <Row key={i} title={x} icon="user" info={trip?.destination} />
              ))}
            </Box>
            <Box title="Group plans">
              <Row title={trip?.destination || 'Your trips'} icon="suitcase">
                {tripLink}
              </Row>
              {field('Suggested activity', 'text', '+ Suggest an activity')}
              {prefs['Suggested activity'] && <p>{prefs['Suggested activity']}</p>}
            </Box>
          </>
        }
        right={
          <>
            <Box title="Group balance">
              <Row title="Outstanding" info="No shared expenses" />
            </Box>
            <Box title="Sharing">
              <p>Your wallet and private notes stay private.</p>
              <Link href="/account/privacy" className="account-control">
                Review privacy
              </Link>
            </Box>
          </>
        }
      />
    );
  if (section === 'esim')
    return (
      <Pair
        left={
          <>
            <Box title="Explore data plans">
              <Row title="Travel eSIMs" icon="phone">
                <Link className="account-control" href="/esim">
                  View plans
                </Link>
              </Row>
            </Box>
            <Box title="Installation" action={controls('Setup', 'Setup')}>
              <Row
                title="1. Check compatibility"
                info="Use an unlocked eSIM-compatible phone."
                icon="phone"
              />
              <Row
                title="2. Install the plan"
                info="Open cellular settings and choose Add eSIM."
                icon="grid"
              />
              <Row
                title="3. Set your data line"
                info="Select the travel line for mobile data. Follow the plan provider’s roaming instructions."
                icon="wifi"
              />
            </Box>
          </>
        }
        right={
          <>
            {secondary}
            <Box title="Data settings">
              {setting('Low data alerts', 'Notify at 20% remaining')}
              {setting('Expiry reminder', 'Two days before expiration')}
            </Box>
            <Box title="Plan history">
              <p>{data.plan || 'No plan added'}</p>
            </Box>
          </>
        }
      />
    );
  if (section === 'help')
    return (
      <Pair
        left={
          <>
            {panel}
            <Box title="My requests">
              <p>{prefs.Question || 'No open requests.'}</p>
            </Box>
          </>
        }
        right={
          <>
            <Box title="Travel advisor">
              <Row icon="user" title="Trip planning" info="Save a question on this device." />
              {field('Question', 'text', 'Draft a question')}
            </Box>
            <Box title="On-trip support">
              <p>For immediate danger call local emergency services.</p>
            </Box>
          </>
        }
      />
    );
  return <Pair left={panel} right={secondary} />;
}
