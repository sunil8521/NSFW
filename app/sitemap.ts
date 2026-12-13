import type { MetadataRoute } from "next";
import { getAllCategories, getSitemapData } from "@/lib/data";
import { getSiteUrl } from "@/lib/seo";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getSiteUrl();
  const [{ posts, tags }, categories] = await Promise.all([
    getSitemapData().catch(() => ({ posts: [], tags: [] })),
    Promise.resolve(getAllCategories()),
  ]);

  const latestDate =
    posts[0]?.lastModified ? new Date(posts[0].lastModified) : undefined;

  const staticRoutes: MetadataRoute.Sitemap = [
    {
      url: `${siteUrl}/`,
      ...(latestDate ? { lastModified: latestDate } : {}),
      changeFrequency: "hourly",
      priority: 1,
    },
    ...[
      "/age-verification",
      "/2257",
      "/dmca",
      "/privacy",
      "/terms",
      "/takedown",
    ].map((route) => ({
      url: `${siteUrl}${route}`,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ];

  const categoryRoutes: MetadataRoute.Sitemap = categories.map((cat) => ({
    url: `${siteUrl}/category/${cat.slug}`,
    ...(latestDate ? { lastModified: latestDate } : {}),
    changeFrequency: "daily",
    priority: 0.85,
  }));

  const postRoutes: MetadataRoute.Sitemap = posts.map((post) => {
    const parsedDate = new Date(post.lastModified);
    return {
      url: `${siteUrl}/post/${post.id}`,
      ...(Number.isNaN(parsedDate.getTime()) ? {} : { lastModified: parsedDate }),
      changeFrequency: "weekly",
      priority: 0.9,
    };
  });

  const tagRoutes: MetadataRoute.Sitemap = tags.map((tag) => ({
    url: `${siteUrl}/tags/${encodeURIComponent(tag)}`,
    changeFrequency: "daily",
    priority: 0.7,
  }));

  return [...staticRoutes, ...categoryRoutes, ...postRoutes, ...tagRoutes];
}
