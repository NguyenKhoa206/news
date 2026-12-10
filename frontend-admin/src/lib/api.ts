const LEGACY_TOKEN_KEY = "newsup_cms_token";
export const ADMIN_HINT_COOKIE = "newsup_cms_logged_in";
let sessionActive = false;

export function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const prefix = `${name}=`;
  for (const part of document.cookie.split("; ")) {
    if (part.startsWith(prefix)) {
      try {
        return decodeURIComponent(part.slice(prefix.length));
      } catch {
        return part.slice(prefix.length);
      }
    }
  }
  return "";
}

export function clearAdminHintCookie(): void {
  if (typeof document === "undefined") return;
  const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${ADMIN_HINT_COOKIE}=; Max-Age=0; Path=/; SameSite=Lax${secureFlag}`;
}

const getCache = new Map<string, { data: unknown; ts: number }>();
const inflightGet = new Map<string, Promise<unknown>>();
const PREFETCH_TTL_MS = 15_000;

function normalizeCacheKey(path: string): string {
  return path.endsWith("?") ? path.slice(0, -1) : path;
}

export function clearAdminApiCache(): void {
  getCache.clear();
  inflightGet.clear();
}

export function peekAdminCache<T>(path: string): T | undefined {
  const entry = getCache.get(normalizeCacheKey(path));
  return entry ? (entry.data as T) : undefined;
}

export function clearLegacyStoredToken(): void {
  try {
    window.localStorage.removeItem(LEGACY_TOKEN_KEY);
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

export function setSessionActive(active: boolean): void {
  clearAdminApiCache();
  sessionActive = active;
  clearLegacyStoredToken();
  if (!active) {
    clearAdminHintCookie();
  }
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function getVisibleMemberEmail(email?: string | null): string | null {
  const trimmed = (email || "").trim();
  if (!trimmed || trimmed.endsWith("@social.newsup.local")) {
    return null;
  }
  return trimmed;
}

export function getSocialProviderLabel(provider?: string | null): string | null {
  if (provider === "facebook") return "Facebook";
  if (provider === "google") return "Google";
  return null;
}

export function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export async function adminApi<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const method = (rest.method || "GET").toUpperCase();
  const cacheKey = normalizeCacheKey(path);
  const canDedupeGet = method === "GET" && token === undefined && !rest.signal;

  if (canDedupeGet) {
    const pending = inflightGet.get(cacheKey);
    if (pending) {
      return pending as Promise<T>;
    }
  } else if (method !== "GET") {
    clearAdminApiCache();
  }

  const runFetch = async (): Promise<T> => {
    const reqHeaders = new Headers(headers);
    reqHeaders.set("Accept", "application/json");
    reqHeaders.set("X-Newsup-Client", "admin");
    if (!(rest.body instanceof FormData) && !reqHeaders.has("Content-Type")) {
      reqHeaders.set("Content-Type", "application/json");
    }
    if (token) {
      reqHeaders.set("Authorization", `Bearer ${token}`);
    }

    const res = await fetch(`/api/v1${path}`, {
      ...rest,
      credentials: "include",
      headers: reqHeaders,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && path !== "/admin/auth/login") {
        setSessionActive(false);
        window.dispatchEvent(new Event("newsup_cms_unauthorized"));
      }
      throw new Error(data?.message || "Yêu cầu API thất bại.");
    }

    if (method === "GET" && token === undefined) {
      getCache.set(cacheKey, { data, ts: Date.now() });
    } else if (method !== "GET") {
      clearAdminApiCache();
    }

    return data as T;
  };

  if (!canDedupeGet) {
    return runFetch();
  }

  const promise = runFetch().finally(() => {
    inflightGet.delete(cacheKey);
  });
  inflightGet.set(cacheKey, promise);
  return promise;
}

const ROUTE_PREFETCH_ENDPOINTS: Record<string, string[]> = {
  "/": ["/admin/dashboard"],
  "/articles": ["/admin/articles/placement", "/admin/articles?page=1&per_page=20", "/admin/categories"],
  "/rss-sources": ["/admin/rss-sources"],
  "/categories": ["/admin/categories"],
  "/tags": ["/admin/tags"],
  "/comments": ["/admin/comments?page=1&per_page=15"],
  "/chats": ["/admin/chats?page=1&per_page=20"],
  "/banners": ["/admin/banners"],
  "/newsletter": ["/admin/newsletter?page=1&per_page=20"],
  "/roles": ["/admin/roles", "/admin/permissions/tree"],
  "/users": ["/admin/admins", "/admin/roles"],
  "/members": ["/admin/members"],
  "/logs": ["/admin/logs?page=1&per_page=20"],
};

export function prefetchAdminRoute(routePath: string): void {
  if (!sessionActive) return;
  const endpoints = ROUTE_PREFETCH_ENDPOINTS[routePath];
  if (!endpoints) return;
  const now = Date.now();
  for (const ep of endpoints) {
    const key = normalizeCacheKey(ep);
    const cached = getCache.get(key);
    if (cached && now - cached.ts < PREFETCH_TTL_MS) continue;
    void adminApi(ep).catch(() => undefined);
  }
}

export async function uploadMediaFile(
  file: File
): Promise<{ url: string; full_url: string; media?: { width?: number | null; height?: number | null } }> {
  const form = new FormData();
  form.append("file", file);
  return adminApi<{ url: string; full_url: string; media?: { width?: number | null; height?: number | null } }>(
    "/admin/upload",
    {
      method: "POST",
      body: form,
    }
  );
}

export async function downloadAuthenticatedCsv(path: string, filename: string): Promise<void> {
  const res = await fetch(`/api/v1${path}`, {
    credentials: "include",
    headers: { "X-Newsup-Client": "admin" },
  });
  if (!res.ok) {
    if (res.status === 401) {
      setSessionActive(false);
      window.dispatchEvent(new Event("newsup_cms_unauthorized"));
    }
    throw new Error("Không thể tải tệp CSV.");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
