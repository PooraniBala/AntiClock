import rateLimit from "express-rate-limit";

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes in milliseconds

/**
 * General-purpose rate limiter: 100 requests per 15 minutes per IP.
 * Uses the default in-memory store (Phase 1 — Redis store is Phase 2).
 */
export const generalLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: 100,
  standardHeaders: true, // Return rate limit info in RateLimit-* headers
  legacyHeaders: false,  // Disable X-RateLimit-* legacy headers
  message: { error: "TooManyRequests", message: "Too many requests, please try again later." },
});

/**
 * Stricter limiter for the lead-import endpoint: 10 requests per 15 minutes per IP.
 * Import operations are expensive; this protects against abuse.
 */
export const importLimiter = rateLimit({
  windowMs: WINDOW_MS,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "TooManyRequests", message: "Import rate limit exceeded, please try again later." },
});
