import type { ThumbnailSize } from "@/types/image.types";
import {
  IMAGETWIST_API_BASE,
  apiRequestWithRetry,
  authHeaders,
  getApiKey,
  parseApiJson,
  rawHttpsRequest,
} from "./client";

export interface ImageTwistReceipt {
  id: string;
  status: "pending" | "registered" | "complete" | "expired";
  expires_at?: string;
  transfer?: {
    batch_url: string;
    upload_url: string;
    fields?: Record<string, unknown>;
  };
  file?: {
    code: string;
    page_url: string;
    alternate_page_urls?: Record<string, string>;
  };
}

export async function createUploadTicket({
  cleanName,
  sizeBytes,
  sha256,
  thumbnailSize,
  idempotencyKey,
}: {
  cleanName: string;
  sizeBytes: number;
  sha256: string;
  thumbnailSize: ThumbnailSize;
  idempotencyKey: string;
}): Promise<ImageTwistReceipt> {
  const res = await apiRequestWithRetry(`${IMAGETWIST_API_BASE}/uploads`, {
    method: "POST",
    headers: authHeaders({
      "Content-Type": "application/json",
      "Idempotency-Key": idempotencyKey,
    }),
    body: JSON.stringify({
      filename: cleanName,
      size_bytes: sizeBytes,
      sha256,
      thumbnail_size: thumbnailSize,
      gallery_id: 0,
    }),
  });

  return parseApiJson<ImageTwistReceipt>(res, "Ticket creation");
}

export async function getUploadReceipt(
  ticketId: string,
): Promise<ImageTwistReceipt> {
  const res = await apiRequestWithRetry(
    `${IMAGETWIST_API_BASE}/uploads/${encodeURIComponent(ticketId)}`,
    { headers: authHeaders() },
  );

  return parseApiJson<ImageTwistReceipt>(res, "Receipt lookup");
}

export async function deleteRemoteImage(code: string) {
  if (!code) return { deletedRemotely: false };
  try {
    getApiKey();
    const res = await rawHttpsRequest(
      `${IMAGETWIST_API_BASE}/images/${encodeURIComponent(code)}`,
      {
        method: "DELETE",
        headers: authHeaders(),
      },
    );
    return {
      deletedRemotely:
        res.status === 200 || res.status === 204 || res.status === 404,
      note: res.status < 300 ? undefined : `HTTP ${res.status}`,
    };
  } catch (err: unknown) {
    return {
      deletedRemotely: false,
      note: err instanceof Error ? err.message : "Delete failed",
    };
  }
}
