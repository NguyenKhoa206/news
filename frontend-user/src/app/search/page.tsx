import React from "react";
import { fetchServerJson } from "@/lib/api";
import type { ArticleCard, Category, Paginated, SubpageSidebarPayload } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { BreadcrumbBar } from "@/components/BreadcrumbBar";
import { ArticleGridCard } from "@/components/ArticleGridCard";
import { PaginationBar } from "@/components/PaginationBar";
import { SubpageSidebar } from "@/components/SubpageSidebar";
import { SiteFooter } from "@/components/SiteFooter";

export const dynamic = "force-dynamic";

interface SearchResponse {
  query: string;
  articles: Paginated<ArticleCard>;
  sidebar: SubpageSidebarPayload;
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ query?: string; q?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const query = (sp.query ?? sp.q ?? "").trim();
  const page = Math.max(Number(sp.page || 1) || 1, 1);

  const [menuRes, searchData] = await Promise.all([
    fetchServerJson<{ categories: Category[] }>("/categories", {
      revalidate: 60,
      tags: ["portal", "categories"],
    }),
    fetchServerJson<SearchResponse>(`/search?query=${encodeURIComponent(query)}&page=${page}`, {
      revalidate: false,
    }),
  ]);

  const menuCategories = menuRes?.categories ?? [];
  const results = searchData?.articles.data ?? [];

  return (
    <>
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={[{ label: "Trang chủ", href: "/" }, { label: "Tìm kiếm" }]} />

      <main className="newsup-container pb-[40px]">
        {query !== "" && results.length === 0 && (
          <div className="mb-[20px]">
            <h2 className="text-[18px] font-normal uppercase text-[#0c0c0c] mb-[14px]">
              KHÔNG TÌM THẤY BẤT KỲ KẾT QUẢ NÀO VỚI TỪ KHÓA TRÊN.
            </h2>
            <p className="text-[16px] text-[#0c0c0c] mb-[12px]">
              Nhập từ khóa để tìm kiếm bài viết
            </p>
          </div>
        )}

        <form action="/search" method="GET" className="flex flex-wrap items-center mb-[30px]">
          <input
            type="text"
            name="query"
            defaultValue={query}
            placeholder="Tìm kiếm ..."
            className="w-full sm:w-[300px] h-[40px] px-[15px] text-[14px] border border-[#eaebf3] bg-[#ffffff] text-[#0c0c0c] outline-none placeholder:text-[#cdcfdd]"
          />
          <button type="submit" className="btn-newsup-primary sm:-ml-[1px]">
            Tìm kiếm
          </button>
        </form>

        {results.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-[30px]">
            <div className="lg:col-span-8">
              <p className="text-[14px] text-[#2f3e42] mb-[20px]">
                Tìm thấy <strong>{searchData?.articles.total ?? 0}</strong> bài viết phù hợp với từ khóa{" "}
                <strong>&ldquo;{query}&rdquo;</strong>
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-[30px]">
                {results.map((art) => (
                  <ArticleGridCard key={art.id} article={art} />
                ))}
              </div>

              {searchData && (
                <PaginationBar
                  currentPage={searchData.articles.current_page}
                  lastPage={searchData.articles.last_page}
                  makeHref={(p) => `/search?query=${encodeURIComponent(query)}&page=${p}`}
                />
              )}
            </div>

            {searchData?.sidebar && (
              <div className="lg:col-span-4">
                <SubpageSidebar sidebar={searchData.sidebar} />
              </div>
            )}
          </div>
        )}
      </main>

      <SiteFooter menuCategories={menuCategories} />
    </>
  );
}
