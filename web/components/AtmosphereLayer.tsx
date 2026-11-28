'use client';

import React, { useEffect, useState } from 'react';

/**
 * AtmosphereLayer
 *
 * Renders subtle atmospheric effects as fixed, non-interactive overlays:
 * - Very light CRT scanlines
 * - Radial vignette
 * - Occasional slow scan roll
 *
 * All layers use pointer-events:none and sit above content only visually
 * (z-index 100+). Never touches interactive elements, code, diffs, or forms.
 *
 * Respects prefers-reduced-motion — renders nothing when that is set.
 * Respects the user's "calm mode" preference stored in localStorage.
 *
 * CSS adapted from hauntedweb ghost.css (MIT License, Copyright © 2026 iduyguay)
 */
export function AtmosphereLayer() {
  const [active, setActive] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    // Respect calm mode and reduced-motion
    const calm = localStorage.getItem('reposoul:calm-mode') === 'true';
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setActive(!calm && !reduced);
  }, []);

  if (!mounted || !active) return null;

  return (
    <>
      {/* Scanlines — very subtle horizontal lines */}
      <div
        aria-hidden
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 200,
          pointerEvents: 'none',
          background: 'repeating-linear-gradient(0deg, transparent 0 2px, rgba(0,0,0,0.03) 2px 3px)',
        }}
      />

      {/* Vignette — dark radial edges */}
      <div
        aria-hidden
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 199,
          pointerEvents: 'none',
          background: 'radial-gradient(ellipse at center, transparent 55%, rgba(0,0,0,0.28) 100%)',
        }}
      />

      {/* Slow scan roll — single bar sweeping top to bottom, very low opacity */}
      <div
        aria-hidden
        style={{
          position: 'fixed',
          top: '-20vh',
          left: 0,
          right: 0,
          height: '14vh',
          zIndex: 198,
          pointerEvents: 'none',
          background: 'linear-gradient(transparent, rgba(140,140,120,0.025), transparent)',
          animation: 'crtRoll 9s linear infinite',
        }}
      />

      {/* Keyframe injected via style tag */}
      <style>{`
        @keyframes crtRoll {
          from { transform: translateY(-20vh); }
          to   { transform: translateY(130vh); }
        }
        @media (prefers-reduced-motion: reduce) {
          div[data-crt] { display: none !important; }
        }
      `}</style>
    </>
  );
}

/** Toggle calm mode (disables all atmospheric effects) */
export function useCalmMode(): [boolean, () => void] {
  const [calm, setCalm] = useState(false);

  useEffect(() => {
    setCalm(localStorage.getItem('reposoul:calm-mode') === 'true');
  }, []);

  function toggle() {
    const next = !calm;
    localStorage.setItem('reposoul:calm-mode', String(next));
    setCalm(next);
    // Reload to apply/remove the layer
    window.location.reload();
  }

  return [calm, toggle];
}
