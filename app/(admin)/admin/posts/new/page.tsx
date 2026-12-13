import { Suspense } from "react";
import dynamic from "next/dynamic";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { requireAdmin } from "@/lib/auth/dal";
import { getSafeDisplayName } from "@/lib/alias-generator";
import { getQueryClient } from "@/lib/query-client";
import { adminImagesQuery, adminVideosQuery } from "@/lib/queries/admin";
import { AdminUploadSkeleton } from "@/components/ui/Skeleton";
import type { Metadata } from "next";

const PostForm = dynamic(() => import("@/components/admin/PostForm"));

export const metadata: Metadata = {
  title: "Upload Post — Desi Hot Pic Admin",
  description: "Upload and publish new media links",
};

export default function NewPostPage() {
  return (
    <Suspense fallback={<AdminUploadSkeleton title="Upload New Post" />}>
      <NewPostContent />
    </Suspense>
  );
}

async function NewPostContent() {
  const session = await requireAdmin();
  const queryClient = getQueryClient();

  await Promise.all([
    queryClient.prefetchQuery(adminImagesQuery),
    queryClient.prefetchQuery(adminVideosQuery),
  ]);

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PostForm
        adminName={getSafeDisplayName(session.user)}
        isEdit={false}
      />
    </HydrationBoundary>
  );
}
