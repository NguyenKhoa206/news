import { useCallback, useEffect, useState } from "react";
import { KeyRound, Lock, Trash2, Unlock, UserCheck, X } from "lucide-react";
import { adminApi, formatDateTime, getSocialProviderLabel, getVisibleMemberEmail, peekAdminCache } from "../lib/api";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";
import { useAuth } from "../lib/auth";
import type { MemberItem } from "../lib/types";
import { StatusBadge } from "../components/StatusBadge";

export function MembersPage() {
  const { hasPermission } = useAuth();
  const canEdit = hasPermission("members.edit", "members.update");
  const canDelete = hasPermission("members.del");

  const cachedMembers = peekAdminCache<{ members: MemberItem[] }>("/admin/members")?.members;
  const [members, setMembers] = useState<MemberItem[]>(() => cachedMembers ?? []);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(() => !cachedMembers);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<MemberItem | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");

  useEscapeDismiss(Boolean(passwordTarget), () => setPasswordTarget(null));

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadMembers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (debouncedSearch) qs.set("search", debouncedSearch);
      if (statusFilter) qs.set("status", statusFilter);
      const path = qs.toString() ? `/admin/members?${qs.toString()}` : "/admin/members";
      const res = await adminApi<{ members: MemberItem[] }>(path);
      setMembers(res.members);
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải danh sách độc giả." });
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    void Promise.resolve().then(() => loadMembers());
  }, [loadMembers]);

  const handleToggleLock = async (m: MemberItem) => {
    const nextStatus = m.status === "active" ? "locked" : "active";
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; member: MemberItem }>(`/admin/members/${m.id}`, {
        method: "PUT",
        body: JSON.stringify({ status: nextStatus }),
      });
      setMembers((prev) => prev.map((item) => (item.id === m.id ? res.member : item)));
      setFeedback({ ok: true, text: `Đã ${nextStatus === "locked" ? "khóa" : "mở khóa"} độc giả ${m.full_name}.` });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể cập nhật trạng thái độc giả." });
    }
  };

  const openPasswordModal = (m: MemberItem) => {
    setPasswordTarget(m);
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordTarget) return;
    const pwd = newPassword.trim();
    if (pwd.length < 6) {
      setPasswordError("Mật khẩu mới phải có ít nhất 6 ký tự.");
      return;
    }
    if (pwd !== confirmPassword.trim()) {
      setPasswordError("Xác nhận mật khẩu không khớp.");
      return;
    }

    setSavingPassword(true);
    setPasswordError("");
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; member: MemberItem }>(`/admin/members/${passwordTarget.id}`, {
        method: "PUT",
        body: JSON.stringify({ password: pwd }),
      });
      setMembers((prev) => prev.map((item) => (item.id === passwordTarget.id ? res.member : item)));
      setFeedback({ ok: true, text: `Đã đổi mật khẩu cho độc giả ${passwordTarget.full_name} (@${passwordTarget.username}).` });
      setPasswordTarget(null);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Không thể đổi mật khẩu độc giả.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDelete = async (m: MemberItem) => {
    const contactLabel = getVisibleMemberEmail(m.email) || m.mem_code;
    if (!window.confirm(`Xóa tài khoản độc giả "${m.full_name}" (${contactLabel})? Bình luận đã đăng sẽ vẫn được giữ nguyên tên hiển thị.`)) {
      return;
    }
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string }>(`/admin/members/${m.id}`, { method: "DELETE" });
      setMembers((prev) => prev.filter((item) => item.id !== m.id));
      setFeedback({ ok: true, text: res.message });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể xóa độc giả." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <div>
          <h1 className="cms-page-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <UserCheck size={22} />
            <span>Quản lý Độc giả</span>
          </h1>
        </div>
      </div>

      <div className="cms-card" style={{ marginBottom: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo mã thành viên, họ tên, email, SĐT..."
          className="cms-input"
          style={{ maxWidth: 360 }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="cms-select"
          style={{ maxWidth: 190 }}
        >
          <option value="">Tất cả trạng thái</option>
          <option value="active">Hoạt động</option>
          <option value="locked">Bị khóa</option>
          <option value="pending">Chờ duyệt</option>
        </select>
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-card">
        {loading && members.length === 0 ? (
          <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
            <div className="cms-skeleton-bar" style={{ width: "38%" }} />
            <div className="cms-skeleton-bar" style={{ width: "100%", height: 150 }} />
          </div>
        ) : members.length === 0 ? (
          <div style={{ color: "#6c7781" }}>Chưa có tài khoản độc giả nào khớp điều kiện lọc.</div>
        ) : (
          <div className={loading ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
            <table className="cms-table">
              <thead>
                <tr>
                  <th>Mã TV</th>
                  <th>Họ tên &amp; Username</th>
                  <th>Email / SĐT</th>
                  <th>Bình luận</th>
                  <th>Trạng thái</th>
                  <th>Đăng nhập cuối</th>
                  <th style={{ textAlign: "right" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => {
                  const visibleEmail = getVisibleMemberEmail(m.email);
                  const providerLabel = getSocialProviderLabel(m.oauth_provider);

                  return (
                    <tr key={m.id}>
                      <td>
                        <span className="cms-badge cms-badge-gray">{m.mem_code}</span>
                      </td>
                      <td>
                        <strong>{m.full_name}</strong>
                        <div style={{ fontSize: 12, color: "#6c7781", display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                          {providerLabel ? (
                            <span
                              className="cms-badge"
                              style={{
                                background: m.oauth_provider === "facebook" ? "#e7f0ff" : "#f1f3f5",
                                color: m.oauth_provider === "facebook" ? "#1877f2" : "#374151",
                                borderColor: m.oauth_provider === "facebook" ? "#c8ddff" : "#d9dce6",
                              }}
                            >
                              {providerLabel}
                            </span>
                          ) : (
                            <span>@{m.username}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        {visibleEmail ? (
                          <div>{visibleEmail}</div>
                        ) : (
                          <div style={{ color: "#6c7781", fontStyle: "italic" }}>
                            Chưa liên kết email{providerLabel ? ` (${providerLabel})` : ""}
                          </div>
                        )}
                        {m.phone && <div style={{ fontSize: 12, color: "#6c7781" }}>{m.phone}</div>}
                      </td>
                      <td>{m.comments_count ?? 0}</td>
                      <td>
                        <StatusBadge status={m.status} />
                      </td>
                      <td style={{ color: "#6c7781" }}>{formatDateTime(m.last_login_at)}</td>
                      <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          {canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => openPasswordModal(m)}
                                className="cms-btn cms-btn-secondary cms-btn-sm"
                                title="Đổi mật khẩu"
                                aria-label={`Đổi mật khẩu cho ${m.full_name}`}
                              >
                                <KeyRound size={14} />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleToggleLock(m)}
                                className={`cms-btn cms-btn-sm ${m.status === "active" ? "cms-btn-secondary" : "cms-btn-primary"}`}
                                title={m.status === "active" ? "Khóa tài khoản" : "Mở khóa tài khoản"}
                                aria-label={`${m.status === "active" ? "Khóa" : "Mở khóa"} tài khoản ${m.full_name}`}
                              >
                                {m.status === "active" ? <Lock size={14} /> : <Unlock size={14} />}
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => void handleDelete(m)}
                              className="cms-btn cms-btn-danger cms-btn-sm"
                              title="Xóa độc giả"
                              aria-label={`Xóa độc giả ${m.full_name}`}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {passwordTarget && (
        <div
          className="cms-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPasswordTarget(null);
          }}
        >
          <div className="cms-modal" style={{ maxWidth: 460 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 17, color: "#2f3e42" }}>Đổi mật khẩu độc giả</h2>
              <button
                type="button"
                onClick={() => setPasswordTarget(null)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại đổi mật khẩu"
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ padding: "8px 12px", background: "#f8fafb", border: "1px solid #e2e6ea", fontSize: 13, color: "#6c7781", marginBottom: 12 }}>
              <strong style={{ color: "#2f3e42" }}>{passwordTarget.full_name}</strong> ·{" "}
              {getVisibleMemberEmail(passwordTarget.email) || getSocialProviderLabel(passwordTarget.oauth_provider) || passwordTarget.mem_code}
            </div>

            {passwordError && (
              <div className="cms-alert-err" style={{ marginBottom: 12 }}>
                {passwordError}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label htmlFor="member-new-pwd" className="cms-label">
                  Mật khẩu mới *
                </label>
                <input
                  id="member-new-pwd"
                  type="password"
                  required
                  minLength={6}
                  autoFocus
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="cms-input"
                />
              </div>

              <div>
                <label htmlFor="member-confirm-pwd" className="cms-label">
                  Xác nhận mật khẩu mới *
                </label>
                <input
                  id="member-confirm-pwd"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  className="cms-input"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
                <button type="button" onClick={() => setPasswordTarget(null)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={savingPassword} className="cms-btn cms-btn-primary">
                  {savingPassword ? "Đang lưu..." : "Đổi mật khẩu"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
