import type { Metadata } from "next";
import { Open_Sans, Roboto_Condensed } from "next/font/google";
import "./globals.css";
import { fetchServerJson } from "@/lib/api";
import { AuthProvider } from "@/lib/auth-context";
import { SiteSettingsProvider } from "@/lib/settings-context";
import { ResponsiveDemoBar } from "@/components/ResponsiveDemoBar";
import { SupportChatWidget } from "@/components/SupportChatWidget";

export const dynamic = "force-dynamic";

const openSans = Open_Sans({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700"],
  variable: "--font-open-sans",
  display: "swap",
});

const robotoCondensed = Roboto_Condensed({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
  variable: "--font-roboto-condensed",
  display: "swap",
});

export const metadata: Metadata = {
  title: "NewsUp — Cổng Tin tức Tổng hợp",
  description: "Cổng thông tin tin tức NewsUp: Tin tức, Thể thao, Du lịch, Sức mạnh số, Chuyện lạ.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const settingsRes = await fetchServerJson<{ settings?: Record<string, string | null> }>("/settings");

  return (
    <html
      lang="vi"
      className={`${openSans.variable} ${robotoCondensed.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <SiteSettingsProvider initialSettings={settingsRes?.settings ?? {}}>
          <AuthProvider>
            <ResponsiveDemoBar>
              {children}
              <SupportChatWidget />
            </ResponsiveDemoBar>
          </AuthProvider>
        </SiteSettingsProvider>
      </body>
    </html>
  );
}
