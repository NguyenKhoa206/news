"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
import type { ArticleCard } from "@/lib/types";
import { SafeImg } from "./SafeImg";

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
    <section className="pt-[24px] mb-[36px]">
      <div className="newsup-container">
        <div className="flex flex-col lg:flex-row gap-[12px]">
          {/* Left 8 cols: Featured Spotlight Slider */}
          <div className="group w-full lg:w-[66.6667%] relative overflow-hidden rounded-2xl bg-[#0f172a] h-[360px] sm:h-[460px] lg:h-[580px] shadow-md">
            {currentSlide && (
              <div className="relative w-full h-full">
                <Link href={`/${currentSlide.slug}`} title={currentSlide.title} className="block w-full h-full">
                  {currentSlide.thumbnail_url ? (
                    <SafeImg
                      src={currentSlide.thumbnail_url}
                      alt={currentSlide.title}
                      fetchPriority="high"
                      decoding="async"
                      className="w-full h-full object-cover block transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#1e293b]" />
                  )}
                </Link>
                <div className="hero-scrim" />

                <div className="hero-entry">
                  {currentSlide.category && (
                    <Link href={`/${currentSlide.category.slug}`} className="hero-category">
                      {currentSlide.category.name}
                    </Link>
                  )}
                  <h2 className="m-0 mt-3 mb-2.5 text-[22px] leading-[30px] lg:text-[34px] lg:leading-[43px] tracking-[-0.02em]">
                    <Link
                      href={`/${currentSlide.slug}`}
                      className="text-[#ffffff] hover:text-[#32c997] font-bold"
                    >
                      {currentSlide.title}
                    </Link>
                  </h2>
                  {currentSlide.summary && (
                    <p className="hidden sm:block text-white/80 text-[14px] leading-[22px] max-w-[640px] text2line mb-2">
                      {currentSlide.summary}
                    </p>
                  )}
                  <span className="hero-time block">{formatNewsDate(currentSlide.published_at)}</span>
                </div>
              </div>
            )}

            {/* Arrows & Progress Pills */}
            {slides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Slide trước"
                  onClick={() => setActive((prev) => (prev - 1 + slides.length) % slides.length)}
                  className="absolute top-[20px] left-[20px] w-[34px] h-[34px] rounded-full flex items-center justify-center bg-slate-900/50 backdrop-blur-md border border-white/20 text-white hover:bg-[#32c997] hover:border-[#32c997] transition-colors cursor-pointer z-10"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M15.41 7.41L14 6l-6 6 6 6 1.41-1.41L10.83 12z" />
                  </svg>
                </button>
                <button
                  type="button"
                  aria-label="Slide kế tiếp"
                  onClick={() => setActive((prev) => (prev + 1) % slides.length)}
                  className="absolute top-[20px] left-[62px] w-[34px] h-[34px] rounded-full flex items-center justify-center bg-slate-900/50 backdrop-blur-md border border-white/20 text-white hover:bg-[#32c997] hover:border-[#32c997] transition-colors cursor-pointer z-10"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M10 6L8.59 7.41 13.17 12l-4.58 4.59L10 18l6-6z" />
                  </svg>
                </button>

                <div className="absolute top-[28px] right-[22px] flex items-center gap-[6px] z-10">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-label={`Slide ${idx + 1}`}
                      onClick={() => setActive(idx)}
                      className={`h-[8px] rounded-full p-0 cursor-pointer border-0 transition-all ${
                        idx === active
                          ? "w-[24px] bg-[#32c997]"
                          : "w-[8px] bg-white/55 hover:bg-white"
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right 4 cols: 2 Stacked Side Cards */}
          <div className="w-full lg:w-[33.3333%] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-[12px] lg:h-[580px]">
            {sideCards.map((art) => (
              <div
                key={art.id}
                className="group relative overflow-hidden rounded-2xl bg-[#0f172a] h-[260px] lg:h-auto shadow-sm"
              >
                <Link href={`/${art.slug}`} title={art.title} className="block w-full h-full">
                  {art.thumbnail_url ? (
                    <SafeImg
                      src={art.thumbnail_url}
                      alt={art.title}
                      decoding="async"
                      className="w-full h-full object-cover block transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#1e293b]" />
                  )}
                </Link>
                <div className="hero-scrim" />
                <div className="hero-entry hero-side-entry">
                  {art.category && (
                    <Link href={`/${art.category.slug}`} className="hero-category">
                      {art.category.name}
                    </Link>
                  )}
                  <h3 className="m-0 mt-2 mb-1.5 text-[18px] leading-[25px]">
                    <Link href={`/${art.slug}`} className="text-[#ffffff] hover:text-[#32c997] font-bold">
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
