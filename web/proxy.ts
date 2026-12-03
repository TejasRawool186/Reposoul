import { clerkMiddleware } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

/**
 * Public routes — accessible without authentication:
 *   - Landing pages (`/`, `/landing`)
 *   - Interactive Product Documentation (`/docs`, `/docs/*`)
 *   - Clerk Sign-in / Sign-up flows (`/sign-in`, `/sign-up`)
 *   - OAuth 2.1 Discovery, JWKS & Token endpoints (`/.well-known/*`, `/api/oauth/*`)
 *   - Remote MCP Server (`/api/mcp` validates OAuth 2.1 Bearer JWTs; `/api/mcp/health` is public status)
 *   - Local Agent endpoints (`/api/agent/*` enforces device Bearer or Clerk auth per route)
 *   - Clerk Production proxy (`/__clerk/*`) & static assets
 *
 * Everything else (including `/dashboard`, `/discover`, `/saved`, `/workspaces/*`,
 * `/investigate/*`, `/blueprint/*`, `/setup`, `/settings/*`, and workbench APIs)
 * strictly requires authentication.
 */
const PUBLIC_PATHS = [
  '/',
  '/landing',
  '/docs',
  '/sign-in',
  '/sign-up',
];

const PUBLIC_PREFIXES = [
  '/landing/',
  '/docs/',
  '/sign-in/',
  '/sign-up/',
  '/.well-known/',
  '/api/oauth/',
  '/api/agent/',
  '/api/mcp',
  '/_next/',
  '/mascot/',
  '/favicon',
  '/icon',
  '/apple-icon',
  '/manifest',
  '/__clerk/',
];

function isPublic(pathname: string): boolean {
  if (PUBLIC_PATHS.includes(pathname)) return true;
  return PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));
}

export default clerkMiddleware(
  async (auth, req) => {
    const { pathname } = req.nextUrl;
    if (!isPublic(pathname)) {
      if (pathname.startsWith('/api/')) {
        const { userId } = await auth();
        if (!userId) {
          return NextResponse.json(
            { error: 'Authentication required' },
            { status: 401 },
          );
        }
      } else {
        await auth.protect();
      }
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
