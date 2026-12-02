import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

/**
 * Public paths — no sign-in required.
 * Anything not matching stays protected and redirects to /sign-in.
 */
const PUBLIC_PATHS = [
  '/',
  '/landing',
  '/discover',
  '/setup',
  '/sign-in',
  '/sign-up',
];

const PUBLIC_PREFIXES = [
  '/landing/',
  '/discover/',
  '/setup/',
  '/sign-in/',
  '/sign-up/',
  '/api/mcp',      // Remote MCP — auth handled internally (Phase 3 adds JWT validation)
  '/api/search',
  '/api/setup/',
  '/_next/',
  '/mascot/',
  '/favicon',
];

function isPublic(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true;
  return PUBLIC_PREFIXES.some(p => pathname.startsWith(p));
}

export default clerkMiddleware(async (auth, req) => {
  const { pathname } = req.nextUrl;
  if (!isPublic(pathname)) {
    await auth.protect();
  }
  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|mp3|wav|ogg|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
