import React from "react";
import { notFound } from "next/navigation";
import { fetchServerJson } from "@/lib/api";
import type { ArticleCard, Category, Paginated, SubpageSidebarPayload, Tag } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { BreadcrumbBar } from "@/components/BreadcrumbBar";
import { ArticleGridCard } from "@/components/ArticleGridCard";
import { PaginationBar } from "@/components/PaginationBar";
import { SubpageSidebar } from "@/components/SubpageSidebar";
import { SiteFooter } from "@/components/SiteFooter";

export const revalidate = 60;

interface TagResponse {
  tag: Tag;
  articles: Paginated<ArticleCard>;
  sidebar: SubpageSidebarPayload;
}

export default async function TagPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = Math.max(Number(sp.page || 1) || 1, 1);

  const [menuRes, tagData] = await Promise.all([
    fetchServerJson<{ categories: Category[] }>("/categories", {
      revalidate: 60,
      tags: ["portal", "categories"],
    }),
    fetchServerJson<TagResponse>(`/tags/${encodeURIComponent(slug)}?page=${page}`, {
      revalidate: 60,
      tags: ["portal", `tag:${slug}`],
    }),
  ]);

  if (!tagData) {
    notFound();
  }

  const menuCategories = menuRes?.categories ?? [];

  return (
    <>
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar
        items={[
          { label: "Trang chủ", href: "/" },
          { label: `Thẻ: ${tagData.tag.name}` },
        ]}
      />

      <main className="newsup-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[30px]">
          <div className="lg:col-span-8">
            <div className="border-b-[2px] border-[#ebebea] mb-[30px] pb-[10px]">
              <h1 className="m-0 text-[#2f3e42] text-[24px] font-bold">
                Thẻ: {tagData.tag.name}
              </h1>
            </div>

            {tagData.articles.data.length === 0 ? (
              <div className="border border-[#e8ecf0] p-[30px] text-center text-[#898989]">
                Chưa có bài viết nào gắn thẻ này.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-[30px]">
                {tagData.articles.data.map((art) => (
                  <ArticleGridCard key={art.id} article={art} />
                ))}
              </div>
            )}

            <PaginationBar
              currentPage={tagData.articles.current_page}
              lastPage={tagData.articles.last_page}
              makeHref={(p) => `/tag/${tagData.tag.slug}?page=${p}`}
            />
          </div>

          <div className="lg:col-span-4">
            <SubpageSidebar sidebar={tagData.sidebar} />
          </div>
        </div>
      </main>

      <SiteFooter menuCategories={menuCategories} />
    </>
  );
}
