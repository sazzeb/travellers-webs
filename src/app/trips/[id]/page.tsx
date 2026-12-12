import { Suspense } from 'react';
import { DesignPrototype } from '@/features/design/design-prototype';
async function TripContent({ params }: { params: Promise<{ id: string }> }) {
  await params;
  return <DesignPrototype initialScreen="103:37" />;
}
export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="container section">Opening your notebook…</p>}>
      <TripContent params={params} />
    </Suspense>
  );
}
