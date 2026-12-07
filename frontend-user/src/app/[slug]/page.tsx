import React from "react";
import { notFound } from "next/navigation";
import { fetchServerJson } from "@/lib/api";
import type {
  ArticleCard,
  ArticleDetail,
  Banner,
  Category,
  CommentNode,
  Paginated,
  SubpageSidebarPayload,
  Tag,
} from "@/lib/types";
import { CategoryPageView } from "@/components/CategoryPageView";
import { ArticleDetailView } from "@/components/ArticleDetailView";

export const dynamic = "force-dynamic";

interface CategoryResponse {
  category: Category;
  children: Category[];
  articles: Paginated<ArticleCard>;
  sidebar: SubpageSidebarPayload;
}

interface ArticleResponse {
  article: ArticleDetail;
  tags: Tag[];
  comments: CommentNode[];
  relatedArticles: ArticleCard[];
  articleBottomBanners: Banner[];
  sidebar: SubpageSidebarPayload;
}

export default async function SlugResolverPage({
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
    fetchServerJson<{ categories: Category[] }>("/categories"),
    fetchServerJson<CategoryResponse>(`/categories/${encodeURIComponent(slug)}?page=${page}`),
  ]);

  const menuCategories = menuRes?.categories ?? [];

  if (catData) {
    return (
      <CategoryPageView
        menuCategories={menuCategories}
        category={catData.category}
        childrenCategories={catData.children}
        articles={catData.articles}
        sidebar={catData.sidebar}
      />
    );
  }

  const artData = await fetchServerJson<ArticleResponse>(`/articles/${encodeURIComponent(slug)}`);
  if (artData) {
    return (
      <ArticleDetailView
        menuCategories={menuCategories}
        article={artData.article}
        tags={artData.tags}
        comments={artData.comments}
        relatedArticles={artData.relatedArticles}
        articleBottomBanners={artData.articleBottomBanners}
        sidebar={artData.sidebar}
      />
    );
  }

  notFound();
}
