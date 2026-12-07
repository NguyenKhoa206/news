import React from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
import type { ArticleCard, Banner } from "@/lib/types";
import { HotNewsCarousel } from "./HotNewsCarousel";
import { TabSidebarWidget } from "./TabSidebarWidget";
import { AdGridWidget } from "./AdGridWidget";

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

function GridFourSection({ section }: { section: HomeSectionBlock }) {
  return (
    <section className="mb-[30px]">
      <div className="newsup-container">
        <h2 className="title-module-main">
          <Link href={`/${section.slug}`}>{section.name}</Link>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[30px]">
          {section.articles.slice(0, 4).map((art) => (
            <article key={art.id} className="blog-full">
              <div className="blog-image h-[225px]">
                <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                  {art.thumbnail_url ? (
                    <img src={art.thumbnail_url} alt={art.title} className="w-full h-full object-cover block" />
                  ) : (
                    <div className="w-full h-full bg-[#c4c4c4]" />
                  )}
                </Link>
                {art.category && (
                  <Link href={`/${art.category.slug}`} className="category">
                    {art.category.name}
                  </Link>
                )}
              </div>
              <div className="border border-[#e8ecf0] px-[20px] pt-[16px] pb-[23px] bg-[#ffffff]">
                <h3>
                  <Link href={`/${art.slug}`}>{art.title}</Link>
                </h3>
                <span className="time">{formatNewsDate(art.published_at)}</span>
                {art.summary && <p className="summary-item-blog text4line">{art.summary}</p>}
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
    <section className="mb-[30px]">
      <div className="newsup-container">
        <h2 className="title-module-main">
          <Link href={`/${section.slug}`}>{section.name}</Link>
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-[30px]">
          {/* 1 Large Left (no badge, no border box; date BEFORE title) */}
          {lead && (
            <article className="blog-full pb-[30px]">
              <div className="blog-image h-[280px] sm:h-[380px] lg:h-[456px]">
                <Link href={`/${lead.slug}`} title={lead.title} className="block w-full h-full">
                  {lead.thumbnail_url ? (
                    <img src={lead.thumbnail_url} alt={lead.title} className="w-full h-full object-cover block" />
                  ) : (
                    <div className="w-full h-full bg-[#c4c4c4]" />
                  )}
                </Link>
              </div>
              <div>
                <span className="time">{formatNewsDate(lead.published_at)}</span>
                <h3>
                  <Link href={`/${lead.slug}`}>{lead.title}</Link>
                </h3>
                {lead.summary && <p className="summary-item-blog text3line mt-1">{lead.summary}</p>}
              </div>
            </article>
          )}

          {/* 4 Small Right (30% left img / 70% right text; no badge, no border box) */}
          <div>
            {rest.map((art) => (
              <article key={art.id} className="blog-full flex flex-col sm:flex-row items-start pb-[30px]">
                <div className="w-full sm:w-[30%] shrink-0 bg-[#ebebeb] overflow-hidden h-[190px] sm:h-[136px]">
                  <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                    {art.thumbnail_url ? (
                      <img src={art.thumbnail_url} alt={art.title} className="w-full h-full object-cover block" />
                    ) : (
                      <div className="w-full h-full bg-[#c4c4c4]" />
                    )}
                  </Link>
                </div>
                <div className="w-full sm:w-[70%] pt-[12px] sm:pt-0 sm:pl-[20px]">
                  <h3>
                    <Link href={`/${art.slug}`}>{art.title}</Link>
                  </h3>
                  <span className="time">{formatNewsDate(art.published_at)}</span>
                  {art.summary && <p className="summary-item-blog text2line">{art.summary}</p>}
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
  const strangeSec = homeSections.find((s) => s.slug === "chuyen-la");
  const powerSec = homeSections.find((s) => s.slug === "suc-manh-so");
  const travelSec = homeSections.find((s) => s.slug === "du-lich");
  const sportSec = homeSections.find((s) => s.slug === "tin-the-thao");

  const extraSections = homeSections.filter(
    (s) => !["chuyen-la", "suc-manh-so", "du-lich", "tin-the-thao"].includes(s.slug)
  );

  return (
    <>
      {strangeSec && <GridFourSection section={strangeSec} />}
      {powerSec && <AsymmetricSection section={powerSec} />}
      {travelSec && <AsymmetricSection section={travelSec} />}

      {/* Middle Full-Width Banner */}
      {homeMiddleBanner && (
        <section className="mb-[30px]">
          <div className="newsup-container">
            <a href={homeMiddleBanner.target_url || "#"} title={homeMiddleBanner.title} className="block">
              <img
                src={homeMiddleBanner.image_url}
                alt={homeMiddleBanner.title}
                className="w-full h-[100px] sm:h-[149px] object-cover block bg-[#ebebeb]"
              />
            </a>
          </div>
        </section>
      )}

      {extraSections.map((sec) => (
        <GridFourSection key={sec.id} section={sec} />
      ))}

      {/* Block 5: Sport List (8 cols) + Homepage Sidebar (4 cols) */}
      <section className="mb-[30px]">
        <div className="newsup-container">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-[30px]">
            <div className="lg:col-span-8">
              {sportSec && (
                <div>
                  <h2 className="title-module-main">
                    <Link href={`/${sportSec.slug}`}>{sportSec.name}</Link>
                  </h2>

                  <div>
                    {sportSec.articles.map((art) => (
                      <article
                        key={art.id}
                        className="blog-full flex flex-col sm:flex-row items-start pb-[30px]"
                      >
                        <div className="blog-image w-full sm:w-1/2 shrink-0 h-[240px] sm:h-[308px]">
                          <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                            {art.thumbnail_url ? (
                              <img
                                src={art.thumbnail_url}
                                alt={art.title}
                                className="w-full h-full object-cover block"
                              />
                            ) : (
                              <div className="w-full h-full bg-[#c4c4c4]" />
                            )}
                          </Link>
                          {art.category && (
                            <Link href={`/${art.category.slug}`} className="category">
                              {art.category.name}
                            </Link>
                          )}
                        </div>

                        <div className="w-full sm:w-1/2 pt-[15px] sm:pt-0 sm:pl-[30px]">
                          <h3>
                            <Link href={`/${art.slug}`}>{art.title}</Link>
                          </h3>
                          <span className="time">{formatNewsDate(art.published_at)}</span>
                          {art.summary && <p className="summary-item-blog text3line">{art.summary}</p>}
                          <Link href={`/${art.slug}`} className="blog-sport-more">
                            <span className="more-text">ĐỌC THÊM</span>
                            <span className="more-comment">
                              <span>{art.comment_count}</span>
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
                                <path d="M21 6h-2v9H6v2c0 .55.45 1 1 1h11l4 4V7c0-.55-.45-1-1-1zm-4 6V3c0-.55-.45-1-1-1H3c-.55 0-1 .45-1 1v14l4-4h10c.55 0 1-.45 1-1z" />
                              </svg>
                            </span>
                          </Link>
                        </div>
                      </article>
                    ))}
                  </div>

                  <Link href={`/${sportSec.slug}`} className="blog-sport-loadmore">
                    ĐỌC THÊM
                  </Link>
                </div>
              )}
            </div>

            <div className="lg:col-span-4">
              <HotNewsCarousel articles={hotArticles} />
              <TabSidebarWidget
                leftLabel="ĐỌC NHIỀU"
                rightLabel="MỚI NHẤT"
                leftArticles={mostViewedArticles}
                rightArticles={latestArticles}
              />
              <AdGridWidget banners={sidebarBanners} />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
