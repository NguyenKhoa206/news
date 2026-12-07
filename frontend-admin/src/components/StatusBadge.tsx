const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  published: { label: "Đã xuất bản", cls: "cms-badge cms-badge-green" },
  draft: { label: "Chờ duyệt", cls: "cms-badge cms-badge-amber" },
  hidden: { label: "Đã ẩn", cls: "cms-badge cms-badge-gray" },
  approved: { label: "Đã duyệt", cls: "cms-badge cms-badge-green" },
  pending: { label: "Chờ duyệt", cls: "cms-badge cms-badge-amber" },
  rejected: { label: "Từ chối", cls: "cms-badge cms-badge-red" },
  active: { label: "Hoạt động", cls: "cms-badge cms-badge-green" },
  locked: { label: "Đã khóa", cls: "cms-badge cms-badge-red" },
  unsubscribed: { label: "Đã hủy", cls: "cms-badge cms-badge-gray" },
};

export function StatusBadge({ status }: { status: string }) {
  const item = STATUS_MAP[status] ?? { label: status, cls: "cms-badge cms-badge-gray" };
  return <span className={item.cls}>{item.label}</span>;
}
