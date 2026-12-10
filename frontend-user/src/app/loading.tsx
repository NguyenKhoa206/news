export default function Loading() {
  return (
    <div className="newsup-container py-[28px] newsup-loading-delayed" aria-busy="true" aria-label="Đang tải nội dung">
      <div className="h-[14px] w-[220px] rounded newsup-skeleton-shimmer mb-[22px]" />
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[28px]">
        <div className="lg:col-span-8 space-y-[18px]">
          <div className="bg-white rounded-2xl border border-[#e2e8f0] p-[24px] space-y-[14px]">
            <div className="h-[22px] w-[110px] rounded-full newsup-skeleton-shimmer" />
            <div className="h-[34px] w-[85%] rounded newsup-skeleton-shimmer" />
            <div className="h-[20px] w-[65%] rounded newsup-skeleton-shimmer" />
            <div className="h-[260px] w-full rounded-xl newsup-skeleton-shimmer mt-[16px]" />
            <div className="h-[16px] w-full rounded newsup-skeleton-shimmer" />
            <div className="h-[16px] w-[92%] rounded newsup-skeleton-shimmer" />
            <div className="h-[16px] w-[78%] rounded newsup-skeleton-shimmer" />
          </div>
        </div>
        <div className="lg:col-span-4 space-y-[16px]">
          <div className="bg-white rounded-2xl border border-[#e2e8f0] p-[20px] space-y-[12px]">
            <div className="h-[20px] w-[140px] rounded newsup-skeleton-shimmer" />
            <div className="h-[72px] w-full rounded-lg newsup-skeleton-shimmer" />
            <div className="h-[72px] w-full rounded-lg newsup-skeleton-shimmer" />
            <div className="h-[72px] w-full rounded-lg newsup-skeleton-shimmer" />
          </div>
        </div>
      </div>
    </div>
  );
}
