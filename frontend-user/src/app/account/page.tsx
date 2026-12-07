import React from "react";
import { fetchServerJson } from "@/lib/api";
import type { Category } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { BreadcrumbBar } from "@/components/BreadcrumbBar";
import { SiteFooter } from "@/components/SiteFooter";
import { AccountProfilePanel } from "@/components/AccountViews";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const menuRes = await fetchServerJson<{ categories: Category[] }>("/categories");
  const menuCategories = menuRes?.categories ?? [];

  return (
    <>
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={[{ label: "Trang chủ", href: "/" }, { label: "Tài khoản" }]} />
      <main className="newsup-container pb-[50px]">
        <AccountProfilePanel />
      </main>
      <SiteFooter menuCategories={menuCategories} />
    </>
  );
}
