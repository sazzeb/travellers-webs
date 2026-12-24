import { AccountEntry } from '@/features/account/account-entry';
import { sections, aliases } from '@/features/account/sections';

export function generateStaticParams() {
  return [...sections.slice(1).map(([id]) => id), ...Object.keys(aliases)].map((section) => ({
    section,
  }));
}

export default function Page({ params }: { params: Promise<{ section: string }> }) {
  return <AccountEntry params={params} />;
}
