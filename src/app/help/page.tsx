import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { SiteHeader } from '@/components/layout/site-header';
import { HelpCenter } from '@/features/account/help-center';
import { verifiedAccount } from '@/features/auth/platform-session';

import '@/features/account/dashboard.scss';

import '@/features/account/section-layout.scss';

async function Help() {
  if (await verifiedAccount()) redirect('/account/help');
  return (
    <>
      <SiteHeader name={null} dark={false} />
      <div className="tw-workspace public-help">
        <div className="tw-main">
          <div className="tw-heading">
            <h1>Help &amp; support</h1>
          </div>
          <div className="account-sections">
            <HelpCenter />
          </div>
        </div>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Opening help…</p>}>
      <Help />
    </Suspense>
  );
}
