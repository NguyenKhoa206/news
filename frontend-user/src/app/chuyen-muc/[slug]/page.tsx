import React from "react";
import { notFound } from "next/navigation";
import { fetchServerJson } from "@/lib/api";
import type { ArticleCard, Category, Paginated, SubpageSidebarPayload } from "@/lib/types";
import { CategoryPageView } from "@/components/CategoryPageView";

export const revalidate = 60;

interface CategoryResponse {
  category: Category;
  children: Category[];
  articles: Paginated<ArticleCard>;
  sidebar: SubpageSidebarPayload;
}

export default async function CategoryAliasPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = Math.max(Number(sp.page || 1) || 1, 1);

  const [menuRes, catData] = await Promise.all([
    fetchServerJson<{ categories: Category[] }>("/categories", {
      revalidate: 60,
      tags: ["portal", "categories"],
    }),
    fetchServerJson<CategoryResponse>(`/categories/${encodeURIComponent(slug)}?page=${page}`, {
      revalidate: 60,
      tags: ["portal", `category:${slug}`],
    }),
  ]);

  if (!catData) {
    notFound();
  }

  return (
    <CategoryPageView
      menuCategories={menuRes?.categories ?? []}
      category={catData.category}
      childrenCategories={catData.children}
      articles={catData.articles}
      sidebar={catData.sidebar}
    />
  );
}
