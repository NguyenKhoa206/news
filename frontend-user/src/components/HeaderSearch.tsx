"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { clientApi, formatNewsDate } from "@/lib/api";
import type { ArticleCard, Paginated } from "@/lib/types";

interface SearchSuggestResponse {
  query: string;
  articles: Paginated<ArticleCard>;
}

interface HeaderSearchProps {
  id?: string;
  fullWidth?: boolean;
  autoFocus?: boolean;
  onNavigate?: () => void;
}

function normalizeChar(ch: string): string {
  return ch
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
}

function renderHighlightedTitle(title: string, query: string): React.ReactNode {
  const tokens = Array.from(
    new Set(
      query
        .trim()
        .split(/\s+/)
        .map((t) => normalizeChar(t).replace(/[^a-z0-9]/g, ""))
        .filter((t) => t.length >= 1)
    )
  );
  if (tokens.length === 0) return title;

  const normChars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];

  for (let i = 0; i < title.length; i++) {
    const ch = title[i];
    const norm = normalizeChar(ch);
    if (!norm) continue;
    for (let k = 0; k < norm.length; k++) {
      normChars.push(norm[k]);
      origStarts.push(i);
      origEnds.push(i + 1);
    }
  }

  const haystack = normChars.join("");
  const ranges: Array<[number, number]> = [];
  for (const tok of tokens) {
    let from = 0;
    while (from < haystack.length) {
      const idx = haystack.indexOf(tok, from);
      if (idx === -1) break;
      const start = origStarts[idx];
      const end = origEnds[idx + tok.length - 1];
      ranges.push([start, end]);
      from = idx + tok.length;
    }
  }

  if (ranges.length === 0) return title;

  ranges.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [s, e] of ranges) {
    const prev = merged[merged.length - 1];
    if (prev && s <= prev[1]) {
      prev[1] = Math.max(prev[1], e);
    } else {
      merged.push([s, e]);
    }
  }

  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  merged.forEach(([s, e], idx) => {
    if (cursor < s) {
      nodes.push(title.slice(cursor, s));
    }
    nodes.push(
      <mark key={`${s}-${e}-${idx}`} className="bg-[#d1fae5] text-[#065f46] rounded px-0.5 font-bold">
        {title.slice(s, e)}
      </mark>
    );
    cursor = e;
  });
  if (cursor < title.length) {
    nodes.push(title.slice(cursor));
  }

  return nodes;
}

