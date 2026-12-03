import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { CalloutTone } from '@/lib/docs/types';

const TONE_MAP: Record<
  CalloutTone,
  {
    Icon: React.ComponentType<{ className?: string }>;
    border: string;
    bg: string;
    titleColor: string;
  }
> = {
  info: {
    Icon: Info,
    border: 'border-l-[#8B5CF6] border-border',
    bg: 'bg-[#15121D]',
    titleColor: 'text-[#C4B5FD]',
  },
  tip: {
    Icon: Sparkles,
    border: 'border-l-[#FF8A00] border-border',
    bg: 'bg-[#19130E]',
    titleColor: 'text-[#FFB52E]',
  },
  warning: {
    Icon: AlertTriangle,
    border: 'border-l-[#EAB308] border-border',
    bg: 'bg-[#19160E]',
    titleColor: 'text-[#FDE047]',
  },
  danger: {
    Icon: ShieldAlert,
    border: 'border-l-[#EF4444] border-border',
    bg: 'bg-[#1C1113]',
    titleColor: 'text-[#FCA5A5]',
  },
  success: {
    Icon: CheckCircle2,
    border: 'border-l-[#84CC16] border-border',
    bg: 'bg-[#121910]',
    titleColor: 'text-[#BEF264]',
  },
};

export function Callout({
  tone,
  title,
  text,
  children,
}: {
  tone: CalloutTone;
  title: string;
  text?: string;
  children?: React.ReactNode;
}) {
  const cfg = TONE_MAP[tone];
  const { Icon } = cfg;

  return (
    <div
      className={`my-4 rounded-lg border border-l-4 px-4 py-3.5 ${cfg.border} ${cfg.bg}`}
    >
      <div className={`flex items-center gap-2 text-xs font-semibold uppercase tracking-wider mb-1 ${cfg.titleColor}`}>
        <Icon className="w-4 h-4 shrink-0" aria-hidden />
        <span>{title}</span>
      </div>
      <div className="text-sm text-text-secondary leading-relaxed">{children ?? text}</div>
    </div>
  );
}

