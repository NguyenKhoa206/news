import React from "react";
import Link from "next/link";

interface PaginationBarProps {
  currentPage: number;
  lastPage: number;
  makeHref: (page: number) => string;
}

export function PaginationBar({ currentPage, lastPage, makeHref }: PaginationBarProps) {
  if (lastPage <= 1) return null;

  const pages: number[] = [];
  for (let i = 1; i <= lastPage; i++) {
    pages.push(i);
  }

  return (
    <div className="my-[28px] flex justify-center sm:justify-end">
      <ul className="m-0 p-0 list-none inline-flex items-center gap-1.5">
        {currentPage > 1 && (
          <li>
            <Link
              href={makeHref(currentPage - 1)}
              className="inline-flex items-center justify-center min-w-[38px] h-[38px] rounded-lg bg-white border border-[#e2e8f0] px-3 text-[14px] font-semibold text-[#334155] hover:bg-[#32c997] hover:border-[#32c997] hover:text-white transition-colors"
            >
              &laquo;
            </Link>
          </li>
        )}

        {pages.map((p) => {
          const active = p === currentPage;
          return (
            <li key={p}>
              <Link
                href={makeHref(p)}
                className={`inline-flex items-center justify-center min-w-[38px] h-[38px] rounded-lg border px-3 text-[14px] font-semibold transition-colors ${
                  active
                    ? "bg-[#32c997] border-[#32c997] text-white shadow-sm"
                    : "bg-white border-[#e2e8f0] text-[#334155] hover:bg-[#ecfdf6] hover:border-[#32c997] hover:text-[#169c70]"
                }`}
              >
                {p}
              </Link>
            </li>
          );
        })}

        {currentPage < lastPage && (
          <li>
            <Link
              href={makeHref(currentPage + 1)}
              className="inline-flex items-center justify-center min-w-[38px] h-[38px] rounded-lg bg-white border border-[#e2e8f0] px-3 text-[14px] font-semibold text-[#334155] hover:bg-[#32c997] hover:border-[#32c997] hover:text-white transition-colors"
            >
              &raquo;
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}
