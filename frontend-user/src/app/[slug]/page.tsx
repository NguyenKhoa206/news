import React from "react";
import { notFound } from "next/navigation";
import { fetchServerJson, getPrewarmSlugs } from "@/lib/api";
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

export const revalidate = 60;

export async function generateStaticParams() {
  return getPrewarmSlugs({ includeCategories: true, limit: 25 });
}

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
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [menuRes, catData, artData] = await Promise.all([
    fetchServerJson<{ categories: Category[] }>("/categories", {
      revalidate: 60,
      tags: ["portal", "categories"],
    }),
    fetchServerJson<CategoryResponse>(`/categories/${encodeURIComponent(slug)}?page=1`, {
      revalidate: 60,
      tags: ["portal", `slug:${slug}`],
    }),
    fetchServerJson<ArticleResponse>(`/articles/${encodeURIComponent(slug)}?skip_view=1`, {
      revalidate: 60,
      tags: ["portal", `slug:${slug}`, `article:${slug}`],
    }),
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
