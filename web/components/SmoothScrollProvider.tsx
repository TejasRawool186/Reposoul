'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { MotionConfig } from 'framer-motion';
import Lenis from 'lenis';
import { useAtmosphere } from './AtmosphereProvider';

/** Routes where Lenis smooth scrolling enhances long-form reading */
function isEditorialRoute(pathname: string): boolean {
  return pathname === '/' || pathname.startsWith('/landing') || pathname.startsWith('/setup');
}

export function SmoothScrollProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? '/';
  const { smoothScrollEnabled, prefersReducedMotion, motionMode } = useAtmosphere();

  useEffect(() => {
    if (!smoothScrollEnabled || prefersReducedMotion || !isEditorialRoute(pathname)) {
      return;
    }

    const lenis = new Lenis({
      duration: 1.05,
      easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      prevent: (node: HTMLElement) => {
        return Boolean(
          node.closest('pre, code, table, [role="dialog"], [data-lenis-prevent], .overflow-y-auto, .overflow-x-auto')
        );
      },
    });

    let rafId = 0;
    function raf(time: number) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [pathname, smoothScrollEnabled, prefersReducedMotion]);

  const motionConfigMode =
    motionMode === 'reduce' ? 'always' : motionMode === 'full' ? 'never' : 'user';

  return <MotionConfig reducedMotion={motionConfigMode}>{children}</MotionConfig>;
}

