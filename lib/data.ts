import { cacheLife, cacheTag } from "next/cache";
import type { Post, Category } from "@/types/post";
import { dbService } from "@/lib/db";
import { CATEGORIES } from "@/lib/validation";

const categories: Category[] = CATEGORIES;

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

export async function getSitemapData(page = 1, pageSize = 5000) {
  "use cache";
  cacheLife("catalog");
  cacheTag("posts", `sitemap-p${page}`);
  return dbService.getSitemapEntries(page, pageSize);
}

export function getAllCategories(): Category[] {
  return categories;
}

export function getCategoryBySlug(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}
