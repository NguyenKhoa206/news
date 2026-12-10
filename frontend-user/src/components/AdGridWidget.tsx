import React from "react";
import type { Banner } from "@/lib/types";
import { SafeImg } from "./SafeImg";

export function AdGridWidget({ banners }: { banners: Banner[] }) {
  return (
    <div className="mb-[24px] bg-white rounded-2xl border border-[#e2e8f0] p-[20px]">
      <h2 className="title-module-main">Quảng cáo</h2>
      {banners.length === 0 ? (
        <div className="grid grid-cols-2 gap-[14px]">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="w-full aspect-square rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-[14px]">
          {banners.slice(0, 4).map((b) => (
            <a
              key={b.id}
              href={b.target_url || "#"}
              title={b.title}
              className="block w-full rounded-xl bg-slate-100 overflow-hidden border border-[#e2e8f0] hover:shadow-md transition-shadow"
            >
              <SafeImg
                src={b.image_url}
                alt={b.title}
                loading="lazy"
                decoding="async"
                className="w-full aspect-square object-cover block"
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
