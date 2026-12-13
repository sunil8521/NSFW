import type { ThumbnailSize } from "@/types/image.types";
import { ImageUploadError, UPLOAD_ERRORS } from "./errors";

const DEFAULT_MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED_THUMB_SIZES = new Set<ThumbnailSize>([
  "100x100",
  "170x170",
  "250x250",
  "300x300",
  "350x350",
  "500x500",
  "800x800",
]);

function getMaxImageBytes(): number {
  const envVal = Number(process.env.IMAGETWIST_MAX_IMAGE_BYTES);
  return Number.isFinite(envVal) && envVal > 0 ? envVal : DEFAULT_MAX_BYTES;
}

/**
 * Inspect actual file header bytes rather than trusting client-supplied MIME or extension.
 */
export function detectImageExtension(buffer: Buffer): "jpg" | "png" | "gif" | "webp" | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // GIF: GIF87a or GIF89a
  const header6 = buffer.subarray(0, 6).toString("ascii");
  if (header6 === "GIF87a" || header6 === "GIF89a") {
    return "gif";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  return null;
}

export function sanitizeImageFilename(
  rawName: string,
  verifiedExt: "jpg" | "png" | "gif" | "webp",
): string {
  const base = (rawName || "image")
    .replace(/\.[^/.]+$/, "")
    .replace(/[^A-Za-z0-9_-]/g, "_")
    .replace(/^[^A-Za-z0-9]+/, "")
    .slice(0, 128 - (verifiedExt.length + 1));

  return `${base || `img_${Date.now()}`}.${verifiedExt}`;
}

export function normalizeThumbnailSize(raw?: string | null): ThumbnailSize {
  if (raw && ALLOWED_THUMB_SIZES.has(raw as ThumbnailSize)) {
    return raw as ThumbnailSize;
  }
  return "500x500";
}

export function validateImageBuffer(
  buffer: Buffer,
  originalName: string,
): { cleanName: string; ext: "jpg" | "png" | "gif" | "webp" } {
  if (!buffer || buffer.length === 0) {
    throw new ImageUploadError(
      "Selected image file is empty.",
      UPLOAD_ERRORS.INVALID_FILE,
      false,
      400,
    );
  }

  const maxBytes = getMaxImageBytes();
  if (buffer.length > maxBytes) {
    const maxMb = (maxBytes / (1024 * 1024)).toFixed(0);
    throw new ImageUploadError(
      `Image exceeds the ${maxMb} MB upload limit.`,
      UPLOAD_ERRORS.FILE_TOO_LARGE,
      false,
      413,
    );
  }

  const ext = detectImageExtension(buffer);
  if (!ext) {
    throw new ImageUploadError(
      "Unsupported or corrupted image file. Only JPG, PNG, GIF, and WebP are accepted.",
      UPLOAD_ERRORS.UNSUPPORTED_FORMAT,
      false,
      415,
    );
  }

  return {
    cleanName: sanitizeImageFilename(originalName, ext),
    ext,
  };
}
