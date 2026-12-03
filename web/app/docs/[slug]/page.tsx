import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { DOC_PAGES, getDocPage } from '@/lib/docs/catalog';
import { DocsShell } from '@/components/docs/DocsShell';

export function generateStaticParams() {
  return DOC_PAGES.map((page) => ({ slug: page.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = getDocPage(slug);
  if (!page) {
    return { title: 'Documentation Not Found — REPOSOUL' };
  }
  return {
    title: `${page.title} — REPOSOUL Docs`,
    description: page.description,
  };
}

export default async function DocsSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const page = getDocPage(slug);
  if (!page) {
    notFound();
  }
  const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  return <DocsShell page={page} clerkEnabled={clerkEnabled} />;
}

