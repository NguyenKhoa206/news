import React from "react";
import Link from "next/link";
import type { ArticleCard, Category, Paginated, SubpageSidebarPayload } from "@/lib/types";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { BreadcrumbBar } from "./BreadcrumbBar";
import { ArticleGridCard } from "./ArticleGridCard";
import { PaginationBar } from "./PaginationBar";
import { SubpageSidebar } from "./SubpageSidebar";

interface CategoryPageViewProps {
  menuCategories: Category[];
  category: Category;
  childrenCategories: Category[];
  articles: Paginated<ArticleCard>;
  sidebar: SubpageSidebarPayload;
}

export function CategoryPageView({
  menuCategories,
  category,
  childrenCategories,
  articles,
  sidebar,
}: CategoryPageViewProps) {
  const crumbs = [{ label: "Trang chủ", href: "/" }];
  if (category.parent) {
    crumbs.push({ label: category.parent.name, href: `/${category.parent.slug}` });
  }
  crumbs.push({ label: category.name, href: `/${category.slug}` });

  return (
    <>
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={crumbs} />

      <main className="newsup-container pb-[20px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[28px]">
          <div className="lg:col-span-8 min-w-0">
            <div className="bg-white rounded-2xl border border-[#e2e8f0] p-[22px] mb-[24px]">
              <h1 className="m-0 text-[#0f172a] text-[24px] font-bold leading-[32px] tracking-[-0.02em] flex items-center gap-3">
                <span className="w-1.5 h-6 rounded-full bg-[#32c997] inline-block" />
                <span>{category.name}</span>
              </h1>
              {childrenCategories.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-3.5 pt-3 border-t border-[#f1f5f9]">
                  {childrenCategories.map((c) => (
                    <Link
                      key={c.id}
                      href={`/${c.slug}`}
                      className="px-3 py-1 rounded-full bg-[#f1f5f9] text-[#475569] hover:bg-[#ecfdf6] hover:text-[#169c70] text-[12.5px] font-semibold transition-colors"
                    >
                      {c.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {articles.data.length === 0 ? (
              <div className="bg-white rounded-2xl border border-[#e2e8f0] p-[36px] text-center text-[#64748b]">
                Chưa có bài viết nào trong chuyên mục này.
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
              makeHref={(p) => (p === 1 ? `/${category.slug}` : `/chuyen-muc/${category.slug}?page=${p}`)}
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
