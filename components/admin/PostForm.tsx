"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { useForm, useWatch } from "react-hook-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, AlertCircle, Loader2 } from "lucide-react";
import {
  createPostAction,
  updatePostAction,
  type AdminPostInput,
} from "@/actions/admin";
import {
  adminPostsQuery,
  adminStatsQuery,
  adminVideosQuery,
  adminImagesQuery,
} from "@/lib/queries/admin";
import type { Post } from "@/types/post";
import PostDetailsSection from "./post-form/PostDetailsSection";
import type { PostFormValues } from "./post-form/types";

function SectionSkeleton({ height = "h-44" }: { height?: string }) {
  return (
    <div
      className={`p-5 rounded-2xl bg-[#121212] border border-[#222] ${height} animate-pulse`}
    />
  );
}

const GallerySection = dynamic(() => import("./post-form/GallerySection"), {
  loading: () => <SectionSkeleton height="h-56" />,
});

const VideosSection = dynamic(() => import("./post-form/VideosSection"), {
  loading: () => <SectionSkeleton height="h-56" />,
});

const TagsAndSummarySidebar = dynamic(
  () => import("./post-form/TagsAndSummarySidebar"),
  { loading: () => <SectionSkeleton height="h-72" /> }
);

interface PostFormProps {
  initialData?: Post;
  adminName?: string;
  isEdit?: boolean;
}

export default function PostForm({
  initialData,
  isEdit = false,
}: PostFormProps) {
  const router = useRouter();
  const queryClient = useQueryClient();

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<PostFormValues>({
    defaultValues: {
      title: initialData?.title || "",
      category: initialData?.category || "desi",
      description: initialData?.description || "",
      tags: initialData?.tags || [],
      thumbnailUrl: initialData?.thumbnailUrl || "",
      imageLinks:
        initialData?.images && initialData.images.length > 0
          ? initialData.images.map((url) => ({ url }))
          : [],
      videoLinks:
        initialData?.videoLinks && initialData.videoLinks.length > 0
          ? initialData.videoLinks
          : [],
    },
  });

  const tags = useWatch({ control, name: "tags" }) || [];
  const thumbnailUrl = useWatch({ control, name: "thumbnailUrl" }) || "";
  const watchedImages = useWatch({ control, name: "imageLinks" }) || [];
  const watchedVideos = useWatch({ control, name: "videoLinks" }) || [];
  const currentTitle = useWatch({ control, name: "title" }) || "";

  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingVideos, setUploadingVideos] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const publishMutation = useMutation({
    mutationFn: async (payload: AdminPostInput) => {
      if (isEdit && initialData) {
        return updatePostAction(initialData.id, payload);
      }
      return createPostAction(payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminPostsQuery.queryKey });
      queryClient.invalidateQueries({ queryKey: ["admin", "posts-page"] });
      queryClient.invalidateQueries({ queryKey: adminStatsQuery.queryKey });
      queryClient.invalidateQueries({ queryKey: ["admin", "audit"] });
      queryClient.invalidateQueries({ queryKey: adminVideosQuery.queryKey });
      queryClient.invalidateQueries({ queryKey: adminImagesQuery.queryKey });
      router.push("/admin/posts");
      router.refresh();
    },
    onError: (err: any) => {
      setSubmitError(err?.message || "Something went wrong while saving the post");
    },
  });

  const onSubmit = (data: PostFormValues) => {
    setSubmitError(null);

    if (uploadingGallery || uploadingVideos) {
      setSubmitError(
        "Please wait for active file uploads to finish before publishing."
      );
      return;
    }

    const filteredImages = data.imageLinks
      .map((item) => item.url.trim())
      .filter(Boolean);
    const validVideos = data.videoLinks.filter(
      (v) => v.url.trim().length > 0
    );
    const cleanThumb = data.thumbnailUrl.trim() || filteredImages[0] || "";

    if (!data.title.trim()) {
      setSubmitError("Title is required.");
      return;
    }

    if (!data.category?.trim()) {
      setSubmitError("Category is required.");
      return;
    }

    if (data.tags.length === 0) {
      setSubmitError("Please add at least 1 tag before publishing.");
      return;
    }

    if (data.tags.length > 7) {
      setSubmitError("A maximum of 7 tags is permitted.");
      return;
    }

    if (filteredImages.length === 0 && validVideos.length === 0) {
      setSubmitError(
        "Please attach at least one image or video before publishing."
      );
      return;
    }

    const payload: AdminPostInput = {
      title: data.title.trim(),
      category: data.category.trim(),
      description: data.description.trim(),
      tags: data.tags,
      thumbnailUrl: cleanThumb,
      imageLinks: filteredImages,
      videoLinks: validVideos,
    };

    publishMutation.mutate(payload);
  };

  const activeImageCount = watchedImages.filter((i) => i.url.trim()).length;
  const activeVideoCount = watchedVideos.filter((v) => v.url.trim()).length;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#222]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin/posts")}
            className="p-2 rounded-lg bg-[#141414] hover:bg-[#1f1f1f] border border-[#282828] text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white font-display">
              {isEdit ? "Edit Post" : "Upload New Post"}
            </h1>
            <p className="text-xs text-zinc-400">
              Upload multiple images and videos, select your thumbnail, and
              attach links directly in one form.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.push("/admin/posts")}
            className="px-4 py-2 text-xs font-semibold text-zinc-400 hover:text-white bg-[#141414] border border-[#282828] rounded-xl hover:bg-[#1c1c1c] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={
              publishMutation.isPending || uploadingGallery || uploadingVideos
            }
            className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-accent hover:bg-accent-hover rounded-xl transition-all shadow-md cursor-pointer disabled:opacity-50"
          >
            {publishMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>{isEdit ? "Update Post" : "Publish Post"}</span>
          </button>
        </div>
      </div>

      {submitError && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs flex items-center gap-3">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 min-w-0 space-y-6">
          <PostDetailsSection register={register} errors={errors} />

          <GallerySection
            control={control}
            register={register}
            setValue={setValue}
            getValues={getValues}
            thumbnailUrl={thumbnailUrl}
            currentTitle={currentTitle}
            onError={setSubmitError}
            onUploadingChange={setUploadingGallery}
          />

          <VideosSection
            control={control}
            register={register}
            getValues={getValues}
            currentTitle={currentTitle}
            onError={setSubmitError}
            onUploadingChange={setUploadingVideos}
          />
        </div>

        <TagsAndSummarySidebar
          tags={tags}
          setValue={setValue}
          thumbnailUrl={thumbnailUrl}
          activeImageCount={activeImageCount}
          activeVideoCount={activeVideoCount}
        />
      </div>
    </form>
  );
}
