/**
 * Safe environment variable readiness check (server-side).
 * Never returns or logs secret values.
 */

export interface EnvValidationSummary {
  clerkConfigured: boolean;
  githubServerTokenPresent: boolean;
  groqServerKeyPresent: boolean;
  isVercel: boolean;
  missingRequiredForAuth: string[];
}

export function getServerEnvSummary(): EnvValidationSummary {
  const missingRequiredForAuth: string[] = [];
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) {
    missingRequiredForAuth.push('NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY');
  }
  if (!process.env.CLERK_SECRET_KEY) {
    missingRequiredForAuth.push('CLERK_SECRET_KEY');
  }

  return {
    clerkConfigured: missingRequiredForAuth.length === 0,
    githubServerTokenPresent: Boolean(process.env.GITHUB_TOKEN || process.env.GITHUB_OAUTH_TOKEN),
    groqServerKeyPresent: Boolean(process.env.GROQ_API_KEY),
    isVercel: process.env.VERCEL === '1' || process.env.VERCEL === 'true',
    missingRequiredForAuth,
  };
}

