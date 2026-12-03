/**
 * REPOSOUL — Structured Redacting Logger & Optional Sentry Error Reporter (Phase 7)
 *
 * Emits single-line JSON logs for Vercel Logs / Cloud Logging ingestion while
 * automatically stripping Bearer JWTs, GitHub PATs, Device credentials, Clerk
 * secrets, Supabase secret keys, and Groq keys before serialization.
 *
 * When `SENTRY_DSN` is set, `reportServerError()` asynchronously forwards
 * unhandled exceptions via Sentry's HTTP Store/Envelope endpoint (no native
 * binary SDK required, serverless-compatible).
 */

type LogLevel = 'info' | 'warn' | 'error';

const SECRET_PATTERNS: RegExp[] = [
  /Bearer\s+[A-Za-z0-9._-]+/gi,
  /\brs_dev_[A-Za-z0-9_-]+/g,
  /\brs_ps_[A-Za-z0-9_-]+/g,
  /\brs_rt_[A-Za-z0-9_-]+/g,
  /\bgh[pousr]_[A-Za-z0-9_]+/g,
  /\bgithub_pat_[A-Za-z0-9_]+/g,
  /\bsk_(?:live|test)_[A-Za-z0-9]+/g,
  /\bsb_secret_[A-Za-z0-9_-]+/g,
  /\bgsk_[A-Za-z0-9]+/g,
];

export function redactSecrets(value: unknown): string {
  let str = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  for (const re of SECRET_PATTERNS) {
    str = str.replace(re, '[REDACTED]');
  }
  return str;
}

function sanitizeContext(ctx?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!ctx) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(ctx)) {
    const lk = k.toLowerCase();
    if (
      lk.includes('token') ||
      lk.includes('secret') ||
      lk.includes('password') ||
      lk.includes('authorization') ||
      lk.includes('apikey') ||
      lk.includes('api_key')
    ) {
      out[k] = '[REDACTED]';
    } else if (typeof v === 'string') {
      out[k] = redactSecrets(v);
    } else {
      out[k] = v;
    }
  }
  return out;
}

function emit(level: LogLevel, event: string, context?: Record<string, unknown>): void {
  const payload = {
    ts:      new Date().toISOString(),
    level,
    service: 'reposoul-web',
    event,
    ...(context ? { context: sanitizeContext(context) } : {}),
  };
  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export function logInfo(event: string, context?: Record<string, unknown>): void {
  emit('info', event, context);
}

export function logWarn(event: string, context?: Record<string, unknown>): void {
  emit('warn', event, context);
}

export function logError(event: string, err?: unknown, context?: Record<string, unknown>): void {
  const msg = err instanceof Error ? redactSecrets(err.message) : redactSecrets(err);
  emit('error', event, { ...context, error: msg });
}

export function isSentryConfigured(): boolean {
  return Boolean(process.env.SENTRY_DSN?.trim());
}

/**
 * Lightweight zero-dependency Sentry reporter using Sentry's Store HTTP endpoint.
 * Never throws; intended for best-effort background reporting in catch blocks.
 */
export async function reportServerError(
  event: string,
  err: unknown,
  context?: Record<string, unknown>,
): Promise<void> {
  logError(event, err, context);

  const dsn = process.env.SENTRY_DSN?.trim();
  if (!dsn) return;

  try {
    const parsed    = new URL(dsn);
    const projectId = parsed.pathname.replace(/^\/+/, '');
    const publicKey = parsed.username;
    if (!projectId || !publicKey) return;

    const storeUrl = `${parsed.protocol}//${parsed.host}/api/${projectId}/store/`;
    const errMsg   = err instanceof Error ? redactSecrets(err.message) : redactSecrets(err);

    await fetch(storeUrl, {
      method:  'POST',
      headers: {
        'Content-Type':  'application/json',
        'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${publicKey}, sentry_client=reposoul-web/2.0`,
      },
      body: JSON.stringify({
        event_id: crypto.randomUUID().replace(/-/g, ''),
        platform: 'node',
        level:    'error',
        logger:   'reposoul-web',
        message:  `${event}: ${errMsg}`,
        extra:    sanitizeContext(context),
        timestamp: Math.floor(Date.now() / 1000),
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // Monitoring delivery failure must never break API responses
  }
}

