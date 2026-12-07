import React from "react";
import { fetchServerJson } from "@/lib/api";
import type { Category } from "@/lib/types";
import { SiteHeader } from "@/components/SiteHeader";
import { BreadcrumbBar } from "@/components/BreadcrumbBar";
import { SiteFooter } from "@/components/SiteFooter";
import { AccountLoginForm } from "@/components/AccountViews";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const menuRes = await fetchServerJson<{ categories: Category[] }>("/categories");
  const menuCategories = menuRes?.categories ?? [];

  return (
    <>
      <SiteHeader menuCategories={menuCategories} />
      <BreadcrumbBar items={[{ label: "Trang chủ", href: "/" }, { label: "Đăng nhập tài khoản" }]} />
      <main className="newsup-container pb-[50px]">
        <AccountLoginForm />
      </main>
      <SiteFooter menuCategories={menuCategories} />
    </>
  );
}
