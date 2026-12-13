import type { UploadedVideoItem } from "@/lib/db";

export type VideoProviderName = "streamtape" | "vidara";

export type VideoUploadJobStatus =
  | "pending"
  | "uploading"
  | "verifying"
  | "complete"
  | "failed"
  | "retrying";

export type VideoErrorCode =
  | "NO_FILE"
  | "INVALID_FILE"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FORMAT"
  | "AUTH_FAILED"
  | "PERMISSION_DENIED"
  | "RATE_LIMITED"
  | "BANDWIDTH_LIMIT"
  | "SERVICE_UNAVAILABLE"
  | "HOST_REJECTED"
  | "TRANSFER_FAILED"
  | "VERIFICATION_FAILED"
  | "DATABASE_ERROR"
  | "UNAUTHORIZED"
  | "UNKNOWN_ERROR";

export interface VideoFailureError {
  code: VideoErrorCode;
  message: string;
  retryable: boolean;
  provider?: VideoProviderName;
}

export interface VideoProgressEvent {
  stage: "preparing" | "uploading" | "verifying" | "saving" | "completed" | "error";
  percent: number;
  message: string;
  jobId?: string;
  streamtapePercent?: number;
  vidaraPercent?: number;
  result?: UploadedVideoItem;
  error?: VideoFailureError;
}
