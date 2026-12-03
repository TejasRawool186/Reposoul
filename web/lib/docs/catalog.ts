import { DOC_PAGES_PART1 } from './pages-part1';
import { DOC_PAGES_PART2 } from './pages-part2';
import { DOC_PAGES_PART3 } from './pages-part3';
import type { DocCategorySlug, DocPage, DocSearchItem } from './types';

export const DOC_PAGES: DocPage[] = [
  ...DOC_PAGES_PART1,
  ...DOC_PAGES_PART2,
  ...DOC_PAGES_PART3,
].sort((a, b) => a.order - b.order);

export interface DocSidebarGroup {
  category: string;
  items: Array<{
    slug: DocCategorySlug;
    title: string;
    badge?: string;
    sections: Array<{ id: string; title: string }>;
  }>;
}

const GROUP_ORDER = [
  'Overview',
  'Setup',
  'Guides & Tutorials',
  'Reference',
  'Engineering',
  'Operations',
  'Support',
  'Security',
  'Releases',
];

export const DOC_SIDEBAR_GROUPS: DocSidebarGroup[] = GROUP_ORDER.map((category) => ({
  category,
  items: DOC_PAGES.filter((p) => p.category === category).map((p) => ({
    slug: p.slug,
    title: p.title,
    badge: p.badge,
    sections: p.sections.map((s) => ({ id: s.id, title: s.title })),
  })),
})).filter((g) => g.items.length > 0);

export function getDocPage(slug: string): DocPage | undefined {
  return DOC_PAGES.find((page) => page.slug === slug);
}

export function getPrevNextDocs(slug: DocCategorySlug): {
  prev: DocPage | null;
  next: DocPage | null;
} {
  const index = DOC_PAGES.findIndex((p) => p.slug === slug);
  if (index === -1) return { prev: null, next: null };
  return {
    prev: index > 0 ? DOC_PAGES[index - 1] : null,
    next: index < DOC_PAGES.length - 1 ? DOC_PAGES[index + 1] : null,
  };
}

function extractSectionSnippet(page: DocPage, sectionIndex: number): string {
  const section = page.sections[sectionIndex];
  if (!section) return page.description;
  for (const block of section.blocks) {
    if (block.kind === 'paragraph') {
      return block.text.replace(/\*\*/g, '').replace(/`/g, '').slice(0, 150);
    }
    if (block.kind === 'callout') {
      return block.text.replace(/\*\*/g, '').replace(/`/g, '').slice(0, 150);
    }
    if (block.kind === 'list' && block.items[0]) {
      return block.items[0].text.replace(/\*\*/g, '').replace(/`/g, '').slice(0, 150);
    }
  }
  return page.description;
}

export const DOCS_SEARCH_INDEX: DocSearchItem[] = DOC_PAGES.flatMap((page) => {
  const pageEntry: DocSearchItem = {
    slug: page.slug,
    category: page.category,
    pageTitle: page.title,
    heading: page.title,
    snippet: page.description,
    keywords: `${page.category} ${page.title} ${page.description} ${page.slug}`.toLowerCase(),
  };

  const sectionEntries: DocSearchItem[] = page.sections.map((sec, idx) => {
    const rawKeywords = sec.blocks
      .map((b) => {
        if (b.kind === 'paragraph' || b.kind === 'callout') return b.text;
        if (b.kind === 'code') return `${b.title ?? ''} ${b.code}`;
        if (b.kind === 'list') return b.items.map((i) => `${i.title ?? ''} ${i.text}`).join(' ');
        if (b.kind === 'table') return b.rows.flat().join(' ');
        if (b.kind === 'steps') return b.items.map((i) => `${i.title} ${i.description}`).join(' ');
        if (b.kind === 'cards') return b.items.map((i) => `${i.title} ${i.description}`).join(' ');
        return '';
      })
      .join(' ')
      .toLowerCase();

    return {
      slug: page.slug,
      sectionId: sec.id,
      category: page.category,
      pageTitle: page.title,
      heading: sec.title,
      snippet: extractSectionSnippet(page, idx),
      keywords: `${page.category} ${page.title} ${sec.title} ${rawKeywords}`.toLowerCase(),
    };
  });

  return [pageEntry, ...sectionEntries];
});

