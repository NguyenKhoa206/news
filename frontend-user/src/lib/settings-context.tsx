"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { clientApi } from "./api";

type SiteSettingsMap = Record<string, string | null>;

const SiteSettingsContext = createContext<SiteSettingsMap>({});

export function SiteSettingsProvider({
  initialSettings,
  children,
}: {
  initialSettings: SiteSettingsMap;
  children: React.ReactNode;
}) {
  const [settings, setSettings] = useState<SiteSettingsMap>(initialSettings);
  const pathname = usePathname();

  const refreshSettings = useCallback(async () => {
    try {
      const res = await clientApi<{ settings?: SiteSettingsMap }>("/settings", {
        cache: "no-store",
      });
      if (res.settings) {
        setSettings(res.settings);
      }
    } catch {
      // Keep current settings on transient network error
    }
  }, []);

  useEffect(() => {
    let active = true;
    clientApi<{ settings?: SiteSettingsMap }>("/settings", {
      cache: "no-store",
    })
      .then((res) => {
        if (active && res.settings) {
          setSettings(res.settings);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    const onFocusOrVisible = () => {
      if (document.visibilityState === "hidden") return;
      void refreshSettings();
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [refreshSettings]);

  return (
    <SiteSettingsContext.Provider value={settings}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings(): SiteSettingsMap {
  return useContext(SiteSettingsContext);
}
