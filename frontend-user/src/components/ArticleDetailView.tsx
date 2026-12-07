import React from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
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
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={crumbs} />

      <main className="newsup-container">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[30px]">
          <div className="lg:col-span-8">
            <article>
              <h1 className="m-0 pb-[30px] border-b-[2px] border-[#ebebea] text-[24px] font-bold text-[#0c0c0c] leading-[30px]">
                {article.title}
              </h1>

              {/* Meta bar: comment icon + count, BỞI Author, date & views */}
              <div className="my-[30px] flex flex-wrap items-center gap-[20px] text-[14px]">
                <div className="text-[#bbbdc9] inline-flex items-center gap-[6px]">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M21.99 4c0-1.1-.89-2-1.99-2H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h14l4 4-.01-18z" />
                  </svg>
                  <span className="text-[#333333]">{article.comment_count}</span>
                </div>

                {article.author && (
                  <div className="text-[#2f3e42] uppercase">
                    BỞI{" "}
                    <span className="text-[#32c997] normal-case">{article.author.full_name}</span>
                  </div>
                )}

                {article.published_at && (
                  <div className="text-[#90979f] text-[13px]">
                    {formatNewsDate(article.published_at)} • {article.view_count} lượt xem
                  </div>
                )}
              </div>

              {/* Embedded video when article has video_url */}
              {article.video_url && (
                <div className="mb-[24px] bg-[#000000]">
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
                <div className="mb-[20px]">
                  <img src={article.thumbnail_url} alt={article.title} className="max-w-full w-auto h-auto mx-auto block" />
                </div>
              )}

              {/* Article Rich Content */}
              <div
                className="article-rte"
                dangerouslySetInnerHTML={{ __html: article.content }}
              />

              {/* Tag & Social Share */}
              <div className="py-[20px] border-b border-[#eaebf3] flex flex-wrap items-center justify-between gap-4 leading-[30px]">
                <div className="text-[#7b7b7b] text-[14px] flex flex-wrap items-center gap-3">
                  <span>Chia sẻ:</span>
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent("/" + article.slug)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#b1b1b1] hover:text-[#32c997] text-[15px]"
                  >
                    Facebook
                  </a>
                  <a
                    href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(article.title)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#b1b1b1] hover:text-[#32c997] text-[15px]"
                  >
                    Twitter
                  </a>
                </div>

                {tags.length > 0 && (
                  <div className="flex flex-wrap items-center text-[14px] text-[#333333]">
                    <span className="mr-2 font-semibold">Thẻ:</span>
                    {tags.map((t) => (
                      <Link key={t.id} href={`/tag/${t.slug}`} className="tag-article-chip">
                        {t.name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </article>

            {articleBottomBanners.length > 0 && (
              <div className="my-[24px]">
                {articleBottomBanners.map((b) => (
                  <a key={b.id} href={b.target_url || "#"} className="block">
                    <img
                      src={b.image_url}
                      alt={b.title}
                      className="w-full max-h-[160px] object-cover block"
                    />
                  </a>
                ))}
              </div>
            )}

            <CommentSection articleSlug={article.slug} initialComments={comments} />

            {relatedArticles.length > 0 && (
              <div className="mt-[40px] pt-[24px] border-t border-[#ebebea]">
                <h3 className="text-[18px] font-bold text-[#2f3e42] mb-[16px]">
                  Bài viết liên quan
                </h3>
                <ul className="m-0 p-0 list-none grid grid-cols-1 sm:grid-cols-2 gap-x-[24px] gap-y-[10px]">
                  {relatedArticles.map((rel) => (
                    <li key={rel.id} className="relative pl-[15px]">
                      <span className="absolute left-0 top-[9px] w-[5px] h-[5px] bg-[#32c997]" />
                      <Link
                        href={`/${rel.slug}`}
                        className="text-[#0c0c0c] hover:text-[#32c997] font-semibold text-[14px] leading-[22px]"
                      >
                        {rel.title}
                      </Link>
                    </li>
                  ))}
                </ul>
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
