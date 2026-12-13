export function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-[#1a1a1a] ${className}`}
    />
  );
}

export function PostCardSkeleton() {
  return (
    <div className="rounded-2xl overflow-hidden bg-[#141414] flex flex-col h-full border border-[#262626]">
      <Skeleton className="aspect-[3/4] w-full shrink-0 rounded-none" />
      <div className="p-3 flex flex-col flex-1 justify-between gap-2.5">
        <div className="space-y-1.5">
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-3/4" />
        </div>
        <div className="flex gap-1.5 pt-0.5 overflow-hidden">
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="h-6 w-14 rounded-full" />
          <Skeleton className="h-6 w-8 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function GridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
      {Array.from({ length: count }).map((_, i) => (
        <PostCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function CarouselSkeleton({ title }: { title?: string }) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 sm:gap-4 min-w-0">
          {title ? (
            <h2 className="text-base sm:text-lg md:text-xl font-extrabold uppercase tracking-wider text-white font-display whitespace-nowrap">
              {title}
            </h2>
          ) : (
            <Skeleton className="h-6 w-48" />
          )}
          <div className="h-[2px] flex-1 bg-gradient-to-r from-accent/60 to-transparent rounded-full hidden sm:block" />
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Skeleton className="w-8 h-8 rounded-xl" />
          <Skeleton className="w-8 h-8 rounded-xl" />
        </div>
      </div>
      <div className="flex gap-3 sm:gap-4 overflow-hidden py-1">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className="shrink-0 w-[180px] sm:w-[200px] flex flex-col"
          >
            <PostCardSkeleton />
          </div>
        ))}
      </div>
    </section>
  );
}

