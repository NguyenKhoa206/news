const TOKEN_KEY = "newsup_cms_token";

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

export function getStoredToken(): string | null {
  return window.localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null): void {
  clearAdminApiCache();
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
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
    const authToken = token !== undefined ? token : getStoredToken();
    const reqHeaders = new Headers(headers);
    reqHeaders.set("Accept", "application/json");
    if (!(rest.body instanceof FormData) && !reqHeaders.has("Content-Type")) {
      reqHeaders.set("Content-Type", "application/json");
    }
    if (authToken) {
      reqHeaders.set("Authorization", `Bearer ${authToken}`);
    }

    const res = await fetch(`/api/v1${path}`, {
      ...rest,
      headers: reqHeaders,
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (res.status === 401 && authToken) {
        setStoredToken(null);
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
  "/categories": ["/admin/categories"],
  "/tags": ["/admin/tags"],
  "/comments": ["/admin/comments?page=1&per_page=15"],
  "/banners": ["/admin/banners"],
  "/newsletter": ["/admin/newsletter?page=1&per_page=20"],
  "/roles": ["/admin/roles", "/admin/permissions/tree"],
  "/users": ["/admin/admins", "/admin/roles"],
  "/members": ["/admin/members"],
  "/logs": ["/admin/logs?page=1&per_page=20"],
};

export function prefetchAdminRoute(routePath: string): void {
  if (!getStoredToken()) return;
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
  const authToken = getStoredToken();
  const res = await fetch(`/api/v1${path}`, {
    headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
  });
  if (!res.ok) {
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
