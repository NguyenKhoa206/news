import React from "react";
import type { Banner } from "@/lib/types";

export function AdGridWidget({ banners }: { banners: Banner[] }) {
  return (
    <div className="pb-[30px]">
      <h2 className="title-module-main">Quảng cáo</h2>
      {banners.length === 0 ? (
        <div className="grid grid-cols-2 gap-[30px]">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="w-full aspect-square bg-[#c4c4c4]" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-[30px]">
          {banners.slice(0, 4).map((b) => (
            <a
              key={b.id}
              href={b.target_url || "#"}
              title={b.title}
              className="block w-full bg-[#ebebeb] overflow-hidden"
            >
              <img
                src={b.image_url}
                alt={b.title}
                className="w-full aspect-square object-cover block"
              />
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
