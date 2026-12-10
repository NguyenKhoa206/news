import React from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
import type { ArticleCard } from "@/lib/types";
import { SafeImg } from "./SafeImg";

export function ArticleGridCard({ article }: { article: ArticleCard }) {
  return (
    <article className="blog-full rounded-2xl overflow-hidden bg-white border border-[#e2e8f0] hover:shadow-lg hover:-translate-y-0.5 flex flex-col">
      <div className="blog-image h-[215px]">
        <Link href={`/${article.slug}`} title={article.title} className="block w-full h-full">
          {article.thumbnail_url ? (
            <SafeImg
              src={article.thumbnail_url}
              alt={article.title}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover block"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center text-slate-400 font-bold tracking-widest text-xs uppercase">
              NewsUp
            </div>
          )}
        </Link>
        {article.category && (
          <Link href={`/${article.category.slug}`} className="category">
            {article.category.name}
          </Link>
        )}
      </div>

      <div className="p-[20px] flex-1 flex flex-col">
        <h3 className="text2line">
          <Link href={`/${article.slug}`}>{article.title}</Link>
        </h3>
        <span className="time">{formatNewsDate(article.published_at)}</span>
        {article.summary && <p className="summary-item-blog text3line mt-auto">{article.summary}</p>}
      </div>
    </article>
  );
}
