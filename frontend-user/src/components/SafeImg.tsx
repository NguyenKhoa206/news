"use client";

import React, { useState } from "react";

const FALLBACK_SVG =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" fill="none"><rect width="640" height="360" fill="#eef2f6"/><text x="50%" y="50%" dominant-baseline="middle" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="22" font-weight="700" letter-spacing="4">NEWSUP</text></svg>'
  );

type SafeImgProps = React.ImgHTMLAttributes<HTMLImageElement>;

/** Renders an external/local editorial image without hotlink referrer failures or broken-icon boxes. */
export function SafeImg({ src, alt = "", referrerPolicy = "no-referrer", onError, ...rest }: SafeImgProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const currentSrc = typeof src === "string" && src.trim() !== "" ? src : null;
  const resolvedSrc = !currentSrc || failedSrc === currentSrc ? FALLBACK_SVG : currentSrc;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...rest}
      src={resolvedSrc}
      alt={alt}
      referrerPolicy={referrerPolicy}
      onError={(e) => {
        if (currentSrc && failedSrc !== currentSrc) {
          setFailedSrc(currentSrc);
        }
        onError?.(e);
      }}
    />
  );
}
