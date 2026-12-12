import { notFound } from 'next/navigation';
import { accountSections } from '@/data/account-sections';
import { DesignRoute } from '@/features/design/design-route';
export function generateStaticParams() {
  return accountSections.map(({ id }) => ({ section: id }));
}
export default async function Page({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!accountSections.some(({ id }) => id === section)) notFound();
  return <DesignRoute path={`/account/${section}`} />;
}
