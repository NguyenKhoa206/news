"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSiteSettings } from "@/lib/settings-context";
import { useCookieConsent } from "@/components/CookieConsent";
import type { Category } from "@/lib/types";

interface SiteFooterProps {
  menuCategories: Category[];
}

interface FooterLinkItem {
  label: string;
  href: string;
}

interface FooterColumnConfig {
  title: string;
  links: FooterLinkItem[];
}

function buildDefaultColumns(menuCategories: Category[]): FooterColumnConfig[] {
  const categoryLinks: FooterLinkItem[] =
    menuCategories.length > 0
      ? menuCategories.slice(0, 5).map((cat) => ({
          label: cat.name,
          href: `/${cat.slug}`,
        }))
      : [
          { label: "Thời sự", href: "/thoi-su" },
          { label: "Thế giới", href: "/the-gioi" },
          { label: "Kinh doanh", href: "/kinh-doanh" },
          { label: "Công nghệ", href: "/cong-nghe" },
          { label: "Thể thao", href: "/the-thao" },
        ];

  return [
    {
      title: "Chuyên mục",
      links: categoryLinks,
    },
    {
      title: "Khám phá",
      links: [
        { label: "Trang chủ", href: "/" },
        { label: "Tin mới nhất", href: "/tin-moi" },
        { label: "Du lịch", href: "/du-lich" },
        { label: "Tìm kiếm bài viết", href: "/search" },
      ],
    },
    {
      title: "Tòa soạn",
      links: [
        { label: "Giới thiệu NewsUp", href: "/gioi-thieu#gioi-thieu" },
        { label: "Quy trình biên tập", href: "/gioi-thieu#bien-tap" },
        { label: "Hợp tác & Quảng cáo", href: "/gioi-thieu#quang-cao" },
        { label: "Liên hệ tòa soạn", href: "/gioi-thieu#lien-he" },
      ],
    },
    {
      title: "Tài khoản",
      links: [
        { label: "Thông tin tài khoản", href: "/account" },
        { label: "Đăng nhập", href: "/account/login" },
        { label: "Đăng ký thành viên", href: "/account/register" },
        { label: "Quên mật khẩu", href: "/account/forgot-password" },
      ],
    },
    {
      title: "Hỗ trợ",
      links: [
        { label: "Hướng dẫn sử dụng", href: "/gioi-thieu#huong-dan" },
        { label: "Góp ý & Báo lỗi", href: "/gioi-thieu#lien-he" },
        { label: "Tìm kiếm nhanh", href: "/search" },
      ],
    },
    {
      title: "Chính sách",
      links: [
        { label: "Điều khoản sử dụng", href: "/gioi-thieu#dieu-khoan" },
        { label: "Chính sách bảo mật", href: "/gioi-thieu#bao-mat" },
        { label: "Chính sách Cookie", href: "/gioi-thieu#cookie" },
      ],
    },
  ];
}

function parseFooterColumns(
  raw: string | null | undefined,
  menuCategories: Category[]
): FooterColumnConfig[] {
  const defaults = buildDefaultColumns(menuCategories);
  if (!raw) return defaults;

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.slice(0, 6).map((item, i) => {
        const fallback = defaults[i] ?? {
          title: `Cột ${i + 1}`,
          links: [{ label: "Trang chủ", href: "/" }],
        };
        if (typeof item === "string") {
          return {
            title: item.trim() || fallback.title,
            links: fallback.links,
          };
        }
        if (item && typeof item === "object") {
          const obj = item as { title?: unknown; links?: unknown };
          const title =
            typeof obj.title === "string" && obj.title.trim()
              ? obj.title.trim()
              : fallback.title;
          const links = Array.isArray(obj.links)
            ? obj.links
                .filter(
                  (l): l is { label: string; href: string } =>
                    Boolean(
                      l &&
                        typeof l === "object" &&
                        typeof (l as { label?: unknown }).label === "string" &&
                        (l as { label: string }).label.trim()
                    )
                )
                .map((l) => ({
                  label: l.label.trim(),
                  href: typeof l.href === "string" && l.href.trim() ? l.href.trim() : "/",
                }))
            : [];
          return { title, links: links.length > 0 ? links : fallback.links };
        }
        return fallback;
      });
    }
  } catch {
    // Fallback to clean structured columns
  }

  return defaults;
}

