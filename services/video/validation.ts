import fs from "node:fs/promises";
import { VIDEO_ERRORS, VideoUploadError } from "./errors";

const DEFAULT_MAX_VIDEO_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB
const ALLOWED_VIDEO_EXT = new Set(["mp4", "mkv", "webm", "mov", "avi", "flv", "m4v"]);

function getMaxVideoBytes(): number {
  const envVal = Number(process.env.VIDEO_MAX_BYTES);
  return Number.isFinite(envVal) && envVal > 0
    ? envVal
    : DEFAULT_MAX_VIDEO_BYTES;
}

export function hasValidVideoSignature(header: Buffer): boolean {
  if (header.length < 12) return false;

  // MP4 / MOV / M4V: "ftyp" at offset 4 or classic QuickTime atoms ("moov", "mdat", "wide")
  const atom = header.subarray(4, 8).toString("ascii");
  if (atom === "ftyp" || atom === "moov" || atom === "mdat" || atom === "wide") {
    return true;
  }

  // MKV / WebM (EBML): 1A 45 DF A3
  if (
    header[0] === 0x1a &&
    header[1] === 0x45 &&
    header[2] === 0xdf &&
    header[3] === 0xa3
  ) {
    return true;
  }

  // AVI: RIFF....AVI
  if (
    header.subarray(0, 4).toString("ascii") === "RIFF" &&
    header.subarray(8, 11).toString("ascii") === "AVI"
  ) {
    return true;
  }

  // FLV: "FLV\x01"
  if (
    header[0] === 0x46 &&
    header[1] === 0x4c &&
    header[2] === 0x56 &&
    header[3] === 0x01
  ) {
    return true;
  }

  // MPEG-TS sync byte (0x47) or MPEG-PS pack header (00 00 01 BA)
  if (
    header[0] === 0x47 ||
    (header[0] === 0x00 && header[1] === 0x00 && header[2] === 0x01)
  ) {
    return true;
  }

  return false;
}

export function sanitizeVideoFilename(
  originalName: string,
  title: string,
): string {
  const extMatch = originalName.match(/\.([A-Za-z0-9]{2,5})$/);
  const candidateExt = extMatch?.[1]?.toLowerCase() || "mp4";
  const ext = ALLOWED_VIDEO_EXT.has(candidateExt) ? candidateExt : "mp4";

  const base = (title || originalName.replace(/\.[^/.]+$/, ""))
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/^[^A-Za-z0-9]+/, "")
    .slice(0, 80);

  return `${base || `video_${Date.now()}`}.${ext}`;
}

export function validateVideoFileMeta(file: File | null): {
  ext: string;
  maxBytes: number;
} {
  if (!file || file.size === 0) {
    throw new VideoUploadError(
      "Please select a video file to upload.",
      VIDEO_ERRORS.NO_FILE,
      false,
      400,
    );
  }

  const maxBytes = getMaxVideoBytes();
  if (file.size > maxBytes) {
    const maxMb = Math.round(maxBytes / (1024 * 1024));
    throw new VideoUploadError(
      `Video exceeds the ${maxMb} MB upload limit.`,
      VIDEO_ERRORS.FILE_TOO_LARGE,
      false,
      413,
    );
  }

  const extMatch = file.name.match(/\.([A-Za-z0-9]{2,5})$/);
  const ext = extMatch?.[1]?.toLowerCase() || "";
  const isVideoMime = file.type.startsWith("video/");

  if (!isVideoMime && !ALLOWED_VIDEO_EXT.has(ext)) {
    throw new VideoUploadError(
      "Unsupported file format. Please upload MP4, MKV, WebM, MOV, AVI, or FLV videos.",
      VIDEO_ERRORS.UNSUPPORTED_FORMAT,
      false,
      415,
    );
  }

  return { ext: ALLOWED_VIDEO_EXT.has(ext) ? ext : "mp4", maxBytes };
}

export async function validateVideoFileHeaderOnDisk(
  filePath: string,
  mimeType: string,
): Promise<void> {
  const handle = await fs.open(filePath, "r");
  try {
    const header = Buffer.alloc(32);
    const { bytesRead } = await handle.read(header, 0, 32, 0);
    if (bytesRead < 12) {
      throw new VideoUploadError(
        "Video file appears empty or truncated.",
        VIDEO_ERRORS.INVALID_FILE,
        false,
        400,
      );
    }

    if (!hasValidVideoSignature(header) && !mimeType.startsWith("video/")) {
      throw new VideoUploadError(
        "File content does not match a supported video container.",
        VIDEO_ERRORS.UNSUPPORTED_FORMAT,
        false,
        415,
      );
    }
  } finally {
    await handle.close();
  }
}
