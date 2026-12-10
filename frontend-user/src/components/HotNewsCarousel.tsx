"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { ArticleCard } from "@/lib/types";

export function HotNewsCarousel({ articles }: { articles: ArticleCard[] }) {
  const [slide, setSlide] = useState(0);
  const pages: ArticleCard[][] = [];
  for (let i = 0; i < articles.length; i += 4) {
    pages.push(articles.slice(i, i + 4));
  }
  const currentList = pages[slide] ?? articles.slice(0, 4);

  return (
    <div className="mb-[24px] bg-white rounded-2xl border border-[#e2e8f0] p-[20px]">
      <div className="title-module-main">
        <Link href="/tin-moi">Tin hot</Link>
      </div>

      {currentList.length === 0 ? (
        <p className="text-[13px] text-[#64748b]">Chưa có tin hot.</p>
      ) : (
        <div className="relative">
          {currentList.map((art, i) => {
            const rank = slide * 4 + i + 1;
            return (
              <div
                key={art.id}
                className="flex items-start gap-3 border-b border-[#f1f5f9] last:border-b-0 mb-[12px] pb-[12px] last:mb-0 last:pb-0"
              >
                <span className="w-[24px] h-[24px] rounded-md bg-[#ecfdf6] text-[#169c70] text-[12px] font-bold inline-flex items-center justify-center shrink-0 mt-0.5">
                  {String(rank).padStart(2, "0")}
                </span>
                <Link
                  href={`/${art.slug}`}
                  className="text-[#0f172a] hover:text-[#169c70] text-[14px] font-semibold leading-[21px] block"
                >
                  {art.title}
                </Link>
              </div>
            );
          })}

          {pages.length > 1 && (
            <div className="flex items-center justify-center gap-[6px] pt-[12px]">
              {pages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Trang Tin hot ${idx + 1}`}
                  onClick={() => setSlide(idx)}
                  className={`h-[8px] rounded-full p-0 cursor-pointer border-0 transition-all ${
                    slide === idx
                      ? "w-[22px] bg-[#32c997]"
                      : "w-[8px] bg-[#cbd5e1] hover:bg-[#94a3b8]"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
