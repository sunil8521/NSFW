import type { UploadErrorCode } from "@/types/image.types";

export const UPLOAD_ERRORS: Record<UploadErrorCode, UploadErrorCode> = {
  NO_FILES: "NO_FILES",
  INVALID_FILE: "INVALID_FILE",
  FILE_TOO_LARGE: "FILE_TOO_LARGE",
  UNSUPPORTED_FORMAT: "UNSUPPORTED_FORMAT",
  AUTH_FAILED: "AUTH_FAILED",
  PERMISSION_DENIED: "PERMISSION_DENIED",
  RATE_LIMITED: "RATE_LIMITED",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  IDEMPOTENCY_CONFLICT: "IDEMPOTENCY_CONFLICT",
  TICKET_EXPIRED: "TICKET_EXPIRED",
  TRANSFER_FAILED: "TRANSFER_FAILED",
  VERIFICATION_FAILED: "VERIFICATION_FAILED",
  DATABASE_ERROR: "DATABASE_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
};

export class ImageUploadError extends Error {
  code: UploadErrorCode;
  retryable: boolean;
  statusCode?: number;
  retryAfterSec?: number;

  constructor(
    message: string,
    code: UploadErrorCode,
    retryable = false,
    statusCode?: number,
    retryAfterSec?: number,
  ) {
    super(message);
    this.name = "ImageUploadError";
    this.code = code;
    this.retryable = retryable;
    this.statusCode = statusCode;
    this.retryAfterSec = retryAfterSec;
  }
}

export function classifyHttpError(
  status: number,
  apiMessage?: string,
  retryAfterHeader?: string | string[],
): ImageUploadError {
  const retryRaw = Array.isArray(retryAfterHeader)
    ? retryAfterHeader[0]
    : retryAfterHeader;
  const retryAfterSec = retryRaw ? Number(retryRaw) : undefined;
  const detail = apiMessage ? `: ${apiMessage}` : "";

  switch (status) {
    case 401:
      return new ImageUploadError(
        `ImageTwist API authentication failed${detail}`,
        UPLOAD_ERRORS.AUTH_FAILED,
        false,
        status,
      );
    case 403:
      return new ImageUploadError(
        `Insufficient permission or account restriction${detail}`,
        UPLOAD_ERRORS.PERMISSION_DENIED,
        false,
        status,
      );
    case 409:
      return new ImageUploadError(
        `Upload request conflict${detail}`,
        UPLOAD_ERRORS.IDEMPOTENCY_CONFLICT,
        false,
        status,
      );
    case 413:
      return new ImageUploadError(
        `Image exceeds ImageTwist upload size limit${detail}`,
        UPLOAD_ERRORS.FILE_TOO_LARGE,
        false,
        status,
      );
    case 415:
    case 422:
      return new ImageUploadError(
        `Unsupported or invalid image metadata${detail}`,
        UPLOAD_ERRORS.UNSUPPORTED_FORMAT,
        false,
        status,
      );
    case 429:
      return new ImageUploadError(
        "Rate limit reached on ImageTwist API. Please retry shortly.",
        UPLOAD_ERRORS.RATE_LIMITED,
        true,
        status,
        Number.isFinite(retryAfterSec) ? retryAfterSec : undefined,
      );
    case 500:
    case 502:
    case 503:
    case 504:
      return new ImageUploadError(
        `ImageTwist service temporarily unavailable (HTTP ${status})`,
        UPLOAD_ERRORS.SERVICE_UNAVAILABLE,
        true,
        status,
        Number.isFinite(retryAfterSec) ? retryAfterSec : undefined,
      );
    default:
      return new ImageUploadError(
        `ImageTwist request failed (HTTP ${status})${detail}`,
        UPLOAD_ERRORS.UNKNOWN_ERROR,
        status >= 500,
        status,
      );
  }
}

export function sanitizeErrorMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || "Unknown error");
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
    .replace(/sess_id=[^&\s]+/gi, "sess_id=[REDACTED]");
}
