import React from "react";
import type { SubpageSidebarPayload } from "@/lib/types";
import { TabSidebarWidget } from "./TabSidebarWidget";
import { AdGridWidget } from "./AdGridWidget";
import { NewsletterWidget } from "./NewsletterWidget";

export function SubpageSidebar({ sidebar }: { sidebar: SubpageSidebarPayload }) {
  return (
    <aside className="w-full">
      <TabSidebarWidget
        leftLabel="NỔI BẬT"
        rightLabel="MỚI NHẤT"
        leftArticles={sidebar.featuredArticles}
        rightArticles={sidebar.latestArticles}
      />

      <AdGridWidget banners={sidebar.sidebarBanners} />

      <div className="mb-[30px]">
        <h2 className="title-module-main">Video</h2>
        {sidebar.latestVideoArticle?.video_url ? (
          <div className="w-full bg-[#000000]">
            <iframe
              src={sidebar.latestVideoArticle.video_url}
              title={sidebar.latestVideoArticle.title}
              className="w-full h-[315px] border-0 block"
              allowFullScreen
            />
          </div>
        ) : (
          <div className="w-full h-[240px] border border-[#e8ecf0] flex items-center justify-center text-[#898989] text-[13px]">
            Chưa có video.
          </div>
        )}
      </div>

      <NewsletterWidget />
    </aside>
  );
}