// ─── POST DETAIL SKELETON (/post/[id]) ─────────────────────────
export function PostDetailSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-6 w-16 rounded-full" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-4 w-4" />
        <Skeleton className="h-6 w-44 rounded-full" />
      </div>

      {/* Main content + Sidebar layout */}
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Column: 5-column Square Media Grid + Comments */}
        <div className="flex-1 min-w-0 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="aspect-square w-full rounded-2xl" />
            ))}
          </div>

          {/* Comments skeleton */}
          <div className="space-y-4 pt-6 border-t border-[#262626]">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <div className="space-y-3 pt-2">
              {[1, 2].map((i) => (
                <div key={i} className="p-3.5 rounded-xl bg-[#141414] border border-[#222] space-y-2">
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
        </div>

        {/* Right Sidebar: Top Info Card + Bottom Action Card */}
        <div className="w-full lg:w-80 shrink-0 space-y-3">
          <div className="p-5 rounded-2xl bg-[#141414] border border-[#242424] space-y-4">
            <Skeleton className="h-6 w-5/6" />
            <div className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5, 6].map((j) => (
                <Skeleton key={j} className="h-6 w-14 rounded-full" />
              ))}
            </div>
            <div className="h-px bg-[#242424]" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-2/3" />
          </div>
          <div className="p-3 rounded-2xl bg-[#141414] border border-[#242424] flex items-center gap-1.5">
            <Skeleton className="h-10 flex-1 rounded-xl" />
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-10 w-10 rounded-xl" />
            <Skeleton className="h-10 w-10 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN DASHBOARD SKELETON (/admin) ────────────────────────
export function AdminDashboardSkeleton() {
  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="p-6 rounded-2xl bg-[#141414] border border-[#222] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-24 rounded-full" />
          <Skeleton className="h-7 w-64" />
          <Skeleton className="h-3 w-72" />
        </div>
        <div className="flex gap-3">
          <Skeleton className="h-9 w-32 rounded-xl" />
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
      </div>

      {/* 5 Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="p-4 rounded-2xl bg-[#111] border border-[#222] space-y-3">
            <div className="flex items-center justify-between">
              <Skeleton className="h-3.5 w-20" />
              <Skeleton className="w-7 h-7 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-24" />
          </div>
        ))}
      </div>

      {/* Recent Posts Table */}
      <div className="p-6 rounded-2xl bg-[#111] border border-[#222] space-y-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-4 w-24" />
        </div>
        <div className="space-y-3 pt-2">
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="flex items-center justify-between py-3 border-b border-[#1c1c1c]">
              <div className="flex items-center gap-3">
                <Skeleton className="w-12 h-9 rounded-lg shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-48" />
                  <Skeleton className="h-2.5 w-24" />
                </div>
              </div>
              <Skeleton className="h-6 w-16 rounded-md" />
              <Skeleton className="h-4 w-12" />
              <Skeleton className="h-6 w-16 rounded-lg" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── ADMIN POSTS TABLE SKELETON (/admin/posts) ────────────────
export function AdminPostsTableSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-3 w-44" />
        </div>
        <Skeleton className="h-9 w-28 rounded-xl" />
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-4 rounded-2xl bg-[#121212] border border-[#222] flex flex-col md:flex-row items-center gap-3">
        <Skeleton className="h-9 w-full flex-1 rounded-xl" />
        <Skeleton className="h-9 w-full md:w-44 rounded-xl" />
      </div>

      {/* Table Rows */}
      <div className="p-5 rounded-2xl bg-[#121212] border border-[#222] space-y-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="flex items-center justify-between py-3 border-b border-[#1c1c1c] gap-4">
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <Skeleton className="w-14 h-10 rounded-lg shrink-0" />
              <div className="space-y-1.5 flex-1 min-w-0">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-2.5 w-1/3" />
              </div>
            </div>
            <Skeleton className="h-5 w-20 rounded-md shrink-0" />
            <Skeleton className="h-4 w-16 shrink-0" />
            <Skeleton className="h-7 w-20 rounded-lg shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── ADMIN AUTO UPLOAD SKELETON (/admin/auto-upload) ──────────
export function AdminUploadSkeleton({ title = "Auto Upload" }: { title?: string }) {
  return (
    <div className="space-y-10">
      {/* Upload Form Box */}
      <div className="p-6 rounded-2xl bg-[#111] border border-[#222] space-y-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-10 w-full rounded-xl" />
        <div className="flex justify-end">
          <Skeleton className="h-9 w-32 rounded-xl" />
        </div>
      </div>

      {/* Uploaded Items Table */}
      <div className="p-6 rounded-2xl bg-[#111] border border-[#222] space-y-4">
        <Skeleton className="h-5 w-40" />
        <div className="space-y-3 pt-2">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="flex items-center justify-between py-3 border-b border-[#1c1c1c]">
              <div className="space-y-1.5 flex-1">
                <Skeleton className="h-4 w-64" />
                <Skeleton className="h-3 w-40" />
              </div>
              <div className="flex gap-2">
                <Skeleton className="h-8 w-20 rounded-lg" />
                <Skeleton className="h-8 w-8 rounded-lg" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── CATEGORY & TAG SKELETON (/category/[slug], /tags/[tag]) ──
export function CategoryPageSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-7 w-48 rounded-lg" />
          <div className="h-[2px] w-32 bg-neutral-800 rounded-full hidden sm:block" />
        </div>
        <Skeleton className="h-4 w-28" />
      </div>
      <GridSkeleton count={12} />
    </div>
  );
}

// ─── SEARCH PAGE SKELETON (/search) ───────────────────────────
export function SearchPageSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-10">
      <div className="p-6 sm:p-8 rounded-3xl bg-[#121212] border border-[#222] space-y-4 max-w-2xl mx-auto text-center">
        <Skeleton className="h-7 w-56 mx-auto" />
        <Skeleton className="h-12 w-full rounded-2xl" />
      </div>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-4 w-24" />
        </div>
        <GridSkeleton count={12} />
      </div>
    </div>
  );
}

// ─── SAVED COLLECTION SKELETON (/saved) ───────────────────────
export function SavedPageSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      <div className="space-y-2">
        <Skeleton className="h-7 w-60" />
        <Skeleton className="h-3.5 w-36" />
      </div>
      <GridSkeleton count={8} />
    </div>
  );
}
