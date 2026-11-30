import React from 'react';
import Link from 'next/link';
import { SoulMascot } from '@/components/SoulMascot';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center max-w-lg mx-auto gap-5">
      <SoulMascot state="detective" size="lg" priority />
      <div className="space-y-2">
        <p className="section-label">404 — Uncharted Grave</p>
        <h1 className="font-display text-3xl text-text-primary">This plot is empty</h1>
        <p className="text-sm text-text-secondary">
          The page or repository route you requested could not be found in REPOSOUL.
        </p>
      </div>
      <div className="flex flex-wrap gap-3 justify-center">
        <Link href="/discover">
          <Button size="sm">Search The Graveyard</Button>
        </Link>
        <Link href="/dashboard">
          <Button size="sm" variant="secondary">Return to The Crypt</Button>
        </Link>
      </div>
    </div>
  );
}
