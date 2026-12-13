import { Suspense } from "react";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { requireAdmin } from "@/lib/auth/dal";
import { getSafeDisplayName } from "@/lib/alias-generator";
import { getQueryClient } from "@/lib/query-client";
import { adminImagesQuery, adminVideosQuery } from "@/lib/queries/admin";
import { dbService } from "@/lib/db";
import { AdminUploadSkeleton } from "@/components/ui/Skeleton";
import type { Metadata } from "next";

const PostForm = dynamic(() => import("@/components/admin/PostForm"));

export const metadata: Metadata = {
  title: "Edit Post — Desi Hot Pic Admin",
  description: "Edit post details and media links",
};

export default function EditPostPage(
  props: PageProps<"/admin/posts/[id]/edit">
) {
  return (
    <Suspense fallback={<AdminUploadSkeleton title="Edit Post" />}>
      <EditPostContent params={props.params} />
    </Suspense>
  );
}

async function EditPostContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [session, { id }] = await Promise.all([requireAdmin(), params]);
  const queryClient = getQueryClient();

  const [post] = await Promise.all([
    dbService.getPostById(id),
    queryClient.prefetchQuery(adminImagesQuery),
    queryClient.prefetchQuery(adminVideosQuery),
  ]);

  if (!post) {
    notFound();
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PostForm
        initialData={post}
        adminName={getSafeDisplayName(session.user)}
        isEdit={true}
      />
    </HydrationBoundary>
  );
}
