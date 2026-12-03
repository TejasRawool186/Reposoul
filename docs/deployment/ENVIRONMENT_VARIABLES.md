# Environment Variables Reference

Never commit `.env` or `web/.env.local` files. Use [`.env.example`](../../.env.example) at root and [`web/.env.example`](../../web/.env.example) for `web/`.

## Variable Catalog

| Name | Purpose | Required | Runtime Location | Server-Only? | Where to Obtain | Example Placeholder |
|---|---|---|---|---|---|---|
| `GITHUB_TOKEN` | Raises GitHub REST API limit from 60 to 5,000 req/hr | Recommended | CLI, MCP, API fallback | **Yes** | GitHub Settings → Tokens (`public_repo`) | `your_github_personal_access_token_here` |
| `GITHUB_OAUTH_TOKEN` | Alternate OAuth token for CLI/MCP | Optional | CLI, MCP | **Yes** | GitHub OAuth / App flow | `your_oauth_token_here` |
| `GROQ_API_KEY` | Enables Groq natural-language query parsing | Optional | CLI, `/api/ai-search`, MCP | **Yes** | [console.groq.com](https://console.groq.com) | `your_groq_api_key_here` |
| `GROQ_MODEL` | Override default Groq model (`openai/gpt-oss-20b`) | Optional | `QueryUnderstandingService` | **Yes** | Groq model catalog | `openai/gpt-oss-20b` |
| `REPOSOUL_WORKSPACE_DIR` | Default directory for local cloned workspaces | Optional | Local CLI / Agent | **Yes** | Local filesystem path | `~/reposoul/workspaces` |
| `WORKSPACE_DIR_ALLOWLIST` | Comma-separated canonical base directories allowed for Local Agent | Optional (defaults to `~/reposoul/workspaces`) | Local Agent (`src/agent`) | **Yes** | Local filesystem paths | `~/reposoul/workspaces` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk frontend publishable key (`pk_live_...` in prod) | **Required (Web)** | Browser + Next.js | Public | [dashboard.clerk.com](https://dashboard.clerk.com) | `pk_test_...` |
| `CLERK_SECRET_KEY` | Clerk backend verification key (`sk_live_...` in prod) | **Required (Web)** | Next.js middleware/server | **Yes** | [dashboard.clerk.com](https://dashboard.clerk.com) | `sk_test_...` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Custom Clerk sign-in route | Required (Web) | Next.js / Browser | Public | Static path | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Custom Clerk sign-up route | Required (Web) | Next.js / Browser | Public | Static path | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Post-sign-in destination | Optional | Next.js / Browser | Public | Static path | `/dashboard` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Post-sign-up destination | Optional | Next.js / Browser | Public | Static path | `/dashboard` |
| `NEXT_PUBLIC_APP_URL` | Canonical production origin (`https://reposoul.vercel.app`) for CORS | Recommended (Prod) | Web CORS / redirects | Public | Vercel domain | `https://reposoul.vercel.app` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project REST/Realtime URL | **Required (Cloud DB)** | Browser + Next.js | Public | Supabase Dashboard → API | `https://your-ref.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anon key | **Required (Cloud DB)** | Browser + Next.js | Public | Supabase Dashboard → API | `sb_publishable_...` |
| `SUPABASE_SECRET_KEY` / `SUPABASE_SERVICE_ROLE_KEY` | Supabase admin/service-role key | **Required (Cloud DB)** | Server API routes only | **Yes** | Supabase Dashboard → API | `sb_secret_...` |
| `OAUTH_ISSUER_URL` | Canonical OAuth 2.1 issuer URL | Recommended (Prod) | Web OAuth server | Public | Production domain | `https://reposoul.vercel.app` |
| `MCP_SERVER_URL` | Canonical Remote MCP endpoint URL | Recommended (Prod) | Web MCP server | Public | Production domain | `https://reposoul.vercel.app/api/mcp` |
| `MCP_RESOURCE_IDENTIFIER` | RFC 9728 / 8707 Resource Identifier | Recommended (Prod) | Web OAuth / MCP | Public | Production domain | `https://reposoul.vercel.app/api/mcp` |
| `OAUTH_SIGNING_PRIVATE_KEY` | RS256 JWK JSON or PKCS8 PEM private signing key | **Required (Prod OAuth)** | Web OAuth JWT signer | **Yes** | Generated RS256 JWK/PEM | `{"kty":"RSA",...}` |
| `OAUTH_TOKEN_ENCRYPTION_KEY` | Secret key (32+ chars) for AES-256-GCM DB token encryption | **Required (Prod OAuth)** | Web OAuth / Agent store | **Yes** | CSPRNG 32-byte hex/base64 | `...` |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL for distributed MCP/pairing rate limiting | Optional (Prod) | `web/lib/mcp/rate-limiter.ts` | **Yes** | Upstash Console | `https://...upstash.io` |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST Bearer token | Optional (Prod) | `web/lib/mcp/rate-limiter.ts` | **Yes** | Upstash Console | `...` |
| `SENTRY_DSN` | Sentry project DSN for server error monitoring | Optional (Prod) | `web/lib/logger.ts` | **Yes** | Sentry Project Settings | `https://...@sentry.io/0` |

## Security Rules
- Never prefix private secrets (`GITHUB_TOKEN`, `GROQ_API_KEY`, `CLERK_SECRET_KEY`, `SUPABASE_SECRET_KEY`, `OAUTH_SIGNING_PRIVATE_KEY`, `OAUTH_TOKEN_ENCRYPTION_KEY`, `UPSTASH_REDIS_REST_TOKEN`, `SENTRY_DSN`) with `NEXT_PUBLIC_`.
- Groq API keys are server-side only (`GROQ_API_KEY` env var); never send Groq keys in browser request headers (`x-groq-api-key` removed in Phase 0).
- All server JSON logs pass through `redactSecrets()` in `web/lib/logger.ts` before emission.
