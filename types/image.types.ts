import type { UploadedImageItem } from "@/lib/db";

export type ThumbnailSize =
  | "100x100"
  | "170x170"
  | "250x250"
  | "300x300"
  | "350x350"
  | "500x500"
  | "800x800";

export type UploadJobStatus =
  | "pending"
  | "ticket_created"
  | "uploading"
  | "verifying"
  | "complete"
  | "failed"
  | "retrying";

export type UploadErrorCode =
  | "NO_FILES"
  | "INVALID_FILE"
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_FORMAT"
  | "AUTH_FAILED"
  | "PERMISSION_DENIED"
  | "RATE_LIMITED"
  | "SERVICE_UNAVAILABLE"
  | "IDEMPOTENCY_CONFLICT"
  | "TICKET_EXPIRED"
  | "TRANSFER_FAILED"
  | "VERIFICATION_FAILED"
  | "DATABASE_ERROR"
  | "UNAUTHORIZED"
  | "UNKNOWN_ERROR";

export interface UploadFailureError {
  code: UploadErrorCode;
  message: string;
  retryable: boolean;
}

export interface ImageUploadResultItem {
  jobId: string;
  fileName: string;
  status: "complete" | "verifying";
  ticketId?: string;
  pageUrl?: string;
  image?: UploadedImageItem;
}

export interface ImageUploadFailureItem {
  jobId?: string;
  fileName: string;
  status: "failed";
  error: UploadFailureError;
}

export interface ImageBatchUploadResponse {
  success: boolean;
  data?: {
    results: ImageUploadResultItem[];
    failures: ImageUploadFailureItem[];
  };
  error?: UploadFailureError;
}
