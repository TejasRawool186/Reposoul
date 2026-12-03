'use client';

import React, { useState } from 'react';
import { Check, Copy, Terminal } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface CodeBlockProps {
  code: string;
  language: string;
  title?: string;
  output?: string;
  explanation?: string;
}

function tokenizeLine(line: string, language: string): React.ReactNode {
  const trimmed = line.trim();

  // Comments
  if (
    trimmed.startsWith('#') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('--')
  ) {
    return <span className="text-text-muted italic">{line}</span>;
  }

  // Env files: KEY=value
  if (language === 'env') {
    const eq = line.indexOf('=');
    if (eq > 0) {
      const k = line.slice(0, eq);
      const v = line.slice(eq + 1);
      return (
        <>
          <span className="text-[#FFB52E] font-medium">{k}</span>
          <span className="text-text-muted">=</span>
          <span className="text-[#84CC16]">{v}</span>
        </>
      );
    }
  }

  // JSON keys vs strings
  if (language === 'json') {
    const m = line.match(/^(\s*)"([^"]+)"(\s*:\s*)(.*)$/);
    if (m) {
      return (
        <>
          {m[1]}
          <span className="text-[#FFB52E]">&quot;{m[2]}&quot;</span>
          <span className="text-text-muted">{m[3]}</span>
          <span className="text-text-primary">{m[4]}</span>
        </>
      );
    }
  }

  // Shell / PowerShell commands
  if (language === 'bash' || language === 'powershell') {
    const parts = line.split(/(\s+)/);
    let seenCmd = false;
    return parts.map((part, idx) => {
      if (!part || /^\s+$/.test(part)) return part;
      if (!seenCmd) {
        seenCmd = true;
        return (
          <span key={idx} className="text-[#FF8A00] font-medium">
            {part}
          </span>
        );
      }
      if (part.startsWith('--') || part.startsWith('-')) {
        return (
          <span key={idx} className="text-[#C4B5FD]">
            {part}
          </span>
        );
      }
      if (
        (part.startsWith('"') && part.endsWith('"')) ||
        (part.startsWith("'") && part.endsWith("'")) ||
        part.startsWith('http')
      ) {
        return (
          <span key={idx} className="text-[#84CC16]">
            {part}
          </span>
        );
      }
      return part;
    });
  }

  return line;
}

export function CodeBlock({
  code,
  language,
  title,
  output,
  explanation,
}: CodeBlockProps) {
  const [copied, setCopied] = useState(false);
  const [showOutput, setShowOutput] = useState(true);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      triggerHaptic('success');
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  }

  const lines = code.replace(/\n$/, '').split('\n');

  return (
    <div className="my-4 rounded-xl border border-border bg-[#0C0B0F] overflow-hidden">
      {/* Header bar */}
      <div className="flex items-center justify-between gap-3 px-3.5 py-2 border-b border-border/80 bg-surface">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-elevated border border-border text-[#FFB52E]">
            {language}
          </span>
          {title && (
            <span className="text-xs font-mono text-text-secondary truncate">
              {title}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label="Copy code snippet"
          className="tactile-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border border-border bg-elevated text-text-secondary hover:text-text-primary hover:border-primary/40 shrink-0"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-success" aria-hidden />
              <span className="text-success">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>

      {/* Code body */}
      <pre className="p-4 overflow-x-auto text-[13px] leading-relaxed font-mono text-text-primary">
        <code>
          {lines.map((line, i) => (
            <div key={i} className="whitespace-pre">
              {tokenizeLine(line, language)}
            </div>
          ))}
        </code>
      </pre>

      {output && (
        <div className="border-t border-border/70 bg-[#08080A]">
          <button
            type="button"
            onClick={() => setShowOutput((v) => !v)}
            className="w-full px-3.5 py-1.5 flex items-center justify-between text-[11px] font-mono text-text-muted hover:text-text-secondary"
          >
            <span className="inline-flex items-center gap-1.5">
              <Terminal className="w-3 h-3 text-primary" aria-hidden />
              Expected output
            </span>
            <span>{showOutput ? 'Hide' : 'Show'}</span>
          </button>
          {showOutput && (
            <pre className="px-4 pb-3 pt-1 overflow-x-auto text-xs font-mono text-text-secondary leading-relaxed">
              {output}
            </pre>
          )}
        </div>
      )}

      {explanation && (
        <div className="px-4 py-2.5 border-t border-border/60 bg-surface/60 text-xs text-text-secondary leading-relaxed">
          {explanation}
        </div>
      )}
    </div>
  );
}

