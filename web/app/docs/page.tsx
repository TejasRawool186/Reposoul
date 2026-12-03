import type { Metadata } from 'next';
import { DOC_PAGES } from '@/lib/docs/catalog';
import { DocsShell } from '@/components/docs/DocsShell';

export const metadata: Metadata = {
  title: 'Documentation & Setup — REPOSOUL',
  description:
    'Interactive product documentation, setup guides, Cloud MCP references, CLI commands, and practical resurrection tutorials for REPOSOUL.',
};

export default function DocsIndexPage() {
  const clerkEnabled = Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY);
  return <DocsShell page={DOC_PAGES[0]} clerkEnabled={clerkEnabled} />;
}

