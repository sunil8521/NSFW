import type { MetadataRoute } from "next";
import { getSitemapData } from "@/lib/data";
import { getSiteUrl } from "@/lib/seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const siteUrl = getSiteUrl();
  const data = await getSitemapData(1, 5000).catch(() => ({
    posts: [],
    tags: [],
    totalPosts: 0,
    totalPages: 1,
    currentPage: 1,
  }));

  const sitemaps = [`${siteUrl}/sitemap.xml`];
  for (let p = 2; p <= data.totalPages; p++) {
    sitemaps.push(`${siteUrl}/sitemap-posts/${p}`);
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/post/", "/category/", "/tags/"],
        disallow: [
          "/admin",
          "/admin/",
          "/api/",
          "/age-verification",
          "/saved",
          "/sign-in",
          "/sign-up",
          "/search",
        ],
      },
    ],
    sitemap: sitemaps.length === 1 ? sitemaps[0] : sitemaps,
    host: siteUrl,
  };
}
