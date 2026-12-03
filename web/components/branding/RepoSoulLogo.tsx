import React from 'react';

export interface RepoSoulLogoProps {
  size?: number;
  className?: string;
  decorative?: boolean;
  priority?: boolean;
}

/**
 * Official REPOSOUL flame symbol (`/mascot/reposoul_logo.png`).
 * Preserves transparent PNG silhouette, aspect ratio (`975x1067`),
 * and fiery orange color across navbars, auth screens, and footers.
 */
export function RepoSoulLogo({
  size = 24,
  className = '',
  decorative = false,
  priority = false,
}: RepoSoulLogoProps) {
  return (
    <img
      src="/mascot/reposoul_logo.png"
      alt={decorative ? '' : 'REPOSOUL'}
      aria-hidden={decorative ? true : undefined}
      width={size}
      height={Math.round(size * (1067 / 975))}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      style={{ width: size, height: size }}
      className={`object-contain shrink-0 select-none ${className}`}
    />
  );
}

