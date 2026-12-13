import crypto from "node:crypto";

export const AGE_COOKIE_NAME = "zpo_age_verified";
export const VISITOR_COOKIE_NAME = "zpo_vid";

export const MAX_AGE_GATE_SECONDS = 30 * 24 * 60 * 60; // 30 days
export const MAX_AGE_GATE_CLOCK_SKEW = 300; // 5 minutes

export const CRAWLER_UA_PATTERN =
  /googlebot|bingbot|yandex|baidu|duckduckbot|slurp|applebot|facebookexternalhit|twitterbot/i;

export const AGE_GATE_EXEMPT_PREFIXES = [
  "/age-verification",
  "/sign-in",
  "/sign-up",
  "/dmca",
  "/takedown",
  "/privacy",
  "/terms",
  "/2257",
  "/robots.txt",
  "/sitemap",
  "/sitemap.xml",
  "/sitemap-posts",
  "/manifest.webmanifest",
] as const;

export function getSigningSecret(): string {
  const secret =
    process.env.BETTER_AUTH_SECRET?.trim() ||
    process.env.AGE_GATE_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "BETTER_AUTH_SECRET (or AGE_GATE_SECRET) must be configured for token signing.",
    );
  }
  return secret;
}

export function signToken(value: string): string {
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(value)
    .digest("hex")
    .slice(0, 24);
  return `${value}.${sig}`;
}

export function verifySignedToken(token: string | undefined | null): string | null {
  if (!token) return null;
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) return null;

  const value = token.slice(0, dotIdx);
  const expected = signToken(value);
  const a = Buffer.from(token);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return crypto.timingSafeEqual(a, b) ? value : null;
}

export function createAgeGateToken(nowMs = Date.now()): string {
  return signToken(`adult18_${Math.floor(nowMs / 1000)}`);
}

export function isValidAgeGateToken(
  token: string | undefined | null,
  nowMs = Date.now(),
): boolean {
  const verified = verifySignedToken(token);
  if (!verified) return false;

  const match = /^adult18_(\d+)$/.exec(verified);
  if (!match) return false;

  const issuedSec = Number(match[1]);
  if (!Number.isSafeInteger(issuedSec) || issuedSec <= 0) return false;

  const currentSec = Math.floor(nowMs / 1000);
  const ageSec = currentSec - issuedSec;
  return ageSec >= -MAX_AGE_GATE_CLOCK_SKEW && ageSec <= MAX_AGE_GATE_SECONDS;
}

export function isCrawlerUserAgent(ua: string | undefined | null): boolean {
  return Boolean(ua && CRAWLER_UA_PATTERN.test(ua));
}

export function isAgeGateExemptPath(pathname: string): boolean {
  return AGE_GATE_EXEMPT_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function sanitizeRedirectPath(raw: string | undefined | null): string {
  const trimmed = raw?.trim() || "";
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return "/";
  }
  if (trimmed.startsWith("/age-verification")) {
    return "/";
  }
  return trimmed;
}
