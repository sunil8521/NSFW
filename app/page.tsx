import { Suspense } from "react";
import type { Metadata } from "next";
import {
  getTrendingPosts,
  getMostViewedPosts,
  getPaginatedPosts,
} from "@/lib/data";
import Carousel from "@/components/Carousel";
import ContentGrid from "@/components/ContentGrid";
import SectionTitle from "@/components/SectionTitle";
import Pagination from "@/components/Pagination";
import { GridSkeleton, CarouselSkeleton } from "@/components/ui/Skeleton";
import { SITE_NAME, getAbsoluteUrl, safeJsonLd } from "@/lib/seo";

export async function generateMetadata(
  props: PageProps<"/">,
): Promise<Metadata> {
  const resolvedParams = await props.searchParams;
  const pageParam =
    typeof resolvedParams?.page === "string" ? resolvedParams.page : "1";
  const page = Math.max(1, parseInt(pageParam, 10) || 1);

  return {
    title:
      page > 1
        ? `Page ${page} — Trending Adult Photos & Streaming Videos`
        : `${SITE_NAME} | Trending Adult Photos & Streaming Videos`,
    alternates: {
      canonical: page > 1 ? `/?page=${page}` : "/",
    },
  };
}

export default function Home(props: PageProps<"/">) {
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SITE_NAME,
    url: getAbsoluteUrl("/"),
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${getAbsoluteUrl("/search")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(websiteJsonLd) }}
      />
      <h1 className="sr-only">
        {SITE_NAME} — Trending Adult Photo Galleries &amp; HD Streaming Videos
      </h1>
      <Suspense fallback={<HomeContentSkeleton />}>
        <HomeContent searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

function HomeContentSkeleton() {
  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Carousels Skeleton */}
      <CarouselSkeleton title="TRENDING POSTS" />
      <div className="h-px bg-gradient-to-r from-transparent via-[#262626] to-transparent" />
      <CarouselSkeleton title="MOST VIEWED POSTS" />
      <div className="h-px bg-gradient-to-r from-transparent via-[#262626] to-transparent" />

      {/* Grid Skeleton */}
      <section className="space-y-6 pt-2">
        <SectionTitle>LATEST POSTS</SectionTitle>
        <GridSkeleton count={12} />
      </section>
    </div>
  );
}

async function HomeContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const resolvedParams = await searchParams;
  const pageParam =
    typeof resolvedParams?.page === "string" ? resolvedParams.page : "1";
  const currentPage = Math.max(1, parseInt(pageParam, 10) || 1);
  const pageSize = 12;

  const [paginatedData, trendingPosts, mostViewedPosts] = await Promise.all([
    getPaginatedPosts(currentPage, pageSize),
    getTrendingPosts(10),
    getMostViewedPosts(10),
  ]);

  const { posts: latestPosts, totalPages } = paginatedData;
  const isFirstPage = currentPage === 1;

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* 1st Page Only: Carousels */}
      {isFirstPage && (
        <div className="space-y-8 sm:space-y-10">
          {/* Trending Posts */}
          <Carousel title="TRENDING POSTS" posts={trendingPosts} />

          {/* Divider */}
          <div className="h-px bg-gradient-to-r from-transparent via-[#262626] to-transparent" />

          {/* Most Viewed Posts */}
          <Carousel title="MOST VIEWED POSTS" posts={mostViewedPosts} />

          {/* Divider */}
          <div className="h-px bg-gradient-to-r from-transparent via-[#262626] to-transparent" />
        </div>
      )}

      {/* Main Content Area - Full Width */}
      <section
        id="latest-posts-section"
        className="space-y-6 scroll-mt-24 min-w-0"
      >
        <div className="flex items-center justify-between gap-4">
          <SectionTitle>LATEST POSTS</SectionTitle>
          <span className="text-xs text-zinc-500 font-mono hidden sm:inline">
            Page {currentPage} of {totalPages}
          </span>
        </div>

        <ContentGrid posts={latestPosts} />

        {/* Server-synced pagination */}
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          basePath="/"
        />
      </section>
    </div>
  );
}
