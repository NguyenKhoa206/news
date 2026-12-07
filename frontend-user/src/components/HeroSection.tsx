"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
import type { ArticleCard } from "@/lib/types";

export function HeroSection({ heroArticles }: { heroArticles: ArticleCard[] }) {
  const explicitRight = heroArticles.filter((a) => a.featured_order === 6 || a.featured_order === 7);
  const explicitLeft = heroArticles.filter((a) => a.featured_order !== 6 && a.featured_order !== 7);

  let slides: ArticleCard[];
  let sideCards: ArticleCard[];
  if (explicitRight.length > 0 && explicitLeft.length <= 5) {
    slides = explicitLeft;
    sideCards = explicitRight.slice(0, 2);
  } else {
    slides = heroArticles.slice(0, 5);
    sideCards = heroArticles.slice(5, 7);
  }

  const [active, setActive] = useState(0);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActive((prev) => (prev + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  if (heroArticles.length === 0) return null;

  const currentSlide = slides[active] ?? slides[0];

  return (
    <section className="mb-[30px]">
      <div className="newsup-container">
        <div className="flex flex-col lg:flex-row">
          {/* Left 8 cols: Slider (785px x 628px) */}
          <div className="w-full lg:w-[66.6667%] lg:pr-0 relative overflow-hidden bg-[#222222] h-[360px] sm:h-[460px] lg:h-[628px]">
            {currentSlide && (
              <div className="relative w-full h-full">
                <Link href={`/${currentSlide.slug}`} title={currentSlide.title} className="block w-full h-full">
                  {currentSlide.thumbnail_url ? (
                    <img
                      src={currentSlide.thumbnail_url}
                      alt={currentSlide.title}
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#333333]" />
                  )}
                </Link>

                <div className="hero-entry">
                  {currentSlide.category && (
                    <Link href={`/${currentSlide.category.slug}`} className="hero-category block">
                      {currentSlide.category.name}
                    </Link>
                  )}
                  <h3 className="m-0 my-[9px] mb-[12px] text-[22px] leading-[28px] lg:text-[40px] lg:leading-[46px]">
                    <Link
                      href={`/${currentSlide.slug}`}
                      className="text-[#ffffff] hover:text-[#32c997] font-semibold"
                    >
                      {currentSlide.title}
                    </Link>
                  </h3>
                  <span className="hero-time block">{formatNewsDate(currentSlide.published_at)}</span>
                </div>
              </div>
            )}

            {/* Arrows Top-Left */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Slide trước"
                  onClick={() => setActive((prev) => (prev - 1 + slides.length) % slides.length)}
                  className="absolute top-[48px] lg:top-[60px] left-[25px] -translate-y-1/2 w-[25px] h-[25px] flex items-center justify-center bg-transparent border border-transparent text-[#cdcfdd] hover:bg-[#32c997] hover:border-[#32c997] hover:text-[#ffffff] cursor-pointer z-10"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19 11H7.83l4.88-4.88L11.29 4.7 4 12l7.29 7.3 1.42-1.42L7.83 13H19v-2z" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Slide kế tiếp"
                  onClick={() => setActive((prev) => (prev + 1) % slides.length)}
                  className="absolute top-[48px] lg:top-[60px] left-[50px] -translate-y-1/2 w-[25px] h-[25px] flex items-center justify-center bg-transparent border border-transparent text-[#cdcfdd] hover:bg-[#32c997] hover:border-[#32c997] hover:text-[#ffffff] cursor-pointer z-10"
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M5 13h11.17l-4.88 4.88 1.42 1.42L20 12l-7.29-7.3-1.42 1.42L16.17 11H5v2z" />
                  </svg>
                </button>

                {/* 5 Dots Top-Center on Desktop / Bottom on Mobile */}
                <div className="absolute bottom-[12px] lg:bottom-auto lg:top-[25px] left-0 right-0 flex items-center justify-center gap-[8px] z-10">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Slide ${idx + 1}`}
                      onClick={() => setActive(idx)}
                      className={`w-[12px] h-[12px] rounded-full p-0 cursor-pointer border ${
                        idx === active
                          ? "bg-[#32c997] border-[#32c997]"
                          : "bg-transparent border-[#e8ecf0]"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right 4 cols: 2 Stacked Side Cards (height ~313.5px each) */}
          <div className="w-full lg:w-[33.3333%] lg:pl-[8px] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-[1px] lg:gap-0 lg:h-[628px]">
            {sideCards.map((art) => (
              <div key={art.id} className="relative overflow-hidden bg-[#222222] h-[280px] lg:h-[313.5px] lg:mb-[1px]">
                <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                  {art.thumbnail_url ? (
                    <img
                      src={art.thumbnail_url}
                      alt={art.title}
                      className="w-full h-full object-cover block"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#333333]" />
                  )}
                </Link>
                <div className="hero-entry hero-side-entry">
                  {art.category && (
                    <Link href={`/${art.category.slug}`} className="hero-category block">
                      {art.category.name}
                    </Link>
                  )}
                  <h3 className="m-0 my-[9px] mb-[11px] text-[20px] leading-[27px]">
                    <Link href={`/${art.slug}`} className="text-[#ffffff] hover:text-[#32c997] font-semibold">
                      {art.title}
                    </Link>
                  </h3>
                  <span className="hero-time block">{formatNewsDate(art.published_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
