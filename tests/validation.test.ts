import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validatePostPayload, slugifyText } from "../lib/validation";
import {
  detectImageExtension,
  sanitizeImageFilename,
  validateImageBuffer,
} from "../services/imagetwist/validation";
import { classifyHttpError, sanitizeErrorMessage } from "../services/imagetwist/errors";
import {
  classifyHostHttpError,
  sanitizeVideoError,
} from "../services/video/errors";
import { hasValidVideoSignature } from "../services/video/validation";

describe("Post payload validation", () => {
  it("normalizes valid post input and deduplicates tags & images", () => {
    const res = validatePostPayload({
      title: "  Sample Gallery Set  ",
      category: "Desi",
      tags: ["Desi", "desi", "HD"],
      imageLinks: [
        "https://img10.imagetwist.com/i/1/a.jpg",
        "https://img10.imagetwist.com/i/1/a.jpg",
      ],
      videoLinks: [
        {
          label: "",
          url: "https://streamtape.com/e/abc123",
          provider: "Streamtape",
        },
      ],
      description: "Test description",
    });

    assert.equal(res.title, "Sample Gallery Set");
    assert.equal(res.slug, "sample-gallery-set");
    assert.equal(res.category, "desi");
    assert.deepEqual(res.tags, ["Desi", "HD"]);
    assert.equal(res.images.length, 1);
    assert.equal(res.videoLinks[0].label, "Server 1");
    assert.equal(res.videoLinks[0].provider, "streamtape");
  });

  it("rejects unknown category, >7 tags, non-https URLs, and empty media", () => {
    assert.throws(
      () =>
        validatePostPayload({
          title: "Valid Title",
          category: "unknown-cat",
          tags: ["tag1"],
          imageLinks: ["https://img10.imagetwist.com/i/1/a.jpg"],
          videoLinks: [],
        }),
      /Invalid category/,
    );

    assert.throws(
      () =>
        validatePostPayload({
          title: "Valid Title",
          category: "desi",
          tags: ["1", "2", "3", "4", "5", "6", "7", "8"],
          imageLinks: ["https://img10.imagetwist.com/i/1/a.jpg"],
          videoLinks: [],
        }),
      /Maximum 7 tags/,
    );

    assert.throws(
      () =>
        validatePostPayload({
          title: "Valid Title",
          category: "desi",
          tags: ["desi"],
          imageLinks: ["http://insecure.example.com/a.jpg"],
          videoLinks: [],
        }),
      /https/,
    );

    assert.throws(
      () =>
        validatePostPayload({
          title: "Valid Title",
          category: "desi",
          tags: ["desi"],
          imageLinks: [],
          videoLinks: [{ label: "S1", url: "https://evil.test/v", provider: "evilhost" }],
        }),
      /Unsupported video provider/,
    );

    assert.throws(
      () =>
        validatePostPayload({
          title: "Valid Title",
          category: "desi",
          tags: ["desi"],
          imageLinks: [],
          videoLinks: [],
        }),
      /at least one image or video/,
    );
  });

  it("generates bounded URL-safe slugs", () => {
    const slug = slugifyText("Hello World!! Test & Demo --- 2026");
    assert.equal(slug, "hello-world-test-demo-2026");
  });
});

describe("Media magic bytes & retry classification", () => {
  it("detects PNG, JPEG, GIF, WebP magic headers and rejects forged files", () => {
    const png = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13,
    ]);
    assert.equal(detectImageExtension(png), "png");

    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(detectImageExtension(jpeg), "jpg");

    const gif = Buffer.from("GIF89a......", "ascii");
    assert.equal(detectImageExtension(gif), "gif");

    const webp = Buffer.concat([
      Buffer.from("RIFF", "ascii"),
      Buffer.alloc(4),
      Buffer.from("WEBP", "ascii"),
    ]);
    assert.equal(detectImageExtension(webp), "webp");

    const fake = Buffer.from("<html><script>alert(1)</script></html>");
    assert.equal(detectImageExtension(fake), null);
    assert.throws(() => validateImageBuffer(fake, "payload.png"));
  });

  it("sanitizes filenames safely using verified extension", () => {
    assert.equal(sanitizeImageFilename("../../weird name?.jpg", "png"), "weird_name_.png");
  });

  it("detects valid video signatures (MP4/MKV) and rejects arbitrary bytes", () => {
    const mp4 = Buffer.concat([Buffer.alloc(4), Buffer.from("ftypisom", "ascii")]);
    assert.equal(hasValidVideoSignature(mp4), true);

    const mkv = Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]);
    assert.equal(hasValidVideoSignature(mkv), true);

    const bad = Buffer.from("not-a-video-file-content");
    assert.equal(hasValidVideoSignature(bad), false);
  });

  it("classifies transient vs permanent host errors and redacts secrets", () => {
    const retryableImg = classifyHttpError(503, "Busy");
    assert.equal(retryableImg.retryable, true);
    const permanentImg = classifyHttpError(400, "Bad format");
    assert.equal(permanentImg.retryable, false);

    const retryableVid = classifyHostHttpError("streamtape", 509);
    assert.equal(retryableVid.retryable, true);
    const authVid = classifyHostHttpError("vidara", 401);
    assert.equal(authVid.retryable, false);

    assert.equal(
      sanitizeVideoError(new Error("fail?login=abc&key=secret123")),
      "fail?login=[REDACTED]&key=[REDACTED]",
    );
    assert.equal(
      sanitizeErrorMessage(new Error("Bearer my-jwt-token failed")),
      "Bearer [REDACTED] failed",
    );
  });
});
