import React, { createContext, useContext, useEffect, useState } from "react";
import { adminApi, getStoredToken, setStoredToken } from "./api";
import type { RoleCode, User } from "./types";

interface AuthContextValue {
  user: User | null;
  permissions: string[];
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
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
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      return;
    }
    const res = await adminApi<{ user: User }>("/auth/me", { token });
    if (!isAdminAccount(res.user)) {
      setStoredToken(null);
      setUser(null);
    } else {
      setUser(res.user);
    }
  };

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      const token = getStoredToken();
      if (!token) {
        if (active) setLoading(false);
        return;
      }
      try {
        const res = await adminApi<{ user: User }>("/auth/me", { token });
        if (!isAdminAccount(res.user)) {
          setStoredToken(null);
          if (active) setUser(null);
        } else if (active) {
          setUser(res.user);
        }
      } catch {
        setStoredToken(null);
        if (active) setUser(null);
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
      setUser(null);
    };
    window.addEventListener("newsup_cms_unauthorized", onUnauthorized);
    return () => window.removeEventListener("newsup_cms_unauthorized", onUnauthorized);
  }, []);

  const login = async (email: string, password: string) => {
    const res = await adminApi<{ user: User; token: string }>("/admin/auth/login", {
      method: "POST",
      token: null,
      body: JSON.stringify({ email: email.trim(), password }),
    });

    if (!isAdminAccount(res.user)) {
      await adminApi("/auth/logout", { method: "POST", token: res.token }).catch(() => undefined);
      throw new Error("Tài khoản này không có quyền truy cập CMS quản trị.");
    }

    setStoredToken(res.token);
    setUser(res.user);
  };

  const logout = async () => {
    await adminApi("/auth/logout", { method: "POST" }).catch(() => undefined);
    setStoredToken(null);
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
