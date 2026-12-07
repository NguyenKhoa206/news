"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useSiteSettings } from "@/lib/settings-context";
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
    <footer className="bg-[#ffffff] w-full mt-[30px]">
      <div className="newsup-container">
        <div className="border-t-[2px] border-[#ebebea] pt-[0px] pb-[30px]">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-x-[30px]">
            {columns.map((col, idx) => {
              const isOpen = openCol === idx;
              const colLinks = col.links && col.links.length > 0 ? col.links : defaultColLinks;
              return (
                <div key={`${col.title}-${idx}`}>
                  <h4
                    className="m-0 pt-[30px] mb-[15px] text-[18px] font-bold text-[#2f3e42] leading-normal flex items-center justify-between sm:block cursor-pointer sm:cursor-default"
                    onClick={() => setOpenCol(isOpen ? null : idx)}
                  >
                    <span className="text-[#0c0c0c] font-bold">{col.title}</span>
                    <span className="sm:hidden text-[14px] text-[#0c0c0c] font-normal">
                      {isOpen ? "−" : "+"}
                    </span>
                  </h4>
                  <ul
                    className={`m-0 p-0 list-none ${isOpen ? "block" : "hidden sm:block"}`}
                  >
                    {colLinks.map((lnk, linkIdx) => (
                      <li key={`${lnk.href}-${linkIdx}`} className="leading-[32px] m-0">
                        <Link
                          href={lnk.href}
                          className="text-[16px] text-[#a9acb0] hover:text-[#32c997] font-normal"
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
      <div className="border-t border-[#e8ecf0] py-[5px] leading-[40px] text-[14px]">
        <div className="newsup-container flex flex-wrap items-center justify-between text-center sm:text-left gap-x-4">
          <div className="w-full sm:w-auto text-[#0c0c0c]">
            © Bản quyền thuộc về{" "}
            <Link href="/" className="text-[#32c997] hover:text-[#333333]">
              {copyrightOwner}
            </Link>{" "}
            | Cung cấp bởi{" "}
            <Link href="/" className="text-[#32c997] hover:text-[#333333]">
              {providerName}
            </Link>
          </div>
          {showContact && (contactPhone || contactEmail) && (
            <div className="w-full sm:w-auto text-[#0c0c0c] text-[13px]">
              {contactPhone && <span>Hotline: {contactPhone}</span>}
              {contactPhone && contactEmail && <span className="mx-2">|</span>}
              {contactEmail && <span>Email: {contactEmail}</span>}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
