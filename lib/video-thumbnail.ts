import { getStreamtapeSplash } from "@/services/video/streamtape.service";
import { getVidaraThumbnail } from "@/services/video/vidara.service";
import type { VideoLink } from "@/types/post";

function extractStreamtapeFileId(url: string): string | null {
  const match = url.match(/streamtape\.com\/(?:e|v)\/([A-Za-z0-9_-]+)/i);
  return match?.[1] ?? null;
}

function extractVidaraFilecode(url: string): string | null {
  const match = url.match(/vidara\.(?:to|so)\/(?:e\/|v\/)?([A-Za-z0-9_-]+)/i);
  return match?.[1] ?? null;
}

/**
 * Resolve a video frame thumbnail URL from attached Streamtape or Vidara links
 * when a post has videos without an explicit thumbnail or gallery image.
 */
export async function resolveVideoThumbnailUrl(
  videoLinks: Pick<VideoLink, "url" | "provider">[],
): Promise<string> {
  for (const link of videoLinks) {
    const url = link.url?.trim() || "";
    if (!url) continue;

    const stId = extractStreamtapeFileId(url);
    if (stId) {
      const thumb = await getStreamtapeSplash(stId);
      if (thumb) return thumb;
    }

    const vdCode = extractVidaraFilecode(url);
    if (vdCode) {
      const thumb = await getVidaraThumbnail(vdCode);
      if (thumb) return thumb;
    }
  }

  return "";
}
