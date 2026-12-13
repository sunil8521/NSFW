import crypto from "node:crypto";
import { apiRequestWithRetry, rawHttpsRequest } from "./client";
import { classifyHttpError, ImageUploadError, UPLOAD_ERRORS } from "./errors";
import type { ImageTwistReceipt } from "./ticket.service";

export async function transferFileToStorage(
  transfer: NonNullable<ImageTwistReceipt["transfer"]>,
  cleanName: string,
  buffer: Buffer,
): Promise<void> {
  const batchUrl = new URL(transfer.batch_url);
  const uploadUrl = new URL(transfer.upload_url);

  if (
    batchUrl.protocol !== "https:" ||
    uploadUrl.protocol !== "https:" ||
    batchUrl.hostname !== uploadUrl.hostname ||
    !uploadUrl.hostname.endsWith(".imagetwist.com")
  ) {
    throw new ImageUploadError(
      "Unexpected ImageTwist storage server.",
      UPLOAD_ERRORS.TRANSFER_FAILED,
      false,
    );
  }

  const batchForm = new URLSearchParams({
    count: "1",
    sess_id: String(transfer.fields?.sess_id || ""),
  }).toString();

  const batchRes = await apiRequestWithRetry(transfer.batch_url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: batchForm,
  });

  const batchTicket = batchRes.text.match(/BATCH:\s*([a-f0-9.]{50,180})/i)?.[1];
  if (batchRes.status !== 200 || !batchTicket) {
    throw classifyHttpError(
      batchRes.status || 503,
      "Storage server did not confirm the upload batch",
    );
  }

  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(transfer.fields || {})) {
    if (v !== undefined && v !== null) fields[k] = String(v);
  }
  fields.it_batch = batchTicket;

  const storageFilename = fields.fileName || cleanName;
  const boundary = crypto.randomBytes(24).toString("hex");
  const headerLines = [
    ...Object.entries(fields).map(
      ([k, v]) =>
        `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`,
    ),
    `--${boundary}\r\nContent-Disposition: form-data; name="Filedata"; filename="${storageFilename}"\r\nContent-Type: application/octet-stream\r\n\r\n`,
  ].join("");

  const payload = Buffer.concat([
    Buffer.from(headerLines, "ascii"),
    buffer,
    Buffer.from(`\r\n--${boundary}--\r\n`, "ascii"),
  ]);

  const uploadRes = await rawHttpsRequest(transfer.upload_url, {
    method: "POST",
    timeoutMs: 120000,
    headers: {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
      "X-ImageTwist-Batch": batchTicket,
    },
    body: payload,
  });

  if (uploadRes.status !== 200) {
    throw new ImageUploadError(
      `Storage server returned HTTP ${uploadRes.status}`,
      UPLOAD_ERRORS.TRANSFER_FAILED,
      true,
      uploadRes.status,
    );
  }
}
