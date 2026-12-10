"use client";

import React, { useState } from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
import type { ArticleCard } from "@/lib/types";
import { SafeImg } from "./SafeImg";

interface TabSidebarWidgetProps {
  leftLabel: string;
  rightLabel: string;
  leftArticles: ArticleCard[];
  rightArticles: ArticleCard[];
}

export function TabSidebarWidget({
  leftLabel,
  rightLabel,
  leftArticles,
  rightArticles,
}: TabSidebarWidgetProps) {
  const [activeTab, setActiveTab] = useState<"left" | "right">("left");
  const list = activeTab === "left" ? leftArticles : rightArticles;

  return (
    <div className="mb-[24px] bg-white rounded-2xl border border-[#e2e8f0] p-[20px]">
      <ul className="newsup-tabs-title">
        <li
          className={activeTab === "left" ? "current" : ""}
          onClick={() => setActiveTab("left")}
        >
          {leftLabel}
        </li>
        <li
          className={activeTab === "right" ? "current" : ""}
          onClick={() => setActiveTab("right")}
        >
          {rightLabel}
        </li>
      </ul>

      <div>
        {list.length === 0 ? (
          <p className="text-[13px] text-[#64748b]">Chưa có bài viết.</p>
        ) : (
          list.map((art, idx) => {
            const isLast = idx === list.length - 1;
            return (
              <article
                key={art.id}
                className={`group flex items-start gap-[14px] ${
                  isLast ? "" : "border-b border-[#f1f5f9] pb-[14px] mb-[14px]"
                }`}
              >
                <div className="w-[88px] shrink-0 rounded-xl bg-slate-200 overflow-hidden">
                  <Link href={`/${art.slug}`} title={art.title}>
                    {art.thumbnail_url ? (
                      <SafeImg
                        src={art.thumbnail_url}
                        alt={art.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-[66px] object-cover block transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-[66px] bg-slate-200" />
                    )}
                  </Link>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="m-0">
                    <Link
                      href={`/${art.slug}`}
                      className="text-[#0f172a] hover:text-[#169c70] text-[13.5px] font-semibold leading-[20px] block text2line"
                    >
                      {art.title}
                    </Link>
                  </h3>
                  <span className="block text-[#64748b] text-[11.5px] font-medium mt-[5px]">
                    {formatNewsDate(art.published_at)}
                  </span>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
