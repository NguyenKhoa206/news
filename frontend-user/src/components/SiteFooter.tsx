"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSiteSettings } from "@/lib/settings-context";
import { useCookieConsent } from "@/components/CookieConsent";
import type { Category } from "@/lib/types";

interface SiteFooterProps {
  menuCategories: Category[];
}

interface FooterColumnConfig {
  title: string;
  links?: Array<{ label: string; href: string }>;
}

const DEFAULT_COLUMN_TITLES = [
  "Về chúng tôi",
  "Hỗ trợ",
  "Dịch vụ",
  "Hướng dẫn",
  "Điều khoản",
  "Tin mới",
];

function parseFooterColumns(raw?: string | null): FooterColumnConfig[] {
  if (!raw) {
    return DEFAULT_COLUMN_TITLES.map((title) => ({ title }));
  }
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.slice(0, 6).map((item, i) => {
        if (typeof item === "string") {
          return { title: item.trim() || DEFAULT_COLUMN_TITLES[i] || `Cột ${i + 1}` };
        }
        if (item && typeof item === "object") {
          const obj = item as { title?: unknown; links?: unknown };
          const title =
            typeof obj.title === "string" && obj.title.trim()
              ? obj.title.trim()
              : DEFAULT_COLUMN_TITLES[i] || `Cột ${i + 1}`;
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
            : undefined;
          return { title, links: links && links.length > 0 ? links : undefined };
        }
        return { title: DEFAULT_COLUMN_TITLES[i] || `Cột ${i + 1}` };
      });
    }
  } catch {
    // Fallback to default columns
  }
  return DEFAULT_COLUMN_TITLES.map((title) => ({ title }));
}

export function SiteFooter({ menuCategories }: SiteFooterProps) {
  const [openCol, setOpenCol] = useState<number | null>(null);
  const settings = useSiteSettings();
  const { openSettingsModal } = useCookieConsent();

  const defaultColLinks = [
    { label: "Trang chủ", href: "/" },
    ...menuCategories.slice(0, 5).map((cat) => ({
      label: cat.name,
      href: `/${cat.slug}`,
    })),
  ];

  const columns = parseFooterColumns(settings.footer_columns);
  const copyrightOwner = (settings.footer_copyright_owner || "").trim() || "Avent Team";
  const providerName = (settings.footer_provider || "").trim() || "NewsUp";
  const showContact = settings.footer_show_contact === "1";
  const contactEmail = (settings.contact_email || "").trim();
  const contactPhone = (settings.contact_phone || "").trim();

  return (
    <footer className="bg-[#0f172a] text-[#cbd5e1] w-full mt-[48px] border-t-4 border-[#32c997]">
      <div className="newsup-container">
        <div className="pt-[34px] pb-[22px] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center px-3 py-1 rounded-lg bg-[#32c997] text-white font-extrabold text-[15px] tracking-tight">
              NEWSUP
            </span>
            <span className="text-[13.5px] text-slate-400">
              Cổng thông tin tin tức tổng hợp hiện đại, chính xác và cập nhật liên tục.
            </span>
          </div>
          {showContact && (contactPhone || contactEmail) && (
            <div className="text-[13px] text-slate-300 flex flex-wrap items-center gap-3">
              {contactPhone && <span>Hotline: <strong className="text-white">{contactPhone}</strong></span>}
              {contactEmail && <span>Email: <strong className="text-white">{contactEmail}</strong></span>}
            </div>
          )}
        </div>

        <div className="pb-[34px]">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-x-[28px]">
            {columns.map((col, idx) => {
              const isOpen = openCol === idx;
              const colLinks = col.links && col.links.length > 0 ? col.links : defaultColLinks;
              return (
                <div key={`${col.title}-${idx}`}>
                  <h4
                    className="m-0 pt-[26px] mb-[12px] text-[15px] font-bold text-white uppercase tracking-wide flex items-center justify-between sm:block cursor-pointer sm:cursor-default"
                    onClick={() => setOpenCol(isOpen ? null : idx)}
                  >
                    <span>{col.title}</span>
                    <span className="sm:hidden text-[14px] text-slate-300 font-normal">
                      {isOpen ? "−" : "+"}
                    </span>
                  </h4>
                  <ul
                    className={`m-0 p-0 list-none ${isOpen ? "block" : "hidden sm:block"}`}
                  >
                    {colLinks.map((lnk, linkIdx) => (
                      <li key={`${lnk.href}-${linkIdx}`} className="leading-[30px] m-0">
                        <Link
                          href={lnk.href}
                          className="text-[14px] text-slate-400 hover:text-[#32c997] font-normal transition-colors"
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
            © Bản quyền thuộc về{" "}
            <Link href="/" className="text-[#32c997] hover:text-white font-semibold">
              {copyrightOwner}
            </Link>{" "}
            | Cung cấp bởi{" "}
            <Link href="/" className="text-[#32c997] hover:text-white font-semibold">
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
