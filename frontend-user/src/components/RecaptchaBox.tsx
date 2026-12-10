"use client";

import React, { useEffect, useRef } from "react";

interface GrecaptchaApi {
  ready: (cb: () => void) => void;
  render: (
    container: HTMLElement,
    params: {
      sitekey: string;
      callback?: (token: string) => void;
      "expired-callback"?: () => void;
      "error-callback"?: () => void;
    }
  ) => number;
  reset: (widgetId?: number) => void;
}

declare global {
  interface Window {
    grecaptcha?: GrecaptchaApi;
  }
}

let recaptchaScriptPromise: Promise<GrecaptchaApi> | null = null;

function loadRecaptchaScript(): Promise<GrecaptchaApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("No window"));
  }
  if (window.grecaptcha?.render) {
    return new Promise((resolve) => {
      window.grecaptcha!.ready(() => resolve(window.grecaptcha!));
    });
  }
  if (!recaptchaScriptPromise) {
    recaptchaScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src^="https://www.google.com/recaptcha/api.js"]'
      );
      const onLoaded = () => {
        if (!window.grecaptcha) {
          reject(new Error("grecaptcha unavailable"));
          return;
        }
        window.grecaptcha.ready(() => resolve(window.grecaptcha!));
      };
      if (existing) {
        existing.addEventListener("load", onLoaded, { once: true });
        existing.addEventListener("error", () => reject(new Error("Failed to load reCAPTCHA")), { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://www.google.com/recaptcha/api.js?render=explicit&hl=vi";
      script.async = true;
      script.defer = true;
      script.onload = onLoaded;
      script.onerror = () => reject(new Error("Failed to load reCAPTCHA"));
      document.head.appendChild(script);
    });
  }
  return recaptchaScriptPromise;
}

interface RecaptchaBoxProps {
  siteKey: string;
  onTokenChange: (token: string) => void;
  resetSignal?: number;
}

export function RecaptchaBox({ siteKey, onTokenChange, resetSignal = 0 }: RecaptchaBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<number | null>(null);
  const onChangeRef = useRef(onTokenChange);

  useEffect(() => {
    onChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    if (!siteKey || !containerRef.current) return;
    let active = true;
    const target = containerRef.current;

    void loadRecaptchaScript()
      .then((api) => {
        if (!active || !target || widgetIdRef.current !== null) return;
        target.innerHTML = "";
        widgetIdRef.current = api.render(target, {
          sitekey: siteKey,
          callback: (token: string) => onChangeRef.current(token),
          "expired-callback": () => onChangeRef.current(""),
          "error-callback": () => onChangeRef.current(""),
        });
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [siteKey]);

  useEffect(() => {
    if (resetSignal <= 0 || widgetIdRef.current === null || !window.grecaptcha) return;
    window.grecaptcha.reset(widgetIdRef.current);
    onChangeRef.current("");
  }, [resetSignal]);

  if (!siteKey) return null;

  return (
    <div className="my-[14px]">
      <div ref={containerRef} />
    </div>
  );
}
