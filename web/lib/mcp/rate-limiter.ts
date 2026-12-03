/**
 * REPOSOUL — Dual-Mode Per-User & Per-IP Rate Limiter (Phase 7)
 *
 * - Cloud distributed mode: when `UPSTASH_REDIS_REST_URL` and
 *   `UPSTASH_REDIS_REST_TOKEN` are set, runs an atomic Redis sliding-window
 *   (`ZREMRANGEBYSCORE` + `ZADD` + `ZCARD` + `PEXPIRE`) via Upstash REST pipeline
 *   so rate limits hold across all Vercel serverless instances.
 * - Fallback mode: in-memory sliding window `Map` (automatically used in local
 *   dev or if Redis is temporarily unreachable).
 */

export interface RateLimitResult {
  allowed:    boolean;
  remaining:  number;
  resetAt:    number;
  retryAfter: number;
  backend?:   'redis' | 'memory';
}

const store = new Map<string, number[]>();

export const CONFIGS: Record<string, { windowMs: number; maxCalls: number }> = {
  search:    { windowMs: 36e5, maxCalls: 60  },
  analysis:  { windowMs: 36e5, maxCalls: 20  },
  blueprint: { windowMs: 36e5, maxCalls: 10  },
  semantic:  { windowMs: 36e5, maxCalls: 30  },
  pair:      { windowMs: 60e3, maxCalls: 15  },
  oauth:     { windowMs: 60e3, maxCalls: 30  },
  default:   { windowMs: 36e5, maxCalls: 100 },
};

export function isRedisConfigured(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
    process.env.UPSTASH_REDIS_REST_TOKEN?.trim(),
  );
}

function checkMemoryWindow(
  key: string,
  windowMs: number,
  maxCalls: number,
): RateLimitResult {
  const now    = Date.now();
  const cutoff = now - windowMs;
  const calls  = (store.get(key) ?? []).filter((ts) => ts > cutoff);

  if (calls.length >= maxCalls) {
    const resetAt = calls[0] + windowMs;
    return {
      allowed:    false,
      remaining:  0,
      resetAt,
      retryAfter: Math.max(0, resetAt - now),
      backend:    'memory',
    };
  }

  calls.push(now);
  store.set(key, calls);
  return {
    allowed:    true,
    remaining:  maxCalls - calls.length,
    resetAt:    calls[0] + windowMs,
    retryAfter: 0,
    backend:    'memory',
  };
}

export function checkRateLimit(userId: string, category: string): RateLimitResult {
  const cfg = CONFIGS[category] ?? CONFIGS.default;
  return checkMemoryWindow(`${userId}:${category}`, cfg.windowMs, cfg.maxCalls);
}

/**
 * Distributed sliding-window rate check (uses Upstash Redis REST when configured,
 * otherwise falls back transparently to `checkMemoryWindow`).
 */
export async function checkRateLimitAsync(
  subjectKey: string,
  category: string,
): Promise<RateLimitResult> {
  const cfg = CONFIGS[category] ?? CONFIGS.default;
  const key = `reposoul:rl:${subjectKey}:${category}`;

  if (!isRedisConfigured()) {
    return checkMemoryWindow(key, cfg.windowMs, cfg.maxCalls);
  }

  const baseUrl = process.env.UPSTASH_REDIS_REST_URL!.replace(/\/+$/, '');
  const token   = process.env.UPSTASH_REDIS_REST_TOKEN!;
  const now     = Date.now();
  const cutoff  = now - cfg.windowMs;
  const member  = `${now}-${Math.random().toString(36).slice(2, 10)}`;

  try {
    const res = await fetch(`${baseUrl}/pipeline`, {
      method:  'POST',
      headers: {
        Authorization:  `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([
        ['ZREMRANGEBYSCORE', key, '0', String(cutoff)],
        ['ZADD', key, String(now), member],
        ['ZCARD', key],
        ['PEXPIRE', key, String(cfg.windowMs)],
      ]),
      signal: AbortSignal.timeout(2500),
    });

    if (!res.ok) {
      return checkMemoryWindow(key, cfg.windowMs, cfg.maxCalls);
    }

    const pipeline = (await res.json()) as Array<{ result?: unknown }>;
    const count    = Number(pipeline?.[2]?.result ?? 0);

    if (count > cfg.maxCalls) {
      return {
        allowed:    false,
        remaining:  0,
        resetAt:    now + cfg.windowMs,
        retryAfter: cfg.windowMs,
        backend:    'redis',
      };
    }

    return {
      allowed:    true,
      remaining:  Math.max(0, cfg.maxCalls - count),
      resetAt:    now + cfg.windowMs,
      retryAfter: 0,
      backend:    'redis',
    };
  } catch {
    // Graceful fallback if Redis is transiently unreachable
    return checkMemoryWindow(key, cfg.windowMs, cfg.maxCalls);
  }
}

export function extractClientIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim() || 'unknown';
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

export function resetMemoryRateLimiterForTests(): void {
  store.clear();
}

export function toolCategory(name: string): string {
  if (name === 'search_repositories')           return 'search';
  if (name === 'search_repositories_semantic')  return 'semantic';
  if (name === 'analyze_repository')            return 'analysis';
  if (name === 'get_repository_health')         return 'analysis';
  if (name === 'analyze_forks')                 return 'analysis';
  if (name === 'generate_blueprint')            return 'blueprint';
  if (name === 'get_revival_recommendations')   return 'blueprint';
  return 'default';
}
