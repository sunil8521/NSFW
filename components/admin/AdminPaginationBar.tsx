"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

interface AdminPaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  itemLabel?: string;
  isFetching?: boolean;
  onPageChange: (nextPage: number) => void;
}

export default function AdminPaginationBar({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  itemLabel = "items",
  isFetching = false,
  onPageChange,
}: AdminPaginationBarProps) {
  const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#1e1e1e] text-xs text-zinc-400">
      <span>
        Showing{" "}
        <span className="font-mono text-zinc-200">
          {start}–{end}
        </span>{" "}
        of <span className="font-mono text-zinc-200">{totalItems.toLocaleString()}</span>{" "}
        {itemLabel} &bull; Page{" "}
        <span className="font-mono text-zinc-200">{currentPage}</span> of{" "}
        <span className="font-mono text-zinc-200">{Math.max(1, totalPages)}</span>
      </span>

      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={currentPage <= 1 || isFetching}
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1a1a1a] hover:bg-[#222] border border-[#2a2a2a] text-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Prev
        </button>
        <button
          type="button"
          disabled={currentPage >= totalPages || isFetching}
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1a1a1a] hover:bg-[#222] border border-[#2a2a2a] text-zinc-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          Next
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
