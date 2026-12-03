'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Check, Link2, ArrowUpRight } from 'lucide-react';
import type { DocBlock, DocPage } from '@/lib/docs/types';
import { CodeBlock } from '@/components/docs/CodeBlock';
import { Callout } from '@/components/docs/Callout';
import { McpToolExplorer } from '@/components/docs/McpToolExplorer';
import { WorkflowTabs } from '@/components/docs/WorkflowTabs';
import { triggerHaptic } from '@/lib/haptics';

function renderInlineFormatted(text: string): React.ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 mx-0.5 rounded-md bg-[#18181D] border border-[#27272A] text-[0.86em] font-mono text-[#FB923C]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={idx} className="font-semibold text-[#FAFAFA]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SectionHeading({ id, title }: { id: string; title: string }) {
  const [copiedAnchor, setCopiedAnchor] = useState(false);

  const copyAnchor = async () => {
    triggerHaptic('tap');
    const url = `${window.location.origin}${window.location.pathname}#${id}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedAnchor(true);
      window.setTimeout(() => setCopiedAnchor(false), 1800);
    } catch {
      window.location.hash = id;
    }
  };

  return (
    <h2
      id={id}
      className="group scroll-mt-24 flex items-center gap-2 font-display text-2xl sm:text-3xl text-[#FAFAFA] tracking-tight pt-2 pb-1 border-b border-[#1E1E24]"
    >
      <span>{title}</span>
      <button
        type="button"
        onClick={copyAnchor}
        aria-label={`Copy link to ${title}`}
        title="Copy section link"
        className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1 rounded-md text-[#71717A] hover:text-[#F97316]"
      >
        {copiedAnchor ? <Check className="w-4 h-4 text-[#22C55E]" /> : <Link2 className="w-4 h-4" />}
      </button>
    </h2>
  );
}

function renderBlock(block: DocBlock, idx: number) {
  switch (block.kind) {
    case 'paragraph':
      return (
        <p key={idx} className="text-[15px] leading-7 text-[#D4D4D8]">
          {renderInlineFormatted(block.text)}
        </p>
      );

    case 'callout':
      return (
        <Callout key={idx} tone={block.tone} title={block.title}>
          {renderInlineFormatted(block.text)}
        </Callout>
      );

    case 'code':
      return (
        <CodeBlock
          key={idx}
          language={block.language}
          title={block.title}
          code={block.code}
          output={block.output}
          explanation={block.explanation}
        />
      );

    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag
          key={idx}
          className={`space-y-2.5 pl-5 text-[15px] text-[#D4D4D8] ${
            block.ordered ? 'list-decimal' : 'list-disc'
          } marker:text-[#F97316]`}
        >
          {block.items.map((item, itemIdx) => (
            <li key={itemIdx} className="leading-7 pl-1">
              {item.title && (
                <span className="font-semibold text-[#FAFAFA]">
                  {renderInlineFormatted(item.title)}:{' '}
                </span>
              )}
              <span>{renderInlineFormatted(item.text)}</span>
            </li>
          ))}
        </Tag>
      );
    }

    case 'table':
      return (
        <div
          key={idx}
          className="overflow-x-auto rounded-xl border border-[#27272A] bg-[#0C0C0E]"
        >
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#27272A] bg-[#141418]">
                {block.headers.map((header, hIdx) => (
                  <th
                    key={hIdx}
                    className="px-4 py-3 font-mono text-[11px] uppercase tracking-[0.14em] text-[#A1A1AA]"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E1E24]">
              {block.rows.map((row, rIdx) => (
                <tr key={rIdx} className="hover:bg-[#121216]/80 transition-colors">
                  {row.map((cell, cIdx) => (
                    <td key={cIdx} className="px-4 py-3 text-[#D4D4D8] align-top leading-6">
                      {renderInlineFormatted(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );

    case 'steps':
      return (
        <div key={idx} className="space-y-4">
          {block.items.map((step, sIdx) => (
            <div
              key={sIdx}
              className="rounded-xl border border-[#27272A] bg-[#101014] p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-[#F97316]/15 text-[#FB923C] border border-[#F97316]/30">
                  {step.step}
                </span>
                <h3 className="text-base font-semibold text-[#FAFAFA]">{step.title}</h3>
              </div>
              <p className="text-sm text-[#D4D4D8] leading-6">
                {renderInlineFormatted(step.description)}
              </p>
              {step.code && (
                <CodeBlock
                  language={step.language ?? 'bash'}
                  code={step.code}
                />
              )}
            </div>
          ))}
        </div>
      );

    case 'cards':
      return (
        <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {block.items.map((card, cIdx) => {
            const inner = (
              <div className="h-full rounded-xl border border-[#27272A] bg-[#101014] hover:border-[#F97316]/45 transition-colors p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="font-semibold text-sm text-[#FAFAFA]">{card.title}</span>
                    {card.badge && (
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#1C1C22] text-[#A1A1AA] border border-[#27272A]">
                        {card.badge}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[#A1A1AA] leading-relaxed">{card.description}</p>
                </div>
                {card.href && (
                  <span className="text-[11px] font-mono text-[#F97316] inline-flex items-center gap-1">
                    Inspect guide <ArrowUpRight className="w-3 h-3" />
                  </span>
                )}
              </div>
            );
            return card.href ? (
              <Link key={cIdx} href={card.href} className="block">
                {inner}
              </Link>
            ) : (
              <div key={cIdx}>{inner}</div>
            );
          })}
        </div>
      );

    case 'widget':
      if (block.widget === 'mcp-explorer') return <McpToolExplorer key={idx} />;
      if (block.widget === 'workflow-tabs') return <WorkflowTabs key={idx} />;
      return null;

    default:
      return null;
  }
}

export function DocsRenderer({ page }: { page: DocPage }) {
  return (
    <div className="space-y-12">
      {page.sections.map((section) => (
        <section key={section.id} className="space-y-4">
          <SectionHeading id={section.id} title={section.title} />
          <div className="space-y-4">
            {section.blocks.map((block, bIdx) => renderBlock(block, bIdx))}
          </div>
        </section>
      ))}
    </div>
  );
}

