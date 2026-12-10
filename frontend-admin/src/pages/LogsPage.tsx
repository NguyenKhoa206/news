import { useCallback, useEffect, useState } from "react";
import { Eye, History, RotateCcw, X } from "lucide-react";
import { adminApi, formatDateTime, peekAdminCache } from "../lib/api";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";
import type { AdminLogItem, Paginated } from "../lib/types";
import { PaginationBar } from "../components/PaginationBar";

const MODULE_LABELS: Record<string, string> = {
  articles: "Bài viết",
  rss: "Nguồn tin RSS",
  categories: "Chuyên mục",
  tags: "Thẻ bài viết",
  comments: "Bình luận",
  chats: "Tin nhắn hỗ trợ",
  banners: "Banner quảng cáo",
  newsletter: "Bản tin Newsletter",
  settings: "Cài đặt & Giao diện",
  roles: "Vai trò & Phân quyền",
  admins: "Quản trị viên",
  members: "Độc giả",
  profile: "Hồ sơ & Mật khẩu",
};

const ACTION_LABELS: Record<string, { label: string; cls: string }> = {
  create: { label: "Tạo mới", cls: "cms-badge-green" },
  update: { label: "Cập nhật", cls: "cms-badge-amber" },
  delete: { label: "Xóa", cls: "cms-badge-red" },
  publish: { label: "Xuất bản / Ẩn", cls: "cms-badge-amber" },
  moderate: { label: "Duyệt bình luận", cls: "cms-badge-amber" },
  reply: { label: "Trả lời", cls: "cms-badge-green" },
  fetch: { label: "Đồng bộ RSS", cls: "cms-badge-green" },
  fetch_all: { label: "Đồng bộ tất cả RSS", cls: "cms-badge-green" },
};

const FIELD_LABELS: Record<string, string> = {
  title: "Tiêu đề",
  name: "Tên",
  slug: "Đường dẫn",
  status: "Trạng thái",
  username: "Tên đăng nhập",
  display_name: "Tên hiển thị",
  full_name: "Họ và tên",
  email: "Email",
  phone: "Số điện thoại",
  gender: "Giới tính",
  bio: "Giới thiệu",
  description: "Mô tả",
  role_title: "Vai trò",
  is_featured: "Ghim Hero",
  featured_order: "Vị trí Hero",
  hero_slot_label: "Vị trí hiển thị Hero",
  is_hot: "Tin hot",
  hot_order: "Vị trí Tin hot",
  is_active: "Kích hoạt",
  content: "Nội dung",
  article_title: "Bài viết",
  permission_slugs: "Danh sách quyền",
  password_changed: "Đổi mật khẩu",
  mem_code: "Mã thành viên",
};

const VALUE_LABELS: Record<string, string> = {
  active: "Hoạt động",
  locked: "Bị khóa",
  pending: "Chờ duyệt",
  published: "Đã xuất bản",
  draft: "Bản nháp",
  hidden: "Đã ẩn",
  approved: "Đã duyệt",
  rejected: "Từ chối",
  unsubscribed: "Đã hủy đăng ký",
  male: "Nam",
  female: "Nữ",
  other: "Khác",
};

function formatFieldValue(val: unknown): string {
  if (val === null || val === undefined || val === "") return "—";
  if (typeof val === "boolean") return val ? "Có" : "Không";
  if (Array.isArray(val)) return val.length === 0 ? "Không có" : `${val.length} mục (${val.join(", ")})`;
  const text = String(val);
  return VALUE_LABELS[text] ?? text;
}

function resolveActorDisplay(log: AdminLogItem): { name: string; role: string; badgeCls: string } {
  const name =
    log.actor_name ||
    (log.admin ? log.admin.display_name : null) ||
    (log.member ? log.member.full_name : null) ||
    "Hệ thống";

  const role =
    log.actor_role ||
    (log.actor_type === "member" ? "Người dùng (Độc giả)" : log.actor_type === "guest" ? "Khách" : "Quản trị viên");

  const badgeCls =
    log.actor_type === "member"
      ? "cms-badge-green"
      : log.actor_type === "guest"
        ? "cms-badge-amber"
        : "cms-badge-gray";

  return { name, role, badgeCls };
}

