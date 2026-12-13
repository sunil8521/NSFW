import https from "node:https";
import { classifyHttpError, ImageUploadError, UPLOAD_ERRORS } from "./errors";

export const IMAGETWIST_API_BASE = "https://imagetwist.com/api/v1";
const API_USER_AGENT = "DesiHotPic-Uploader/1.0";
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 10,
  timeout: 60000,
});

export interface HttpResponse {
  status: number;
  headers: Record<string, string | string[] | undefined>;
  text: string;
}

export function getApiKey(): string {
  const key = process.env.IMAGETWIST_API_KEY?.trim();
  if (!key) {
    throw new ImageUploadError(
      "Image upload credentials are not configured.",
      UPLOAD_ERRORS.AUTH_FAILED,
      false,
      500,
    );
  }
  return key;
}

export function authHeaders(extra: Record<string, string> = {}) {
  return { Authorization: `Bearer ${getApiKey()}`, ...extra };
}

export function rawHttpsRequest(
  url: string,
  {
    method = "GET",
    headers = {},
    body,
    timeoutMs = 30000,
  }: {
    method?: string;
    headers?: Record<string, string>;
    body?: Buffer | string;
    timeoutMs?: number;
  } = {},
): Promise<HttpResponse> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(url);
    const finalHeaders: Record<string, string | number> = {
      "User-Agent": API_USER_AGENT,
      Accept: "application/json, text/plain, */*",
      ...headers,
    };
    if (body !== undefined) {
      finalHeaders["Content-Length"] =
        typeof body === "string" ? Buffer.byteLength(body) : body.length;
    }

    const req = https.request(
      {
        hostname: parsed.hostname,
        path: parsed.pathname + parsed.search,
        method,
        family: 4,
        agent: httpsAgent,
        timeout: timeoutMs,
        headers: finalHeaders,
      },
      (res) => {
        const chunks: Buffer[] = [];
        let settled = false;
        const finish = () => {
          if (settled) return;
          settled = true;
          resolve({
            status: res.statusCode || 0,
            headers: res.headers,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        };
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", finish);
        res.on("close", finish);
      },
    );

    req.on("timeout", () =>
      req.destroy(new Error(`Request timed out (${parsed.hostname})`)),
    );
    req.on("error", reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

function getRetryDelayMs(
  attempt: number,
  retryAfterHeader?: string | string[],
): number {
  const raw = Array.isArray(retryAfterHeader)
    ? retryAfterHeader[0]
    : retryAfterHeader;
  const retrySec = raw ? Number(raw) : 0;
  if (Number.isFinite(retrySec) && retrySec > 0) {
    return Math.min(Math.max(retrySec * 1000, 1000), 60000);
  }
  // Exponential backoff with random jitter: min(1000 * 2^attempt, 30000)
  const base = Math.min(1000 * Math.pow(2, attempt), 30000);
  const jitter = Math.floor(Math.random() * 500);
  return base + jitter;
}

/**
 * Executes an HTTPS request with exponential backoff + jitter on retryable failures only.
 */
export async function apiRequestWithRetry(
  url: string,
  opts: Parameters<typeof rawHttpsRequest>[1] = {},
  maxRetries = 3,
): Promise<HttpResponse> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await rawHttpsRequest(url, opts);
      if (RETRYABLE_STATUSES.has(res.status) && attempt < maxRetries) {
        const waitMs = getRetryDelayMs(attempt, res.headers["retry-after"]);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      return res;
    } catch (err) {
      if (attempt >= maxRetries) {
        throw new ImageUploadError(
          err instanceof Error ? err.message : "Network request failed",
          UPLOAD_ERRORS.TRANSFER_FAILED,
          true,
        );
      }
      await new Promise((r) => setTimeout(r, getRetryDelayMs(attempt)));
    }
  }
}

export function parseApiJson<T>(res: HttpResponse, context: string): T {
  let parsed: unknown;
  try {
    parsed = JSON.parse(res.text);
  } catch {
    if (res.status >= 500) {
      throw classifyHttpError(res.status, undefined, res.headers["retry-after"]);
    }
    throw new ImageUploadError(
      `${context}: invalid response format from ImageTwist`,
      UPLOAD_ERRORS.UNKNOWN_ERROR,
      false,
      res.status,
    );
  }

  if (res.status !== 200 && res.status !== 201) {
    const errObj = parsed as { error?: { message?: string } };
    throw classifyHttpError(
      res.status,
      errObj?.error?.message,
      res.headers["retry-after"],
    );
  }

  return parsed as T;
}
