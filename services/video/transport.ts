import { spawn } from "node:child_process";
import type { VideoProviderName } from "@/types/video.types";
import { classifyHostHttpError, VIDEO_ERRORS, VideoUploadError } from "./errors";

const RETRYABLE_HTTP = new Set([429, 500, 502, 503, 504, 509]);

function getBackoffMs(attempt: number): number {
  const base = Math.min(1000 * Math.pow(2, attempt), 30000);
  return base + Math.floor(Math.random() * 500);
}

/**
 * Fetch JSON from Streamtape / Vidara APIs with jittered backoff on transient errors only.
 */
export async function fetchProviderJson<T>(
  provider: VideoProviderName,
  url: string,
  maxRetries = 3,
): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });

      const data = (await res.json().catch(() => null)) as
        | (T & { status?: number; msg?: string })
        | null;

      const effectiveStatus =
        typeof data?.status === "number" ? data.status : res.status;

      if (RETRYABLE_HTTP.has(effectiveStatus) && attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, getBackoffMs(attempt)));
        continue;
      }

      if (!res.ok || (typeof data?.status === "number" && data.status !== 200)) {
        throw classifyHostHttpError(provider, effectiveStatus, data?.msg);
      }

      if (!data) {
        throw new VideoUploadError(
          `Invalid JSON response from ${provider}`,
          VIDEO_ERRORS.TRANSFER_FAILED,
          true,
          res.status,
          provider,
        );
      }

      return data;
    } catch (err) {
      if (err instanceof VideoUploadError) {
        if (err.retryable && attempt < maxRetries) {
          await new Promise((r) => setTimeout(r, getBackoffMs(attempt)));
          continue;
        }
        throw err;
      }

      if (attempt >= maxRetries) {
        throw new VideoUploadError(
          err instanceof Error ? err.message : `${provider} network failure`,
          VIDEO_ERRORS.TRANSFER_FAILED,
          true,
          undefined,
          provider,
        );
      }
      await new Promise((r) => setTimeout(r, getBackoffMs(attempt)));
    }
  }
}

/**
 * Streams a file on disk to a video host using curl multipart/form-data with live % progress.
 */
export function curlMultipartUpload<T = Record<string, unknown>>({
  provider,
  url,
  fields = {},
  fileFieldName,
  filePath,
  uploadFilename,
  onProgress,
  signal,
}: {
  provider: VideoProviderName;
  url: string;
  fields?: Record<string, string>;
  fileFieldName: string;
  filePath: string;
  uploadFilename: string;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<T> {
  return new Promise((resolve, reject) => {
    const fieldArgs: string[] = [];
    for (const [k, v] of Object.entries(fields)) {
      fieldArgs.push("-F", `${k}=${v}`);
    }

    const args = [
      "-#",
      "--ipv4",
      "--connect-timeout",
      "15",
      "--max-time",
      "600",
      "-X",
      "POST",
      ...fieldArgs,
      "-F",
      `${fileFieldName}=@${filePath};filename=${uploadFilename}`,
      url,
    ];

    const proc = spawn("curl", args);
    let stdout = "";
    let stderr = "";

    const handleAbort = () => proc.kill("SIGTERM");
    signal?.addEventListener("abort", handleAbort, { once: true });

    proc.stdout.on("data", (d) => (stdout += d));
    proc.stderr.on("data", (d) => {
      const chunk = d.toString();
      stderr += chunk;
      const match = chunk.match(/(\d+(?:\.\d+)?)%/);
      if (match) {
        const val = parseFloat(match[1]);
        if (!Number.isNaN(val)) onProgress(val);
      }
    });

    proc.on("error", (err) => {
      signal?.removeEventListener("abort", handleAbort);
      reject(
        new VideoUploadError(
          err.message,
          VIDEO_ERRORS.TRANSFER_FAILED,
          true,
          undefined,
          provider,
        ),
      );
    });

    proc.on("close", (code) => {
      signal?.removeEventListener("abort", handleAbort);
      if (code !== 0) {
        return reject(
          new VideoUploadError(
            `${provider} upload failed (${stderr.trim() || `curl exit ${code}`})`,
            VIDEO_ERRORS.TRANSFER_FAILED,
            true,
            undefined,
            provider,
          ),
        );
      }

      const match = stdout.match(/\{[\s\S]*\}/);
      try {
        resolve(JSON.parse(match ? match[0] : stdout.trim()) as T);
      } catch {
        reject(
          new VideoUploadError(
            `Unexpected non-JSON upload response from ${provider}`,
            VIDEO_ERRORS.TRANSFER_FAILED,
            true,
            undefined,
            provider,
          ),
        );
      }
    });
  });
}
