'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { HauntedSpiderWeb, type HauntedSpiderWebProps } from '@/components/HauntedSpiderWeb';
import { useAtmosphere } from '@/components/AtmosphereProvider';

interface WebPlacementSpec extends HauntedSpiderWebProps {
  key: string;
}

function getPlacementsForRoute(pathname: string): WebPlacementSpec[] {
  // A. Landing page (/ & /landing)
  if (pathname === '/' || pathname.startsWith('/landing')) {
    return [
      { key: 'land-tl', position: 'top-left', size: 'large', opacity: 0.13, rotation: 4 },
      { key: 'land-tr', position: 'top-right', size: 'medium', opacity: 0.12, rotation: -3 },
      { key: 'land-sl', position: 'side-left', size: 'small', opacity: 0.065, desktopOnly: true },
      { key: 'land-br', position: 'bottom-right', size: 'medium', opacity: 0.11, rotation: 5, hideOnMobile: true },
    ];
  }

  // H. Validation & Release operational pages — minimal unobtrusive presence
  if (pathname.includes('/validate') || pathname.includes('/release')) {
    return [
      { key: 'ops-tr', position: 'top-right', size: 'small', opacity: 0.06 },
    ];
  }

  // B. Dashboard overview — The Crypt
  if (pathname === '/dashboard') {
    return [
      { key: 'dash-tr', position: 'top-right', size: 'small', opacity: 0.11 },
      { key: 'dash-bl', position: 'bottom-left', size: 'small', opacity: 0.09 },
      { key: 'dash-sr', position: 'side-right', size: 'small', opacity: 0.06, desktopOnly: true },
    ];
  }

  // C. The Graveyard — Discovery
  if (pathname.startsWith('/discover')) {
    return [
      { key: 'disc-tr', position: 'top-right', size: 'medium', opacity: 0.11 },
      { key: 'disc-bl', position: 'bottom-left', size: 'small', opacity: 0.09 },
      { key: 'disc-sl', position: 'side-left', size: 'small', opacity: 0.06, desktopOnly: true },
    ];
  }

  // D. Repository investigation — Autopsy Room
  if (pathname.startsWith('/investigate')) {
    return [
      { key: 'inv-tr', position: 'top-right', size: 'small', opacity: 0.10 },
      { key: 'inv-sr', position: 'side-right', size: 'small', opacity: 0.06, desktopOnly: true },
      { key: 'inv-bl', position: 'bottom-left', size: 'small', opacity: 0.08 },
    ];
  }

  // E. Blueprint page
  if (pathname.startsWith('/blueprint')) {
    return [
      { key: 'bp-tr', position: 'top-right', size: 'small', opacity: 0.09 },
      { key: 'bp-br', position: 'bottom-right', size: 'small', opacity: 0.08 },
    ];
  }

  // F. Saved repositories — Preserved Souls
  if (pathname.startsWith('/saved')) {
    return [
      { key: 'sav-tl', position: 'top-left', size: 'small', opacity: 0.10 },
      { key: 'sav-br', position: 'bottom-right', size: 'small', opacity: 0.09 },
      { key: 'sav-sr', position: 'side-right', size: 'small', opacity: 0.06, desktopOnly: true },
    ];
  }

  // G. Workspace listing & detail — Resurrection Chamber
  if (pathname.startsWith('/workspaces')) {
    return [
      { key: 'ws-tr', position: 'top-right', size: 'small', opacity: 0.09 },
      { key: 'ws-bl', position: 'bottom-left', size: 'small', opacity: 0.07 },
    ];
  }

  // I. Setup Guide — The Ritual
  if (pathname.startsWith('/setup')) {
    return [
      { key: 'set-tr', position: 'top-right', size: 'small', opacity: 0.08 },
      { key: 'set-bl', position: 'bottom-left', size: 'small', opacity: 0.07 },
    ];
  }

  // J. Settings — Control Room
  if (pathname.startsWith('/settings')) {
    return [
      { key: 'cfg-tr', position: 'top-right', size: 'small', opacity: 0.08 },
      { key: 'cfg-br', position: 'bottom-right', size: 'small', opacity: 0.06, hideOnMobile: true },
    ];
  }

  // Fallback (sign-in / sign-up / others)
  return [
    { key: 'def-tr', position: 'top-right', size: 'small', opacity: 0.09 },
    { key: 'def-bl', position: 'bottom-left', size: 'small', opacity: 0.07, hideOnMobile: true },
  ];
}

/**
 * Route-aware spiderweb overlay container anchored behind page content (`z-0`).
 * Never renders when `effectsEnabled` is false or `preset === 'calm'`.
 */
export function HauntedWebLayer() {
  const pathname = usePathname() ?? '/';
  const { effectsEnabled, preset } = useAtmosphere();

  if (!effectsEnabled || preset === 'calm') {
    return null;
  }

  const placements = getPlacementsForRoute(pathname);

  return (
    <div aria-hidden="true" data-decoration-layer="spiderwebs" className="haunted-decoration-layer">
      {placements.map(({ key, ...props }) => (
        <HauntedSpiderWeb key={key} {...props} />
      ))}
    </div>
  );
}
