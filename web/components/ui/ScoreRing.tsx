'use client';

import React from 'react';
import { formatScore } from '@/lib/format';

interface ScoreRingProps {
  value: number;      // 0–100 (raw floats safely rounded)
  label: string;
  hint?: string;
  size?: number;      // px, default 84
  strokeWidth?: number;
}

function scoreColor(v: number): string {
  if (v >= 70) return '#84CC16';
  if (v >= 40) return '#EAB308';
  return '#EF4444';
}

function scoreTier(v: number): string {
  if (v >= 70) return 'Strong';
  if (v >= 40) return 'Moderate';
  return 'Low';
}

export function ScoreRing({ value, label, hint, size = 84, strokeWidth = 7 }: ScoreRingProps) {
  const rounded = formatScore(value, 0);
  const r = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * r;
  const filled = circumference * (rounded / 100);
  const color = scoreColor(rounded);

  return (
    <div
      className="flex flex-col items-center gap-1.5"
      role="img"
      aria-label={`${label}: ${rounded} out of 100 (${scoreTier(rounded)})`}
      title={hint ?? `${label}: ${rounded}/100`}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90" aria-hidden>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#1f1e26"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference - filled}
            style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.22,1,0.36,1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-base font-bold font-mono tabular-nums" style={{ color }}>
            {rounded}
          </span>
        </div>
      </div>
      <span className="text-xs text-text-secondary text-center leading-tight max-w-[96px]">
        {label}
      </span>
      <span className="text-[10px] font-mono text-text-muted uppercase tracking-wider">
        {scoreTier(rounded)}
      </span>
    </div>
  );
}
