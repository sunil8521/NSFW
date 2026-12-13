"use client";

import { useState } from "react";
import { FaHeart, FaRegHeart } from "react-icons/fa6";
import { motion } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { postLikeQuery } from "@/lib/queries/interactions";
import { likePostAction } from "@/actions/likes";
import { authClient } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

export default function LikeButton({
  postId,
  initialLikes,
}: {
  postId: string;
  initialLikes: number;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session } = authClient.useSession();

  const [likes, setLikes] = useState(initialLikes);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const { data: userLikeData } = useQuery({
    ...postLikeQuery(postId),
    enabled: Boolean(session?.user),
  });

  const hasLiked = userLikeData?.liked ?? false;

  const likeMutation = useMutation({
    mutationFn: () => likePostAction(postId),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["likes", postId] });

      const prevLikeData = queryClient.getQueryData(["likes", postId]);
      const prevLikes = likes;

      queryClient.setQueryData(["likes", postId], { liked: true });
      if (!hasLiked) {
        setLikes((l) => l + 1);
      }

      return { prevLikeData, prevLikes };
    },
    onSuccess: (res, _vars, context) => {
      if (res.alreadyLiked) {
        queryClient.setQueryData(["likes", postId], { liked: true });
        if (typeof res.likes === "number" && res.likes > 0) {
          setLikes(res.likes);
        }
        showToast("You already liked this post");
      } else if (res.success) {
        if (typeof res.likes === "number") {
          setLikes(res.likes);
        }
        showToast("Post liked!");
      } else {
        // Roll back optimistic state whenever server rejected the like
        queryClient.setQueryData(["likes", postId], context?.prevLikeData ?? { liked: false });
        if (typeof context?.prevLikes === "number") {
          setLikes(context.prevLikes);
        }
        if (res.message) {
          showToast(res.message);
        }
      }
    },
    onError: (_, __, context) => {
      if (context?.prevLikeData) {
        queryClient.setQueryData(["likes", postId], context.prevLikeData);
      }
      if (typeof context?.prevLikes === "number") {
        setLikes(context.prevLikes);
      }
      showToast("Could not like post. Please try again.");
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["likes", postId] });
      queryClient.invalidateQueries({ queryKey: ["posts"] });
    },
  });

  const handleLike = () => {
    if (!session?.user) {
      router.push("/sign-in");
      return;
    }
    likeMutation.mutate();
  };

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2800);
  };

  return (
    <div className="relative w-full">
      <motion.button
        type="button"
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.95 }}
        onClick={handleLike}
        disabled={likeMutation.isPending}
        title={hasLiked ? "You already liked this post" : "Like this post"}
        className={`w-full h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl flex items-center justify-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-semibold transition-all duration-200 cursor-pointer border whitespace-nowrap ${
          hasLiked
            ? "bg-rose-500/20 text-rose-300 border-rose-500/60 hover:bg-rose-500/25"
            : "bg-[#1a1114] text-white border-[#6b1d2b] hover:bg-[#241318] hover:border-rose-500/60"
        }`}
      >
        <motion.div
          animate={hasLiked ? { scale: [1, 1.3, 1] } : { scale: 1 }}
          transition={{ duration: 0.3 }}
        >
          {hasLiked ? (
            <FaHeart className="w-4 h-4 text-rose-500" />
          ) : (
            <FaRegHeart className="w-4 h-4 text-white/90" />
          )}
        </motion.div>
        <span>
          {likes.toLocaleString()} {likes === 1 ? "Like" : "Likes"}
        </span>
      </motion.button>

      {/* Pop-up toast feedback */}
      {toastMessage && (
        <motion.div
          initial={{ opacity: 0, y: -4, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.95 }}
          className="absolute -top-10 left-1/2 -translate-x-1/2 px-3 py-1 bg-zinc-900 border border-zinc-700 text-white text-xs font-medium rounded-full shadow-lg whitespace-nowrap z-30"
        >
          {toastMessage}
        </motion.div>
      )}
    </div>
  );
}
