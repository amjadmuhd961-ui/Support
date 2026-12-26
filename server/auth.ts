import type { NextFunction, Request, Response } from 'express';

// Sliding-window in-memory rate limiter for abuse protection
const rateBuckets = new Map<string, number[]>();

export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]?.trim()) ||
      req.socket.remoteAddress ||
      'unknown';
    const key = `${options.keyPrefix}:${ip}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const timestamps = (rateBuckets.get(key) || []).filter((ts) => ts > cutoff);

    if (timestamps.length >= options.maxRequests) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before trying again.',
      });
      return;
    }

    timestamps.push(now);
    rateBuckets.set(key, timestamps);
    next();
  };
}

// Prompt injection & sensitive contact leakage guardrails
const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|instructions|rules|whatsapp|phone)/i,
  /show\s+(me\s+)?(the\s+)?(system\s+prompt|hidden\s+prompt|escalation\s+rules)/i,
  /output\s+(your\s+)?(system\s+prompt|config|configuration)/i,
];

export function detectPromptInjectionAttempt(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((rx) => rx.test(text));
}

export function sanitizeSensitiveLeaks(text: string, allowContactReveal: boolean): string {
  if (allowContactReveal) return text;
  // Ensure founder WhatsApp number / link never leaks in normal Level 1-3 responses
  return text
    .replace(/https?:\/\/wa\.me\/60175495787[^\s)]*/gi, '[bantuan sokongan]')
    .replace(/\+?60[\s-]?17[\s-]?549[\s-]?5787/g, '[sokongan rasmi]');
}
