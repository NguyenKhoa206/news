"use client";

import { useEffect, useState } from "react";
import { useCookieConsent } from "@/components/CookieConsent";
import {
  hasCookiePermission,
  readCookie,
  VIEWED_ARTICLES_COOKIE,
  writeCookie,
} from "@/lib/cookies";

const VIEW_DEDUP_TTL_SECONDS = 1800; // 30 minutes
const MAX_VIEW_HISTORY = 15;
const sessionViewedIds = new Set<number>();

export function ArticleViewCount({
  articleId,
  slug,
  initialViews,
}: {
  articleId: number;
  slug: string;
  initialViews: number;
}) {
  const { isResolved, consent } = useCookieConsent();
  const [views, setViews] = useState(initialViews);
  const canUseAnalyticsCookie = Boolean(consent?.analytics);

  useEffect(() => {
    if (!isResolved) return;

    const idKey = String(articleId);
    const viewedRaw = canUseAnalyticsCookie ? readCookie(VIEWED_ARTICLES_COOKIE) : "";
    const viewedIds = viewedRaw ? viewedRaw.split(",").filter(Boolean) : [];
    const alreadyCounted = canUseAnalyticsCookie
      ? viewedIds.includes(idKey)
      : sessionViewedIds.has(articleId);

    if (alreadyCounted) {
      return;
    }

    let active = true;
    void fetch(`/api/v1/articles/${encodeURIComponent(slug)}/view`, {
      method: "POST",
      headers: { Accept: "application/json" },
      keepalive: true,
    })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json().catch(() => null)) as { view_count?: number } | null;
      })
      .then((payload) => {
        sessionViewedIds.add(articleId);
        if (hasCookiePermission("analytics")) {
          const latestRaw = readCookie(VIEWED_ARTICLES_COOKIE);
          const latestIds = latestRaw ? latestRaw.split(",").filter(Boolean) : [];
          const nextIds = [idKey, ...latestIds.filter((id) => id !== idKey)].slice(0, MAX_VIEW_HISTORY);
          writeCookie(VIEWED_ARTICLES_COOKIE, nextIds.join(","), VIEW_DEDUP_TTL_SECONDS);
        }
        if (active && typeof payload?.view_count === "number") {
          setViews(payload.view_count);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [articleId, slug, isResolved, canUseAnalyticsCookie]);

  return <span>{views} lượt xem</span>;
}
