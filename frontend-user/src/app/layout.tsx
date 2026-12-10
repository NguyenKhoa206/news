import type { Metadata } from "next";
import { Suspense } from "react";
import { Be_Vietnam_Pro, Source_Serif_4 } from "next/font/google";
import "./globals.css";
import { fetchServerJson } from "@/lib/api";
import { AuthProvider } from "@/lib/auth-context";
import { SiteSettingsProvider } from "@/lib/settings-context";
import { ResponsiveDemoBar } from "@/components/ResponsiveDemoBar";
import { RouteProgressBar } from "@/components/RouteProgressBar";
import { SupportChatWidget } from "@/components/SupportChatWidget";
import { CookieConsentProvider } from "@/components/CookieConsent";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const sourceSerif = Source_Serif_4({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-serif",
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
  const settingsRes = await fetchServerJson<{ settings?: Record<string, string | null> }>("/settings", {
    revalidate: 60,
    tags: ["portal", "settings"],
  });

  return (
    <html
      lang="vi"
      className={`${beVietnamPro.variable} ${sourceSerif.variable}`}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        <SiteSettingsProvider initialSettings={settingsRes?.settings ?? {}}>
          <CookieConsentProvider>
            <AuthProvider>
              <Suspense fallback={null}>
                <RouteProgressBar />
              </Suspense>
              <ResponsiveDemoBar>
                {children}
                <SupportChatWidget />
              </ResponsiveDemoBar>
            </AuthProvider>
          </CookieConsentProvider>
        </SiteSettingsProvider>
      </body>
    </html>
  );
}
