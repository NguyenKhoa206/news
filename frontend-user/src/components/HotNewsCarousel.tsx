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
    <div className="mb-[50px]">
      <h2 className="title-module-main">
        <Link href="/tin-tuc">Tin hot</Link>
      </h2>

      {currentList.length === 0 ? (
        <p className="text-[13px] text-[#898989]">Chưa có tin hot.</p>
      ) : (
        <div className="relative">
          {currentList.map((art) => (
            <p
              key={art.id}
              className="border-b border-[#ebebea] m-0 mb-[10px] pb-[10px]"
            >
              <Link
                href={`/${art.slug}`}
                className="text-[#1b1b1b] hover:text-[#32c997] text-[14px] font-bold leading-[24px] block"
              >
                {art.title}
              </Link>
            </p>
          ))}

          {pages.length > 1 && (
            <div className="flex items-center justify-center gap-[8px] pt-[6px]">
              {pages.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Trang Tin hot ${idx + 1}`}
                  onClick={() => setSlide(idx)}
                  className={`w-[12px] h-[12px] rounded-full p-0 cursor-pointer border-2 ${
                    slide === idx
                      ? "bg-[#32c997] border-[#32c997]"
                      : "bg-transparent border-[#e8ecf0]"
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
