import { ClerkProvider } from '@clerk/nextjs';
import type { Metadata } from 'next';
import './globals.css';
import { AppShell } from '@/components/AppShell';
import { AtmosphereProvider } from '@/components/AtmosphereProvider';
import { SmoothScrollProvider } from '@/components/SmoothScrollProvider';
import { TokenProvider } from '@/lib/token-context';

export const metadata: Metadata = {
  title: 'REPOSOUL — Open Source Resurrection Workbench',
  description:
    'Give abandoned software a second life. Discover abandoned repositories, investigate their condition, generate revival blueprints, and rebuild them with Kiro IDE.',
  icons: { icon: '/favicon.svg' },
  openGraph: {
    title: 'REPOSOUL — Open Source Resurrection Workbench',
    description: 'Give abandoned software a second life.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="bg-background text-text-primary min-h-screen">
        <ClerkProvider afterSignOutUrl="/">
          <a href="#main-content" className="skip-to-main">
            Skip to main content
          </a>
          <TokenProvider>
            <AtmosphereProvider>
              <SmoothScrollProvider>
                <AppShell>{children}</AppShell>
              </SmoothScrollProvider>
            </AtmosphereProvider>
          </TokenProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
