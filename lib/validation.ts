import type { Category, VideoLink } from "@/types/post";

export const CATEGORIES: Category[] = [
  { slug: "trending", name: "Trending", description: "Hottest content right now", emoji: "🔥", postCount: 0 },
  { slug: "desi", name: "Desi", description: "Indian & South Asian content", emoji: "🇮🇳", postCount: 0 },
  { slug: "babe", name: "Babe", description: "Beautiful babes collection", emoji: "💋", postCount: 0 },
  { slug: "couple", name: "Couple", description: "Couples content", emoji: "💑", postCount: 0 },
  { slug: "solo", name: "Solo", description: "Solo performances", emoji: "🌟", postCount: 0 },
  { slug: "webcam", name: "Webcam", description: "Webcam shows & streams", emoji: "📷", postCount: 0 },
  { slug: "big-boobs", name: "Big Boobs", description: "Big boobs collection", emoji: "🍈", postCount: 0 },
  { slug: "amateur", name: "Amateur", description: "Amateur homemade content", emoji: "🏠", postCount: 0 },
  { slug: "milf", name: "MILF", description: "Mature women content", emoji: "👩", postCount: 0 },
  { slug: "asian", name: "Asian", description: "Asian content collection", emoji: "🌸", postCount: 0 },
  { slug: "lesbian", name: "Lesbian", description: "Girl on girl content", emoji: "👩‍❤️‍👩", postCount: 0 },
];

export const ALLOWED_CATEGORY_SLUGS = new Set(CATEGORIES.map((c) => c.slug));
export const ALLOWED_VIDEO_PROVIDERS = new Set(["streamtape", "vidara"]);
export const VALID_REPORT_RESOLUTION_STATUSES = new Set([
  "resolved",
  "dismissed",
] as const);

export const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
export const VIDEO_JOB_LEASE_MS = 10 * 60 * 1000; // 10 min active lease

export function shouldCountMetricWithinWindow(
  lastCountedAt: Date | string | null | undefined,
  nowMs = Date.now(),
  windowMs = SIX_HOURS_MS,
): boolean {
  if (!lastCountedAt) return true;
  const lastMs =
    lastCountedAt instanceof Date
      ? lastCountedAt.getTime()
      : new Date(lastCountedAt).getTime();
  if (!Number.isFinite(lastMs)) return true;
  return nowMs - lastMs >= windowMs;
}

export function buildVideoJobRetryClaimFilter(
  jobId: unknown,
  sha256: string,
  now = new Date(),
  leaseMs = VIDEO_JOB_LEASE_MS,
): Record<string, unknown> {
  const staleCutoff = new Date(now.getTime() - leaseMs);
  return {
    _id: jobId,
    sha256,
    $or: [
      { status: { $in: ["failed", "pending"] } },
      {
        status: { $in: ["uploading", "retrying", "verifying"] },
        $or: [
          { lockExpiresAt: { $lte: now } },
          { lockExpiresAt: null, updatedAt: { $lte: staleCutoff } },
          { lockExpiresAt: { $exists: false }, updatedAt: { $lte: staleCutoff } },
        ],
      },
    ],
  };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateComplianceReportFields(input: {
  targetType: string;
  contactEmail?: string;
  targetUrl?: string;
  details?: string;
}): { contactEmail?: string; targetUrl?: string; details?: string } {
  const contactEmail = input.contactEmail?.trim().slice(0, 180) || undefined;
  const targetUrl = input.targetUrl?.trim().slice(0, 500) || undefined;
  const details = input.details?.trim().slice(0, 1500) || undefined;

  if (input.targetType === "dmca" || input.targetType === "takedown") {
    if (!contactEmail || !EMAIL_PATTERN.test(contactEmail)) {
      throw new Error("A valid contact email address is required.");
    }
    if (!targetUrl) {
      throw new Error("A valid target URL is required.");
    }
    try {
      const parsed = new URL(targetUrl);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        throw new Error("Invalid protocol");
      }
    } catch {
      throw new Error("Target URL must be a valid http:// or https:// URL.");
    }
    if (!details || details.length < 10) {
      throw new Error("Please include at least 10 characters explaining the request.");
    }
  }

  return { contactEmail, targetUrl, details };
}

export function isAllowedImageHost(hostname: string): boolean {
  const lower = hostname.trim().toLowerCase();
  return (
    lower === "imagetwist.com" ||
    lower.endsWith(".imagetwist.com") ||
    lower === "tapecontent.net" ||
    lower.endsWith(".tapecontent.net")
  );
}

