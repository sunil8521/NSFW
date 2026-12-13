import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isAllowedImageHost,
  parseProxyImageUrl,
  isSafeHttpsUrl,
  normalizeProxyImageContentType,
  resolveSafeProxyRedirectUrl,
} from "../lib/validation";
import {
  createAgeGateToken,
  getSigningSecret,
  isAgeGateExemptPath,
  isCrawlerUserAgent,
  isValidAgeGateToken,
  MAX_AGE_GATE_SECONDS,
  sanitizeRedirectPath,
  signToken,
  verifySignedToken,
} from "../lib/age-gate";
import { escapeRegex, toObjectId } from "../lib/db-helpers";

process.env.BETTER_AUTH_SECRET = "unit-test-signing-secret-32chars-min";

describe("Image proxy host, MIME, and redirect protections", () => {
  it("allows only HTTPS on approved CDN hosts", () => {
    assert.equal(isAllowedImageHost("imagetwist.com"), true);
    assert.equal(isAllowedImageHost("img42.imagetwist.com"), true);
    assert.equal(isAllowedImageHost("thumb.tapecontent.net"), true);

    assert.equal(isAllowedImageHost("169.254.169.254"), false);
    assert.equal(isAllowedImageHost("127.0.0.1"), false);
    assert.equal(isAllowedImageHost("evil-imagetwist.com"), false);
  });

  it("rejects non-HTTPS proxy requests", () => {
    assert.equal(
      parseProxyImageUrl("http://img10.imagetwist.com/i/1/a.jpg"),
      null,
    );
    assert.equal(
      parseProxyImageUrl("https://169.254.169.254/latest/meta-data"),
      null,
    );
    const ok = parseProxyImageUrl("https://img10.imagetwist.com/i/1/a.jpg");
    assert.ok(ok);
    assert.equal(ok.hostname, "img10.imagetwist.com");
  });

  it("blocks SVG and non-raster Content-Types while normalizing raster types", () => {
    assert.equal(normalizeProxyImageContentType("image/svg+xml"), null);
    assert.equal(normalizeProxyImageContentType("text/html; charset=utf-8"), null);
    assert.equal(
      normalizeProxyImageContentType("Image/WebP; charset=binary"),
      "image/webp",
    );
    assert.equal(normalizeProxyImageContentType("image/jpeg"), "image/jpeg");
  });

  it("blocks proxy redirects to disallowed or plaintext destinations", () => {
    const base = "https://img10.imagetwist.com/i/1/a.jpg";
    assert.equal(
      resolveSafeProxyRedirectUrl("https://169.254.169.254/latest", base),
      null,
    );
    assert.equal(
      resolveSafeProxyRedirectUrl("http://img10.imagetwist.com/i/1/b.jpg", base),
      null,
    );
    const safeNext = resolveSafeProxyRedirectUrl(
      "https://s12.imagetwist.com/i/1/b.jpg",
      base,
    );
    assert.ok(safeNext);
    assert.equal(safeNext.hostname, "s12.imagetwist.com");
  });

  it("validates strict https URLs", () => {
    assert.equal(isSafeHttpsUrl("https://streamtape.com/e/123"), true);
    assert.equal(isSafeHttpsUrl("javascript:alert(1)"), false);
    assert.equal(isSafeHttpsUrl("http://example.com"), false);
  });
});

describe("Age gate signing secret, expiry, and path enforcement helpers", () => {
  it("fails closed when signing secret is missing", () => {
    const prevBetter = process.env.BETTER_AUTH_SECRET;
    const prevAge = process.env.AGE_GATE_SECRET;
    delete process.env.BETTER_AUTH_SECRET;
    delete process.env.AGE_GATE_SECRET;

    try {
      assert.throws(() => getSigningSecret(), /must be configured/);
    } finally {
      if (prevBetter) process.env.BETTER_AUTH_SECRET = prevBetter;
      if (prevAge) process.env.AGE_GATE_SECRET = prevAge;
    }
  });

  it("signs and verifies tokens using timing-safe comparison", () => {
    const signed = signToken("vid-12345");
    assert.equal(verifySignedToken(signed), "vid-12345");
    assert.equal(verifySignedToken(`${signed}x`), null);
    assert.equal(verifySignedToken("vid-99999.000000000000000000000000"), null);
    assert.equal(verifySignedToken(undefined), null);
  });

  it("enforces age gate token prefix, clock skew, and 30-day expiry", () => {
    const now = 1_700_000_000_000;
    const token = createAgeGateToken(now);

    assert.equal(isValidAgeGateToken(token, now), true);
    assert.equal(
      isValidAgeGateToken(token, now + (MAX_AGE_GATE_SECONDS + 10) * 1000),
      false,
    );
    assert.equal(isValidAgeGateToken(signToken("adult18_0"), now), false);
    assert.equal(isValidAgeGateToken(signToken("other-purpose")), false);

    const futureToken = createAgeGateToken(now + 600_000);
    assert.equal(isValidAgeGateToken(futureToken, now), false);
  });

  it("exempts legal/auth/seo/manifest paths and sanitizes open redirects cleanly", () => {
    assert.equal(isAgeGateExemptPath("/age-verification"), true);
    assert.equal(isAgeGateExemptPath("/dmca"), true);
    assert.equal(isAgeGateExemptPath("/sitemap.xml"), true);
    assert.equal(isAgeGateExemptPath("/sitemap-posts/2"), true);
    assert.equal(isAgeGateExemptPath("/manifest.webmanifest"), true);
    assert.equal(isAgeGateExemptPath("/post/123"), false);
    assert.equal(isCrawlerUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)"), true);
    assert.equal(isCrawlerUserAgent("Mozilla/5.0 Chrome/120.0"), false);

    assert.equal(sanitizeRedirectPath("/post/abc?x=1"), "/post/abc?x=1");
    assert.equal(sanitizeRedirectPath("//evil.com"), "/");
    assert.equal(sanitizeRedirectPath("/\\evil.com"), "/");
    assert.equal(sanitizeRedirectPath("/age-verification?next=/"), "/");
  });
});

describe("Mongo helper guards", () => {
  it("validates strict 24-char ObjectIds", () => {
    assert.ok(toObjectId("507f1f77bcf86cd799439011"));
    assert.equal(toObjectId("invalid-id"), null);
    assert.equal(toObjectId("507f1f77bcf86cd79943901"), null);
  });

  it("escapes regex metacharacters safely against ReDoS", () => {
    const escaped = escapeRegex("desi.*(hot)+?[pic]");
    assert.equal(escaped, "desi\\.\\*\\(hot\\)\\+\\?\\[pic\\]");
    assert.doesNotThrow(() => new RegExp(escaped, "i"));
  });
});
