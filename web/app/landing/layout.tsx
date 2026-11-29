/**
 * Landing page layout — no AppShell, no sidebar, no Topbar.
 * Uses the same globals.css tokens (fonts, colors, tombstone CSS)
 * but presents as a full standalone marketing page.
 */
import React from 'react';

export default function LandingLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
