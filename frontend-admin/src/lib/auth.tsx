import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ADMIN_HINT_COOKIE, adminApi, clearLegacyStoredToken, readCookie, setSessionActive } from "./api";
import type { RoleCode, User } from "./types";

interface AuthContextValue {
  user: User | null;
  permissions: string[];
  loading: boolean;
  login: (email: string, password: string, recaptchaToken?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (...roles: RoleCode[]) => boolean;
  hasPermission: (...slugs: string[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isAdminAccount(user: User | null | undefined): boolean {
  if (!user) return false;
  if (user.account_type) {
    return user.account_type === "admin";
  }
  const roleCode = user.role?.code;
  return Boolean(roleCode && roleCode !== "reader" && roleCode !== "member");
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const lastCheckAtRef = useRef(0);

  const refreshUser = useCallback(async () => {
    lastCheckAtRef.current = Date.now();
    const res = await adminApi<{ user: User; expires_at?: string | null }>("/admin/auth/me");
    if (!isAdminAccount(res.user)) {
      setSessionActive(false);
      setExpiresAt(null);
      setUser(null);
    } else {
      setSessionActive(true);
      setExpiresAt(res.expires_at ?? null);
      setUser(res.user);
    }
  }, []);

  useEffect(() => {
    let active = true;
    clearLegacyStoredToken();
    if (readCookie(ADMIN_HINT_COOKIE) !== "1") {
      setSessionActive(false);
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve().then(async () => {
      try {
        lastCheckAtRef.current = Date.now();
        const res = await adminApi<{ user: User; expires_at?: string | null }>("/admin/auth/me");
        if (!isAdminAccount(res.user)) {
          setSessionActive(false);
          if (active) {
            setExpiresAt(null);
            setUser(null);
          }
        } else {
          setSessionActive(true);
          if (active) {
            setExpiresAt(res.expires_at ?? null);
            setUser(res.user);
          }
        }
      } catch {
        setSessionActive(false);
        if (active) {
          setExpiresAt(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      setSessionActive(false);
      setExpiresAt(null);
      setUser(null);
    };
    window.addEventListener("newsup_cms_unauthorized", onUnauthorized);
    return () => window.removeEventListener("newsup_cms_unauthorized", onUnauthorized);
  }, []);

  useEffect(() => {
    if (!user) return;

    const verifySession = () => {
      if (Date.now() - lastCheckAtRef.current < 5000) return;
      void refreshUser().catch(() => {
        setSessionActive(false);
        setExpiresAt(null);
        setUser(null);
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
            void refreshUser().catch(() => {
              setSessionActive(false);
              setExpiresAt(null);
              setUser(null);
            });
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
  }, [user, expiresAt, refreshUser]);

  const login = async (email: string, password: string, recaptchaToken?: string) => {
    const res = await adminApi<{ user: User; expires_at?: string | null }>("/admin/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: email.trim(),
        password,
        recaptcha_token: recaptchaToken || undefined,
      }),
    });

    if (!isAdminAccount(res.user)) {
      await adminApi("/admin/auth/logout", { method: "POST" }).catch(() => undefined);
      setSessionActive(false);
      setExpiresAt(null);
      throw new Error("Tài khoản này không có quyền truy cập CMS quản trị.");
    }

    setSessionActive(true);
    setExpiresAt(res.expires_at ?? null);
    setUser(res.user);
  };

  const logout = async () => {
    await adminApi("/admin/auth/logout", { method: "POST" }).catch(() => undefined);
    setSessionActive(false);
    setExpiresAt(null);
    setUser(null);
  };

  const permissions = user?.permissions ?? [];

  const hasRole = (...roles: RoleCode[]) => {
    if (!user) return false;
    if (user.roles?.some((r) => roles.includes(r.name))) {
      return true;
    }
    const code = user.role?.code;
    return Boolean(code && roles.includes(code));
  };

  const hasPermission = (...slugs: string[]) => {
    if (!user) return false;
    if (slugs.length === 0) return true;
    return slugs.some((slug) => permissions.includes(slug));
  };

  return (
    <AuthContext.Provider
      value={{ user, permissions, loading, login, logout, refreshUser, hasRole, hasPermission }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
