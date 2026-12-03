export type DocCategorySlug =
  | 'introduction'
  | 'getting-started'
  | 'installation'
  | 'user-guide'
  | 'features'
  | 'developer-guide'
  | 'cli-commands'
  | 'deployment'
  | 'troubleshooting'
  | 'security'
  | 'changelog';

export type CalloutTone = 'info' | 'tip' | 'warning' | 'danger' | 'success';

export type DocBlock =
  | {
      kind: 'paragraph';
      text: string;
    }
  | {
      kind: 'list';
      ordered?: boolean;
      items: Array<{ title?: string; text: string }>;
    }
  | {
      kind: 'callout';
      tone: CalloutTone;
      title: string;
      text: string;
    }
  | {
      kind: 'code';
      language: 'bash' | 'powershell' | 'env' | 'json' | 'ts' | 'sql' | 'text';
      title?: string;
      code: string;
      output?: string;
      explanation?: string;
    }
  | {
      kind: 'table';
      headers: string[];
      rows: string[][];
    }
  | {
      kind: 'steps';
      items: Array<{
        step: string;
        title: string;
        description: string;
        code?: string;
        language?: 'bash' | 'powershell' | 'env' | 'json' | 'text';
      }>;
    }
  | {
      kind: 'cards';
      items: Array<{
        title: string;
        badge?: string;
        description: string;
        href?: string;
      }>;
    }
  | {
      kind: 'widget';
      widget: 'mcp-explorer' | 'workflow-tabs';
    };

export interface DocSection {
  id: string;
  title: string;
  blocks: DocBlock[];
}

export interface DocPage {
  slug: DocCategorySlug;
  order: number;
  category: string;
  title: string;
  description: string;
  badge?: string;
  readTime: string;
  sections: DocSection[];
}

export interface DocSearchItem {
  slug: DocCategorySlug;
  sectionId?: string;
  category: string;
  pageTitle: string;
  heading: string;
  snippet: string;
  keywords: string;
}

