import Link from "next/link";
import { slugify } from "@/lib/utils";

export function TagPill({
  tag,
  active = false,
}: {
  tag: string;
  active?: boolean;
}) {
  return (
    <Link
      href={`/tags/${slugify(tag)}`}
      className={`inline-flex items-center px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full text-[11px] sm:text-xs font-medium transition-colors duration-150 ${
        active
          ? "bg-accent text-white shadow-sm"
          : "bg-[#1a1a1a] text-zinc-200 hover:bg-[#242424] hover:text-white border border-[#2d2d2d]"
      }`}
    >
      <span className="text-zinc-400 mr-1">#</span>
      {tag}
    </Link>
  );
}