function renderSnapshotRows(snapshot?: Record<string, unknown> | null) {
  if (!snapshot) {
    return <div style={{ color: "#6c7781", fontSize: 13 }}>Không có dữ liệu</div>;
  }
  const entries = Object.entries(snapshot).filter(
    ([key, val]) => !["role_id", "depart_id", "article_id", "parent_id", "category_id", "avatar", "action", "swapped_with", "swapped_to", "article_comment_count", "password_reset"].includes(key) && val !== undefined
  );
  if (entries.length === 0) {
    return <div style={{ color: "#6c7781", fontSize: 13 }}>Không có dữ liệu chi tiết</div>;
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {entries.map(([key, val]) => (
        <div
          key={key}
          style={{
            display: "flex",
            justifyContent: "space-between",
            gap: 10,
            fontSize: 13,
            borderBottom: "1px solid #eef1f4",
            paddingBottom: 5,
          }}
        >
          <span style={{ color: "#6c7781", fontWeight: 600 }}>{FIELD_LABELS[key] ?? key}</span>
          <span style={{ color: "#2f3e42", textAlign: "right", wordBreak: "break-word" }}>
            {formatFieldValue(val)}
          </span>
        </div>
      ))}
    </div>
  );
}

export function LogsPage() {
  const initialLogsCache = peekAdminCache<{
    logs: Paginated<AdminLogItem>;
    roles?: string[];
  }>("/admin/logs?page=1&per_page=20");
  const [logs, setLogs] = useState<Paginated<AdminLogItem> | null>(() => initialLogsCache?.logs ?? null);
  const [roleOptions, setRoleOptions] = useState<string[]>(() => initialLogsCache?.roles ?? []);
  const [loading, setLoading] = useState(() => !initialLogsCache?.logs);
  const [error, setError] = useState<string | null>(null);
  const [selectedLog, setSelectedLog] = useState<AdminLogItem | null>(null);

  useEscapeDismiss(Boolean(selectedLog), () => setSelectedLog(null));

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [actorType, setActorType] = useState("");
  const [actorRole, setActorRole] = useState("");
  const [moduleFilter, setModuleFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "20" });
      if (debouncedSearch) qs.set("search", debouncedSearch);
      if (actorType) qs.set("actor_type", actorType);
      if (actorRole) qs.set("actor_role", actorRole);
      if (moduleFilter) qs.set("module", moduleFilter);
      if (actionFilter) qs.set("action", actionFilter);
      if (dateFrom) qs.set("date_from", dateFrom);
      if (dateTo) qs.set("date_to", dateTo);

      const res = await adminApi<{
        logs: Paginated<AdminLogItem>;
        roles?: string[];
      }>(`/admin/logs?${qs.toString()}`);

      setLogs(res.logs);
      if (res.roles) {
        setRoleOptions(res.roles);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể tải lịch sử thay đổi.");
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, actorType, actorRole, moduleFilter, actionFilter, dateFrom, dateTo]);

  useEffect(() => {
    void Promise.resolve().then(() => loadLogs());
  }, [loadLogs]);

  const resetFilters = () => {
    setSearch("");
    setActorType("");
    setActorRole("");
    setModuleFilter("");
    setActionFilter("");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  return (
    <div>
      <div className="cms-page-header">
        <div>
          <h1 className="cms-page-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <History size={22} />
            <span>Lịch sử thay đổi</span>
          </h1>
        </div>
        <button type="button" onClick={resetFilters} className="cms-btn cms-btn-secondary">
          <RotateCcw size={15} />
          <span>Đặt lại bộ lọc</span>
        </button>
      </div>

      <div className="cms-card" style={{ marginBottom: 16 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
            gap: 10,
            alignItems: "end",
          }}
        >
          <div>
            <label className="cms-label">Tìm kiếm</label>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Tên người dùng, nội dung..."
              className="cms-input"
            />
          </div>

          <div>
            <label className="cms-label">Nhóm người thực hiện</label>
            <select
              value={actorType}
              onChange={(e) => {
                setActorType(e.target.value);
                setPage(1);
              }}
              className="cms-select"
            >
              <option value="">Tất cả</option>
              <option value="admin">Quản trị &amp; Nhân sự CMS</option>
              <option value="member">Người dùng (Độc giả)</option>
              <option value="guest">Khách vãng lai</option>
            </select>
          </div>

          <div>
            <label className="cms-label">Vai trò</label>
            <select
              value={actorRole}
              onChange={(e) => {
                setActorRole(e.target.value);
                setPage(1);
              }}
              className="cms-select"
            >
              <option value="">Tất cả vai trò</option>
              {roleOptions.map((roleName) => (
                <option key={roleName} value={roleName}>
                  {roleName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="cms-label">Mục thay đổi</label>
            <select
              value={moduleFilter}
              onChange={(e) => {
                setModuleFilter(e.target.value);
                setPage(1);
              }}
              className="cms-select"
            >
              <option value="">Tất cả mục</option>
              {Object.entries(MODULE_LABELS).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="cms-label">Thao tác</label>
            <select
              value={actionFilter}
              onChange={(e) => {
                setActionFilter(e.target.value);
                setPage(1);
              }}
              className="cms-select"
            >
              <option value="">Tất cả thao tác</option>
              {Object.entries(ACTION_LABELS).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="cms-label">Từ ngày</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="cms-input"
            />
          </div>

          <div>
            <label className="cms-label">Đến ngày</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="cms-input"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="cms-alert-err" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}

      <div className="cms-card">
        {loading && !logs ? (
          <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
            <div className="cms-skeleton-bar" style={{ width: "44%" }} />
            <div className="cms-skeleton-bar" style={{ width: "100%", height: 180 }} />
          </div>
        ) : !logs || logs.data.length === 0 ? (
          <div style={{ color: "#6c7781" }}>Chưa có bản ghi thay đổi nào phù hợp bộ lọc.</div>
        ) : (
          <>
            <div className={loading ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
              <table className="cms-table">
                <thead>
                  <tr>
                    <th>Thời gian</th>
                    <th>Người thực hiện &amp; Vai trò</th>
                    <th>Mục</th>
                    <th>Thao tác</th>
                    <th>Nội dung thay đổi</th>
                    <th style={{ textAlign: "right" }}>Chi tiết</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.data.map((log) => {
                    const actor = resolveActorDisplay(log);
                    const actionMeta = ACTION_LABELS[log.action] ?? {
                      label: log.action,
                      cls: "cms-badge-gray",
                    };
                    return (
                      <tr key={log.id}>
                        <td style={{ whiteSpace: "nowrap", color: "#6c7781" }}>
                          {formatDateTime(log.created_at)}
                        </td>
                        <td>
                          <div style={{ fontWeight: 700, color: "#2f3e42" }}>{actor.name}</div>
                          <span className={`cms-badge ${actor.badgeCls}`} style={{ marginTop: 3 }}>
                            {actor.role}
                          </span>
                        </td>
                        <td>
                          <span className="cms-badge cms-badge-gray">
                            {MODULE_LABELS[log.module] ?? log.module}
                          </span>
                        </td>
                        <td>
                          <span className={`cms-badge ${actionMeta.cls}`}>{actionMeta.label}</span>
                        </td>
                        <td style={{ maxWidth: 320 }}>
                          {log.summary || MODULE_LABELS[log.module] || "Thay đổi dữ liệu"}
                        </td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            onClick={() => setSelectedLog(log)}
                            className="cms-btn cms-btn-secondary cms-btn-sm"
                            title="Xem chi tiết thay đổi"
                            aria-label={`Xem chi tiết thay đổi #${log.id}`}
                          >
                            <Eye size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <PaginationBar
              currentPage={logs.current_page}
              lastPage={logs.last_page}
              total={logs.total}
              unitLabel="thay đổi"
              onPageChange={(nextPage) => setPage(nextPage)}
            />
          </>
        )}
      </div>

      {selectedLog && (
        <div
          className="cms-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedLog(null);
          }}
        >
          <div className="cms-modal" style={{ maxWidth: 740 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 18, color: "#2f3e42" }}>
                Chi tiết thay đổi
              </h2>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại chi tiết thay đổi"
              >
                <X size={15} />
              </button>
            </div>

            {(() => {
              const actor = resolveActorDisplay(selectedLog);
              return (
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
                    gap: 8,
                    padding: 12,
                    background: "#f8fafb",
                    border: "1px solid #e2e6ea",
                    fontSize: 13,
                    marginBottom: 14,
                  }}
                >
                  <div>
                    <strong>Người thực hiện:</strong> {actor.name}
                  </div>
                  <div>
                    <strong>Vai trò:</strong> {actor.role}
                  </div>
                  <div>
                    <strong>Thời gian:</strong> {formatDateTime(selectedLog.created_at)}
                  </div>
                  <div>
                    <strong>Mục / Thao tác:</strong> {MODULE_LABELS[selectedLog.module] ?? selectedLog.module} ·{" "}
                    {ACTION_LABELS[selectedLog.action]?.label ?? selectedLog.action}
                  </div>
                  {selectedLog.summary && (
                    <div style={{ gridColumn: "1 / -1" }}>
                      <strong>Tóm tắt:</strong> {selectedLog.summary}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="cms-grid-2">
              <div style={{ border: "1px solid #e2e6ea", padding: 12, background: "#fafbfc" }}>
                <div className="cms-label" style={{ marginBottom: 8 }}>Trước khi thay đổi</div>
                {renderSnapshotRows(selectedLog.old_values)}
              </div>
              <div style={{ border: "1px solid #bcebd9", padding: 12, background: "#f2fbf8" }}>
                <div className="cms-label" style={{ marginBottom: 8, color: "#198761" }}>Sau khi thay đổi</div>
                {renderSnapshotRows(selectedLog.new_values)}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
