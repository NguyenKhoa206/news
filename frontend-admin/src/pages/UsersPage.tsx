import { useCallback, useEffect, useState } from "react";
import { Edit3, KeyRound, Plus, Trash2, X } from "lucide-react";
import { adminApi, formatDateTime, peekAdminCache } from "../lib/api";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";
import { useAuth } from "../lib/auth";
import type { Role, User } from "../lib/types";
import { StatusBadge } from "../components/StatusBadge";

interface AdminFormState {
  id?: number;
  role_id: number | null;
  username: string;
  email: string;
  display_name: string;
  phone: string;
  bio: string;
  status: "active" | "locked" | "pending";
  password: string;
}

export function UsersPage() {
  const { hasPermission, refreshUser, user: currentUser } = useAuth();
  const canAdd = hasPermission("admins.add");
  const canEdit = hasPermission("admins.edit", "admins.update");
  const canDelete = hasPermission("admins.del");

  const cachedAdminsRes = peekAdminCache<{ admins?: User[]; users?: User[] }>("/admin/admins");
  const cachedRolesRes = peekAdminCache<{ roles: Role[] }>("/admin/roles");

  const [users, setUsers] = useState<User[]>(() =>
    cachedAdminsRes ? (cachedAdminsRes.admins ?? cachedAdminsRes.users ?? []).filter((u) => !u.is_default) : []
  );
  const [roles, setRoles] = useState<Role[]>(() => cachedRolesRes?.roles ?? []);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(() => !(cachedAdminsRes && cachedRolesRes));
  const [modalOpen, setModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [passwordTarget, setPasswordTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [form, setForm] = useState<AdminFormState>({
    role_id: null,
    username: "",
    email: "",
    display_name: "",
    phone: "",
    bio: "",
    status: "active",
    password: "",
  });

  useEscapeDismiss(modalOpen || Boolean(passwordTarget), () => {
    setModalOpen(false);
    setPasswordTarget(null);
  });

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 200);
    return () => window.clearTimeout(t);
  }, [search]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (debouncedSearch) qs.set("search", debouncedSearch);
      const adminsPath = qs.toString() ? `/admin/admins?${qs.toString()}` : "/admin/admins";
      const [adminsRes, roleRes] = await Promise.all([
        adminApi<{ admins?: User[]; users: User[] }>(adminsPath),
        adminApi<{ roles: Role[] }>("/admin/roles"),
      ]);
      const list = (adminsRes.admins ?? adminsRes.users ?? []).filter((u) => !u.is_default);
      setUsers(list);
      setRoles(roleRes.roles);
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải danh sách quản trị viên." });
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    void Promise.resolve().then(() => loadData());
  }, [loadData]);

  const openCreate = () => {
    const defaultRoleId = roles.find((r) => r.name === "author")?.id ?? roles[0]?.id ?? null;
    setForm({
      role_id: defaultRoleId,
      username: "",
      email: "",
      display_name: "",
      phone: "",
      bio: "",
      status: "active",
      password: "",
    });
    setModalOpen(true);
  };

  const openEdit = (u: User) => {
    const currentRoleId = u.role_id ?? u.roles?.[0]?.id ?? u.role_ids?.[0] ?? null;

    setForm({
      id: u.id,
      role_id: currentRoleId,
      username: u.username,
      email: u.email,
      display_name: u.display_name || u.full_name,
      phone: u.phone || "",
      bio: u.bio || "",
      status: u.status,
      password: "",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.role_id) {
      setFeedback({ ok: false, text: "Vui lòng chọn duy nhất 1 vai trò cho tài khoản quản trị." });
      return;
    }
    const cleanPhone = form.phone.trim();
    if (cleanPhone !== "" && !/^0[0-9]{9}$/.test(cleanPhone)) {
      setFeedback({ ok: false, text: "Số điện thoại không hợp lệ (cần đúng 10 chữ số và bắt đầu bằng số 0)." });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      if (form.id) {
        const payload: Record<string, unknown> = {
          role_id: form.role_id,
          display_name: form.display_name,
          phone: cleanPhone || null,
          bio: form.bio || null,
          status: form.status,
        };
        if (form.password.trim()) {
          payload.password = form.password.trim();
        }
        const res = await adminApi<{ message: string }>(`/admin/admins/${form.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        if (currentUser && currentUser.id === form.id) {
          await refreshUser();
        }
        setFeedback({ ok: true, text: res.message });
      } else {
        const res = await adminApi<{ message: string }>("/admin/admins", {
          method: "POST",
          body: JSON.stringify({
            role_id: form.role_id,
            username: form.username,
            email: form.email,
            display_name: form.display_name,
            phone: cleanPhone || null,
            bio: form.bio || null,
            status: form.status,
            password: form.password,
          }),
        });
        setFeedback({ ok: true, text: res.message });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể lưu tài khoản quản trị." });
    } finally {
      setSubmitting(false);
    }
  };

  const openPasswordModal = (u: User) => {
    setPasswordTarget(u);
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
      await adminApi<{ message: string }>(`/admin/admins/${passwordTarget.id}`, {
        method: "PUT",
        body: JSON.stringify({ password: pwd }),
      });
      setFeedback({
        ok: true,
        text: `Đã đổi mật khẩu cho tài khoản ${passwordTarget.display_name || passwordTarget.full_name} (@${passwordTarget.username}).`,
      });
      setPasswordTarget(null);
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Không thể đổi mật khẩu tài khoản.");
    } finally {
      setSavingPassword(false);
    }
  };

  const handleDelete = async (u: User) => {
    if (!window.confirm(`Xóa tài khoản quản trị "@${u.username}"?`)) return;
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string }>(`/admin/admins/${u.id}`, { method: "DELETE" });
      setFeedback({ ok: true, text: res.message });
      await loadData();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể xóa tài khoản." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <div>
          <h1 className="cms-page-title">Quản trị viên</h1>
        </div>
        {canAdd && (
          <button type="button" onClick={openCreate} className="cms-btn cms-btn-primary">
            <Plus size={16} />
            <span>Thêm quản trị viên</span>
          </button>
        )}
      </div>

      <div className="cms-card" style={{ marginBottom: 16 }}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm theo tên hiển thị, username, email hoặc SĐT..."
          className="cms-input"
          style={{ maxWidth: 380 }}
        />
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-card">
        {loading && users.length === 0 ? (
          <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
            <div className="cms-skeleton-bar" style={{ width: "38%" }} />
            <div className="cms-skeleton-bar" style={{ width: "100%", height: 150 }} />
          </div>
        ) : (
          <div className={loading ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
            <table className="cms-table">
              <thead>
                <tr>
                  <th>Họ tên &amp; Tài khoản</th>
                  <th>Liên hệ</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Đăng nhập cuối</th>
                  <th style={{ textAlign: "right" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <strong>{u.display_name || u.full_name}</strong>
                      <div style={{ fontSize: 12, color: "#6c7781" }}>@{u.username}</div>
                    </td>
                    <td>
                      <div>{u.email}</div>
                      {u.phone && <div style={{ fontSize: 12, color: "#6c7781" }}>{u.phone}</div>}
                    </td>
                    <td>
                      <span className="cms-badge cms-badge-gray">
                        {u.roles?.[0]?.title || u.role?.name || "—"}
                      </span>
                    </td>
                    <td>
                      <StatusBadge status={u.status} />
                    </td>
                    <td style={{ color: "#6c7781" }}>{formatDateTime(u.last_login_at)}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => openPasswordModal(u)}
                              className="cms-btn cms-btn-secondary cms-btn-sm"
                              title="Đổi mật khẩu"
                              aria-label={`Đổi mật khẩu cho ${u.display_name || u.username}`}
                            >
                              <KeyRound size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              className="cms-btn cms-btn-secondary cms-btn-sm"
                              title="Chỉnh sửa"
                              aria-label={`Chỉnh sửa ${u.display_name || u.username}`}
                            >
                              <Edit3 size={14} />
                            </button>
                          </>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(u)}
                            className="cms-btn cms-btn-danger cms-btn-sm"
                            title="Xóa tài khoản"
                            aria-label={`Xóa tài khoản ${u.display_name || u.username}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div
          className="cms-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="cms-modal">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={{ margin: 0, fontSize: 18, color: "#2f3e42" }}>
                {form.id ? `Chỉnh sửa @${form.username}` : "Tạo tài khoản quản trị mới"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại quản trị viên"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {form.id ? (
                <div style={{ padding: "8px 12px", background: "#f8fafb", border: "1px solid #e2e6ea", fontSize: 13, color: "#6c7781" }}>
                  Tài khoản: <strong style={{ color: "#2f3e42" }}>@{form.username}</strong> · {form.email}
                </div>
              ) : (
                <div className="cms-form-row-2">
                  <div>
                    <label className="cms-label">Username *</label>
                    <input
                      type="text"
                      required
                      value={form.username}
                      onChange={(e) => setForm({ ...form, username: e.target.value })}
                      className="cms-input"
                    />
                  </div>
                  <div>
                    <label className="cms-label">Email *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="cms-input"
                    />
                  </div>
                </div>
              )}

              <div className="cms-form-row-2">
                <div>
                  <label className="cms-label">Tên hiển thị *</label>
                  <input
                    type="text"
                    required
                    value={form.display_name}
                    onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                    className="cms-input"
                  />
                </div>
                <div>
                  <label className="cms-label">Số điện thoại (10 số)</label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    pattern="0[0-9]{9}"
                    placeholder="VD: 0987654321"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })}
                    className="cms-input"
                  />
                </div>
              </div>

              <div>
                <label className="cms-label">Vai trò *</label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8, padding: 10, border: "1px solid #d5dbe1", background: "#fafbfc" }}>
                  {roles.map((r) => (
                    <label key={r.id} style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 13 }}>
                      <input
                        type="radio"
                        name="admin_role_id"
                        checked={form.role_id === r.id}
                        onChange={() => setForm((prev) => ({ ...prev, role_id: r.id }))}
                      />
                      <span>
                        <strong>{r.title || r.name}</strong>
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="cms-form-row-2">
                <div>
                  <label className="cms-label">Trạng thái</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as "active" | "locked" | "pending" })}
                    className="cms-select"
                  >
                    <option value="active">Hoạt động</option>
                    <option value="locked">Bị khóa</option>
                    <option value="pending">Chờ duyệt</option>
                  </select>
                </div>
                <div>
                  <label className="cms-label">{form.id ? "Mật khẩu mới (để trống nếu giữ nguyên)" : "Mật khẩu *"}</label>
                  <input
                    type="password"
                    required={!form.id}
                    minLength={6}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="cms-input"
                  />
                </div>
              </div>

              <div>
                <label className="cms-label">Giới thiệu ngắn</label>
                <textarea
                  rows={2}
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  className="cms-textarea"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                <button type="button" onClick={() => setModalOpen(false)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={submitting} className="cms-btn cms-btn-primary">
                  {submitting ? "Đang lưu..." : form.id ? "Lưu thay đổi" : "Tạo tài khoản"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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
              <h2 style={{ margin: 0, fontSize: 17, color: "#2f3e42" }}>Đổi mật khẩu tài khoản</h2>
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
              <strong style={{ color: "#2f3e42" }}>{passwordTarget.display_name || passwordTarget.full_name}</strong> (@{passwordTarget.username}) · {passwordTarget.email}
            </div>

            {passwordError && (
              <div className="cms-alert-err" style={{ marginBottom: 12 }}>
                {passwordError}
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label htmlFor="staff-new-pwd" className="cms-label">
                  Mật khẩu mới *
                </label>
                <input
                  id="staff-new-pwd"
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
                <label htmlFor="staff-confirm-pwd" className="cms-label">
                  Xác nhận mật khẩu mới *
                </label>
                <input
                  id="staff-confirm-pwd"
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
