import React from "react";
import Link from "next/link";
import { fetchServerJson } from "@/lib/api";
import type { Category } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { BreadcrumbBar } from "@/components/BreadcrumbBar";
import { SiteFooter } from "@/components/SiteFooter";

export default async function NotFound() {
  const menuRes = await fetchServerJson<{ categories: Category[] }>("/categories");
  const menuCategories = menuRes?.categories ?? [];

  return (
    <>
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={[{ label: "Trang chủ", href: "/" }, { label: "Không tìm thấy trang" }]} />
      <main className="newsup-container py-[50px]">
        <div className="border border-[#e8ecf0] p-[35px] bg-[#ffffff] text-center max-w-[680px] mx-auto">
          <div className="text-[48px] font-bold text-[#32c997] leading-none mb-[12px]">404</div>
          <h1 className="text-[22px] font-bold text-[#2f3e42] mb-[10px]">
            Không tìm thấy nội dung yêu cầu
          </h1>
          <p className="text-[14px] text-[#898989] mb-[24px]">
            Bài viết hoặc chuyên mục này không tồn tại, đã bị ẩn hoặc đường dẫn đã thay đổi.
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn-newsup-primary">
              Về trang chủ
            </Link>
            <Link
              href="/search"
              className="inline-flex items-center px-[20px] h-[40px] border border-[#e8ecf0] text-[#2f3e42] text-[14px] hover:border-[#32c997] hover:text-[#32c997]"
            >
              Tìm kiếm bài viết
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter menuCategories={menuCategories} />
    </>
  );
}
