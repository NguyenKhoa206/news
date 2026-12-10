"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

export function RouteProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams.toString()}`;
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const delayTimerRef = useRef<number | null>(null);
  const trickleTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const failsafeTimerRef = useRef<number | null>(null);
  const shownRef = useRef(false);
  const prevRouteRef = useRef(routeKey);

  const clearTimers = () => {
    if (delayTimerRef.current !== null) {
      window.clearTimeout(delayTimerRef.current);
      delayTimerRef.current = null;
    }
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (failsafeTimerRef.current !== null) {
      window.clearTimeout(failsafeTimerRef.current);
      failsafeTimerRef.current = null;
    }
  };

  useEffect(() => {
    const finish = () => {
      const wasShown = shownRef.current;
      shownRef.current = false;
      clearTimers();
      if (!wasShown) {
        setVisible(false);
        setProgress(0);
        return;
      }
      setProgress(100);
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 180);
    };

    const start = () => {
      clearTimers();
      shownRef.current = false;
      // Delay reveal by 75ms so instant prefetched ISR swaps never flash a progress bar
      delayTimerRef.current = window.setTimeout(() => {
        delayTimerRef.current = null;
        shownRef.current = true;
        setVisible(true);
        setProgress(28);
        trickleTimerRef.current = window.setInterval(() => {
          setProgress((prev) => (prev < 88 ? Math.min(88, prev + (88 - prev) * 0.25) : prev));
        }, 140);
      }, 75);
      failsafeTimerRef.current = window.setTimeout(finish, 5000);
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) {
        return;
      }
      const target = e.target as Element | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }

      const rawHref = anchor.getAttribute("href") || "";
      if (!rawHref || rawHref.startsWith("#") || rawHref.startsWith("mailto:") || rawHref.startsWith("tel:")) {
        return;
      }

      let dest: URL;
      try {
        dest = new URL(anchor.href, window.location.href);
      } catch {
        return;
      }

      if (dest.origin !== window.location.origin) return;
      if (dest.pathname.startsWith("/api/")) return;

      const current = `${window.location.pathname}${window.location.search}`;
      const next = `${dest.pathname}${dest.search}`;
      if (next !== current) {
        start();
      }
    };

    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      clearTimers();
    };
  }, []);

  useEffect(() => {
    if (prevRouteRef.current === routeKey) return;
    prevRouteRef.current = routeKey;
    const wasShown = shownRef.current;
    shownRef.current = false;
    clearTimers();
    const t1 = window.setTimeout(() => {
      if (!wasShown) {
        setVisible(false);
        setProgress(0);
        return;
      }
      setProgress(100);
      hideTimerRef.current = window.setTimeout(() => {
        setVisible(false);
        setProgress(0);
      }, 180);
    }, 0);

    return () => {
      window.clearTimeout(t1);
    };
  }, [routeKey]);

  return (
    <div
      className="fixed top-0 left-0 right-0 h-[2px] z-[90] pointer-events-none transition-opacity duration-150"
      style={{ opacity: visible ? 1 : 0 }}
      aria-hidden="true"
    >
      <div
        className="h-full bg-gradient-to-r from-[#169c70] via-[#32c997] to-[#5eead4] shadow-[0_0_8px_rgba(50,201,151,0.45)] transition-[width] duration-150 ease-out"
        style={{ width: `${progress}%` }}
      />
    </div>
  );
}
