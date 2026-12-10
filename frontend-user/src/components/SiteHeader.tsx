"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useSiteSettings } from "@/lib/settings-context";
import { HeaderSearch } from "@/components/HeaderSearch";
import type { Category } from "@/lib/types";

interface SiteHeaderProps {
  menuCategories: Category[];
}

const subscribeNoop = () => () => {};
const MAX_DESKTOP_CATEGORIES = 5; // Trang chủ + 5 chuyên mục = 6 thẻ

export function SiteHeader({ menuCategories }: SiteHeaderProps) {
  const pathname = usePathname();
  const { user, logout, loading } = useAuth();
  const settings = useSiteSettings();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [manualNav, setManualNav] = useState<{ path: string; offset: number } | null>(null);
  const customLogo = (settings.site_logo || "").trim();
  const logoSrc = customLogo || "/images/logo.png";
  const todayLabel = useSyncExternalStore(
    subscribeNoop,
    () =>
      new Intl.DateTimeFormat("vi-VN", {
        weekday: "long",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(new Date()),
    () => ""
  );
  const cmsUrl = useSyncExternalStore(
    subscribeNoop,
    () => `${window.location.protocol}//${window.location.hostname}:5173`,
    () => "http://localhost:5173"
  );

  const isStaff =
    user?.account_type === "admin" ||
    Boolean(user?.role && ["admin", "editor", "author"].includes(user.role.code));

  const isActivePath = (target: string) => {
    if (target === "/") return pathname === "/";
    return pathname === target || pathname === `/chuyen-muc${target}`;
  };

  const maxCatOffset = Math.max(0, menuCategories.length - MAX_DESKTOP_CATEGORIES);
  const activeCatIndex = menuCategories.findIndex(
    (cat) =>
      isActivePath(`/${cat.slug}`) ||
      Boolean(cat.children?.some((sub) => isActivePath(`/${sub.slug}`)))
  );
  const autoOffset =
    activeCatIndex >= MAX_DESKTOP_CATEGORIES
      ? Math.min(activeCatIndex - MAX_DESKTOP_CATEGORIES + 1, maxCatOffset)
      : 0;
  const rawOffset =
    manualNav && manualNav.path === pathname ? manualNav.offset : autoOffset;
  const catOffset = Math.min(Math.max(0, rawOffset), maxCatOffset);
  const visibleCategories = menuCategories.slice(
    catOffset,
    catOffset + MAX_DESKTOP_CATEGORIES
  );
  const hasMoreNav = menuCategories.length > MAX_DESKTOP_CATEGORIES;

  return (
    <>
      {/* Topbar .htop */}
      <div className="htop">
        <div className="newsup-container flex items-center justify-between gap-2">
          <div className="hidden md:flex items-center whitespace-nowrap">
            {todayLabel && (
              <span className="mr-6 inline-flex items-center gap-1.5 text-[12px] font-medium text-[#64748b] capitalize">
                <span className="w-1.5 h-1.5 rounded-full bg-[#32c997]" />
                {todayLabel}
              </span>
            )}
            <Link href="/" className="topbar-mn">
              Trang chủ
            </Link>
            <Link href="/tin-moi" className="topbar-mn">
              Tin mới nhất
            </Link>
            {menuCategories.slice(0, 2).map((cat) => (
              <Link key={cat.id} href={`/${cat.slug}`} className="topbar-mn">
                {cat.name}
              </Link>
            ))}
          </div>

          <div className="accoutlink ml-auto flex items-center gap-2.5">
            {loading ? (
              <span>...</span>
            ) : user ? (
              <>
                <Link href="/account" className="inline-flex items-center gap-1.5 font-semibold text-[#0f172a]">
                  <span className="w-5 h-5 rounded-full bg-[#32c997] text-white text-[11px] font-bold inline-flex items-center justify-center">
                    {user.full_name.charAt(0).toUpperCase()}
                  </span>
                  <span>{user.full_name}</span>
                </Link>
                <span className="text-[#cbd5e1]">/</span>
                {isStaff && (
                  <>
                    <a href={cmsUrl} target="_blank" rel="noreferrer">
                      Quản trị CMS
                    </a>
                    <span className="text-[#cbd5e1]">/</span>
                  </>
                )}
                <button type="button" onClick={() => void logout()}>
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <Link href="/account/login">Đăng nhập</Link>
                <span className="text-[#cbd5e1]">/</span>
                <Link href="/account/register" className="text-[#169c70] font-semibold">
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="site-header">
        <div className="newsup-container h-full flex items-center justify-between gap-3 relative">
          {/* Mobile menu toggle (< 1200px) */}
          <button
            type="button"
            aria-label="Mở menu danh mục"
            onClick={() => setMobileOpen(true)}
            className="xl:hidden text-[#1e293b] p-2 rounded-lg hover:bg-slate-100 cursor-pointer bg-transparent border-0"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <path d="M3 6h18v2H3V6zm0 5h18v2H3v-2zm0 5h18v2H3v-2z" />
            </svg>
          </button>

          {/* Logo (auto-fits header cleanly without distortion for any aspect ratio) */}
          <Link href="/" className="inline-flex items-center shrink-0 mx-auto xl:mx-0" aria-label="NewsUp Trang chủ">
            <img
              src={logoSrc}
              alt="logo NewsUp"
              className="block w-auto h-auto max-w-[150px] sm:max-w-[180px] max-h-[44px] sm:max-h-[54px] object-contain"
            />
          </Link>

          {/* Mobile Search toggle */}
          <button
            type="button"
            aria-label="Tìm kiếm"
            aria-expanded={mobileSearchOpen}
            onClick={() => setMobileSearchOpen((v) => !v)}
            className="xl:hidden text-[#1e293b] p-2 rounded-lg hover:bg-slate-100 bg-transparent border-0 cursor-pointer"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" strokeLinecap="round" />
            </svg>
          </button>

          {/* Desktop Nav + Quick Search */}
          <nav className="hidden xl:flex items-center gap-2 min-w-0" aria-label="Menu chính">
            <ul className="flex items-center gap-1 m-0 p-0 list-none">
              <li className={`header-nav-item relative ${isActivePath("/") ? "active" : ""}`}>
                <Link href="/" className="header-nav-link">
                  Trang chủ
                </Link>
              </li>

              {visibleCategories.map((cat) => {
                const href = `/${cat.slug}`;
                const hasChildren = cat.children && cat.children.length > 0;
                return (
                  <li
                    key={cat.id}
                    className={`header-nav-item relative ${isActivePath(href) ? "active" : ""}`}
                  >
                    <Link href={href} className="header-nav-link gap-1">
                      <span>{cat.name}</span>
                      {hasChildren && (
                        <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className="opacity-70">
                          <path
                            fillRule="evenodd"
                            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </Link>
                    {hasChildren && (
                      <ul className="header-dropdown m-0 list-none">
                        {cat.children!.map((sub) => (
                          <li key={sub.id}>
                            <Link href={`/${sub.slug}`}>{sub.name}</Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>

            {hasMoreNav && (
              <div className="flex items-center gap-1 ml-1 shrink-0">
                <button
                  type="button"
                  aria-label="Chuyên mục trước"
                  title="Xem chuyên mục trước"
                  disabled={catOffset <= 0}
                  onClick={() =>
                    setManualNav({ path: pathname, offset: Math.max(0, catOffset - 1) })
                  }
                  className="w-[28px] h-[30px] rounded-md flex items-center justify-center border border-[#e2e8f0] bg-[#ffffff] text-[#334155] text-[15px] leading-none font-bold cursor-pointer transition-colors hover:bg-[#32c997] hover:text-[#ffffff] hover:border-[#32c997] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  ‹
                </button>
                <button
                  type="button"
                  aria-label="Chuyên mục tiếp theo"
                  title="Xem thêm chuyên mục"
                  disabled={catOffset >= maxCatOffset}
                  onClick={() =>
                    setManualNav({ path: pathname, offset: Math.min(maxCatOffset, catOffset + 1) })
                  }
                  className="w-[28px] h-[30px] rounded-md flex items-center justify-center border border-[#e2e8f0] bg-[#ffffff] text-[#334155] text-[15px] leading-none font-bold cursor-pointer transition-colors hover:bg-[#32c997] hover:text-[#ffffff] hover:border-[#32c997] disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  ›
                </button>
              </div>
            )}

            <HeaderSearch id="header-quick-search" />
          </nav>
        </div>
        {mobileSearchOpen && (
          <div className="xl:hidden border-t border-[#e2e8f0] bg-white px-4 py-2.5">
            <HeaderSearch
              id="header-mobile-search"
              fullWidth
              autoFocus
              onNavigate={() => setMobileSearchOpen(false)}
            />
          </div>
        )}
      </header>

      {/* Mobile Slide Drawer #mySidenav */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[80]"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            id="mySidenav"
            className="w-[280px] h-full bg-[#ffffff] shadow-[0_2px_11px_1px_rgba(168,168,168,0.54)] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-[#32c997] text-[#ffffff] p-4 text-center">
              <div className="w-[50px] h-[50px] rounded-full bg-white/20 border border-[#ebebeb] mx-auto flex items-center justify-center font-bold text-lg">
                {user ? user.full_name.charAt(0).toUpperCase() : "N"}
              </div>
              {user ? (
                <div className="mt-2 text-[14px]">
                  <Link
                    href="/account"
                    className="block font-semibold text-[#ffffff] hover:text-[#ffffff]"
                    onClick={() => setMobileOpen(false)}
                  >
                    {user.full_name}
                  </Link>
                  <div className="mt-1 flex items-center justify-center gap-3 text-[13px]">
                    {isStaff && (
                      <a
                        href={cmsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#ffffff] hover:text-[#ffffff] underline"
                        onClick={() => setMobileOpen(false)}
                      >
                        Quản trị CMS
                      </a>
                    )}
                    <button
                      type="button"
                      className="bg-transparent border-0 text-[#ffffff] cursor-pointer hover:underline"
                      onClick={() => {
                        void logout();
                        setMobileOpen(false);
                      }}
                    >
                      Đăng xuất
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-[14px]">
                  <Link href="/account/login" className="text-[#ffffff] hover:text-[#ffffff]" onClick={() => setMobileOpen(false)}>
                    Đăng nhập
                  </Link>
                  <Link href="/account/register" className="text-[#ffffff] hover:text-[#ffffff]" onClick={() => setMobileOpen(false)}>
                    Đăng ký
                  </Link>
                </div>
              )}
            </div>

            <ul className="m-0 p-0 list-none">
              <li className="bg-[#f5f5f5] border-t border-[#e4ebf0]">
                <Link
                  href="/search"
                  className="block px-[15px] py-[10px] text-[14px] font-bold text-[#32c997]"
                  onClick={() => setMobileOpen(false)}
                >
                  Tìm kiếm bài viết
                </Link>
              </li>
              <li className="border-t border-[#e4ebf0]">
                <Link
                  href="/"
                  className="block px-[15px] py-[10px] text-[14px] text-[#0c0c0c]"
                  onClick={() => setMobileOpen(false)}
                >
                  Trang chủ
                </Link>
              </li>
              {menuCategories.map((cat) => (
                <React.Fragment key={cat.id}>
                  <li className="border-t border-[#e4ebf0]">
                    <Link
                      href={`/${cat.slug}`}
                      className="block px-[15px] py-[10px] text-[14px] text-[#0c0c0c]"
                      onClick={() => setMobileOpen(false)}
                    >
                      {cat.name}
                    </Link>
                  </li>
                  {cat.children?.map((sub) => (
                    <li key={sub.id} className="bg-[#f5f4f4] border-t border-[#e4ebf0]">
                      <Link
                        href={`/${sub.slug}`}
                        className="block pl-[30px] pr-[15px] py-[10px] text-[14px] text-[#0c0c0c]"
                        onClick={() => setMobileOpen(false)}
                      >
                        {sub.name}
                      </Link>
                    </li>
                  ))}
                </React.Fragment>
              ))}
            </ul>
          </aside>
        </div>
      )}
    </>
  );
}
