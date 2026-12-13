import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { getPostById, getRelatedPosts } from "@/lib/data";
import { dbService } from "@/lib/db";
import PostMediaViewer from "@/components/PostMediaViewer";
import PostSidebar from "@/components/PostSidebar";
import CommentSection from "@/components/CommentSection";
import Carousel from "@/components/Carousel";
import ViewTracker from "@/components/ViewTracker";
import { Skeleton } from "@/components/ui/Skeleton";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import {
  SITE_NAME,
  buildPostDescription,
  getAbsoluteUrl,
  getOgImageUrl,
  safeJsonLd,
} from "@/lib/seo";

export async function generateMetadata(
  props: PageProps<"/post/[id]">,
): Promise<Metadata> {
  const { id } = await props.params;
  const post = await getPostById(id);

  if (!post) {
    return {
      title: "Post Not Found",
      robots: { index: false, follow: false },
    };
  }

  const description = buildPostDescription(post);
  const ogImage = getOgImageUrl(post.thumbnailUrl || post.images?.[0]);
  const canonicalPath = `/post/${post.id}`;

  return {
    title: post.title,
    description,
    keywords: post.tags,
    alternates: {
      canonical: canonicalPath,
    },
    openGraph: {
      type: "article",
      title: post.title,
      description,
      url: canonicalPath,
      siteName: SITE_NAME,
      publishedTime: post.uploadDate,
      tags: post.tags,
      images: [
        {
          url: ogImage,
          alt: post.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      images: [ogImage],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-video-preview": -1,
      },
    },
  };
}

function CommentsSkeleton() {
  return (
    <div className="space-y-4 pt-6 border-t border-[#262626]">
      <Skeleton className="h-5 w-32" />
      <Skeleton className="h-20 w-full rounded-xl" />
      <div className="space-y-3 pt-2">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="p-3.5 rounded-xl bg-[#141414] border border-[#222] space-y-2"
          >
            <div className="flex items-center gap-2.5">
              <Skeleton className="w-6 h-6 rounded-full" />
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-3.5 w-3/4 pl-8" />
          </div>
        ))}
      </div>
    </div>
  );
}

async function DynamicComments({ postId }: { postId: string }) {
  await connection();
  const page = await dbService.getPaginatedCommentsForPost(postId, 1, 20);
  return (
    <CommentSection
      postId={postId}
      initialComments={page.comments}
      initialTotal={page.total}
      initialHasMore={page.hasMore}
    />
  );
}

export default async function PostPage(props: PageProps<"/post/[id]">) {
  const { id } = await props.params;
  const post = await getPostById(id);

  if (!post) {
    notFound();
  }

  const relatedPosts = await getRelatedPosts(post, 8);
  const postUrl = getAbsoluteUrl(`/post/${post.id}`);
  const ogImage = getOgImageUrl(post.thumbnailUrl || post.images?.[0]);
  const description = buildPostDescription(post);

  const jsonLdGraph: Record<string, unknown>[] = [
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
          name: post.category,
          item: getAbsoluteUrl(`/category/${post.category}`),
        },
        {
          "@type": "ListItem",
          position: 3,
          name: post.title,
          item: postUrl,
        },
      ],
    },
    {
      "@type": post.videoLinks?.length > 0 ? "VideoObject" : "ImageGallery",
      name: post.title,
      description,
      url: postUrl,
      thumbnailUrl: [ogImage],
      uploadDate: post.uploadDate,
      datePublished: post.uploadDate,
      keywords: post.tags.join(", "),
      isFamilyFriendly: false,
      author: {
        "@type": "Person",
        name: post.uploader || "Admin",
      },
      interactionStatistic: [
        {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/WatchAction",
          userInteractionCount: post.stats.views,
        },
        {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/LikeAction",
          userInteractionCount: post.stats.likes,
        },
        {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/CommentAction",
          userInteractionCount: post.stats.comments,
        },
      ],
    },
  ];

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": jsonLdGraph,
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />

      {/* Deduplicated client-side real view ping */}
      <ViewTracker postId={post.id} />

      {/* Pill Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="flex items-center gap-1.5 text-xs overflow-x-auto hide-scrollbar"
      >
        <Link
          href="/"
          className="px-3 py-1 rounded-full bg-[#141414] border border-[#262626] text-zinc-300 hover:text-white hover:border-zinc-500 transition-colors shrink-0"
        >
          Home
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
        <Link
          href={`/category/${post.category}`}
          className="px-3 py-1 rounded-full bg-[#141414] border border-[#262626] text-zinc-300 hover:text-white hover:border-zinc-500 transition-colors capitalize shrink-0"
        >
          {post.category}
        </Link>
        <ChevronRight className="w-3.5 h-3.5 text-zinc-600 shrink-0" />
        <span className="px-3 py-1 rounded-full bg-[#1a1114] border border-[#6b1d2b] text-rose-300 truncate max-w-[240px] sm:max-w-xs font-medium">
          {post.title}
        </span>
      </nav>

      {/* Main Content: Single Sidebar instance in DOM (clean single <h1> & responsive layout) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_20rem] gap-6 items-start">
        <div className="min-w-0 lg:col-start-1 lg:row-start-1">
          <PostMediaViewer
            postId={post.id}
            title={post.title}
            thumbnailUrl={post.thumbnailUrl}
            images={post.images || []}
            videoLinks={post.videoLinks || []}
          />
        </div>

        <aside className="min-w-0 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:self-stretch">
          <PostSidebar post={post} />
        </aside>

        <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          <Suspense fallback={<CommentsSkeleton />}>
            <DynamicComments postId={post.id} />
          </Suspense>
        </div>
      </div>

      {/* Related posts */}
      {relatedPosts.length > 0 && (
        <>
          <div className="h-px bg-[#262626]" />
          <Carousel title="RELATED POSTS" posts={relatedPosts} />
        </>
      )}
    </div>
  );
}
