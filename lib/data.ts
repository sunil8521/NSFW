import { cacheLife, cacheTag } from "next/cache";
import type { Post, Category } from "@/types/post";
import { dbService } from "@/lib/db";

const categories: Category[] = [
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

export async function getTrendingPosts(limit = 10): Promise<Post[]> {
  "use cache";
  cacheLife("catalog");
  cacheTag("posts", "trending");
  return dbService.getTrendingPosts(limit);
}

export async function getMostViewedPosts(limit = 10): Promise<Post[]> {
  "use cache";
  cacheLife("catalog");
  cacheTag("posts", "most-viewed");
  return dbService.getMostViewedPosts(limit);
}

export async function getPaginatedPosts(
  page = 1,
  pageSize = 12
): Promise<{
  posts: Post[];
  total: number;
  totalPages: number;
  currentPage: number;
}> {
  "use cache";
  cacheLife("catalog");
  cacheTag("posts", `posts-page-${page}`);
  return dbService.getPaginatedPosts(page, pageSize);
}

export async function getPostById(id: string): Promise<Post | null> {
  "use cache";
  cacheLife("content");
  cacheTag("posts", `post:${id}`);
  return dbService.getPostById(id);
}

export async function getPaginatedPostsByCategory(
  slug: string,
  page = 1,
  pageSize = 12
) {
  "use cache";
  cacheLife("catalog");
  cacheTag("posts", `category:${slug}`, `category:${slug}-p${page}`);
  return dbService.getPaginatedPostsByCategory(slug, page, pageSize);
}

export async function getPaginatedPostsByTag(
  tag: string,
  page = 1,
  pageSize = 12
) {
  "use cache";
  cacheLife("catalog");
  cacheTag("posts", `tag:${tag}`, `tag:${tag}-p${page}`);
  return dbService.getPaginatedPostsByTag(tag, page, pageSize);
}

export async function getPaginatedSearchPosts(
  query: string,
  page = 1,
  pageSize = 12
) {
  // Search queries are dynamic at request time
  return dbService.getPaginatedSearchPosts(query, page, pageSize);
}

export async function getRelatedPosts(post: Post, limit = 6): Promise<Post[]> {
  "use cache";
  cacheLife("catalog");
  cacheTag("posts", `related:${post.id}`);
  return dbService.getRelatedPosts(post, limit);
}

export async function getSitemapData() {
  "use cache";
  cacheLife("catalog");
  cacheTag("posts");
  return dbService.getSitemapEntries();
}

export function getAllCategories(): Category[] {
  return categories;
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}
