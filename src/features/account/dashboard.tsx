'use client';

import { claimGuestSearch } from '../design/guest-search';
import { useRouter } from 'next/navigation';
import { useEffect, useOptimistic } from 'react';
import { SiteHeader } from '@/components/layout/site-header';
import { Icon } from '@/components/ui/icon';
import type { Traveler } from '@/features/auth/platform-session';
import { sections, sectionDescriptions } from './sections';
import { usePlanner } from './use-planner';
import { useBookingSync, WalletProvider } from '../booking/wallet-context';
import { SectionPanel } from './section-panel';
import { AccountFooter } from './account-footer';
import { type Section } from './planner';
import { DashboardSidebar } from './dashboard-sidebar';
import { DashboardOverview, TripHero, BudgetCard } from './dashboard-overview';

import './dashboard.scss';

export function Dashboard({
  account,
  section,
}: {
  account: Traveler & { scope?: string };
  section: Section;
}) {
  const router = useRouter();
  useBookingSync(account.id);
  useEffect(() => {
    // Keep the newly claimed tab draft in the same document until the builder reads it.
    if (section === 'overview' && account.scope && claimGuestSearch(account.scope))
      router.replace('/account/trips?tab=search');
  }, [section, account.scope, router]);
  const {
    data: planner,
    trips,
    currentTrips,
    pastTrips,
    trip,
    tripDate,
    now,
    today,
    message,
    edit,
  } = usePlanner(account.id, section);
  const [dark, previewTheme] = useOptimistic(account.dark ?? planner.dark);
  const data = { ...planner, dark };
  const overview = section === 'overview';
  return (
    <>
      <SiteHeader name={account.name} photoUrl={account.photoUrl} dark={dark} />
      <div
        className="tw-workspace"
        data-theme={data.dark ? 'dark' : 'light'}
        data-collapsed={data.collapsed}
      >
        <DashboardSidebar section={section} data={data} edit={edit} />
        <div className="tw-main">
          {section !== 'trips' && (
            <div className="tw-between tw-heading">
              <div>
                <h1>
                  {overview
                    ? 'Welcome back, ' + account.name.split(/\s+/)[0]
                    : sections.find(([id]) => id === section)?.[1]}
                </h1>
                <p>{sectionDescriptions[section]}</p>
              </div>
              {overview && today && (
                <strong>
                  <Icon name="calendar" />
                  {new Date(today + 'T12:00').toLocaleDateString('en-US', { dateStyle: 'full' })}
                </strong>
              )}
            </div>
          )}
          {message && <p role="alert">{message}</p>}
          {now && (
            <WalletProvider user={account.id} section={section}>
              {overview ? (
                <DashboardOverview
                  data={data}
                  edit={edit}
                  trip={trip}
                  today={tripDate}
                  now={now}
                  account={account}
                />
              ) : (
                <SectionPanel
                  previewTheme={previewTheme}
                  {...{
                    section,
                    account,
                    data,
                    edit,
                    trip,
                    trips,
                    currentTrips,
                    pastTrips,
                    now,
                    today,
                  }}
                >
                  {section === 'trips' && <TripHero {...{ data, trip, today }} expanded />}
                  {section === 'wallet' && <BudgetCard data={data} edit={edit} expanded />}
                </SectionPanel>
              )}
            </WalletProvider>
          )}
        </div>
      </div>
      <AccountFooter dark={data.dark} />
    </>
  );
}
