import React from "react";
import { notFound } from "next/navigation";
import { fetchServerJson } from "@/lib/api";
import type {
  ArticleCard,
  ArticleDetail,
  Banner,
  Category,
  CommentNode,
  SubpageSidebarPayload,
  Tag,
} from "@/lib/types";
import { ArticleDetailView } from "@/components/ArticleDetailView";

export const dynamic = "force-dynamic";

interface ArticleResponse {
  article: ArticleDetail;
  tags: Tag[];
  comments: CommentNode[];
  relatedArticles: ArticleCard[];
  articleBottomBanners: Banner[];
  sidebar: SubpageSidebarPayload;
}

export default async function ArticleAliasPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const [menuRes, artData] = await Promise.all([
    fetchServerJson<{ categories: Category[] }>("/categories"),
    fetchServerJson<ArticleResponse>(`/articles/${encodeURIComponent(slug)}`),
  ]);

  if (!artData) {
    notFound();
  }

  return (
    <ArticleDetailView
      menuCategories={menuRes?.categories ?? []}
      article={artData.article}
      tags={artData.tags}
      comments={artData.comments}
      relatedArticles={artData.relatedArticles}
      articleBottomBanners={artData.articleBottomBanners}
      sidebar={artData.sidebar}
    />
  );
}
