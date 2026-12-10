export function formatNewsDate(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function enhanceArticleHtml(html: string): string {
  if (!html) return "";
  let imgIndex = 0;
  let normalized = html
    .replace(/<\/?(?:meta|source)\b[^>]*>/gi, "")
    .replace(/<picture\b[^>]*>|<\/picture>/gi, "")
    .replace(/(<div[^>]*\bclass=["'][^"']*\bfig-picture\b[^"']*["'][^>]*)\s+style=["'][^"']*["']/gi, "$1");

  normalized = normalized.replace(/<img\b([^>]*)>/gi, (_full, rawAttrs: string) => {
    const idx = imgIndex++;
    let attrs = rawAttrs;
    const isCustomSize = /\bdata-custom-size\s*=\s*["']1["']/i.test(attrs);

    attrs = attrs.replace(/\s+(?:data-srcset|srcset|intrinsicsize|w|h|loading|decoding)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
    if (!isCustomSize) {
      attrs = attrs.replace(/\s+(?:width|height)\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
      attrs = attrs.replace(
        /\s+style\s*=\s*(["'])([^"']*)\1/gi,
        (_m, q: string, css: string) => {
          const kept = css
            .split(";")
            .map((d) => d.trim())
            .filter((d) => {
              if (!d) return false;
              const prop = d.split(":")[0]?.trim().toLowerCase();
              return !["position", "top", "left", "right", "bottom", "max-height", "width", "height"].includes(prop);
            });
          return kept.length > 0 ? ` style=${q}${kept.join("; ")}${q}` : "";
        }
      );
    }

    if (!/\breferrerpolicy\s*=/i.test(attrs)) {
      attrs += ' referrerpolicy="no-referrer"';
    }
    attrs += ' decoding="async"';
    if (idx === 0) {
      if (!/\bfetchpriority\s*=/i.test(attrs)) {
        attrs += ' fetchpriority="high"';
      }
    } else {
      attrs += ' loading="lazy"';
    }
    return `<img${attrs}>`;
  });

  return normalized;
}

export async function getPrewarmSlugs({
  includeCategories = true,
  limit = 25,
}: {
  includeCategories?: boolean;
  limit?: number;
} = {}): Promise<Array<{ slug: string }>> {
  const home = await fetchServerJson<{
    menuCategories?: Array<{ slug: string; children?: Array<{ slug: string }> }>;
    heroArticles?: Array<{ slug: string }>;
    homeSections?: Array<{ articles?: Array<{ slug: string }> }>;
    hotArticles?: Array<{ slug: string }>;
    latestArticles?: Array<{ slug: string }>;
  }>("/home", { revalidate: false });

  if (!home) return [];

  const slugs = new Set<string>();
  const addSlug = (slug?: string) => {
    if (slug && slugs.size < limit) {
      slugs.add(slug);
    }
  };

  if (includeCategories) {
    for (const cat of home.menuCategories ?? []) {
      addSlug(cat.slug);
      for (const child of cat.children ?? []) {
        addSlug(child.slug);
      }
    }
  }

  for (const art of home.heroArticles ?? []) addSlug(art.slug);
  for (const art of home.hotArticles ?? []) addSlug(art.slug);
  for (const art of home.latestArticles ?? []) addSlug(art.slug);
  for (const sec of home.homeSections ?? []) {
    for (const art of sec.articles ?? []) addSlug(art.slug);
  }

  return Array.from(slugs, (slug) => ({ slug }));
}

export function serverApiBase(): string {
  return (process.env.API_INTERNAL_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
}

export interface ServerFetchOptions {
  revalidate?: number | false;
  tags?: string[];
}

export async function fetchServerJson<T>(
  path: string,
  options: ServerFetchOptions = {}
): Promise<T | null> {
  const { revalidate = 60, tags } = options;

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fetchInit: RequestInit & { next?: { revalidate?: number; tags?: string[] } } =
        revalidate === false
          ? {
              cache: "no-store",
              headers: { Accept: "application/json", Connection: "close" },
              signal: AbortSignal.timeout(20000),
            }
          : {
              next: {
                revalidate,
                tags: tags && tags.length > 0 ? tags : ["portal"],
              },
              headers: { Accept: "application/json", Connection: "close" },
              signal: AbortSignal.timeout(20000),
            };

      const res = await fetch(`${serverApiBase()}/api/v1${path}`, fetchInit);
      if (res.status === 404) {
        return null;
      }
      if (!res.ok) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 250));
          continue;
        }
        return null;
      }
      return (await res.json()) as T;
    } catch {
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 250));
        continue;
      }
      return null;
    }
  }
  return null;
}

export async function clientApi<T>(
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const reqHeaders = new Headers(headers);
  reqHeaders.set("Accept", "application/json");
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
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !path.startsWith("/auth/login") &&
      !path.startsWith("/auth/register") &&
      !path.startsWith("/auth/recover") &&
      !path.startsWith("/auth/reset-password") &&
      path !== "/auth/me"
    ) {
      window.dispatchEvent(new Event("newsup_user_unauthorized"));
    }
    throw new Error(data?.message || "Yêu cầu thất bại.");
  }
  return data as T;
}
