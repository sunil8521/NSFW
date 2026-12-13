"use client";

import { useRouter, usePathname } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { FaHeart, FaRegHeart, FaBookmark } from "react-icons/fa6";
import { motion } from "framer-motion";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { postSaveQuery } from "@/lib/queries/interactions";
import { toggleSavePostAction } from "@/actions/bookmarks";

interface SaveButtonProps {
  postId: string;
  variant?: "icon" | "button" | "compact";
  className?: string;
}

export default function SaveButton({
  postId,
  variant = "icon",
  className = "",
}: SaveButtonProps) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: session } = authClient.useSession();

  const { data: saveState } = useQuery({
    ...postSaveQuery(postId),
    enabled: Boolean(session?.user),
  });

  const saved = Boolean(saveState?.saved);

  const saveMutation = useMutation({
    mutationFn: () => toggleSavePostAction(postId),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["bookmark", postId] });
      const previous = queryClient.getQueryData(["bookmark", postId]);

      // Optimistically flip state
      queryClient.setQueryData(["bookmark", postId], {
        saved: !saved,
        success: true,
      });

      return { previous };
    },
    onError: (_, __, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["bookmark", postId], context.previous);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["bookmark", postId] });
      queryClient.invalidateQueries({ queryKey: ["saved-posts"] });
    },
  });

  const handleToggleSave = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!session?.user) {
      router.push(`/sign-in?callbackUrl=${encodeURIComponent(pathname)}`);
      return;
    }

    saveMutation.mutate();
  };

  if (variant === "button") {
    return (
      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.96 }}
        onClick={handleToggleSave}
        className={`w-full py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
          saved
            ? "bg-rose-500/15 border-rose-500/30 text-rose-400 hover:bg-rose-500/20"
            : "bg-[#161616] border-[#262626] text-[#a3a3a3] hover:text-white hover:bg-[#202020]"
        } ${className}`}
      >
        <motion.div
          animate={saved ? { scale: [1, 1.25, 1] } : { scale: 1 }}
          transition={{ duration: 0.25 }}
        >
          <FaBookmark className={`w-3.5 h-3.5 ${saved ? "text-rose-400" : ""}`} />
        </motion.div>
        <span>{saved ? "Saved" : "Save"}</span>
      </motion.button>
    );
  }

  if (variant === "compact") {
    return (
      <motion.button
        type="button"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        onClick={handleToggleSave}
        aria-label={saved ? "Saved in Collection" : "Save to Favorites"}
        title={saved ? "Saved in Collection" : "Save to Favorites"}
        className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
          saved
            ? "bg-rose-500/15 border-rose-500/40 text-rose-400 hover:bg-rose-500/25"
            : "bg-[#1b1b1b] border-[#2c2c2c] text-zinc-300 hover:text-white hover:bg-[#242424]"
        } ${className}`}
      >
        <FaBookmark className={`w-3.5 h-3.5 ${saved ? "text-rose-400" : ""}`} />
      </motion.button>
    );
  }

  // Variant: icon overlay
  return (
    <motion.button
      whileHover={{ scale: 1.12 }}
      whileTap={{ scale: 0.88 }}
      onClick={handleToggleSave}
      aria-label={saved ? "Unsave" : "Save"}
      className={`w-7 h-7 flex items-center justify-center rounded-full backdrop-blur-sm border transition-colors cursor-pointer ${
        saved
          ? "bg-rose-500/90 border-rose-400 text-white shadow-md shadow-rose-500/30"
          : "bg-black/60 border-white/15 text-white hover:text-rose-400 hover:border-rose-400/50"
      } ${className}`}
    >
      <motion.div
        animate={saved ? { scale: [1, 1.3, 1] } : { scale: 1 }}
        transition={{ duration: 0.25 }}
      >
        {saved ? (
          <FaHeart className="w-3.5 h-3.5" />
        ) : (
          <FaRegHeart className="w-3.5 h-3.5" />
        )}
      </motion.div>
    </motion.button>
  );
}
