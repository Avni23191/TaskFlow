import { Request, Response, NextFunction } from 'express';
import { ApiErrorCode } from '@taskflow/contracts';
import { AppError } from '../errors/AppError.js';

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

/**
 * Simple sliding-window rate limiter per IP + route bucket.
 * Protects sensitive authentication and messaging endpoints from brute force / spam.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}) {
  const buckets = new Map<string, RateLimitBucket>();

  // Periodically prune expired buckets to avoid memory growth
  setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
      }
    }
  }, Math.max(options.windowMs, 60_000)).unref();

  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || 'unknown';
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      buckets.set(key, bucket);
    }

    bucket.count += 1;

    const remaining = Math.max(0, options.maxRequests - bucket.count);
    res.setHeader('X-RateLimit-Limit', String(options.maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));

    if (bucket.count > options.maxRequests) {
      const retrySeconds = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retrySeconds));
      return next(
        new AppError(
          `Too many requests. Please try again in ${retrySeconds} seconds.`,
          429,
          ApiErrorCode.RATE_LIMITED
        )
      );
    }

    return next();
  };
}
