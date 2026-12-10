export const USER_HINT_COOKIE = "newsup_user_logged_in";
export const VIEWED_ARTICLES_COOKIE = "newsup_viewed_articles";
export const COOKIE_CONSENT_COOKIE = "newsup_cookie_consent";
export const SUPPORT_VISITOR_COOKIE = "newsup_support_visitor_token";
export const COOKIE_CONSENT_EVENT = "newsup_cookie_consent_change";
export const COOKIE_CONSENT_TTL_SECONDS = 180 * 86400; // 180 ngày

export interface CookieConsentPreferences {
  necessary: true;
  functional: boolean;
  analytics: boolean;
  updatedAt?: string;
}

export type CookieCategory = "necessary" | "functional" | "analytics";

export function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const prefix = `${name}=`;
  const parts = document.cookie.split("; ");
  for (const part of parts) {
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

export function writeCookie(name: string, value: string, maxAgeSeconds: number): void {
  if (typeof document === "undefined") return;
  const secureFlag = window.location.protocol === "https:" ? "; Secure" : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Max-Age=${maxAgeSeconds}; Path=/; SameSite=Lax${secureFlag}`;
}

export function removeCookie(name: string): void {
  writeCookie(name, "", 0);
}

export function parseCookieConsent(raw: string): CookieConsentPreferences | null {
  if (!raw || raw === "unset" || raw === "ssr") return null;
  try {
    const parsed = JSON.parse(raw) as Partial<CookieConsentPreferences>;
    if (typeof parsed !== "object" || parsed === null) return null;
    return {
      necessary: true,
      functional: Boolean(parsed.functional),
      analytics: Boolean(parsed.analytics),
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function readCookieConsent(): CookieConsentPreferences | null {
  return parseCookieConsent(readCookie(COOKIE_CONSENT_COOKIE));
}

export function hasCookiePermission(category: CookieCategory): boolean {
  if (category === "necessary") return true;
  const consent = readCookieConsent();
  return Boolean(consent?.[category]);
}

export function writeCookieConsent(prefs: {
  functional: boolean;
  analytics: boolean;
}): CookieConsentPreferences {
  const payload: CookieConsentPreferences = {
    necessary: true,
    functional: prefs.functional,
    analytics: prefs.analytics,
    updatedAt: new Date().toISOString(),
  };

  writeCookie(COOKIE_CONSENT_COOKIE, JSON.stringify(payload), COOKIE_CONSENT_TTL_SECONDS);

  if (!payload.functional) {
    removeCookie(SUPPORT_VISITOR_COOKIE);
  }
  if (!payload.analytics) {
    removeCookie(VIEWED_ARTICLES_COOKIE);
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(COOKIE_CONSENT_EVENT));
  }

  return payload;
}
