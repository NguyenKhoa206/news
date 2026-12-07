import { ChevronLeft, ChevronRight } from "lucide-react";

interface PaginationBarProps {
  currentPage: number;
  lastPage: number;
  total?: number;
  unitLabel?: string;
  onPageChange: (page: number) => void;
  compact?: boolean;
}

type PageItem = number | "ellipsis-left" | "ellipsis-right";

function buildPageItems(currentPage: number, lastPage: number): PageItem[] {
  if (lastPage <= 7) {
    return Array.from({ length: lastPage }, (_, i) => i + 1);
  }

  const items: PageItem[] = [1];
  let start = Math.max(2, currentPage - 1);
  let end = Math.min(lastPage - 1, currentPage + 1);

  if (currentPage <= 3) {
    start = 2;
    end = 4;
  } else if (currentPage >= lastPage - 2) {
    start = lastPage - 3;
    end = lastPage - 1;
  }

  if (start > 2) {
    items.push("ellipsis-left");
  }
  for (let p = start; p <= end; p++) {
    items.push(p);
  }
  if (end < lastPage - 1) {
    items.push("ellipsis-right");
  }
  items.push(lastPage);
  return items;
}

export function PaginationBar({
  currentPage,
  lastPage,
  total,
  unitLabel,
  onPageChange,
  compact = false,
}: PaginationBarProps) {
  if (lastPage <= 1) return null;

  const items = buildPageItems(currentPage, lastPage);

  const controls = (
    <nav aria-label="Phân trang" style={{ display: "flex", gap: 4, flexWrap: "wrap", alignItems: "center" }}>
      <button
        type="button"
        disabled={currentPage <= 1}
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        className="cms-btn cms-btn-secondary cms-btn-sm"
        aria-label="Trang trước"
      >
        <ChevronLeft size={14} />
        <span>Trước</span>
      </button>

      {items.map((item) => {
        if (typeof item !== "number") {
          return (
            <span
              key={item}
              aria-hidden="true"
              style={{
                padding: "0 6px",
                fontSize: 13,
                color: "#6c7781",
                userSelect: "none",
              }}
            >
              …
            </span>
          );
        }

        const isActive = item === currentPage;
        return (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            aria-label={`Trang ${item}`}
            aria-current={isActive ? "page" : undefined}
            className={`cms-btn cms-btn-sm ${isActive ? "cms-btn-primary" : "cms-btn-secondary"}`}
            style={{ minWidth: 32, padding: "0 8px", fontVariantNumeric: "tabular-nums" }}
          >
            {item}
          </button>
        );
      })}

      <button
        type="button"
        disabled={currentPage >= lastPage}
        onClick={() => onPageChange(Math.min(lastPage, currentPage + 1))}
        className="cms-btn cms-btn-secondary cms-btn-sm"
        aria-label="Trang sau"
      >
        <span>Sau</span>
        <ChevronRight size={14} />
      </button>
    </nav>
  );

  if (compact) {
    return controls;
  }

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 10,
        marginTop: 14,
      }}
    >
      <span style={{ fontSize: 13, color: "#6c7781", fontVariantNumeric: "tabular-nums" }}>
        Trang {currentPage} / {lastPage}
        {typeof total === "number" ? ` (${total.toLocaleString("vi-VN")}${unitLabel ? ` ${unitLabel}` : ""})` : ""}
      </span>
      {controls}
    </div>
  );
}
