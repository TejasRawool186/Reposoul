import { SignIn } from '@clerk/nextjs';
import { Suspense } from 'react';
import { RepoSoulLogo } from '@/components/branding/RepoSoulLogo';

export default function SignInPage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center bg-background px-4">
      {/* Atmospheric glow */}
      <div aria-hidden className="fixed inset-0 pointer-events-none">
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 70% 50% at 50% -10%, rgba(153,27,27,0.15) 0%, transparent 60%)' }} />
        <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse 60% 40% at 50% 110%, rgba(249,115,22,0.08) 0%, transparent 65%)' }} />
      </div>

      <div className="relative flex flex-col items-center gap-6">
        <div className="text-center flex flex-col items-center">
          <div className="mb-2">
            <RepoSoulLogo size={38} priority decorative />
          </div>
          <div className="font-display text-text-primary tracking-widest" style={{ fontSize: '18px' }}>REPOSOUL</div>
          <div className="text-text-muted mt-1" style={{ fontSize: '11px', letterSpacing: '0.12em' }}>RESURRECTION WORKBENCH</div>
        </div>

        <Suspense>
          <SignIn
            forceRedirectUrl="/dashboard"
            appearance={{
              elements: {
                card:              'shadow-2xl border border-border/60',
                headerTitle:       'font-display',
                formButtonPrimary: 'font-semibold',
                footerActionLink:  'text-primary hover:underline',
              },
            }}
          />
        </Suspense>
      </div>
    </div>
  );
}
