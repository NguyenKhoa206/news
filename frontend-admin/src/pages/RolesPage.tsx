import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { CheckSquare, Plus, Save, ShieldCheck, Square, Trash2, Edit3, X } from "lucide-react";
import { adminApi, peekAdminCache } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";
import type { PermissionAction, PermissionParentGroup, Role } from "../lib/types";

const ACTION_LABELS: Record<PermissionAction, string> = {
  manage: "Xem / Danh sách",
  add: "Thêm mới / Xuất",
  edit: "Chỉnh sửa",
  del: "Xóa",
  update: "Duyệt / Xuất bản",
};

const ACTIONS: PermissionAction[] = ["manage", "add", "edit", "del", "update"];

const HIDDEN_PERMISSION_MODULES = new Set(["departments", "media", "settings"]);

export function RolesPage() {
  const { hasPermission, refreshUser } = useAuth();
  const canAdd = hasPermission("roles.add");
  const canEdit = hasPermission("roles.edit", "roles.update");
  const canDelete = hasPermission("roles.del");
  const canUpdateMatrix = hasPermission("roles.update", "roles.edit");

  const cachedRolesRaw = peekAdminCache<{ roles: Role[] }>("/admin/roles")?.roles;
  const cachedTreeRaw = peekAdminCache<{ tree: PermissionParentGroup[] }>("/admin/permissions/tree")?.tree;
  const initialVisibleRoles = useMemo(
    () => (cachedRolesRaw ? cachedRolesRaw.filter((r) => r.name !== "admin") : []),
    [cachedRolesRaw]
  );
  const initialVisibleTree = useMemo(
    () =>
      cachedTreeRaw
        ? cachedTreeRaw
            .map((parent) => ({
              ...parent,
              modules: parent.modules.filter((mod) => !HIDDEN_PERMISSION_MODULES.has(mod.slug)),
            }))
            .filter((parent) => parent.modules.length > 0)
        : [],
    [cachedTreeRaw]
  );

  const [roles, setRoles] = useState<Role[]>(() => initialVisibleRoles);
  const [tree, setTree] = useState<PermissionParentGroup[]>(() => initialVisibleTree);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(() => initialVisibleRoles[0]?.id ?? null);
  const [checkedPermIds, setCheckedPermIds] = useState<number[]>(() => initialVisibleRoles[0]?.permission_ids ?? []);
  const [loading, setLoading] = useState(() => !(cachedRolesRaw && cachedTreeRaw));
  const [savingMatrix, setSavingMatrix] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [submittingRole, setSubmittingRole] = useState(false);

  useEscapeDismiss(modalOpen, () => setModalOpen(false));
  const [roleForm, setRoleForm] = useState<{ id?: number; title: string; name: string; description: string }>({
    title: "",
    name: "",
    description: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, treeRes] = await Promise.all([
        adminApi<{ roles: Role[] }>("/admin/roles"),
        adminApi<{ tree: PermissionParentGroup[] }>("/admin/permissions/tree"),
      ]);
      const visibleRoles = rolesRes.roles.filter((r) => r.name !== "admin");
      const visibleTree = treeRes.tree
        .map((parent) => ({
          ...parent,
          modules: parent.modules.filter((mod) => !HIDDEN_PERMISSION_MODULES.has(mod.slug)),
        }))
        .filter((parent) => parent.modules.length > 0);
      setRoles(visibleRoles);
      setTree(visibleTree);
      setSelectedRoleId((prev) => {
        if (prev && visibleRoles.some((r) => r.id === prev)) return prev;
        return visibleRoles[0]?.id ?? null;
      });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải danh sách vai trò." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) ?? null,
    [roles, selectedRoleId]
  );

  useEffect(() => {
    setCheckedPermIds(selectedRole?.permission_ids ?? []);
  }, [selectedRole]);

  const allPermissionIds = useMemo(() => {
    const ids: number[] = [];
    for (const parent of tree) {
      for (const mod of parent.modules) {
        for (const p of mod.permissions) {
          ids.push(p.id);
        }
      }
    }
    return ids;
  }, [tree]);

  const togglePermId = (id: number) => {
    if (!canUpdateMatrix) return;
    setCheckedPermIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleIdsBatch = (ids: number[]) => {
    if (!canUpdateMatrix || ids.length === 0) return;
    const allChecked = ids.every((id) => checkedPermIds.includes(id));
    setCheckedPermIds((prev) => {
      if (allChecked) {
        return prev.filter((id) => !ids.includes(id));
      }
      return Array.from(new Set([...prev, ...ids]));
    });
  };

  const handleSaveMatrix = async () => {
    if (!selectedRole || !canUpdateMatrix) return;
    setSavingMatrix(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; role: Role }>(`/admin/roles/${selectedRole.id}`, {
        method: "PUT",
        body: JSON.stringify({ permission_ids: checkedPermIds }),
      });
      setRoles((prev) => prev.map((r) => (r.id === res.role.id ? res.role : r)));
      await refreshUser();
      setFeedback({ ok: true, text: `Đã lưu ma trận ${checkedPermIds.length} quyền cho vai trò "${res.role.title || res.role.name}".` });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể lưu phân quyền." });
    } finally {
      setSavingMatrix(false);
    }
  };

  const openCreateRole = () => {
    setRoleForm({ title: "", name: "", description: "" });
    setModalOpen(true);
  };

  const openEditRole = (role: Role) => {
    setRoleForm({
      id: role.id,
      title: role.title || role.name,
      name: role.name,
      description: role.description || "",
    });
    setModalOpen(true);
  };

  const handleRoleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingRole(true);
    setFeedback(null);
    try {
      if (roleForm.id) {
        const res = await adminApi<{ message: string; role: Role }>(`/admin/roles/${roleForm.id}`, {
          method: "PUT",
          body: JSON.stringify({
            title: roleForm.title,
            name: roleForm.name,
            description: roleForm.description || null,
          }),
        });
        setRoles((prev) => prev.map((r) => (r.id === res.role.id ? res.role : r)));
        setFeedback({ ok: true, text: res.message });
      } else {
        const res = await adminApi<{ message: string; role: Role }>("/admin/roles", {
          method: "POST",
          body: JSON.stringify({
            title: roleForm.title,
            name: roleForm.name || undefined,
            description: roleForm.description || null,
            permission_ids: [],
          }),
        });
        setRoles((prev) => [...prev, res.role]);
        setSelectedRoleId(res.role.id);
        setFeedback({ ok: true, text: res.message });
      }
      setModalOpen(false);
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể lưu vai trò." });
    } finally {
      setSubmittingRole(false);
    }
  };

  const handleDeleteRole = async (role: Role) => {
    if (!window.confirm(`Xóa vai trò "${role.title || role.name}"?`)) return;
    setFeedback(null);
    try {
      await adminApi(`/admin/roles/${role.id}`, { method: "DELETE" });
      setRoles((prev) => prev.filter((r) => r.id !== role.id));
      setFeedback({ ok: true, text: `Đã xóa vai trò "${role.title || role.name}".` });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể xóa vai trò." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <div>
          <h1 className="cms-page-title">Vai trò &amp; Phân quyền</h1>
        </div>
        {canAdd && (
          <button type="button" onClick={openCreateRole} className="cms-btn cms-btn-primary">
            <Plus size={16} />
            <span>Thêm vai trò mới</span>
          </button>
        )}
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      {loading && roles.length === 0 ? (
        <div className="cms-skeleton-panel">
          <div className="cms-skeleton-bar" style={{ width: "36%" }} />
          <div className="cms-skeleton-bar" style={{ width: "100%", height: 190 }} />
        </div>
      ) : (
        <div className="cms-roles-grid">
          {/* Left: Role selector list */}
          <div className="cms-card">
            <h2 style={{ margin: "0 0 12px", fontSize: 15, color: "#2f3e42", display: "flex", alignItems: "center", gap: 6 }}>
              <ShieldCheck size={16} />
              <span>Danh sách vai trò ({roles.length})</span>
            </h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {roles.map((role) => {
                const isSelected = role.id === selectedRoleId;
                const isCore = ["admin", "editor", "author"].includes(role.name);
                return (
                  <div
                    key={role.id}
                    style={{
                      border: `1px solid ${isSelected ? "#127a58" : "#e2e6ea"}`,
                      background: isSelected ? "#f2fbf8" : "#fff",
                      padding: "10px 12px",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedRoleId(role.id)}
                      aria-pressed={isSelected}
                      className="cms-role-card-btn"
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                        <strong style={{ color: "#2f3e42" }}>{role.title || role.name}</strong>
                      </div>
                      {role.description && (
                        <div style={{ fontSize: 12, color: "#59646d", marginTop: 4 }}>{role.description}</div>
                      )}
                      <div style={{ fontSize: 12, color: "#116b4c", marginTop: 6, fontWeight: 600 }}>
                        {role.permissions_count ?? 0} quyền · {role.admins_count ?? 0} nhân sự
                      </div>
                    </button>
                    {(canEdit || (canDelete && !isCore)) && (
                      <div style={{ display: "flex", gap: 6, marginTop: 8, justifyContent: "flex-end" }}>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => openEditRole(role)}
                            className="cms-btn cms-btn-secondary cms-btn-sm"
                            aria-label={`Chỉnh sửa vai trò ${role.title || role.name}`}
                            title="Chỉnh sửa vai trò"
                          >
                            <Edit3 size={12} />
                          </button>
                        )}
                        {canDelete && !isCore && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteRole(role)}
                            className="cms-btn cms-btn-danger cms-btn-sm"
                            aria-label={`Xóa vai trò ${role.title || role.name}`}
                            title="Xóa vai trò"
                          >
                            <Trash2 size={12} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: 2-level 5-action checkbox matrix */}
          <div className="cms-card">
            {selectedRole ? (
              <>
                <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14 }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: 16, color: "#2f3e42" }}>
                      Quyền của: {selectedRole.title || selectedRole.name}
                    </h2>
                    <div style={{ fontSize: 12.5, color: "#6c7781", marginTop: 2 }}>
                      Đang chọn {checkedPermIds.length} / {allPermissionIds.length} quyền
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {canUpdateMatrix && (
                      <>
                        <button
                          type="button"
                          onClick={() => toggleIdsBatch(allPermissionIds)}
                          className="cms-btn cms-btn-secondary cms-btn-sm"
                        >
                          {allPermissionIds.length > 0 && allPermissionIds.every((id) => checkedPermIds.includes(id))
                            ? <><CheckSquare size={14} /><span>Bỏ chọn tất cả</span></>
                            : <><Square size={14} /><span>Chọn tất cả</span></>}
                        </button>
                        <button
                          type="button"
                          disabled={savingMatrix}
                          onClick={() => void handleSaveMatrix()}
                          className="cms-btn cms-btn-primary cms-btn-sm"
                        >
                          <Save size={14} />
                          <span>{savingMatrix ? "Đang lưu..." : "Lưu phân quyền"}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="cms-table-wrap">
                  <table className="cms-table">
                    <thead>
                      <tr>
                        <th style={{ minWidth: 210 }}>Chức năng</th>
                        {ACTIONS.map((action) => (
                          <th key={action} style={{ textAlign: "center", minWidth: 100 }}>
                            {ACTION_LABELS[action]}
                          </th>
                        ))}
                        <th style={{ textAlign: "center", width: 85 }}>Tất cả</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tree.map((parent) => {
                        const parentIds = parent.modules.flatMap((m) => m.permissions.map((p) => p.id));
                        const allParentChecked = parentIds.length > 0 && parentIds.every((id) => checkedPermIds.includes(id));

                        return (
                          <Fragment key={`parent-${parent.id}`}>
                            <tr style={{ background: "#f2f5f7" }}>
                              <td colSpan={6} style={{ fontWeight: 700, color: "#223040" }}>
                                {parent.name}
                              </td>
                              <td style={{ textAlign: "center" }}>
                                {canUpdateMatrix && (
                                  <label className="cms-check-label" title={`Chọn tất cả nhóm ${parent.name}`}>
                                    <input
                                      type="checkbox"
                                      checked={allParentChecked}
                                      onChange={() => toggleIdsBatch(parentIds)}
                                      aria-label={`Chọn tất cả nhóm ${parent.name}`}
                                    />
                                  </label>
                                )}
                              </td>
                            </tr>
                            {parent.modules.map((mod) => {
                              const rowIds = mod.permissions.map((p) => p.id);
                              const allRowChecked = rowIds.length > 0 && rowIds.every((id) => checkedPermIds.includes(id));

                              return (
                                <tr key={`mod-${mod.id}`}>
                                  <td>
                                    <div style={{ fontWeight: 600, color: "#2f3e42" }}>{mod.name}</div>
                                  </td>
                                  {ACTIONS.map((action) => {
                                    const perm = mod.actions[action];
                                    return (
                                      <td key={action} style={{ textAlign: "center" }}>
                                        {perm ? (
                                          <label className="cms-check-label" style={{ cursor: canUpdateMatrix ? "pointer" : "default" }} title={perm.name}>
                                            <input
                                              type="checkbox"
                                              disabled={!canUpdateMatrix}
                                              checked={checkedPermIds.includes(perm.id)}
                                              onChange={() => togglePermId(perm.id)}
                                              aria-label={`${mod.name}: ${ACTION_LABELS[action]}`}
                                            />
                                          </label>
                                        ) : (
                                          <span style={{ color: "#76818a" }}>—</span>
                                        )}
                                      </td>
                                    );
                                  })}
                                  <td style={{ textAlign: "center" }}>
                                    <label className="cms-check-label" title={`Chọn cả hàng ${mod.name}`}>
                                      <input
                                        type="checkbox"
                                        disabled={!canUpdateMatrix}
                                        checked={allRowChecked}
                                        onChange={() => toggleIdsBatch(rowIds)}
                                        aria-label={`Chọn tất cả quyền cho ${mod.name}`}
                                      />
                                    </label>
                                  </td>
                                </tr>
                              );
                            })}
                          </Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <div>Chọn một vai trò bên trái để cấu hình quyền.</div>
            )}
          </div>
        </div>
      )}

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
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h2 style={{ margin: 0, fontSize: 18, color: "#2f3e42" }}>
                {roleForm.id ? `Chỉnh sửa vai trò "${roleForm.title}"` : "Tạo vai trò mới"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại vai trò"
              >
                <X size={15} />
              </button>
            </div>
            <form onSubmit={handleRoleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label className="cms-label">Tên hiển thị vai trò *</label>
                <input
                  type="text"
                  required
                  value={roleForm.title}
                  onChange={(e) => setRoleForm({ ...roleForm, title: e.target.value })}
                  placeholder="VD: Kiểm duyệt viên SEO"
                  className="cms-input"
                />
              </div>
              <div>
                <label className="cms-label">Mô tả phạm vi quyền</label>
                <textarea
                  rows={2}
                  value={roleForm.description}
                  onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })}
                  className="cms-textarea"
                />
              </div>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 6 }}>
                <button type="button" onClick={() => setModalOpen(false)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={submittingRole} className="cms-btn cms-btn-primary">
                  {submittingRole ? "Đang lưu..." : roleForm.id ? "Cập nhật" : "Tạo vai trò"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
