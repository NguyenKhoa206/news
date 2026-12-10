"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { clientApi } from "./api";

type SiteSettingsMap = Record<string, string | null>;

const SiteSettingsContext = createContext<SiteSettingsMap>({});
const SETTINGS_REFRESH_COOLDOWN_MS = 60_000;

export function SiteSettingsProvider({
  initialSettings,
  children,
}: {
  initialSettings: SiteSettingsMap;
  children: React.ReactNode;
}) {
  const [settings, setSettings] = useState<SiteSettingsMap>(initialSettings);
  const lastFetchedAtRef = useRef(0);

  useEffect(() => {
    // initialSettings just came from RootLayout SSR/ISR; record baseline timestamp
    lastFetchedAtRef.current = Date.now();
  }, []);

  const refreshSettings = useCallback(async () => {
    const now = Date.now();
    if (now - lastFetchedAtRef.current < SETTINGS_REFRESH_COOLDOWN_MS) {
      return;
    }
    lastFetchedAtRef.current = now;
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