export function HeaderSearch({
  id = "header-quick-search",
  fullWidth = false,
  autoFocus = false,
  onNavigate,
}: HeaderSearchProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ArticleCard[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const cacheRef = useRef<Map<string, { items: ArticleCard[]; total: number }>>(new Map());
  const trimmed = query.trim();

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, []);

  useEffect(() => {
    if (trimmed.length < 2) {
      return;
    }

    const cacheKey = trimmed.toLowerCase();
    const cached = cacheRef.current.get(cacheKey);
    if (cached) {
      Promise.resolve().then(() => {
        setResults(cached.items);
        setTotal(cached.total);
        setLoading(false);
        setActiveIndex(-1);
      });
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      void clientApi<SearchSuggestResponse>(
        `/search?q=${encodeURIComponent(trimmed)}&per_page=5&suggest=1`,
        { signal: controller.signal }
      )
        .then((res) => {
          const items = res.articles?.data ?? [];
          const count = res.articles?.total ?? items.length;
          cacheRef.current.set(cacheKey, { items, total: count });
          setResults(items);
          setTotal(count);
          setActiveIndex(-1);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          setResults([]);
          setTotal(0);
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, 220);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed]);

  const navigateTo = (href: string) => {
    setOpen(false);
    setActiveIndex(-1);
    onNavigate?.();
    router.push(href);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (open && activeIndex >= 0 && results[activeIndex]) {
      navigateTo(`/${results[activeIndex].slug}`);
      return;
    }
    navigateTo(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1 >= results.length ? 0 : prev + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    }
  };

  const showDropdown = open && trimmed.length >= 2;

  return (
    <div
      ref={containerRef}
      className={`relative ${fullWidth ? "w-full" : "ml-2 shrink-0"}`}
    >
      <form
        onSubmit={handleSubmit}
        className="relative flex items-center"
        role="search"
      >
        <input
          id={id}
          name="q"
          type="search"
          autoFocus={autoFocus}
          autoComplete="off"
          value={query}
          onFocus={() => {
            if (trimmed.length >= 2) setOpen(true);
          }}
          onChange={(e) => {
            const val = e.target.value;
            setQuery(val);
            if (val.trim().length >= 2) {
              setOpen(true);
            } else {
              setOpen(false);
              setResults([]);
              setTotal(0);
              setLoading(false);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder="Tìm tin..."
          role="combobox"
          aria-autocomplete="list"
          aria-label="Tìm kiếm bài viết"
          aria-expanded={showDropdown}
          aria-controls={`${id}-results`}
          className={
            fullWidth
              ? "w-full h-[38px] pl-3.5 pr-9 rounded-full border border-[#e2e8f0] bg-[#f8fafc] text-[13.5px] text-[#0f172a] placeholder-[#94a3b8] outline-none focus:bg-white focus:border-[#32c997]"
              : "w-[155px] focus:w-[220px] transition-all h-[36px] pl-3 pr-9 rounded-full border border-[#e2e8f0] bg-[#f8fafc] text-[13px] text-[#0f172a] placeholder-[#94a3b8] outline-none focus:bg-white focus:border-[#32c997]"
          }
        />
        <button
          type="submit"
          aria-label="Tìm kiếm"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748b] hover:text-[#169c70] bg-transparent border-0 p-0 cursor-pointer"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="11" cy="11" r="7" />
            <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
          </svg>
        </button>
      </form>

      {showDropdown && (
        <div
          id={`${id}-results`}
          role="listbox"
          aria-label="Kết quả tìm kiếm nhanh"
          className={`absolute top-full mt-2 bg-white rounded-2xl border border-[#e2e8f0] shadow-[0_16px_40px_rgba(15,23,42,0.16)] overflow-hidden z-[95] ${
            fullWidth ? "left-0 right-0" : "right-0 w-[340px] sm:w-[390px]"
          }`}
        >
          {loading && results.length === 0 ? (
            <div className="px-4 py-4 text-[13px] text-[#64748b]">
              Đang tìm bài viết trùng từ khóa...
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-4 text-[13px] text-[#64748b]">
              Không tìm thấy bài viết nào trùng với{" "}
              <strong className="text-[#0f172a]">«{trimmed}»</strong>.
            </div>
          ) : (
            <>
              <div className="px-3.5 py-2 bg-[#f8fafc] border-b border-[#e2e8f0] flex items-center justify-between text-[11.5px] text-[#64748b]">
                <span>
                  Tìm thấy <strong className="text-[#0f172a]">{total}</strong> bài viết phù hợp
                </span>
                {loading && <span className="text-[#169c70]">Đang cập nhật...</span>}
              </div>

              <div className="divide-y divide-[#f1f5f9] max-h-[360px] overflow-y-auto">
                {results.map((art, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <Link
                      key={art.id}
                      href={`/${art.slug}`}
                      role="option"
                      aria-selected={isActive}
                      onClick={() => {
                        setOpen(false);
                        onNavigate?.();
                      }}
                      className={`flex items-start gap-3 px-3.5 py-2.5 transition-colors ${
                        isActive ? "bg-[#ecfdf6]" : "hover:bg-[#f8fafc]"
                      }`}
                    >
                      {art.thumbnail_url ? (
                        <img
                          src={art.thumbnail_url}
                          alt={art.title}
                          loading="lazy"
                          decoding="async"
                          className="w-[58px] h-[44px] rounded-lg object-cover shrink-0 bg-slate-200 mt-0.5"
                        />
                      ) : (
                        <div className="w-[58px] h-[44px] rounded-lg bg-slate-200 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[13px] font-semibold leading-[19px] text-[#0f172a] text2line">
                          {renderHighlightedTitle(art.title, trimmed)}
                        </div>
                        <div className="mt-1 flex items-center gap-2 text-[11.5px] text-[#64748b]">
                          {art.category && (
                            <span className="text-[#169c70] font-semibold truncate max-w-[140px]">
                              {art.category.name}
                            </span>
                          )}
                          {art.published_at && (
                            <span>{formatNewsDate(art.published_at)}</span>
                          )}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <Link
                href={`/search?q=${encodeURIComponent(trimmed)}`}
                onClick={() => {
                  setOpen(false);
                  onNavigate?.();
                }}
                className="block px-3.5 py-2.5 text-center bg-[#f8fafc] hover:bg-[#ecfdf6] border-t border-[#e2e8f0] text-[12.5px] font-semibold text-[#169c70] transition-colors"
              >
                Xem tất cả {total} kết quả cho «{trimmed}» →
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
