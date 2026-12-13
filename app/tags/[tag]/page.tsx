import { Suspense } from "react";
import { getPaginatedPostsByTag } from "@/lib/data";
import ContentGrid from "@/components/ContentGrid";
import SectionTitle from "@/components/SectionTitle";
import Pagination from "@/components/Pagination";
import { GridSkeleton } from "@/components/ui/Skeleton";
import type { Metadata } from "next";
import { SITE_NAME, getAbsoluteUrl, safeJsonLd } from "@/lib/seo";

export async function generateMetadata(
  props: PageProps<"/tags/[tag]">,
): Promise<Metadata> {
  const { tag } = await props.params;
  const decoded = decodeURIComponent(tag);
  const { total } = await getPaginatedPostsByTag(decoded, 1, 1);

  const label = decoded.replace(/-/g, " ");
  const title = `#${label} Photos & Videos`;
  const description = `Browse ${total > 0 ? total : ""} curated #${label} photo albums and HD streaming videos on ${SITE_NAME}. 18+ only.`
    .replace(/\s+/g, " ")
    .trim();
  const canonicalPath = `/tags/${encodeURIComponent(decoded)}`;

  return {
    title,
    description,
    keywords: [label, `#${decoded}`, SITE_NAME],
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "website",
      title,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
    // Avoid indexing thin/empty tag pages
    robots: total > 0 ? { index: true, follow: true } : { index: false, follow: true },
  };
}

export default async function TagPage(props: PageProps<"/tags/[tag]">) {
  const { tag } = await props.params;
  const decoded = decodeURIComponent(tag);
  const tagUrl = getAbsoluteUrl(`/tags/${encodeURIComponent(decoded)}`);

  const tagJsonLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: getAbsoluteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: `#${decoded.replace(/-/g, " ")}`,
        item: tagUrl,
      },
    ],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(tagJsonLd) }}
      />
      <Suspense
        fallback={
          <section className="space-y-6 min-w-0">
            <SectionTitle as="h1">
              #{decoded.replace(/-/g, " ").toUpperCase()}
            </SectionTitle>
            <GridSkeleton count={12} />
          </section>
        }
      >
        <TagContent tag={decoded} searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function TagContent({
  tag,
  searchParams,
}: {
  tag: string;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const pageParam =
    typeof resolvedParams?.page === "string" ? resolvedParams.page : "1";
  const currentPage = Math.max(1, parseInt(pageParam, 10) || 1);
  const pageSize = 12;

  const { posts, totalPages, total } = await getPaginatedPostsByTag(
    tag,
    currentPage,
    pageSize,
  );

  return (
    <section className="space-y-6 min-w-0">
      <div className="flex items-center justify-between gap-4">
        <SectionTitle as="h1">
          #{tag.replace(/-/g, " ").toUpperCase()}
        </SectionTitle>
        <span className="text-xs text-zinc-500 font-mono hidden sm:inline">
          {total} posts &bull; Page {currentPage} of {totalPages}
        </span>
      </div>

      <ContentGrid
        posts={posts}
        emptyMessage={`No content found tagged with #${tag}. Try browsing categories.`}
      />

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        basePath={`/tags/${encodeURIComponent(tag)}`}
      />
    </section>
  );
}
