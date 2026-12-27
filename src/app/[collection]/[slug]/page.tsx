import { notFound } from 'next/navigation';
import { catalog, contentHref } from '@/data/catalog';
import { DesignRoute } from '@/features/design/design-route';
import { detailScreens } from '@/features/design/detail-screens';

export function generateStaticParams() {
  return catalog.map((item) => {
    const [, collection, slug] = contentHref(item).split('/');
    return { collection, slug };
  });
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ collection: string; slug: string }>;
}) {
  const { collection, slug } = await params;
  const item = catalog.find((entry) => contentHref(entry) === `/${collection}/${slug}`);
  return { title: item?.title ?? 'Place not found' };
}

export default async function Page({
  params,
}: {
  params: Promise<{ collection: string; slug: string }>;
}) {
  const { collection, slug } = await params;
  const item = catalog.find((entry) => contentHref(entry) === `/${collection}/${slug}`);
  const screen = detailScreens[`/${collection}/${slug}`];
  if (!item || !screen) notFound();
  return collection === 'guides' ? (
    <DesignRoute path={`/${collection}/${slug}`} screen={screen} />
  ) : (
    <DesignRoute path={`/${collection}/${slug}`} overlay={screen} />
  );
}
