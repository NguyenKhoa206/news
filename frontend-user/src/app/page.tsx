import React from "react";
import { fetchServerJson } from "@/lib/api";
import type { HomePayload } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { HeroSection } from "@/components/HeroSection";
import { HomeSections } from "@/components/HomeSections";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await fetchServerJson<HomePayload>("/home");

  if (!data) {
    return (
      <main className="newsup-container py-16 text-center">
        <h1 className="text-[24px] font-bold text-[#2f3e42]">Không thể kết nối máy chủ API</h1>
        <p className="text-[#898989] mt-2">
          Vui lòng kiểm tra dịch vụ Laravel API (:8000) và XAMPP MySQL (:3306).
        </p>
      </main>
    );
  }

  return (
    <>
      <SiteHeader menuCategories={data.menuCategories} />
      <main>
        {data.banners.header_top.length > 0 && (
          <div className="newsup-container mb-[20px]">
            {data.banners.header_top.map((b) => (
              <a key={b.id} href={b.target_url || "#"} className="block">
                <img src={b.image_url} alt={b.title} className="w-full max-h-[120px] object-cover block" />
              </a>
            ))}
          </div>
        )}

        <HeroSection heroArticles={data.heroArticles} />

        <HomeSections
          homeSections={data.homeSections}
          hotArticles={data.hotArticles}
          mostViewedArticles={data.mostViewedArticles}
          latestArticles={data.latestArticles}
          homeMiddleBanner={data.banners.home_middle[0]}
          sidebarBanners={data.banners.sidebar_top}
        />
      </main>
      <SiteFooter menuCategories={data.menuCategories} />
    </>
  );
}
