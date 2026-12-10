"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { clientApi } from "./api";
import { readCookie, removeCookie, USER_HINT_COOKIE, writeCookie } from "./cookies";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  setSession: (user: User, expiresAt?: string | null) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const LEGACY_TOKEN_KEY = "newsup_user_token";
const LEGACY_SYNC_KEY = "newsup_auth_sync";
const AUTH_CHANNEL = "newsup_auth_sync";

function broadcastAuthChange() {
  if (typeof BroadcastChannel === "undefined") return;
  try {
    const channel = new BroadcastChannel(AUTH_CHANNEL);
    channel.postMessage({ type: "sync" });
    channel.close();
  } catch {
    // Bỏ qua nếu trình duyệt hạn chế BroadcastChannel
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const userRef = useRef<User | null>(null);
  const lastCheckAtRef = useRef(0);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  const redirectToLogin = useCallback(() => {
    if (typeof window === "undefined") return;
    const p = window.location.pathname;
    if (p !== "/account/login" && p !== "/account/register" && p !== "/account/forgot-password") {
      router.replace("/account/login");
    }
  }, [router]);

  useEffect(() => {
    let active = true;
    try {
      window.localStorage.removeItem(LEGACY_TOKEN_KEY);
      window.localStorage.removeItem(LEGACY_SYNC_KEY);
    } catch {
      // Bỏ qua nếu localStorage không khả dụng
    }

    const syncFromCookie = async (force = false) => {
      // Skip /auth/me for anonymous visitors when no session hint cookie exists
      if (!force && readCookie(USER_HINT_COOKIE) !== "1") {
        const wasLoggedIn = userRef.current !== null;
        if (active) {
          setExpiresAt(null);
          setUser(null);
          if (wasLoggedIn) {
            redirectToLogin();
          }
          setLoading(false);
        }
        return;
      }

      try {
        lastCheckAtRef.current = Date.now();
        const res = await clientApi<{ user: User; expires_at?: string | null }>("/auth/me");
        if (active) {
          writeCookie(USER_HINT_COOKIE, "1", 86400);
          setExpiresAt(res.expires_at ?? null);
          setUser(res.user);
        }
      } catch {
        removeCookie(USER_HINT_COOKIE);
        const wasLoggedIn = userRef.current !== null;
        if (active) {
          setExpiresAt(null);
          setUser(null);
          if (wasLoggedIn) {
            redirectToLogin();
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    const isProtectedAccountPage = window.location.pathname === "/account";
    Promise.resolve().then(() => void syncFromCookie(isProtectedAccountPage));

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      try {
        channel = new BroadcastChannel(AUTH_CHANNEL);
        channel.onmessage = () => {
          void syncFromCookie(false);
        };
      } catch {
        channel = null;
      }
    }

    return () => {
      active = false;
      channel?.close();
    };
  }, [redirectToLogin]);

  useEffect(() => {
    const onUnauthorized = () => {
      removeCookie(USER_HINT_COOKIE);
      if (!userRef.current) return;
      setExpiresAt(null);
      setUser(null);
      broadcastAuthChange();
      redirectToLogin();
    };
    window.addEventListener("newsup_user_unauthorized", onUnauthorized);
    return () => window.removeEventListener("newsup_user_unauthorized", onUnauthorized);
  }, [redirectToLogin]);

  useEffect(() => {
    if (!user) return;

    const verifySession = () => {
      if (Date.now() - lastCheckAtRef.current < 5000) return;
      lastCheckAtRef.current = Date.now();
      void clientApi<{ user: User; expires_at?: string | null }>("/auth/me")
        .then((res) => {
          setExpiresAt(res.expires_at ?? null);
          setUser(res.user);
        })
        .catch(() => {
          setExpiresAt(null);
          setUser(null);
          broadcastAuthChange();
          redirectToLogin();
        });
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        verifySession();
      }
    };

    window.addEventListener("focus", verifySession);
    document.addEventListener("visibilitychange", onVisibility);

    let expiryTimer: number | undefined;
    if (expiresAt) {
      const expiresMs = Date.parse(expiresAt);
      if (!Number.isNaN(expiresMs)) {
        const delay = Math.max(0, expiresMs - Date.now()) + 1000;
        if (delay <= 2_147_483_647) {
          expiryTimer = window.setTimeout(() => {
            lastCheckAtRef.current = 0;
            verifySession();
          }, delay);
        }
      }
    }

    return () => {
      window.removeEventListener("focus", verifySession);
      document.removeEventListener("visibilitychange", onVisibility);
      if (expiryTimer !== undefined) {
        window.clearTimeout(expiryTimer);
      }
    };
  }, [user, expiresAt, redirectToLogin]);

  const setSession = (nextUser: User, nextExpiresAt?: string | null) => {
    writeCookie(USER_HINT_COOKIE, "1", 86400);
    setExpiresAt(nextExpiresAt ?? null);
    setUser(nextUser);
    broadcastAuthChange();
  };

  const logout = async () => {
    await clientApi("/auth/logout", { method: "POST" }).catch(() => undefined);
    removeCookie(USER_HINT_COOKIE);
    setExpiresAt(null);
    setUser(null);
    broadcastAuthChange();
  };

  const refreshUser = async () => {
    try {
      lastCheckAtRef.current = Date.now();
      const res = await clientApi<{ user: User; expires_at?: string | null }>("/auth/me");
      writeCookie(USER_HINT_COOKIE, "1", 86400);
      setExpiresAt(res.expires_at ?? null);
      setUser(res.user);
      broadcastAuthChange();
    } catch {
      removeCookie(USER_HINT_COOKIE);
      const wasLoggedIn = userRef.current !== null;
      setExpiresAt(null);
      setUser(null);
      if (wasLoggedIn) {
        broadcastAuthChange();
        redirectToLogin();
      }
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, setSession, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
