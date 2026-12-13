import { classifyHostHttpError, VIDEO_ERRORS, VideoUploadError } from "./errors";
import { curlMultipartUpload, fetchProviderJson } from "./transport";

function getVidaraApiKey(): string {
  const apiKey = process.env.VIDARA_API_KEY?.trim();
  if (!apiKey) {
    throw new VideoUploadError(
      "Vidara API key is not configured.",
      VIDEO_ERRORS.AUTH_FAILED,
      false,
      500,
      "vidara",
    );
  }
  return apiKey;
}

export interface VidaraUploadedRef {
  filecode: string;
  watchUrl: string;
  embedUrl: string;
}

export async function uploadToVidara({
  filePath,
  uploadFilename,
  onProgress,
  signal,
}: {
  filePath: string;
  uploadFilename: string;
  onProgress: (percent: number) => void;
  signal?: AbortSignal;
}): Promise<VidaraUploadedRef> {
  const apiKey = getVidaraApiKey();
  const serverParams = new URLSearchParams({ api_key: apiKey });

  const serverRes = await fetchProviderJson<{
    status: number;
    msg?: string;
    result?: { upload_server?: string };
  }>("vidara", `https://api.vidara.so/v1/upload/server?${serverParams}`);

  const uploadServer = serverRes.result?.upload_server;
  if (!uploadServer) {
    throw classifyHostHttpError(
      "vidara",
      serverRes.status || 500,
      serverRes.msg || "Missing upload server",
    );
  }

  const res = await curlMultipartUpload<{
    status?: number;
    msg?: string;
    filecode?: string;
    result?: { filecode?: string };
  }>({
    provider: "vidara",
    url: uploadServer,
    fields: { api_key: apiKey },
    fileFieldName: "file",
    filePath,
    uploadFilename,
    onProgress,
    signal,
  });

  if (typeof res?.status === "number" && res.status !== 200) {
    throw classifyHostHttpError("vidara", res.status, res.msg);
  }

  const rawCode = res?.filecode || res?.result?.filecode;
  if (!rawCode) {
    throw new VideoUploadError(
      res?.msg || "Vidara did not return a filecode",
      VIDEO_ERRORS.TRANSFER_FAILED,
      true,
      500,
      "vidara",
    );
  }

  onProgress(100);
  const filecode = rawCode.includes("/")
    ? rawCode.replace(/\/+$/, "").split("/").pop()!
    : rawCode;

  return {
    filecode,
    watchUrl: `https://vidara.so/v/${filecode}`,
    embedUrl: `https://vidara.to/e/${filecode}`,
  };
}

export async function getVidaraVideoInfo(filecode: string) {
  const apiKey = getVidaraApiKey();
  const params = new URLSearchParams({ api_key: apiKey, filecode });
  const res = await fetchProviderJson<{
    status: number;
    result?: {
      player_img?: string;
      status?: string;
      filecode?: string;
      file_active?: number;
    }[];
  }>("vidara", `https://api.vidara.so/v1/video/info?${params}`, 1);

  return res.result?.[0] ?? null;
}

export async function getVidaraThumbnail(filecode: string): Promise<string> {
  try {
    const info = await getVidaraVideoInfo(filecode);
    const img = info?.player_img;
    return typeof img === "string" && img.startsWith("http") ? img : "";
  } catch {
    return "";
  }
}

export async function deleteVidaraFile(filecode: string): Promise<{
  success: boolean;
  error?: string;
}> {
  if (!filecode) return { success: true };

  const apiKey = getVidaraApiKey();
  const params = new URLSearchParams({ api_key: apiKey, filecode });
  try {
    const res = await fetch(
      `https://api.vidara.so/v1/video/delete?${params}`,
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
      error: `Vidara delete failed: ${data?.msg || `HTTP ${res.status}`}. Database record was kept.`,
    };
  } catch (err) {
    return {
      success: false,
      error: `Vidara delete error: ${err instanceof Error ? err.message : "Network error"}. Database record was kept.`,
    };
  }
}
