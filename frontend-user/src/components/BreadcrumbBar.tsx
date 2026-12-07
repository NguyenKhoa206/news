import React from "react";
import Link from "next/link";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function BreadcrumbBar({ items }: { items: BreadcrumbItem[] }) {
  return (
    <section className="mb-[30px] bg-transparent">
      <div className="newsup-container">
        <ul className="m-0 py-[20px] border-t border-b border-[#f3f3f3] list-none text-[14px] leading-[24px] flex flex-wrap items-center gap-[6px]">
          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            return (
              <React.Fragment key={`${item.label}-${idx}`}>
                {idx > 0 && <span className="text-[#898989] px-[4px]">&gt;</span>}
                <li>
                  {isLast || !item.href ? (
                    <span className="text-[#32c997]">{item.label}</span>
                  ) : (
                    <Link href={item.href} className="text-[#898989] hover:text-[#32c997]">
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
