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
    <div className="my-[20px] flex justify-end">
      <ul className="m-0 p-0 list-none inline-flex items-center">
        {currentPage > 1 && (
          <li>
            <Link
              href={makeHref(currentPage - 1)}
              className="block bg-[#ffffff] border border-[#f3f3f3] px-[13px] py-[8px] mx-[4px] text-[14px] leading-[20px] text-[#333333] hover:bg-[#32c997] hover:border-[#32c997] hover:text-[#ffffff]"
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
                className={`block border px-[13px] py-[8px] mx-[4px] text-[14px] leading-[20px] ${
                  active
                    ? "bg-[#32c997] border-[#32c997] text-[#ffffff]"
                    : "bg-[#ffffff] border-[#f3f3f3] text-[#333333] hover:bg-[#32c997] hover:border-[#32c997] hover:text-[#ffffff]"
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
              className="block bg-[#ffffff] border border-[#f3f3f3] px-[13px] py-[8px] mx-[4px] text-[14px] leading-[20px] text-[#333333] hover:bg-[#32c997] hover:border-[#32c997] hover:text-[#ffffff]"
            >
              &raquo;
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}
