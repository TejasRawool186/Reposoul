'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, ArrowRight, FileText, Hash } from 'lucide-react';
import { DOCS_SEARCH_INDEX } from '@/lib/docs/catalog';
import { triggerHaptic } from '@/lib/haptics';

interface DocsSearchModalProps {
  open: boolean;
  onClose: () => void;
}

export function DocsSearchModal({ open, onClose }: DocsSearchModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const router = useRouter();

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DOCS_SEARCH_INDEX.slice(0, 10);
    const terms = q.split(/\s+/).filter(Boolean);
    return DOCS_SEARCH_INDEX.filter((item) =>
      terms.every((t) => item.keywords.includes(t))
    ).slice(0, 12);
  }, [query]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setSelectedIndex(0);
      return;
    }
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  if (!open) return null;

  const navigateTo = (slug: string, sectionId?: string) => {
    triggerHaptic('tap');
    onClose();
    router.push(sectionId ? `/docs/${slug}#${sectionId}` : `/docs/${slug}`);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (results.length === 0 ? 0 : (prev + 1) % results.length));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) =>
        results.length === 0 ? 0 : (prev - 1 + results.length) % results.length
      );
      return;
    }
    if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      const target = results[selectedIndex];
      navigateTo(target.slug, target.sectionId);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search REPOSOUL documentation"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#27272A] bg-[#0C0C0E] shadow-[0_24px_80px_rgba(0,0,0,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#1E1E24]">
          <Search className="w-4 h-4 text-[#F97316] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search guides, CLI commands, env vars, MCP tools, security..."
            className="w-full bg-transparent text-sm text-[#FAFAFA] placeholder:text-[#71717A] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1.5 rounded-lg text-[#71717A] hover:text-[#FAFAFA] hover:bg-[#18181B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm text-[#A1A1AA]">
                No documentation matches <span className="text-[#FAFAFA]">&ldquo;{query}&rdquo;</span>.
              </p>
              <p className="text-xs text-[#71717A] mt-1">
                Try searching for <code className="text-[#F97316]">clerk</code>,{' '}
                <code className="text-[#F97316]">mcp</code>,{' '}
                <code className="text-[#F97316]">supabase</code>, or{' '}
                <code className="text-[#F97316]">cli</code>.
              </p>
            </div>
          ) : (
            results.map((item, idx) => {
              const active = idx === selectedIndex;
              return (
                <button
                  key={`${item.slug}-${item.sectionId ?? 'root'}-${idx}`}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => navigateTo(item.slug, item.sectionId)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-start gap-3 ${
                    active
                      ? 'bg-[#F97316]/12 border-[#F97316]/40 text-[#FAFAFA]'
                      : 'border-transparent hover:bg-[#141418] text-[#D4D4D8]'
                  }`}
                >
                  <span className="mt-0.5 text-[#F97316] shrink-0">
                    {item.sectionId ? (
                      <Hash className="w-3.5 h-3.5" />
                    ) : (
                      <FileText className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#71717A]">
                        {item.category} · {item.pageTitle}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-[#FAFAFA] mt-0.5 truncate">
                      {item.heading}
                    </p>
                    <p className="text-xs text-[#A1A1AA] mt-0.5 line-clamp-1">
                      {item.snippet}
                    </p>
                  </div>
                  <ArrowRight
                    className={`w-3.5 h-3.5 shrink-0 mt-1 transition-opacity ${
                      active ? 'opacity-100 text-[#F97316]' : 'opacity-0'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-[#1E1E24] bg-[#09090B] flex items-center justify-between text-[11px] font-mono text-[#71717A]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Open</span>
            <span>Esc Close</span>
          </div>
          <span>{results.length} matches</span>
        </div>
      </div>
    </div>
  );
}

