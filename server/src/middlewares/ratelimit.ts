import type { Ratelimit } from "@upstash/ratelimit";
import type { NextFunction, Request, Response } from "express";
import { aiRateLimiter, chatRateLimiter } from "../config/ratelimit.ts";

const fallbackBuckets = new Map<string, number[]>();

const checkInMemoryLimit = (key: string, max: number, windowMs: number) => {
    const now = Date.now();
    const recent = (fallbackBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);

    if (recent.length >= max) {
        const oldest = recent[0] ?? now;
        fallbackBuckets.set(key, recent);
        return {
            success: false,
            reset: oldest + windowMs,
        };
    }

    recent.push(now);
    fallbackBuckets.set(key, recent);
    return {
        success: true,
        reset: now + windowMs,
    };
};

interface RateLimitOptions {
    limiter: Ratelimit | null;
    prefix: string;
    max: number;
    windowMs: number;
    getKey: (req: Request) => string;
    getMessage: (retryAfterSeconds: number) => string;
}

export const createRateLimitMiddleware = ({
    limiter,
    prefix,
    max,
    windowMs,
    getKey,
    getMessage,
}: RateLimitOptions) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        const key = `${prefix}:${getKey(req)}`;

        let allowed = true;
        let resetAt = Date.now() + windowMs;

        if (limiter) {
            try {
                const result = await limiter.limit(key);
                allowed = result.success;
                resetAt = result.reset;
            } catch (err) {
                console.error(`Upstash rate limit error (${prefix}), falling back to memory:`, err);
                const fallback = checkInMemoryLimit(key, max, windowMs);
                allowed = fallback.success;
                resetAt = fallback.reset;
            }
        } else {
            const fallback = checkInMemoryLimit(key, max, windowMs);
            allowed = fallback.success;
            resetAt = fallback.reset;
        }

        if (!allowed) {
            const retryAfterMs = Math.max(1000, resetAt - Date.now());
            const retryAfterSeconds = Math.ceil(retryAfterMs / 1000);
            res.setHeader("Retry-After", String(retryAfterSeconds));
            return res.status(429).json({
                message: getMessage(retryAfterSeconds),
                code: "rate_limited",
                retryAfterMs,
            });
        }

        next();
    };
};

export const chatRateLimitMiddleware = createRateLimitMiddleware({
    limiter: chatRateLimiter,
    prefix: "chat",
    max: 5,
    windowMs: 10_000,
    getKey: (req) => req.user?.id ?? req.ip ?? "anonymous",
    getMessage: (seconds) =>
        `Slow down — you can send up to 5 messages every 10 seconds. Try again in ${seconds}s.`,
});

export const aiRateLimitMiddleware = createRateLimitMiddleware({
    limiter: aiRateLimiter,
    prefix: "ai",
    max: 5,
    windowMs: 60_000,
    getKey: (req) => req.user?.id ?? req.ip ?? "anonymous",
    getMessage: (seconds) =>
        `Too many Ask Match requests — please wait ${seconds}s before asking again.`,
});
