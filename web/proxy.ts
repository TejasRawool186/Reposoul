import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';

/**
 * Public routes — no sign-in required.
 * Everything not listed here is protected and redirects to /sign-in.
 */
const isPublic = createRouteMatcher([
  '/',                        // horror landing page
  '/landing(.*)',             // legacy /landing route
  '/discover(.*)',            // graveyard search — allow unauthenticated browsing
  '/setup(.*)',               // onboarding wizard
  '/sign-in(.*)',             // Clerk sign-in
  '/sign-up(.*)',             // Clerk sign-up
  '/api/search',              // public GitHub search
  '/api/setup/check',         // setup health check
]);

export default clerkMiddleware(async (auth, req) => {
  if (!isPublic(req)) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
