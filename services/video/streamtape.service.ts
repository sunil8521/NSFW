import { classifyHostHttpError, VIDEO_ERRORS, VideoUploadError } from "./errors";
import { curlMultipartUpload, fetchProviderJson } from "./transport";

function getStreamtapeCreds() {
  const login = process.env.STREAMTAPE_LOGIN?.trim();
  const key = process.env.STREAMTAPE_KEY?.trim();
  if (!login || !key) {
    throw new VideoUploadError(
      "Streamtape credentials are not configured.",
      VIDEO_ERRORS.AUTH_FAILED,
      false,
      500,
      "streamtape",
    );
  }
  return { login, key };
}

export interface StreamtapeUploadedRef {
  fileId: string;
  watchUrl: string;
  embedUrl: string;
}

export async function uploadToStreamtape({
  filePath,
  uploadFilename,
  sha256,
  onProgress,
  signal,
}: {
  filePath: string;
  uploadFilename: string;
  sha256?: string;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<StreamtapeUploadedRef> {
  const { login, key } = getStreamtapeCreds();

  const slotParams = new URLSearchParams({ login, key });
  if (sha256) slotParams.set("sha256", sha256);

  const slotRes = await fetchProviderJson<{
    status: number;
    msg?: string;
    result?: { url?: string };
  }>("streamtape", `https://api.streamtape.com/file/ul?${slotParams}`);

  const uploadUrl = slotRes.result?.url;
  if (!uploadUrl) {
    throw classifyHostHttpError(
      "streamtape",
      slotRes.status || 500,
      slotRes.msg || "Missing upload URL",
    );
  }

  const res = await curlMultipartUpload<{
    status?: number;
    msg?: string;
    result?: { id?: string };
  }>({
    provider: "streamtape",
    url: uploadUrl,
    fileFieldName: "file1",
    filePath,
    uploadFilename,
    onProgress,
    signal,
  });

  if (res?.status !== 200 || !res?.result?.id) {
    throw classifyHostHttpError(
      "streamtape",
      res?.status || 500,
      res?.msg || "Upload rejected",
    );
  }

  onProgress(100);
  const fileId = res.result.id;
  return {
    fileId,
    watchUrl: `https://streamtape.com/v/${fileId}`,
    embedUrl: `https://streamtape.com/e/${fileId}?color=229,46,46`,
  };
}

export async function getStreamtapeFileInfo(fileId: string) {
  const { login, key } = getStreamtapeCreds();
  const params = new URLSearchParams({ login, key, file: fileId });
  const res = await fetchProviderJson<{
    status: number;
    result?: Record<string, { id?: string; converted?: boolean; status?: number }>;
  }>("streamtape", `https://api.streamtape.com/file/info?${params}`, 1);

  return res.result?.[fileId] ?? null;
}

export async function getStreamtapeSplash(fileId: string): Promise<string> {
  try {
    const { login, key } = getStreamtapeCreds();
    const params = new URLSearchParams({ login, key, file: fileId });
    const res = await fetchProviderJson<{ status: number; result?: string }>(
      "streamtape",
      `https://api.streamtape.com/file/getsplash?${params}`,
      1,
    );
    return typeof res.result === "string" && res.result.startsWith("http")
      ? res.result
      : "";
  } catch {
    return "";
  }
}

export async function deleteStreamtapeFile(fileId: string): Promise<{
  success: boolean;
  error?: string;
}> {
  if (!fileId || fileId === "direct") return { success: true };

  const { login, key } = getStreamtapeCreds();
  const params = new URLSearchParams({ login, key, file: fileId });
  try {
    const res = await fetch(
      `https://api.streamtape.com/file/delete?${params}`,
      { signal: AbortSignal.timeout(15000), cache: "no-store" },
    );
    const data = (await res.json().catch(() => null)) as {
      status?: number;
      msg?: string;
    } | null;

    if (data?.status === 200 || data?.status === 404) {
      return { success: true };
    }
    return {
      success: false,
      error: `Streamtape delete failed: ${data?.msg || `HTTP ${res.status}`}. Database record was kept.`,
    };
  } catch (err) {
    return {
      success: false,
      error: `Streamtape delete error: ${err instanceof Error ? err.message : "Network error"}. Database record was kept.`,
    };
  }
}
