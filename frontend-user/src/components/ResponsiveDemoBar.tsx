"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";

type ViewportMode = "desktop" | "tablet" | "mobile";

const subscribeNoop = () => () => {};

export function ResponsiveDemoBar({ children }: { children: React.ReactNode }) {
  const isEmbedded = useSyncExternalStore(
    subscribeNoop,
    () => window.self !== window.top,
    () => false
  );
  const cmsHref = useSyncExternalStore(
    subscribeNoop,
    () => `${window.location.protocol}//${window.location.hostname}:5173`,
    () => "http://localhost:5173"
  );

  const [barVisible, setBarVisible] = useState(true);
  const [mode, setMode] = useState<ViewportMode>("desktop");
  const [iframeSrc, setIframeSrc] = useState("/");

  if (isEmbedded || !barVisible) {
    return <>{children}</>;
  }

  const selectMode = (next: ViewportMode) => {
    if (next !== "desktop" && typeof window !== "undefined") {
      setIframeSrc(window.location.href);
    }
    setMode(next);
  };

  const frameWidth = mode === "mobile" ? "375px" : mode === "tablet" ? "1024px" : "100%";

  return (
    <>
      <div className="sapo-demo-header" role="region" aria-label="Thanh chuyển đổi giao diện thiết bị">
        <div className="sapo-demo-inner">
          <div className="sapo-demo-left">
            <Link
              href="/"
              onClick={() => setMode("desktop")}
              className="sapo-demo-back"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z" />
              </svg>
              <span>Quay về xem chi tiết</span>
            </Link>
          </div>

          <div className="sapo-demo-devices">
            <button
              type="button"
              onClick={() => selectMode("desktop")}
              className={`sapo-device-btn ${mode === "desktop" ? "active" : ""}`}
              aria-pressed={mode === "desktop"}
            >
              <svg width="18" height="18" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M14 0H2C.897 0 0 .897 0 2v8c0 1.103.897 2 2 2h4.667v2h-2c-.552 0-1 .447-1 1 0 .553.448 1 1 1h6.667c.552 0 1-.447 1-1 0-.553-.448-1-1-1h-2v-2H14c1.104 0 2-.897 2-2V2c0-1.103-.896-2-2-2zM2 10V2h12v8H2z" />
              </svg>
              <span>Desktop</span>
            </button>

            <button
              type="button"
              onClick={() => selectMode("mobile")}
              className={`sapo-device-btn ${mode === "mobile" ? "active" : ""}`}
              aria-pressed={mode === "mobile"}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M18.7 0H6.3C5.6 0 5 .6 5 1.3v21.3c0 .8.6 1.4 1.3 1.4h12.3c.7 0 1.4-.587 1.4-1.287V1.3c0-.7-.6-1.3-1.3-1.3zm-6.2 22.6c-.7 0-1.3-.6-1.3-1.3 0-.7.6-1.3 1.3-1.3.7 0 1.3.6 1.3 1.3 0 .7-.6 1.3-1.3 1.3zm4.5-4c0 .2-.2.4-.4.4H8.4c-.2 0-.4-.2-.4-.4V3.4c0-.2.2-.4.4-.4h8.1c.3 0 .5.2.5.4v15.2z" />
              </svg>
              <span>Mobile</span>
            </button>

            <button
              type="button"
              onClick={() => selectMode("tablet")}
              className={`sapo-device-btn ${mode === "tablet" ? "active" : ""}`}
              aria-pressed={mode === "tablet"}
            >
              <svg width="18" height="18" viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
                <path d="M37 0h-28c-2.76 0-5 2.24-5 5v38c0 2.76 2.24 5 5 5h28c2.76 0 5-2.24 5-5v-38c0-2.76-2.24-5-5-5zm-14 46c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm15-8h-30v-32h30v32z" />
              </svg>
              <span>Tablet</span>
            </button>
          </div>

          <div className="sapo-demo-right">
            <a
              href={cmsHref}
              target="_blank"
              rel="noreferrer"
              className="sapo-demo-cta"
            >
              Chọn giao diện này
            </a>
            <button
              type="button"
              onClick={() => {
                setMode("desktop");
                setBarVisible(false);
              }}
              aria-label="Đóng thanh xem trước thiết bị"
              className="sapo-demo-close"
              title="Đóng thanh chuyển đổi thiết bị"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {mode === "desktop" ? (
        <div>{children}</div>
      ) : (
        <div className="sapo-preview-stage">
          <div className="sapo-preview-frame-wrap" style={{ width: frameWidth }}>
            <iframe
              src={iframeSrc}
              title={`NewsUp Preview (${mode})`}
              className="sapo-preview-iframe"
            />
          </div>
        </div>
      )}
    </>
  );
}
