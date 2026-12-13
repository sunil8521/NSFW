import { NextRequest, NextResponse } from "next/server";
import { getSitemapData } from "@/lib/data";
import { getSiteUrl } from "@/lib/seo";

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ page: string }> },
) {
  const { page: rawPage } = await context.params;
  const pageNum = Math.max(1, parseInt(rawPage, 10) || 1);
  const siteUrl = getSiteUrl();
  const data = await getSitemapData(pageNum, 5000);

  if (pageNum > data.totalPages) {
    return new NextResponse("Sitemap page not found", { status: 404 });
  }

  const urlsXml = data.posts
    .map((post) => {
      const parsedDate = new Date(post.lastModified);
      const lastModTag = Number.isNaN(parsedDate.getTime())
        ? ""
        : `<lastmod>${parsedDate.toISOString()}</lastmod>`;
      return `<url><loc>${escapeXml(`${siteUrl}/post/${post.id}`)}</loc>${lastModTag}<changefreq>weekly</changefreq><priority>0.9</priority></url>`;
    })
    .join("");

  const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urlsXml}</urlset>`;

  return new NextResponse(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
