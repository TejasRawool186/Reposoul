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
  '/.well-known/', // OAuth 2.1 Protected Resource + Authorization Server Metadata + JWKS
  '/api/oauth/',   // OAuth 2.1 DCR, token, revoke (authorize checks auth() internally)
  '/api/agent/',   // Local Agent API — device token or Clerk auth() enforced per route
  '/api/mcp',      // Remote MCP — OAuth 2.1 Bearer JWT validated in server-http.ts
  '/api/search',
  '/api/setup/',
  '/_next/',
  '/mascot/',
  '/favicon',
  '/__clerk/',   // Clerk Production Frontend API proxy
];

function isPublic(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true;
  return PUBLIC_PREFIXES.some(p => pathname.startsWith(p));
}

export default clerkMiddleware(
  async (auth, req) => {
    const { pathname } = req.nextUrl;
    if (!isPublic(pathname)) {
      await auth.protect();
    }
    return NextResponse.next();
  },
  {
    frontendApiProxy: { enabled: true },
  },
);

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|mp3|wav|ogg|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
    '/__clerk/(.*)',
  ],
};
