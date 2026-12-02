/**
 * REPOSOUL — Per-user rate limiter (web runtime)
 *
 * In-memory sliding window. Redis upgrade path: replace Map with ZADD/ZCOUNT.
 */

export interface RateLimitResult {
  allowed:    boolean;
  remaining:  number;
  resetAt:    number;
  retryAfter: number;
}

const store = new Map<string, number[]>();

const CONFIGS: Record<string, { windowMs: number; maxCalls: number }> = {
  search:    { windowMs: 36e5, maxCalls: 60  },
  analysis:  { windowMs: 36e5, maxCalls: 20  },
  blueprint: { windowMs: 36e5, maxCalls: 10  },
  semantic:  { windowMs: 36e5, maxCalls: 30  },
  default:   { windowMs: 36e5, maxCalls: 100 },
};

export function checkRateLimit(userId: string, category: string): RateLimitResult {
  const cfg    = CONFIGS[category] ?? CONFIGS.default;
  const key    = `${userId}:${category}`;
  const now    = Date.now();
  const cutoff = now - cfg.windowMs;
  const calls  = (store.get(key) ?? []).filter(ts => ts > cutoff);

  if (calls.length >= cfg.maxCalls) {
    const resetAt     = calls[0] + cfg.windowMs;
    return { allowed: false, remaining: 0, resetAt, retryAfter: resetAt - now };
  }

  calls.push(now);
  store.set(key, calls);
  return { allowed: true, remaining: cfg.maxCalls - calls.length, resetAt: calls[0] + cfg.windowMs, retryAfter: 0 };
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
