export const CATEGORIES = [
  { slug: "desi", name: "Desi" },
  { slug: "babe", name: "Babe" },
  { slug: "couple", name: "Couple" },
  { slug: "solo", name: "Solo" },
  { slug: "webcam", name: "Webcam" },
  { slug: "amateur", name: "Amateur" },
  { slug: "milf", name: "MILF" },
  { slug: "asian", name: "Asian" },
  { slug: "big-boobs", name: "Big Boobs" },
] as const;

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
