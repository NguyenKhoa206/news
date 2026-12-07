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

      <main className="newsup-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[30px]">
          <div className="lg:col-span-8">
            <div className="border-b-[2px] border-[#ebebea] mb-[30px] pb-[10px] flex flex-wrap items-baseline justify-between gap-2">
              <h1 className="m-0 text-[#2f3e42] text-[24px] font-bold leading-[30px]">
                {category.name}
              </h1>
              {childrenCategories.length > 0 && (
                <div className="flex flex-wrap gap-3 text-[13px]">
                  {childrenCategories.map((c) => (
                    <Link key={c.id} href={`/${c.slug}`} className="text-[#898989] hover:text-[#32c997]">
                      {c.name}
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {articles.data.length === 0 ? (
              <div className="border border-[#e8ecf0] p-[30px] text-center text-[#898989]">
                Chưa có bài viết nào trong chuyên mục này.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-[30px]">
                {articles.data.map((art) => (
                  <ArticleGridCard key={art.id} article={art} />
                ))}
              </div>
            )}

            <PaginationBar
              currentPage={articles.current_page}
              lastPage={articles.last_page}
              makeHref={(p) => `/${category.slug}?page=${p}`}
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
