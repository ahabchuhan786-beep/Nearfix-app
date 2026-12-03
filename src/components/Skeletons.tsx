import React from 'react';

const pulse = 'animate-pulse motion-reduce:animate-none';
const block = 'bg-stone-200/80 dark:bg-[#1f2829] rounded-lg';

export const CategoryStripSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div className="flex items-stretch gap-2 overflow-x-auto pb-1" aria-hidden="true">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className={`min-w-[78px] flex-1 flex flex-col items-center gap-1.5 ${pulse}`}
      >
        <div className="w-12 h-12 rounded-2xl bg-stone-200/80 dark:bg-[#1f2829]" />
        <div className={`h-3 w-12 ${block}`} />
        <div className={`h-2.5 w-14 ${block}`} />
      </div>
    ))}
  </div>
);

export const ShopGridSkeleton: React.FC<{ count?: number; columnsClass?: string }> = ({
  count = 4,
  columnsClass = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3',
}) => (
  <div className={`grid ${columnsClass}`} aria-label="Loading shops">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className={`bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 space-y-2.5 ${pulse}`}
      >
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-stone-200/80 dark:bg-[#1f2829] shrink-0" />
          <div className="flex-1 space-y-1.5 min-w-0">
            <div className={`h-3.5 w-3/4 ${block}`} />
            <div className={`h-3 w-1/2 ${block}`} />
          </div>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-[#1f2829]">
          <div className={`h-3 w-16 ${block}`} />
          <div className={`h-3 w-14 ${block}`} />
        </div>
      </div>
    ))}
  </div>
);

export const ProductGridSkeleton: React.FC<{ count?: number; columnsClass?: string }> = ({
  count = 6,
  columnsClass = 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3',
}) => (
  <div className={`grid ${columnsClass}`} aria-label="Loading products">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className={`bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl overflow-hidden flex flex-col ${pulse}`}
      >
        <div className="aspect-[4/3] bg-stone-200/80 dark:bg-[#1f2829]" />
        <div className="p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className={`h-3 w-24 ${block}`} />
            <div className={`h-3 w-12 ${block}`} />
          </div>
          <div className={`h-4 w-4/5 ${block}`} />
          <div className={`h-3 w-1/2 ${block}`} />
          <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-[#1f2829]">
            <div className={`h-4 w-20 ${block}`} />
            <div className="w-8 h-8 rounded-full bg-stone-200/80 dark:bg-[#1f2829]" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const OrderHistorySkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3" aria-label="Loading order history">
    <div className="lg:col-span-5 space-y-2">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className={`bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3 space-y-2.5 ${pulse}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2.5 flex-1">
              <div className="w-9 h-9 rounded-xl bg-stone-200/80 dark:bg-[#1f2829] shrink-0" />
              <div className="space-y-1.5 flex-1">
                <div className={`h-3 w-24 ${block}`} />
                <div className={`h-3.5 w-36 ${block}`} />
              </div>
            </div>
            <div className={`h-3 w-20 ${block}`} />
          </div>
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-stone-200/80 dark:bg-[#1f2829] shrink-0" />
            <div className="space-y-1.5 flex-1">
              <div className={`h-3 w-3/4 ${block}`} />
              <div className={`h-2.5 w-1/2 ${block}`} />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-stone-100 dark:border-[#1f2829]">
            <div className={`h-3.5 w-24 ${block}`} />
            <div className={`h-7 w-20 rounded-lg ${block}`} />
          </div>
        </div>
      ))}
    </div>

    <div
      className={`lg:col-span-7 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5 space-y-3 ${pulse}`}
    >
      <div className="flex items-start justify-between">
        <div className="space-y-1.5">
          <div className={`h-3 w-32 ${block}`} />
          <div className={`h-5 w-44 ${block}`} />
          <div className={`h-3 w-36 ${block}`} />
        </div>
        <div className={`h-9 w-16 ${block}`} />
      </div>
      <div className="h-44 rounded-xl bg-stone-200/80 dark:bg-[#1f2829]" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className={`h-6 ${block}`} />
        ))}
      </div>
      <div className="space-y-2 pt-2 border-t border-stone-100 dark:border-[#1f2829]">
        <div className={`h-10 w-full ${block}`} />
        <div className={`h-10 w-full ${block}`} />
      </div>
    </div>
  </div>
);

export const CustomRequestListSkeleton: React.FC<{ count?: number }> = ({ count = 2 }) => (
  <div className="space-y-3" aria-label="Loading custom requests">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className={`bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5 space-y-3 ${pulse}`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5 flex-1">
            <div className={`h-3 w-48 ${block}`} />
            <div className={`h-4 w-64 ${block}`} />
            <div className={`h-3 w-3/4 ${block}`} />
          </div>
          <div className="flex gap-1.5">
            <div className={`h-8 w-8 rounded-xl ${block}`} />
            <div className={`h-8 w-20 rounded-xl ${block}`} />
          </div>
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className={`h-5 ${block}`} />
          ))}
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <div className={`h-24 rounded-xl ${block}`} />
          <div className={`h-24 rounded-xl ${block}`} />
        </div>
      </div>
    ))}
  </div>
);

export const WorkspaceSkeleton: React.FC = () => (
  <div className={`space-y-3 ${pulse}`} aria-label="Loading portal workspace">
    <div className="h-11 rounded-2xl bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738]" />
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
      {Array.from({ length: 3 }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5 space-y-2"
        >
          <div className={`h-3 w-24 ${block}`} />
          <div className={`h-6 w-32 ${block}`} />
        </div>
      ))}
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
      <div className="lg:col-span-5 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5 space-y-2.5">
        <div className={`h-4 w-32 ${block}`} />
        <div className={`h-14 w-full ${block}`} />
        <div className={`h-14 w-full ${block}`} />
        <div className={`h-14 w-full ${block}`} />
      </div>
      <div className="lg:col-span-7 bg-white dark:bg-[#191f20] border border-stone-200 dark:border-[#2a3738] rounded-2xl p-3.5 space-y-2.5">
        <div className={`h-4 w-44 ${block}`} />
        <div className={`h-40 w-full rounded-xl ${block}`} />
        <div className={`h-12 w-full ${block}`} />
      </div>
    </div>
  </div>
);
