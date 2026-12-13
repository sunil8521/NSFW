import type { VideoErrorCode, VideoProviderName } from "@/types/video.types";

export const VIDEO_ERRORS: Record<VideoErrorCode, VideoErrorCode> = {
  NO_FILE: "NO_FILE",
  INVALID_FILE: "INVALID_FILE",
  FILE_TOO_LARGE: "FILE_TOO_LARGE",
  UNSUPPORTED_FORMAT: "UNSUPPORTED_FORMAT",
  AUTH_FAILED: "AUTH_FAILED",
  PERMISSION_DENIED: "PERMISSION_DENIED",
  RATE_LIMITED: "RATE_LIMITED",
  BANDWIDTH_LIMIT: "BANDWIDTH_LIMIT",
  SERVICE_UNAVAILABLE: "SERVICE_UNAVAILABLE",
  HOST_REJECTED: "HOST_REJECTED",
  TRANSFER_FAILED: "TRANSFER_FAILED",
  VERIFICATION_FAILED: "VERIFICATION_FAILED",
  DATABASE_ERROR: "DATABASE_ERROR",
  UNAUTHORIZED: "UNAUTHORIZED",
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
};

export class VideoUploadError extends Error {
  code: VideoErrorCode;
  retryable: boolean;
  statusCode?: number;
  provider?: VideoProviderName;

  constructor(
    message: string,
    code: VideoErrorCode,
    retryable = false,
    statusCode?: number,
    provider?: VideoProviderName,
  ) {
    super(message);
    this.name = "VideoUploadError";
    this.code = code;
    this.retryable = retryable;
    this.statusCode = statusCode;
    this.provider = provider;
  }
}

export function classifyHostHttpError(
  provider: VideoProviderName,
  status: number,
  msg?: string,
): VideoUploadError {
  const label = provider === "streamtape" ? "Streamtape" : "Vidara";
  const detail = msg ? `: ${msg}` : "";

  switch (status) {
    case 400:
      return new VideoUploadError(
        `${label} rejected request${detail}`,
        VIDEO_ERRORS.HOST_REJECTED,
        false,
        status,
        provider,
      );
    case 401:
      return new VideoUploadError(
        `${label} authentication failed${detail}`,
        VIDEO_ERRORS.AUTH_FAILED,
        false,
        status,
        provider,
      );
    case 403:
    case 451:
      return new VideoUploadError(
        `${label} permission denied or restricted${detail}`,
        VIDEO_ERRORS.PERMISSION_DENIED,
        false,
        status,
        provider,
      );
    case 404:
      return new VideoUploadError(
        `${label} file not found${detail}`,
        VIDEO_ERRORS.HOST_REJECTED,
        false,
        status,
        provider,
      );
    case 429:
      return new VideoUploadError(
        `${label} rate limit reached. Please retry shortly.`,
        VIDEO_ERRORS.RATE_LIMITED,
        true,
        status,
        provider,
      );
    case 509:
      return new VideoUploadError(
        `${label} peak bandwidth limit reached. Please retry shortly.`,
        VIDEO_ERRORS.BANDWIDTH_LIMIT,
        true,
        status,
        provider,
      );
    case 500:
    case 502:
    case 503:
    case 504:
      return new VideoUploadError(
        `${label} temporarily unavailable (HTTP ${status})`,
        VIDEO_ERRORS.SERVICE_UNAVAILABLE,
        true,
        status,
        provider,
      );
    default:
      return new VideoUploadError(
        `${label} upload failed${detail}`,
        VIDEO_ERRORS.TRANSFER_FAILED,
        status >= 500 || status === 0,
        status,
        provider,
      );
  }
}

export function sanitizeVideoError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || "Unknown error");
  return raw
    .replace(/(login|key|api_key)=[^&\s]+/gi, "$1=[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]");
}
