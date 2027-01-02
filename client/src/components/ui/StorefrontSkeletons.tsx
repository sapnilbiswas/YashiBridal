import React from "react";

export function ProductCardSkeleton({ index = 0 }: { index?: number }) {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col bg-white border border-[#E7E1D8] animate-card-enter"
      style={{ animationDelay: `${Math.min(index, 8) * 24}ms` }}
    >
      <div className="aspect-[4/5] bg-[#EDE7DD] animate-skeleton-pulse" />
      <div className="p-5 space-y-3">
        <div className="h-5 w-4/5 bg-[#EDE7DD] animate-skeleton-pulse" />
        <div className="h-3.5 w-full bg-[#F3EFE9] animate-skeleton-pulse" />
        <div className="pt-3 border-t border-[#F3EFE9] flex items-center justify-between">
          <div className="h-4 w-24 bg-[#EDE7DD] animate-skeleton-pulse" />
          <div className="h-3 w-12 bg-[#F3EFE9] animate-skeleton-pulse" />
        </div>
      </div>
    </div>
  );
}

export function CatalogueGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading curated pieces"
      className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-8 sm:py-12"
    >
      <div className="flex gap-2 overflow-hidden pb-4 mb-6 border-b border-[#E7E1D8]">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-28 bg-[#EDE7DD] animate-skeleton-pulse shrink-0"
          />
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <aside className="hidden lg:block lg:col-span-3 space-y-5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-2.5">
              <div className="h-3 w-20 bg-[#EDE7DD] animate-skeleton-pulse" />
              <div className="h-9 w-full bg-[#F3EFE9] animate-skeleton-pulse" />
            </div>
          ))}
        </aside>

        <div className="lg:col-span-9 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
          {Array.from({ length: count }).map((_, idx) => (
            <ProductCardSkeleton key={idx} index={idx} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function CataloguePageSkeleton({ darkHeader = false }: { darkHeader?: boolean }) {
  return (
    <div>
      <section
        aria-hidden="true"
        className={`py-10 sm:py-14 border-b border-[#E7E1D8] ${
          darkHeader ? "bg-[#2C1810]" : "bg-[#F3EFE9]"
        }`}
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 space-y-3">
          <div
            className={`h-3 w-28 animate-skeleton-pulse ${
              darkHeader ? "bg-white/20" : "bg-[#DED6CA]"
            }`}
          />
          <div
            className={`h-10 w-72 sm:w-96 animate-skeleton-pulse ${
              darkHeader ? "bg-white/25" : "bg-[#DED6CA]"
            }`}
          />
          <div
            className={`h-4 w-80 max-w-full animate-skeleton-pulse ${
              darkHeader ? "bg-white/15" : "bg-[#E7E1D8]"
            }`}
          />
        </div>
      </section>
      <CatalogueGridSkeleton count={6} />
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Loading product details"
      className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-5 sm:py-8 lg:py-10"
    >
      <div className="h-3.5 w-64 bg-[#EDE7DD] animate-skeleton-pulse mb-6" />

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,52fr)_minmax(0,48fr)] gap-6 lg:gap-10 xl:gap-12 items-start">
        <div className="flex flex-col lg:flex-row gap-3">
          <div className="hidden lg:flex flex-col gap-2 w-[72px] shrink-0">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="aspect-[4/5] bg-[#F3EFE9] animate-skeleton-pulse border border-[#E7E1D8]"
              />
            ))}
          </div>
          <div className="flex-1 h-[min(52vh,380px)] sm:h-[480px] lg:h-[clamp(480px,68vh,580px)] bg-[#EDE7DD] animate-skeleton-pulse border border-[#E7E1D8]" />
        </div>

        <div className="space-y-5">
          <div className="space-y-2.5">
            <div className="h-3 w-28 bg-[#EDE7DD] animate-skeleton-pulse" />
            <div className="h-9 w-5/6 bg-[#EDE7DD] animate-skeleton-pulse" />
            <div className="h-7 w-32 bg-[#EDE7DD] animate-skeleton-pulse" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="h-14 bg-[#EDE7DD] animate-skeleton-pulse" />
            <div className="h-14 bg-[#EDE7DD] animate-skeleton-pulse" />
          </div>

          <div className="h-12 w-full bg-[#F3EFE9] border border-[#E7E1D8] animate-skeleton-pulse" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="h-12 bg-[#D8CFC2] animate-skeleton-pulse" />
            <div className="h-12 bg-[#F3EFE9] border border-[#E7E1D8] animate-skeleton-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function IndexShowcaseSkeleton({ darkHeader = false }: { darkHeader?: boolean }) {
  return (
    <div role="status" aria-live="polite" aria-label="Loading curated overview">
      <section
        aria-hidden="true"
        className={`py-12 sm:py-16 border-b border-[#E7E1D8] ${
          darkHeader ? "bg-[#2C1810]" : "bg-[#F3EFE9]"
        }`}
      >
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 space-y-3">
          <div
            className={`h-3 w-28 animate-skeleton-pulse ${
              darkHeader ? "bg-white/20" : "bg-[#DED6CA]"
            }`}
          />
          <div
            className={`h-11 w-80 max-w-full animate-skeleton-pulse ${
              darkHeader ? "bg-white/25" : "bg-[#DED6CA]"
            }`}
          />
        </div>
      </section>
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="aspect-[4/5] bg-[#EDE7DD] border border-[#E7E1D8] animate-skeleton-pulse"
          />
        ))}
      </div>
    </div>
  );
}