export function SiteFooter({ menuCategories }: SiteFooterProps) {
  const [openCol, setOpenCol] = useState<number | null>(null);
  const settings = useSiteSettings();
  const { openSettingsModal } = useCookieConsent();

  const columns = parseFooterColumns(settings.footer_columns, menuCategories);
  const copyrightOwner = (settings.footer_copyright_owner || "").trim() || "NewsUp";
  const providerName = (settings.footer_provider || "").trim() || "Avent Team";
  const showContact = settings.footer_show_contact !== "0";
  const contactEmail = (settings.contact_email || "").trim() || "nvakhoahcb06@gmail.com";
  const contactPhone = (settings.contact_phone || "").trim() || "1900 6750";

  return (
    <footer className="bg-[#0f172a] text-[#cbd5e1] w-full mt-[48px] border-t-4 border-[#32c997]">
      <div className="newsup-container">
        <div className="pt-[34px] pb-[22px] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center px-3 py-1 rounded-lg bg-[#32c997] text-white font-extrabold text-[15px] tracking-tight hover:bg-[#28b586] transition-colors"
            >
              NEWSUP
            </Link>
            <span className="text-[13.5px] text-slate-400">
              Cổng thông tin tin tức tổng hợp hiện đại, chính xác và cập nhật liên tục.
            </span>
          </div>
          {showContact && (contactPhone || contactEmail) && (
            <div className="text-[13px] text-slate-300 flex flex-wrap items-center gap-4">
              {contactPhone && (
                <span>
                  Hotline: <strong className="text-white">{contactPhone}</strong>
                </span>
              )}
              {contactEmail && (
                <span>
                  Email:{" "}
                  <a href={`mailto:${contactEmail}`} className="text-white font-semibold hover:text-[#32c997]">
                    {contactEmail}
                  </a>
                </span>
              )}
            </div>
          )}
        </div>

        <div className="pb-[34px]">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-x-[28px]">
            {columns.map((col, idx) => {
              const isOpen = openCol === idx;
              return (
                <div key={`${col.title}-${idx}`}>
                  <h4
                    className="m-0 pt-[26px] mb-[12px] text-[14.5px] font-bold text-white uppercase tracking-wide flex items-center justify-between sm:block cursor-pointer sm:cursor-default"
                    onClick={() => setOpenCol(isOpen ? null : idx)}
                  >
                    <span>{col.title}</span>
                    <span className="sm:hidden text-[14px] text-slate-300 font-normal">
                      {isOpen ? "−" : "+"}
                    </span>
                  </h4>
                  <ul className={`m-0 p-0 list-none ${isOpen ? "block" : "hidden sm:block"}`}>
                    {col.links.map((lnk, linkIdx) => (
                      <li key={`${lnk.href}-${linkIdx}`} className="leading-[30px] m-0">
                        <Link
                          href={lnk.href}
                          className="text-[13.5px] text-slate-400 hover:text-[#32c997] font-normal transition-colors"
                        >
                          {lnk.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom copyright bar */}
      <div className="bg-[#090e1a] border-t border-white/10 py-[12px] text-[13px]">
        <div className="newsup-container flex flex-wrap items-center justify-between text-center sm:text-left gap-x-4 gap-y-1">
          <div className="w-full sm:w-auto text-slate-400">
            © 2026 Bản quyền thuộc về{" "}
            <Link href="/" className="text-[#32c997] hover:text-white font-semibold">
              {copyrightOwner}
            </Link>{" "}
            | Cung cấp bởi{" "}
            <Link href="/gioi-thieu" className="text-[#32c997] hover:text-white font-semibold">
              {providerName}
            </Link>
          </div>
          <div className="w-full sm:w-auto text-slate-500 text-[12.5px] flex flex-wrap items-center justify-center sm:justify-end gap-3">
            <button
              type="button"
              onClick={openSettingsModal}
              className="bg-transparent border-0 p-0 text-slate-400 hover:text-[#32c997] text-[12.5px] underline underline-offset-2 cursor-pointer transition-colors"
            >
              Cài đặt Cookie
            </button>
            <span aria-hidden="true" className="text-slate-700">|</span>
            <span>NewsUp Editorial Portal</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
