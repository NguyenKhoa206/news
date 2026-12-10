import React from "react";
import Link from "next/link";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function BreadcrumbBar({ items }: { items: BreadcrumbItem[] }) {
  return (
    <section className="mb-[24px] bg-white border-b border-[#e2e8f0]">
      <div className="newsup-container">
        <ul className="m-0 py-[13px] list-none text-[13px] leading-[20px] flex flex-wrap items-center gap-[6px]">
          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            return (
              <React.Fragment key={`${item.label}-${idx}`}>
                {idx > 0 && (
                  <span className="text-[#94a3b8] px-[2px]" aria-hidden="true">
                    ›
                  </span>
                )}
                <li>
                  {isLast || !item.href ? (
                    <span className="text-[#169c70] font-semibold line-clamp-1">{item.label}</span>
                  ) : (
                    <Link href={item.href} className="text-[#64748b] hover:text-[#169c70] font-medium">
                      {item.label}
                    </Link>
                  )}
                </li>
              </React.Fragment>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
