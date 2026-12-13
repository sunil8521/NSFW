import type { Post } from "@/types/post";
import { getSafeImageUrl } from "./utils";

export const SITE_NAME =
  process.env.NEXT_PUBLIC_SITE_NAME?.trim() || "Desi Hot Pic";

export const CONTACT_EMAIL =
  process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || "contact@desihotpic.com";

export function getSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.BETTER_AUTH_URL ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

export function getAbsoluteUrl(path = "/"): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${getSiteUrl()}${normalized}`;
}

export function getOgImageUrl(rawUrl?: string | null): string {
  if (!rawUrl || !rawUrl.trim()) {
    return getAbsoluteUrl("/logo.png");
  }
  const safe = getSafeImageUrl(rawUrl, true);
  if (safe.startsWith("http")) return safe;
  return getAbsoluteUrl(safe);
}

export function buildPostDescription(post: Post): string {
  const cleanDesc = post.description?.trim();
  if (cleanDesc && cleanDesc.length >= 25) {
    return cleanDesc.slice(0, 160);
  }

  const parts: string[] = [];
  if (post.stats.photoCount > 0) {
    parts.push(
      `${post.stats.photoCount} ${post.stats.photoCount === 1 ? "photo" : "photos"}`,
    );
  }
  if (post.stats.videoCount > 0) {
    parts.push(
      `${post.stats.videoCount} ${post.stats.videoCount === 1 ? "HD video" : "HD videos"}`,
    );
  }
  const mediaSummary = parts.length > 0 ? ` featuring ${parts.join(" and ")}` : "";
  const topTags = post.tags.slice(0, 4).map((t) => `#${t}`).join(" ");
  const tagSuffix = topTags ? ` Tags: ${topTags}.` : "";

  return `${post.title}${mediaSummary} in ${post.category} on ${SITE_NAME}.${tagSuffix}`.slice(
    0,
    160,
  );
}

export function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
