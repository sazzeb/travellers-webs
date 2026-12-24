import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AccountTripSearch } from './trip-search';
import { currentSearchesPath } from './sections';
import { captureSearch, type SearchSnapshot, type TripResult } from '../recommendations/search-result';
import { ResultView } from '@/app/search/recommendations/result-view';
import { TravelerId } from '../recommendations/traveler-id';
import { useEffect, useState, useRef, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { money } from './planner';
import type { PanelProps } from './section-panel';
import './section-layout.scss';

function Box({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="tw-card">
      <div className="tw-between">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}
function Row({
  title,
  info,
  icon,
  children,
}: {
  title: string;
  info?: string;
  icon?: string;
  children?: ReactNode;
}) {
  return (
    <div className="account-row">
      {icon && (
        <span>
          <Icon name={icon} />
        </span>
      )}
      <div>
        <strong>{title}</strong>
        {info && <small>{info}</small>}
      </div>
      {children}
    </div>
  );
}
function EditDialog({
  label,
  title,
  children,
}: {
  label: string;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="account-control"
        onClick={() => {
          setOpen(true);
          ref.current?.showModal();
        }}
      >
        {label}
      </button>
      <dialog className="account-edit" aria-label={title} ref={ref} onClose={() => setOpen(false)}>
        <div className="tw-between">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={() => ref.current?.close()}>
            <Icon name="close" />
          </button>
        </div>
        <div
          className="tw-panel"
          onSubmit={(e) => {
            if (e.defaultPrevented && title !== 'Setup' && title !== 'Add companion')
              ref.current?.close();
          }}
        >
          {open && children}
        </div>
      </dialog>
    </>
  );
}
function Options({
  labels,
  selected,
  choose,
}: {
  labels: string[];
  selected: string[];
  choose: (value: string) => void;
}) {
  return (
    <div className="account-options">
      {labels.map((label) => (
        <button key={label} aria-pressed={selected.includes(label)} onClick={() => choose(label)}>
          {label}
        </button>
      ))}
    </div>
  );
}
function Pair({ left, right }: { left: ReactNode; right: ReactNode }) {
  return (
    <div className="tw-summary">
      <div className="tw-stack">{left}</div>
      <div className="tw-stack">{right}</div>
    </div>
  );
}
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
const categories = ['Food', 'Transport', 'Activities', 'Other'];

export function SectionLayout({
  section,
  data,
  edit,
  account,
  trip,
  trips,
  today,
  children,
  content,
  side,
}: PanelProps & { content: ReactNode; side: ReactNode }) {
  const params = useSearchParams();
  const requestedTab = params.get('tab');
  const resultId = params.get('result');
  const searchTab = requestedTab === 'search';
  const searchesTab = requestedTab === 'searches';
  const searchesButton = useRef<HTMLButtonElement>(null);
  const [inMemory, setInMemory] = useState<SearchSnapshot>();
  function showResults(result: TripResult) {
    const { snapshot, stored } = captureSearch(result, account.scope ?? '');
    setInMemory(stored ? undefined : snapshot);
    window.history.pushState(null, '', currentSearchesPath(snapshot.id));
  }
  useEffect(() => {
    if (!searchesTab || !resultId) return;
    const button = searchesButton.current;
    button?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [searchesTab, resultId]);
  const [selectedTab, setTab] = useState('Current trips');
  const tab = searchTab ? 'Search new trips' : searchesTab ? 'Current searches' : selectedTab;
  function leaveSearch() {
    if (searchTab || searchesTab) window.history.pushState(null, '', '/account/trips');
  }
  const [wallet, setWallet] = useState('Spending');
  const [filter, setFilter] = useState('All');
  const [query, setQuery] = useState('');
  const prefs = data.preferences;
  const set = (key: string, value: string) => edit({ preferences: { ...prefs, [key]: value } });
  const amount = (n: number) => (data.hidden ? '••••' : money(n));
  const form = (label: string, title: string, body: ReactNode) => (
    <EditDialog {...{ label, title }}>{body}</EditDialog>
  );
  const field = (key: string, type = 'text', label = 'Edit') =>
    form(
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
  const controls = (label: string, title: string) => form(label, title, content);
  const tripLink = (
    <Link className="account-control" href="/account/trips">
      Open
    </Link>
  );
  const crew = (
    <Box title="Travel crew" action={<Link href="/account/friends">Manage ↗</Link>}>
      <Row
        icon="friends"
        title={data.friends.length + ' companions'}
        info={data.friends.join(', ')}
      />
    </Box>
  );
  if (section === 'trips') {
    const names = [
      'Search new trips',
      'Current trips',
      'Current searches',
      'Past trips',
      'Plans & bookings',
      'Saved',
      'Journal',
    ];
    const results = trips.filter(
      (item) =>
        (query ||
          tab === 'Saved' ||
          tab === 'Plans & bookings' ||
          (tab === 'Past trips') ===
            Boolean(item.days.at(-1)?.date && item.days.at(-1)!.date < today)) &&
        [
          item.name,
          item.destination,
          item.country,
          ...item.days.flatMap((d) => d.stops.map((s) => s.name)),
        ]
          .join(' ')
          .toLowerCase()
          .includes(query.toLowerCase()),
    );
    const saved = (
      <Box
        title={query ? 'Search results' : tab === 'Current trips' ? 'Saved & active trips' : tab}
        action={<Link href="/account/trips?tab=search">+ Plan trip</Link>}
      >
        {results.map((item) => (
          <Row key={item.id} title={item.destination} info={item.name} icon="suitcase">
            <button
              className="account-control"
              onClick={() => {
                edit({ featured: item.id });
                setQuery('');
                setTab('Current trips');
              }}
            >
              View
            </button>
          </Row>
        ))}
        {!results.length && (
          <p>{query ? 'No matching saved trips.' : 'Save a search as a trip to keep it here.'}</p>
        )}
      </Box>
    );
    return (
      <>
        <form
          className="account-find"
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            leaveSearch();
            setQuery(String(new FormData(e.currentTarget).get('search')).trim());
          }}
        >
          <Icon name="search" />
          <input
            name="search"
            type="search"
            aria-label="Search your trips"
            placeholder="Search trips, stays, activities or destinations"
            onChange={(e) => {
              if (!e.target.value) setQuery('');
            }}
          />
          <button className="tw-btn">Search</button>
        </form>
        <div className="account-segments">
          {names.map((label) =>
            label === 'Journal' ? (
              <Link key={label} href="/account/journal">
                {label}
              </Link>
            ) : (
              <button
                key={label}
                ref={label === 'Current searches' ? searchesButton : undefined}
                aria-pressed={tab === label}
                onClick={() => {
                  setQuery('');
                  if (label === 'Search new trips') {
                    if (!searchTab) window.history.pushState(null, '', '/account/trips?tab=search');
                  } else if (label === 'Current searches') {
                    if (!searchesTab) window.history.pushState(null, '', currentSearchesPath());
                  } else {
                    leaveSearch();
                    setTab(label);
                  }
                }}
              >
                {label}
              </button>
            ),
          )}
        </div>
        {searchTab ? (
          <AccountTripSearch scope={account.scope ?? ''} dark={data.dark} onResult={showResults} />
        ) : searchesTab ? (
          <TravelerId.Provider value={account.id}>
            <ResultView scope={account.scope} embedded inMemory={inMemory} />
          </TravelerId.Provider>
        ) : (
          <Pair
            left={
              query ? (
                saved
              ) : tab === 'Current trips' ? (
                <>
                  {children}
                  {saved}
                  {panel}
                </>
              ) : (
                saved
              )
            }
            right={
              <>
                <Box title="Trip details">
                  <Row
                    title={trip?.destination || 'No saved trip'}
                    info={trip?.name}
                    icon="calendar"
                  />
                  <Row title="Trip spending" info={amount(data.spent)} icon="wallet">
                    <Link href="/account/wallet">Wallet</Link>
                  </Row>
                  <Row title="Trip reminders" info="Manage booking alerts" icon="bell">
                    <Link href="/account/notifications">Edit</Link>
                  </Row>
                </Box>
                {crew}
              </>
            }
          />
        )}
      </>
    );
  }
  if (section === 'wallet') {
    const record = (bill: boolean) =>
      form(
        bill ? '+ Bill' : '+ Expense',
        bill ? 'Add bill' : 'Add expense',
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const entry = {
              name: String(f.get('name')),
              amount: Math.round(Number(f.get('price')) * 100),
              date: String(f.get('date')),
            };
            if (bill)
              edit({ bills: [...data.bills, entry].sort((a, b) => a.date.localeCompare(b.date)) });
            else
              edit({
                expenses: [{ ...entry, category: String(f.get('category')) }, ...data.expenses],
                spent: data.spent + entry.amount,
              });
            e.currentTarget.reset();
          }}
        >
          <label>
            Name
            <input required name="name" maxLength={80} />
          </label>
          <label>
            Amount (USD)
            <input required type="number" min=".01" step=".01" name="price" />
          </label>
          <label>
            Date
            <input required name="date" type="date" defaultValue={today} />
          </label>
          {!bill && (
            <label>
              Category
              <select name="category">
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
          <button className="tw-btn">Save</button>
        </form>,
      );
    const list = data.expenses.filter((x) => filter === 'All' || x.category === filter);
    return (
      <>
        <Options
          labels={['Spending', 'Bills', 'Savings goals']}
          selected={[wallet]}
          choose={setWallet}
        />
        <Pair
          left={
            <>
              {children}
              {wallet === 'Spending' ? (
                <Box title="Transactions" action={record(false)}>
                  <Options labels={['All', ...categories]} selected={[filter]} choose={setFilter} />
                  {list.map((x, i) => (
                    <Row key={i} title={x.name} info={x.date + ' · ' + x.category} icon="wallet">
                      {amount(x.amount)}
                    </Row>
                  ))}
                  {!list.length && <p>No expenses in this category.</p>}
                </Box>
              ) : wallet === 'Bills' ? (
                <Box title="Upcoming bills" action={record(true)}>
                  {data.bills.map((x, i) => (
                    <Row key={i} title={x.name} info={x.date + ' · ' + amount(x.amount)}>
                      <button
                        className="account-control"
                        onClick={() =>
                          edit({
                            bills: data.bills.filter((_, j) => i !== j),
                            spent: data.spent + x.amount,
                            expenses: [{ ...x, date: today, category: 'Other' }, ...data.expenses],
                          })
                        }
                      >
                        Mark paid
                      </button>
                    </Row>
                  ))}
                  {!data.bills.length && <p>All caught up.</p>}
                </Box>
              ) : (
                <Box
                  title="Next trip fund"
                  action={field('Savings goal (USD)', 'number', 'Edit goal')}
                >
                  <p>
                    {amount(Math.max(0, data.budget - data.spent))} of{' '}
                    {amount(Number(prefs['Savings goal (USD)'] || 0) * 100)}
                  </p>
                </Box>
              )}
              {panel}
            </>
          }
          right={
            <>
              <Box title="Spending by category">
                {categories.map((c) => {
                  const total = data.expenses
                    .filter((x) => x.category === c)
                    .reduce((s, x) => s + x.amount, 0);
                  return (
                    <div className="account-meter" key={c}>
                      <div className="tw-between">
                        {c}
                        <b>{amount(total)}</b>
                      </div>
                      <progress max={Math.max(1, data.spent)} value={data.hidden ? 0 : total} />
                    </div>
                  );
                })}
              </Box>
              <Box title="Payment method">
                <Row icon="wallet" title="No card linked">
                  <Link href="/account/security">Security</Link>
                </Row>
              </Box>
            </>
          }
        />
      </>
    );
  }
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
          <Box title="Notifications">
            {setting('Booking changes', 'Schedule changes and cancellations')}
            {setting('Payment reminders', 'Show upcoming bills on the overview', true)}
            {setting('Travel check-ins', 'Reminders during your trip')}
            {setting('Weekend ideas', 'Suggestions based on your interests')}
            {setting('Email', 'Deliver alerts by email')}
            {setting('Push notifications', 'Device alerts')}
          </Box>
        }
        right={
          <Box title="Delivery schedule">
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
