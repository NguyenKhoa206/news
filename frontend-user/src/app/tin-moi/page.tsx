import React from "react";
import { fetchServerJson } from "@/lib/api";
import type { ArticleCard, Category, Paginated, SubpageSidebarPayload } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { BreadcrumbBar } from "@/components/BreadcrumbBar";
import { ArticleGridCard } from "@/components/ArticleGridCard";
import { PaginationBar } from "@/components/PaginationBar";
import { SubpageSidebar } from "@/components/SubpageSidebar";

export const revalidate = 60;

interface LatestResponse {
  articles: Paginated<ArticleCard>;
  sidebar: SubpageSidebarPayload;
}

export default async function LatestArticlesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const sp = await searchParams;
  const page = Math.max(Number(sp.page || 1) || 1, 1);

  const [menuRes, latestRes] = await Promise.all([
    fetchServerJson<{ categories: Category[] }>("/categories", {
      revalidate: 60,
      tags: ["portal", "categories"],
    }),
    fetchServerJson<LatestResponse>(`/latest?page=${page}&per_page=12`, {
      revalidate: 60,
      tags: ["portal", "latest"],
    }),
  ]);

  const menuCategories = menuRes?.categories ?? [];
  const articles = latestRes?.articles ?? {
    data: [],
    current_page: 1,
    last_page: 1,
    per_page: 12,
    total: 0,
  };
  const sidebar: SubpageSidebarPayload = latestRes?.sidebar ?? {
    featuredArticles: [],
    latestArticles: [],
    sidebarBanners: [],
    latestVideoArticle: null,
  };

  return (
    <>
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={[{ label: "Trang chủ", href: "/" }, { label: "Tin mới nhất" }]} />

      <main className="newsup-container pb-[20px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[28px]">
          <div className="lg:col-span-8">
            <div className="bg-white rounded-2xl border border-[#e2e8f0] p-[22px] mb-[24px]">
              <h1 className="m-0 text-[#0f172a] text-[24px] font-bold leading-[32px] tracking-[-0.02em] flex items-center gap-3">
                <span className="w-1.5 h-6 rounded-full bg-[#32c997] inline-block" />
                <span>Tin mới nhất</span>
              </h1>
              <p className="mt-1.5 mb-0 text-[13.5px] text-[#64748b]">
                Tổng hợp các bài viết mới xuất bản và đồng bộ tự động gần nhất trên NewsUp.
              </p>
            </div>

            {articles.data.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e2e8f0] p-[36px] text-center text-[#64748b]">
                Chưa có bài viết mới nào.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-[24px]">
                {articles.data.map((art) => (
                  <ArticleGridCard key={art.id} article={art} />
                ))}
              </div>
            )}

            <PaginationBar
              currentPage={articles.current_page}
              lastPage={articles.last_page}
              makeHref={(p) => (p === 1 ? "/tin-moi" : `/tin-moi?page=${p}`)}
            />
          </div>

          <div className="lg:col-span-4">
            <SubpageSidebar sidebar={sidebar} />
          </div>
        </div>
      </main>

      <SiteFooter menuCategories={menuCategories} />
    </>
  );
}
