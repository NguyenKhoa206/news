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

      <NewsletterWidget />
    </aside>
  );
}
