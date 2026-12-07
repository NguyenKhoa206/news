"use client";

import React, { useState } from "react";
import Link from "next/link";
import { formatNewsDate } from "@/lib/api";
import type { ArticleCard } from "@/lib/types";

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
    <div className="mb-[30px]">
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
          <p className="text-[13px] text-[#898989]">Chưa có bài viết.</p>
        ) : (
          list.map((art, idx) => {
            const isLast = idx === list.length - 1;
            return (
              <article
                key={art.id}
                className={`flex items-start ${
                  isLast ? "" : "border-b border-[#ebebea] pb-[15px] mb-[20px]"
                }`}
              >
                <div className="w-[30%] shrink-0 bg-[#ebebeb] overflow-hidden">
                  <Link href={`/${art.slug}`} title={art.title}>
                    {art.thumbnail_url ? (
                      <img
                        src={art.thumbnail_url}
                        alt={art.title}
                        className="w-full h-[72px] object-cover block"
                      />
                    ) : (
                      <div className="w-full h-[72px] bg-[#c4c4c4]" />
                    )}
                  </Link>
                </div>
                <div className="w-[70%] pl-[20px]">
                  <h3 className="m-0 pb-[4px] border-b-[2px] border-[#ebebea]">
                    <Link
                      href={`/${art.slug}`}
                      className="text-[#1b1b1b] hover:text-[#32c997] text-[14px] font-bold leading-[22px] block"
                    >
                      {art.title}
                    </Link>
                  </h3>
                  <span className="block text-[#d4d4d4] text-[12px] font-bold tracking-[1px] mt-[8px] uppercase">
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
