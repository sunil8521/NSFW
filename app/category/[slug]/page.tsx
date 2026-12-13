import { Suspense } from "react";
import { notFound } from "next/navigation";
import {
  getPaginatedPostsByCategory,
  getCategoryBySlug,
} from "@/lib/data";
import ContentGrid from "@/components/ContentGrid";
import SectionTitle from "@/components/SectionTitle";
import Pagination from "@/components/Pagination";
import { GridSkeleton } from "@/components/ui/Skeleton";
import type { Metadata } from "next";
import { SITE_NAME, getAbsoluteUrl, safeJsonLd } from "@/lib/seo";

export async function generateMetadata(
  props: PageProps<"/category/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const resolvedParams = await props.searchParams;
  const pageParam =
    typeof resolvedParams?.page === "string" ? resolvedParams.page : "1";
  const page = Math.max(1, parseInt(pageParam, 10) || 1);

  const category = getCategoryBySlug(slug);
  const categoryName = category?.name ?? slug;
  const titleBase =
    slug === "trending" ? "Trending Posts" : `${categoryName} Photos & Videos`;
  const title = page > 1 ? `${titleBase} — Page ${page}` : titleBase;
  const description =
    category?.description ??
    `Browse trending ${categoryName} photo galleries and HD streaming videos on ${SITE_NAME}. 18+ only.`;
  const canonicalPath =
    page > 1 ? `/category/${slug}?page=${page}` : `/category/${slug}`;

  return {
    title,
    description,
    keywords: [categoryName, `${categoryName} photos`, `${categoryName} videos`, SITE_NAME],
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
  };
}

export default async function CategoryPage(
  props: PageProps<"/category/[slug]">,
) {
  const { slug } = await props.params;
  const category = getCategoryBySlug(slug);

  if (!category && slug !== "trending") {
    notFound();
  }

  const headingText =
    slug === "trending"
      ? "TRENDING POSTS"
      : (category?.name ?? slug).toUpperCase();

  const categoryLabel = category?.name ?? slug;
  const categoryUrl = getAbsoluteUrl(`/category/${slug}`);
  const categoryJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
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
            name: categoryLabel,
            item: categoryUrl,
          },
        ],
      },
      {
        "@type": "CollectionPage",
        name: `${categoryLabel} — ${SITE_NAME}`,
        description:
          category?.description ?? `Browse ${categoryLabel} albums and videos.`,
        url: categoryUrl,
      },
    ],
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(categoryJsonLd) }}
      />
      <Suspense
        fallback={
          <section className="space-y-6 min-w-0">
            <SectionTitle as="h1">{headingText}</SectionTitle>
            <GridSkeleton count={12} />
          </section>
        }
      >
        <CategoryContent
          slug={slug}
          headingText={headingText}
          categoryDescription={category?.description}
          searchParams={props.searchParams}
        />
      </Suspense>
    </div>
  );
}

async function CategoryContent({
  slug,
  headingText,
  categoryDescription,
  searchParams,
}: {
  slug: string;
  headingText: string;
  categoryDescription?: string;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const pageParam =
    typeof resolvedParams?.page === "string" ? resolvedParams.page : "1";
  const currentPage = Math.max(1, parseInt(pageParam, 10) || 1);
  const pageSize = 12;

  const { posts, totalPages, total } = await getPaginatedPostsByCategory(
    slug,
    currentPage,
    pageSize,
  );

  return (
    <section
      id="category-posts-section"
      className="space-y-6 scroll-mt-24 min-w-0"
    >
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <SectionTitle as="h1">{headingText}</SectionTitle>
          <span className="text-xs text-zinc-500 font-mono hidden sm:inline shrink-0">
            {total} posts &bull; Page {currentPage} of {totalPages}
          </span>
        </div>
        {categoryDescription && (
          <p className="text-xs text-zinc-400">{categoryDescription}</p>
        )}
      </div>

      <ContentGrid
        posts={posts}
        emptyMessage={`No posts found in ${headingText.toLowerCase()}.`}
      />

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        basePath={`/category/${slug}`}
      />
    </section>
  );
}
