'use client';

import React from 'react';
import Link from 'next/link';
import { RotateCcw } from 'lucide-react';
import { SoulMascot } from '@/components/SoulMascot';
import { Button } from '@/components/ui/Button';

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center max-w-lg mx-auto gap-5">
      <SoulMascot state="broken" size="lg" priority />
      <div className="space-y-2">
        <p className="section-label text-error">Runtime Fault</p>
        <h1 className="font-display text-3xl text-text-primary">Something fractured in the workbench</h1>
        <p className="text-xs sm:text-sm font-mono text-text-secondary bg-surface border border-border rounded-md p-3 break-words">
          {error.message || 'An unexpected client error occurred.'}
        </p>
        <p className="text-xs text-text-muted">
          Safe to retry. If the error persists, verify your GitHub token and local workspace path in Settings.
        </p>
      </div>
      <div className="flex flex-wrap gap-3 justify-center">
        <Button size="sm" onClick={reset}>
          <RotateCcw className="w-3.5 h-3.5" aria-hidden />
          Try again
        </Button>
        <Link href="/dashboard">
          <Button size="sm" variant="secondary">Return to The Crypt</Button>
        </Link>
      </div>
    </div>
  );
}
