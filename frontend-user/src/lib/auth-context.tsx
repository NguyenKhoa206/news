"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { clientApi } from "./api";
import type { User } from "./types";

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  setSession: (user: User, token: string) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const TOKEN_KEY = "newsup_user_token";
const SYNC_KEY = "newsup_auth_sync";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const syncFromStorage = async () => {
      const stored = window.localStorage.getItem(TOKEN_KEY);
      if (!stored) {
        if (active) {
          setToken(null);
          setUser(null);
          setLoading(false);
        }
        return;
      }
      try {
        const res = await clientApi<{ user: User }>("/auth/me", { token: stored });
        if (active) {
          setToken(stored);
          setUser(res.user);
        }
      } catch {
        window.localStorage.removeItem(TOKEN_KEY);
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    Promise.resolve().then(() => void syncFromStorage());
    const onStorage = (e: StorageEvent) => {
      if (e.key === null || e.key === TOKEN_KEY || e.key === SYNC_KEY) {
        void syncFromStorage();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const setSession = (nextUser: User, nextToken: string) => {
    window.localStorage.setItem(TOKEN_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
  };

  const logout = async () => {
    if (token) {
      await clientApi("/auth/logout", { method: "POST", token }).catch(() => undefined);
    }
    window.localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  };

  const refreshUser = async () => {
    if (!token) return;
    const res = await clientApi<{ user: User }>("/auth/me", { token });
    setUser(res.user);
    window.localStorage.setItem(SYNC_KEY, String(Date.now()));
  };

  return (
    <AuthContext.Provider value={{ user, token, loading, setSession, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
