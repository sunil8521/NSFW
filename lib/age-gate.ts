import crypto from "node:crypto";

export const AGE_COOKIE_NAME = "zpo_age_verified";
export const VISITOR_COOKIE_NAME = "zpo_vid";

function getSigningSecret(): string {
  return process.env.BETTER_AUTH_SECRET || "zpo-signing-secret";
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

export function createAgeGateToken(): string {
  return signToken(`adult18_${Math.floor(Date.now() / 1000)}`);
}

export function isValidAgeGateToken(token: string | undefined | null): boolean {
  const verified = verifySignedToken(token);
  return Boolean(verified && verified.startsWith("adult18_"));
}
