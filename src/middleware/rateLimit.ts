import type {NextFunction, Request, Response} from 'express';
import type {AuthRequest} from './auth.ts';

interface RateLimitBucket {
  timestamps: number[];
}

export interface RateLimitOptions {
  name: string;
  windowMs: number;
  maxRequests: number;
  message?: string;
}

const MAX_BUCKETS = 4000;

/**
 * Memory-bounded sliding-window rate limiter keyed by authenticated UID
 * (when available) or client IP address.
 */
export function createRateLimiter(options: RateLimitOptions) {
  const buckets = new Map<string, RateLimitBucket>();

  // Periodic background sweep to keep memory bounded
  const sweepTimer = setInterval(() => {
    const cutoff = Date.now() - options.windowMs;
    for (const [key, bucket] of buckets.entries()) {
      const fresh = bucket.timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else {
        bucket.timestamps = fresh;
      }
    }
  }, Math.max(30_000, Math.min(120_000, options.windowMs)));
  if (typeof sweepTimer.unref === 'function') {
    sweepTimer.unref();
  }

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const authReq = req as AuthRequest;
    const forwarded = req.headers['x-forwarded-for'];
    const clientIp =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim()) ||
      req.ip ||
      req.socket.remoteAddress ||
      'unknown';
    const identityKey = authReq.user?.uid ? `uid:${authReq.user.uid}` : `ip:${clientIp}`;
    const key = `${options.name}:${identityKey}`;

    const now = Date.now();
    const cutoff = now - options.windowMs;

    let bucket = buckets.get(key);
    if (!bucket) {
      if (buckets.size >= MAX_BUCKETS) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey) buckets.delete(oldestKey);
      }
      bucket = {timestamps: []};
      buckets.set(key, bucket);
    }

    bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

    const remaining = Math.max(0, options.maxRequests - bucket.timestamps.length);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, remaining - 1)));

    if (bucket.timestamps.length >= options.maxRequests) {
      const oldestInWindow = bucket.timestamps[0] ?? now;
      const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + options.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.setHeader('X-RateLimit-Remaining', '0');
      res.status(429).json({
        code: 'RATE_LIMITED',
        retryAfterSeconds: retryAfterSec,
        error: options.message || 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    bucket.timestamps.push(now);
    next();
  };
}

export const generalApiLimiter = createRateLimiter({
  name: 'api_general',
  windowMs: 60_000,
  maxRequests: 160,
  message: 'You are making requests very quickly. Please pause a few seconds and retry.',
});

export const aiChatLimiter = createRateLimiter({
  name: 'api_ai_chat',
  windowMs: 60_000,
  maxRequests: 24,
  message: 'AI assistant rate limit reached for this minute. Please wait a few seconds.',
});

export const syncWriteLimiter = createRateLimiter({
  name: 'api_sync_write',
  windowMs: 60_000,
  maxRequests: 60,
  message: 'Cloud sync is pausing briefly to avoid rapid overlapping writes.',
});