export function isSafeHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function parseProxyImageUrl(raw: string | null | undefined): URL | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== "https:") return null;
    if (!isAllowedImageHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export const ALLOWED_PROXY_IMAGE_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

export function normalizeProxyImageContentType(
  rawHeader: string | null | undefined,
): string | null {
  if (!rawHeader) return null;
  const mime = rawHeader.split(";")[0]?.trim().toLowerCase() || "";
  return ALLOWED_PROXY_IMAGE_MIME.has(mime) ? mime : null;
}

export function resolveSafeProxyRedirectUrl(
  locationHeader: string | null | undefined,
  currentUrl: string,
): URL | null {
  if (!locationHeader) return null;
  try {
    const resolved = new URL(locationHeader.trim(), currentUrl);
    return parseProxyImageUrl(resolved.toString());
  } catch {
    return null;
  }
}

export function slugifyText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 50);
}

export interface RawAdminPostPayload {
  title: string;
  category: string;
  tags: string[];
  thumbnailUrl?: string;
  imageLinks: string[];
  videoLinks: {
    label: string;
    url: string;
    provider: string;
  }[];
  description?: string;
}

export interface NormalizedPostPayload {
  title: string;
  slug: string;
  description: string;
  category: string;
  tags: string[];
  thumbnailUrl: string;
  images: string[];
  videoLinks: VideoLink[];
}

export function validatePostPayload(
  input: RawAdminPostPayload,
): Omit<NormalizedPostPayload, "thumbnailUrl"> & { explicitThumbnail: string } {
  const title = input.title?.trim() || "";
  if (title.length < 3 || title.length > 180) {
    throw new Error("Title must be between 3 and 180 characters");
  }

  const category = input.category?.trim().toLowerCase() || "";
  if (!ALLOWED_CATEGORY_SLUGS.has(category)) {
    throw new Error("Invalid category selected");
  }

  const seenTags = new Set<string>();
  const validTags: string[] = [];
  for (const rawTag of input.tags || []) {
    const clean = rawTag.trim();
    if (!clean) continue;
    if (clean.length > 40) {
      throw new Error("Each tag must be 40 characters or fewer");
    }
    const key = clean.toLowerCase();
    if (!seenTags.has(key)) {
      seenTags.add(key);
      validTags.push(clean);
    }
  }
  if (validTags.length === 0) {
    throw new Error("At least 1 tag is required");
  }
  if (validTags.length > 7) {
    throw new Error("Maximum 7 tags are allowed");
  }

  const seenImages = new Set<string>();
  const rawImages: string[] = [];
  for (const rawUrl of input.imageLinks || []) {
    const url = rawUrl.trim();
    if (!url) continue;
    if (!isSafeHttpsUrl(url)) {
      throw new Error("All image links must be valid https:// URLs");
    }
    if (!seenImages.has(url)) {
      seenImages.add(url);
      rawImages.push(url);
    }
  }
  if (rawImages.length > 50) {
    throw new Error("Maximum 50 gallery images allowed per post");
  }

  const validVideoLinks: VideoLink[] = [];
  for (let i = 0; i < (input.videoLinks || []).length; i++) {
    const v = input.videoLinks[i];
    const url = v?.url?.trim() || "";
    if (!url) continue;
    if (!isSafeHttpsUrl(url)) {
      throw new Error("All video links must be valid https:// URLs");
    }
    const provider = (v.provider?.trim().toLowerCase() || "streamtape");
    if (!ALLOWED_VIDEO_PROVIDERS.has(provider)) {
      throw new Error("Unsupported video provider");
    }
    validVideoLinks.push({
      label: (v.label?.trim() || `Server ${validVideoLinks.length + 1}`).slice(0, 40),
      url,
      provider,
    });
  }
  if (validVideoLinks.length > 20) {
    throw new Error("Maximum 20 video streams allowed per post");
  }

  if (rawImages.length === 0 && validVideoLinks.length === 0) {
    throw new Error("Please provide at least one image or video");
  }

  const explicitThumbnail = input.thumbnailUrl?.trim() || "";
  if (explicitThumbnail && !isSafeHttpsUrl(explicitThumbnail)) {
    throw new Error("Thumbnail URL must be a valid https:// URL");
  }

  const description = (input.description?.trim() || "").slice(0, 2000);

  return {
    title,
    slug: slugifyText(title),
    description,
    category,
    tags: validTags,
    images: rawImages,
    videoLinks: validVideoLinks,
    explicitThumbnail,
  };
}
