'use client';

import React from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { SoulMascot } from '@/components/SoulMascot';
import { Button } from './Button';

export interface ErrorBannerProps {
  title: string;
  error: string;
  likelyCause?: string;
  retrySafe?: boolean;
  nextStep?: string;
  onRetry?: () => void;
  backHref?: string;
  backLabel?: string;
}

export function ErrorBanner({
  title,
  error,
  likelyCause = 'GitHub API rate limits, missing credentials, network interruption, or an unavailable local path.',
  retrySafe = true,
  nextStep = 'Verify your GitHub token in Control Room / The Ritual and retry.',
  onRetry,
  backHref,
  backLabel = 'Return to Crypt',
}: ErrorBannerProps) {
  return (
    <div
      role="alert"
      className="bg-surface border border-error/40 rounded-lg p-5 sm:p-6 flex flex-col sm:flex-row items-start gap-5"
    >
      <SoulMascot state="broken" size="md" className="shrink-0" />

      <div className="flex-1 min-w-0 space-y-2.5">
        <div className="flex items-center gap-2 text-error">
          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden />
          <h2 className="text-base font-semibold">{title}</h2>
        </div>

        <p className="text-sm text-text-primary font-mono bg-elevated border border-border rounded px-3 py-2 break-words">
          {error}
        </p>

        <dl className="grid gap-1.5 text-xs text-text-secondary sm:grid-cols-2 pt-1">
          <div>
            <dt className="text-text-muted uppercase tracking-wider text-[10px]">Likely cause</dt>
            <dd className="mt-0.5 leading-relaxed">{likelyCause}</dd>
          </div>
          <div>
            <dt className="text-text-muted uppercase tracking-wider text-[10px]">Recommended next step</dt>
            <dd className="mt-0.5 leading-relaxed">
              {nextStep}{' '}
              <span className="text-text-muted">
                ({retrySafe ? 'Safe to retry' : 'Inspect state before retrying'})
              </span>
            </dd>
          </div>
        </dl>

        <div className="flex flex-wrap gap-2.5 pt-2">
          {onRetry && (
            <Button size="sm" variant="primary" onClick={onRetry}>
              <RotateCcw className="w-3.5 h-3.5" aria-hidden />
              Retry
            </Button>
          )}
          <Link href="/setup">
            <Button size="sm" variant="secondary">Check setup</Button>
          </Link>
          {backHref && (
            <Link href={backHref}>
              <Button size="sm" variant="ghost">{backLabel}</Button>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

