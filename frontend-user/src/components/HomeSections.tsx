import React from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
import type { ArticleCard, Banner } from "@/lib/types";
import { HotNewsCarousel } from "./HotNewsCarousel";
import { TabSidebarWidget } from "./TabSidebarWidget";
import { AdGridWidget } from "./AdGridWidget";
import { SafeImg } from "./SafeImg";

interface HomeSectionBlock {
  id: number;
  name: string;
  slug: string;
  articles: ArticleCard[];
}

interface HomeSectionsProps {
  homeSections: HomeSectionBlock[];
  hotArticles: ArticleCard[];
  mostViewedArticles: ArticleCard[];
  latestArticles: ArticleCard[];
  homeMiddleBanner?: Banner;
  sidebarBanners: Banner[];
}

function GridFourSection({
  section,
  maxItems = 4,
}: {
  section: HomeSectionBlock;
  maxItems?: number;
}) {
  return (
    <section className="mb-[40px]">
      <div className="newsup-container">
        <div className="title-module-main">
          <Link href={`/${section.slug}`}>{section.name}</Link>
          <Link
            href={`/${section.slug}`}
            className="text-[13px] font-semibold text-[#169c70] hover:text-[#0f172a]"
          >
            Xem tất cả ›
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[24px]">
          {section.articles.slice(0, maxItems).map((art) => (
            <article
              key={art.id}
              className="blog-full rounded-2xl overflow-hidden bg-white border border-[#e2e8f0] hover:shadow-lg hover:-translate-y-0.5 flex flex-col"
            >
              <div className="blog-image h-[200px]">
                <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                  {art.thumbnail_url ? (
                    <SafeImg
                      src={art.thumbnail_url}
                      alt={art.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-200" />
                  )}
                </Link>
                {art.category && (
                  <Link href={`/${art.category.slug}`} className="category">
                    {art.category.name}
                  </Link>
                )}
              </div>
              <div className="p-[18px] flex-1 flex flex-col">
                <h3 className="text2line">
                  <Link href={`/${art.slug}`}>{art.title}</Link>
                </h3>
                <span className="time">{formatNewsDate(art.published_at)}</span>
                {art.summary && <p className="summary-item-blog text3line mt-auto">{art.summary}</p>}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function AsymmetricSection({ section }: { section: HomeSectionBlock }) {
  const lead = section.articles[0];
  const rest = section.articles.slice(1, 5);

  return (
    <section className="mb-[40px]">
      <div className="newsup-container">
        <div className="title-module-main">
          <Link href={`/${section.slug}`}>{section.name}</Link>
          <Link
            href={`/${section.slug}`}
            className="text-[13px] font-semibold text-[#169c70] hover:text-[#0f172a]"
          >
            Xem tất cả ›
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-[24px]">
          {/* Lead Featured Story (6 cols) */}
          {lead && (
            <article className="lg:col-span-6 blog-full rounded-2xl overflow-hidden bg-white border border-[#e2e8f0] hover:shadow-lg flex flex-col">
              <div className="blog-image h-[260px] sm:h-[340px]">
                <Link href={`/${lead.slug}`} title={lead.title} className="block w-full h-full">
                  {lead.thumbnail_url ? (
                    <SafeImg
                      src={lead.thumbnail_url}
                      alt={lead.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-200" />
                  )}
                </Link>
              </div>
              <div className="p-[22px] flex-1 flex flex-col">
                <span className="time mt-0">{formatNewsDate(lead.published_at)}</span>
                <h3 className="text-[20px] leading-[28px]">
                  <Link href={`/${lead.slug}`} className="text-[20px] leading-[28px]">
                    {lead.title}
                  </Link>
                </h3>
                {lead.summary && <p className="summary-item-blog text3line mt-2.5">{lead.summary}</p>}
              </div>
            </article>
          )}

          {/* 4 Compact Horizontal Stories (6 cols) */}
          <div className="lg:col-span-6 flex flex-col gap-[14px]">
            {rest.map((art) => (
              <article
                key={art.id}
                className="blog-full flex items-center gap-[16px] p-[12px] rounded-xl bg-white border border-[#e2e8f0] hover:shadow-md"
              >
                <div className="blog-image w-[112px] sm:w-[138px] shrink-0 rounded-lg h-[88px] sm:h-[100px]">
                  <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                    {art.thumbnail_url ? (
                      <SafeImg
                      src={art.thumbnail_url}
                      alt={art.title}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover block"
                    />
                    ) : (
                      <div className="w-full h-full bg-slate-200" />
                    )}
                  </Link>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text2line">
                    <Link href={`/${art.slug}`} className="text-[15.5px] leading-[22px]">
                      {art.title}
                    </Link>
                  </h3>
                  <span className="time my-1.5">{formatNewsDate(art.published_at)}</span>
                  {art.summary && <p className="summary-item-blog text2line hidden sm:block text-[13px] leading-[19px]">{art.summary}</p>}
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomeSections({
  homeSections,
  hotArticles,
  mostViewedArticles,
  latestArticles,
  homeMiddleBanner,
  sidebarBanners,
}: HomeSectionsProps) {
  const nonEmptySections = homeSections.filter((s) => s.articles.length > 0);
  const firstGrid = nonEmptySections[0];
  const asymOne = nonEmptySections[1];
  const asymTwo = nonEmptySections[2];
  const secondGrid = nonEmptySections[3];
  const listSection = nonEmptySections[4];
  const extraSections = nonEmptySections.slice(5);

  return (
    <>
      {latestArticles.length > 0 && (
        <GridFourSection
          section={{
            id: 0,
            name: "Tin mới nhất",
            slug: "tin-moi",
            articles: latestArticles,
          }}
          maxItems={8}
        />
      )}
      {firstGrid && <GridFourSection section={firstGrid} />}
      {asymOne && <AsymmetricSection section={asymOne} />}
      {asymTwo && <AsymmetricSection section={asymTwo} />}

      {/* Middle Full-Width Banner */}
      {homeMiddleBanner && (
        <section className="mb-[40px]">
          <div className="newsup-container">
            <a
              href={homeMiddleBanner.target_url || "#"}
              title={homeMiddleBanner.title}
              className="block rounded-2xl overflow-hidden border border-[#e2e8f0] shadow-sm"
            >
              <SafeImg
                src={homeMiddleBanner.image_url}
                alt={homeMiddleBanner.title}
                loading="lazy"
                decoding="async"
                className="w-full h-[100px] sm:h-[149px] object-cover block bg-slate-200"
              />
            </a>
          </div>
        </section>
      )}

      {secondGrid && <GridFourSection section={secondGrid} />}

      {/* Bottom List Section (8 cols) + Homepage Sidebar (4 cols) */}
      <section className="mb-[40px]">
        <div className="newsup-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-[28px]">
            <div className="lg:col-span-8 min-w-0">
              {listSection && (
                <div>
                  <div className="title-module-main">
                    <Link href={`/${listSection.slug}`}>{listSection.name}</Link>
                    <Link
                      href={`/${listSection.slug}`}
                      className="text-[13px] font-semibold text-[#169c70] hover:text-[#0f172a]"
                    >
                      Xem tất cả ›
                    </Link>
                  </div>

                  <div className="flex flex-col gap-[20px]">
                    {listSection.articles.map((art) => (
                      <article
                        key={art.id}
                        className="blog-full flex flex-col sm:flex-row rounded-2xl overflow-hidden bg-white border border-[#e2e8f0] hover:shadow-md"
                      >
                        <div className="blog-image w-full sm:w-[44%] shrink-0 h-[220px] sm:h-auto min-h-[220px]">
                          <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                            {art.thumbnail_url ? (
                              <SafeImg
                                src={art.thumbnail_url}
                                alt={art.title}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover block"
                              />
                            ) : (
                              <div className="w-full h-full bg-slate-200" />
                            )}
                          </Link>
                          {art.category && (
                            <Link href={`/${art.category.slug}`} className="category">
                              {art.category.name}
                            </Link>
                          )}
                        </div>

                        <div className="flex-1 p-[20px] sm:p-[22px] flex flex-col">
                          <h3>
                            <Link href={`/${art.slug}`} className="text-[18px] leading-[26px]">
                              {art.title}
                            </Link>
                          </h3>
                          <span className="time">{formatNewsDate(art.published_at)}</span>
                          {art.summary && <p className="summary-item-blog text3line">{art.summary}</p>}
                          <div className="mt-auto pt-2">
                            <Link href={`/${art.slug}`} className="blog-sport-more">
                              <span className="more-text">Đọc tiếp</span>
                              <span className="more-comment">
                                <span>{art.comment_count}</span>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                                  <path d="M21 6h-2v9H6v2c0 .55.45 1 1 1h11l4 4V7c0-.55-.45-1-1-1zm-4 6V3c0-.55-.45-1-1-1H3c-.55 0-1 .45-1 1v14l4-4h10c.55 0 1-.45 1-1z" />
                                </svg>
                              </span>
                            </Link>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>

                  <Link href={`/${listSection.slug}`} className="blog-sport-loadmore mt-[20px]">
                    Xem thêm bài viết {listSection.name}
                  </Link>
                </div>
              )}

              {extraSections.map((sec) => (
                <div key={sec.id} className="mt-[32px]">
                  <div className="title-module-main">
                    <Link href={`/${sec.slug}`}>{sec.name}</Link>
                    <Link
                      href={`/${sec.slug}`}
                      className="text-[13px] font-semibold text-[#169c70] hover:text-[#0f172a]"
                    >
                      Xem tất cả ›
                    </Link>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-[20px]">
                    {sec.articles.slice(0, 4).map((art) => (
                      <article
                        key={art.id}
                        className="blog-full rounded-2xl overflow-hidden bg-white border border-[#e2e8f0] hover:shadow-lg hover:-translate-y-0.5 flex flex-col"
                      >
                        <div className="blog-image h-[190px]">
                          <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                            {art.thumbnail_url ? (
                              <SafeImg
                                src={art.thumbnail_url}
                                alt={art.title}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover block"
                              />
                            ) : (
                              <div className="w-full h-full bg-slate-200" />
                            )}
                          </Link>
                        </div>
                        <div className="p-[18px] flex-1 flex flex-col">
                          <h3 className="text2line">
                            <Link href={`/${art.slug}`}>{art.title}</Link>
                          </h3>
                          <span className="time">{formatNewsDate(art.published_at)}</span>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-4">
              <HotNewsCarousel articles={hotArticles} />
              <TabSidebarWidget
                leftLabel="ĐỌC NHIỀU"
                rightLabel="MỚI NHẤT"
                leftArticles={mostViewedArticles}
                rightArticles={latestArticles.slice(0, 6)}
              />
              <AdGridWidget banners={sidebarBanners} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
