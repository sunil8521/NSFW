import { CATEGORIES as ALL_CATEGORIES } from "@/lib/validation";

export const CATEGORIES = ALL_CATEGORIES.filter((c) => c.slug !== "trending");

export const VIDEO_PROVIDERS = [
  "streamtape",
  "vidara",
] as const;

export interface PostFormValues {
  title: string;
  category: string;
  description: string;
  tags: string[];
  thumbnailUrl: string;
  imageLinks: { url: string }[];
  videoLinks: { label: string; url: string; provider: string }[];
}
