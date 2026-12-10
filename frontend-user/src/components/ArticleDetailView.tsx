import React from "react";
import Link from "next/link";
import { enhanceArticleHtml, formatNewsDate } from "@/lib/api";
import type {
  ArticleCard,
  ArticleDetail,
  Banner,
  Category,
  CommentNode,
  SubpageSidebarPayload,
  Tag,
} from "@/lib/types";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { BreadcrumbBar } from "./BreadcrumbBar";
import { SubpageSidebar } from "./SubpageSidebar";
import { CommentSection } from "./CommentSection";
import { ReadingProgressBar } from "./ReadingProgressBar";
import { ArticleViewCount } from "./ArticleViewCount";
import { SafeImg } from "./SafeImg";

interface ArticleDetailViewProps {
  menuCategories: Category[];
  article: ArticleDetail;
  tags: Tag[];
  comments: CommentNode[];
  relatedArticles: ArticleCard[];
  articleBottomBanners: Banner[];
  sidebar: SubpageSidebarPayload;
}

export function ArticleDetailView({
  menuCategories,
  article,
  tags,
  comments,
  relatedArticles,
  articleBottomBanners,
  sidebar,
}: ArticleDetailViewProps) {
  const crumbs: Array<{ label: string; href?: string }> = [{ label: "Trang chủ", href: "/" }];
  if (article.category?.parent) {
    crumbs.push({
      label: article.category.parent.name,
      href: `/${article.category.parent.slug}`,
    });
  }
  if (article.category) {
    crumbs.push({ label: article.category.name, href: `/${article.category.slug}` });
  }
  crumbs.push({ label: article.title });

  return (
    <>
      <ReadingProgressBar />
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={crumbs} />

      <main className="newsup-container pb-[20px]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[28px]">
          <div className="lg:col-span-8 min-w-0">
            <article className="bg-white rounded-2xl border border-[#e2e8f0] p-[22px] sm:p-[36px] shadow-xs overflow-hidden">
              {article.category && (
                <Link
                  href={`/${article.category.slug}`}
                  className="inline-block mb-3.5 px-3 py-1 rounded-full bg-[#ecfdf6] text-[#169c70] hover:bg-[#32c997] hover:text-white text-[12px] font-bold uppercase tracking-wide transition-colors"
                >
                  {article.category.name}
                </Link>
              )}

              <h1 className="m-0 text-[26px] sm:text-[34px] font-extrabold text-[#0f172a] leading-[1.3] tracking-[-0.02em]">
                {article.title}
              </h1>

              {article.summary && (
                <p className="mt-4 mb-0 text-[16.5px] sm:text-[18px] leading-[1.65] font-medium text-[#334155]">
                  {article.summary}
                </p>
              )}

              {/* Meta bar */}
              <div className="mt-6 mb-7 py-4 border-y border-[#e2e8f0] flex flex-wrap items-center justify-between gap-3 text-[13px] text-[#64748b]">
                <div className="flex flex-wrap items-center gap-4">
                  {article.author && (
                    <div className="inline-flex items-center gap-2 text-[#0f172a] font-semibold">
                      <span className="w-7 h-7 rounded-full bg-[#32c997] text-white text-[12px] font-bold inline-flex items-center justify-center">
                        {article.author.full_name.charAt(0).toUpperCase()}
                      </span>
                      <span>{article.author.full_name}</span>
                    </div>
                  )}

                  {article.published_at && (
                    <span>{formatNewsDate(article.published_at)}</span>
                  )}
                </div>

                <div className="inline-flex items-center gap-4">
                  <ArticleViewCount articleId={article.id} slug={article.slug} initialViews={article.view_count} />
                  <span className="inline-flex items-center gap-1.5 text-[#334155] font-semibold">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" className="text-[#32c997]">
                      <path d="M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z" />
                    </svg>
                    <span>{article.comment_count}</span>
                  </span>
                </div>
              </div>

              {/* Embedded video when article has video_url */}
              {article.video_url && (
                <div className="mb-[26px] rounded-xl overflow-hidden bg-[#000000]">
                  <iframe
                    src={article.video_url}
                    title={article.title}
                    className="w-full h-[380px] border-0 block"
                    allowFullScreen
                  />
                </div>
              )}

              {/* Featured image fallback for CMS articles without inline <img> */}
              {article.thumbnail_url && !article.video_url && !article.content.includes("<img") && (
                <div className="mb-[26px]">
                  <SafeImg
                    src={article.thumbnail_url}
                    alt={article.title}
                    fetchPriority="high"
                    decoding="async"
                    className="max-w-full w-full max-h-[460px] object-cover rounded-xl mx-auto block"
                  />
                </div>
              )}

              {/* Article Rich Content */}
              <div
                className="article-rte max-w-[74ch] w-full min-w-0 overflow-x-hidden"
                dangerouslySetInnerHTML={{ __html: enhanceArticleHtml(article.content) }}
              />

              {/* Tag & Social Share */}
              <div className="mt-8 pt-5 border-t border-[#e2e8f0] flex flex-wrap items-center justify-between gap-4">
                <div className="text-[#64748b] text-[13.5px] flex flex-wrap items-center gap-2.5">
                  <span className="font-semibold text-[#334155]">Chia sẻ:</span>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent("/" + article.slug)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1 rounded-full border border-[#e2e8f0] text-[#334155] hover:border-[#32c997] hover:text-[#169c70] text-[12.5px] font-semibold"
                  >
                    Facebook
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1 rounded-full border border-[#e2e8f0] text-[#334155] hover:border-[#32c997] hover:text-[#169c70] text-[12.5px] font-semibold"
                  >
                    X / Twitter
                  </a>
                </div>

                {tags.length > 0 && (
                  <div className="flex flex-wrap items-center text-[13px]">
                    <span className="mr-2 font-semibold text-[#334155]">Thẻ:</span>
                    {tags.map((t) => (
                      <Link key={t.id} href={`/tag/${t.slug}`} className="tag-article-chip">
                        #{t.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </article>

            {articleBottomBanners.length > 0 && (
              <div className="my-[24px] rounded-2xl overflow-hidden border border-[#e2e8f0]">
                {articleBottomBanners.map((b) => (
                  <a key={b.id} href={b.target_url || "#"} className="block">
                    <SafeImg
                      src={b.image_url}
                      alt={b.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full max-h-[160px] object-cover block"
                    />
                  </a>
                ))}
              </div>
            )}

            <CommentSection articleSlug={article.slug} initialComments={comments} />

            {relatedArticles.length > 0 && (
              <div className="mt-[24px] bg-white rounded-2xl border border-[#e2e8f0] p-[22px] sm:p-[28px]">
                <h3 className="title-module-main">Bài viết liên quan</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-[18px]">
                  {relatedArticles.map((rel) => (
                    <Link
                      key={rel.id}
                      href={`/${rel.slug}`}
                      className="group flex items-start gap-3.5 p-2.5 rounded-xl border border-[#f1f5f9] hover:border-[#32c997] hover:bg-[#f8fafc] transition-colors"
                    >
                      {rel.thumbnail_url ? (
                        <SafeImg
                          src={rel.thumbnail_url}
                          alt={rel.title}
                          loading="lazy"
                          decoding="async"
                          className="w-[84px] h-[64px] rounded-lg object-cover shrink-0 bg-slate-200"
                        />
                      ) : (
                        <div className="w-[84px] h-[64px] rounded-lg bg-slate-200 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[#0f172a] group-hover:text-[#169c70] font-semibold text-[14px] leading-[20px] text2line">
                          {rel.title}
                        </div>
                        <span className="block text-[#64748b] text-[12px] mt-1">
                          {formatNewsDate(rel.published_at)}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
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
