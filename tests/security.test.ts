import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  isAllowedImageHost,
  parseProxyImageUrl,
  isSafeHttpsUrl,
} from "../lib/validation";
import {
  createAgeGateToken,
  isValidAgeGateToken,
  signToken,
  verifySignedToken,
} from "../lib/age-gate";
import { escapeRegex, toObjectId } from "../lib/db-helpers";

describe("Image proxy host & scheme allowlist", () => {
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

  it("validates strict https URLs", () => {
    assert.equal(isSafeHttpsUrl("https://streamtape.com/e/123"), true);
    assert.equal(isSafeHttpsUrl("javascript:alert(1)"), false);
    assert.equal(isSafeHttpsUrl("http://example.com"), false);
  });
});

describe("Signed tokens for Age Gate and Visitor Cookies", () => {
  it("signs and verifies tokens using timing-safe comparison", () => {
    const signed = signToken("vid-12345");
    assert.equal(verifySignedToken(signed), "vid-12345");

    // Tampered token or signature fails verification
    assert.equal(verifySignedToken(`${signed}x`), null);
    assert.equal(verifySignedToken("vid-99999.000000000000000000000000"), null);
    assert.equal(verifySignedToken(undefined), null);
  });

  it("creates valid adult18 age gate tokens", () => {
    const token = createAgeGateToken();
    assert.equal(isValidAgeGateToken(token), true);
    assert.equal(isValidAgeGateToken(signToken("other-purpose")), false);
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
