# Environment Variables Reference

Never commit `.env` or `web/.env.local` files. Use [`.env.example`](../../.env.example) at root and [`web/.env.example`](../../web/.env.example) for `web/`.

## Variable Catalog

| Name | Purpose | Required | Runtime Location | Server-Only? | Where to Obtain | Example Placeholder |
|---|---|---|---|---|---|---|
| `GITHUB_TOKEN` | Raises GitHub REST API limit from 60 to 5,000 req/hr | Recommended | CLI, MCP, API fallback | **Yes** | GitHub Settings → Developer Settings → Tokens (`public_repo`) | `your_github_personal_access_token_here` |
| `GITHUB_OAUTH_TOKEN` | Alternate OAuth token for CLI/MCP | Optional | CLI, MCP | **Yes** | GitHub OAuth / App flow | `your_oauth_token_here` |
| `GITHUB_TOKEN_TYPE` | Explicit `'pat'` or `'oauth'` override | Optional | Core `ReposoulHunter` | **Yes** | Manual config | `pat` |
| `GROQ_API_KEY` | Enables Groq natural-language query parsing | Optional | CLI, `/api/ai-search` | **Yes** | [console.groq.com](https://console.groq.com) | `your_groq_api_key_here` |
| `GROQ_MODEL` | Override default Groq model (`openai/gpt-oss-20b`) | Optional | `QueryUnderstandingService` | **Yes** | Groq model catalog | `openai/gpt-oss-20b` |
| `REPOSOUL_WORKSPACE_DIR` | Default directory for local cloned workspaces | Optional | Local CLI / Agent | **Yes** | Local filesystem path | `~/reposoul/workspaces` |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk frontend publishable key | **Required (Web)** | Browser + Next.js | Public | [dashboard.clerk.com](https://dashboard.clerk.com) | `pk_test_...` |
| `CLERK_SECRET_KEY` | Clerk backend verification key | **Required (Web)** | Next.js middleware/server | **Yes** | [dashboard.clerk.com](https://dashboard.clerk.com) | `sk_test_...` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Custom Clerk sign-in route | Required (Web) | Next.js / Browser | Public | Static path | `/sign-in` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Custom Clerk sign-up route | Required (Web) | Next.js / Browser | Public | Static path | `/sign-up` |
| `NEXT_PUBLIC_CLERK_SIGN_IN_FALLBACK_REDIRECT_URL` | Post-sign-in destination | Optional | Next.js / Browser | Public | Static path | `/dashboard` |
| `NEXT_PUBLIC_CLERK_SIGN_UP_FALLBACK_REDIRECT_URL` | Post-sign-up destination | Optional | Next.js / Browser | Public | Static path | `/dashboard` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_IN_URL` | Post-sign-in redirect | Optional | Next.js / Browser | Public | Static path | `/dashboard` |
| `NEXT_PUBLIC_CLERK_AFTER_SIGN_UP_URL` | Post-sign-up redirect | Optional | Next.js / Browser | Public | Static path | `/dashboard` |

## Security Rules
- Never prefix private tokens (`GITHUB_TOKEN`, `GROQ_API_KEY`, `CLERK_SECRET_KEY`) with `NEXT_PUBLIC_`.
- Never log token values in server routes or error messages.
- Browser-entered tokens are transmitted per request via `x-github-token` / `x-groq-api-key` headers and are not persisted on disk by the web server.

