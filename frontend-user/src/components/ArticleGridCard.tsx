import React from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
import type { ArticleCard } from "@/lib/types";

export function ArticleGridCard({ article }: { article: ArticleCard }) {
  return (
    <article className="blog-full mb-[30px]">
      <div className="blog-image h-[230px]">
        <Link href={`/${article.slug}`} title={article.title} className="block w-full h-full">
          {article.thumbnail_url ? (
            <img src={article.thumbnail_url} alt={article.title} className="w-full h-full object-cover block" />
          ) : (
            <div className="w-full h-full bg-[#c4c4c4]" />
          )}
        </Link>
        {article.category && (
          <Link href={`/${article.category.slug}`} className="category">
            {article.category.name}
          </Link>
        )}
      </div>

      <div className="border border-[#e8ecf0] px-[20px] pt-[16px] pb-[23px] bg-[#ffffff]">
        <h3>
          <Link href={`/${article.slug}`}>{article.title}</Link>
        </h3>
        <span className="time">{formatNewsDate(article.published_at)}</span>
        {article.summary && <p className="summary-item-blog text3line">{article.summary}</p>}
      </div>
    </article>
  );
}
