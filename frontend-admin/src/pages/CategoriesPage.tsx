import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Plus, Trash2, X } from "lucide-react";
import { adminApi, peekAdminCache } from "../lib/api";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";
import type { Category } from "../lib/types";

interface CategoryFormState {
  id: number | null;
  name: string;
  slug: string;
  parent_id: string;
  description: string;
  display_order: string;
  show_on_menu: boolean;
  show_on_home: boolean;
  is_active: boolean;
}

const EMPTY_FORM: CategoryFormState = {
  id: null,
  name: "",
  slug: "",
  parent_id: "",
  description: "",
  display_order: "0",
  show_on_menu: true,
  show_on_home: true,
  is_active: true,
};

export function CategoriesPage() {
  const cachedCategories = peekAdminCache<{ categories: Category[] }>("/admin/categories")?.categories;
  const [categories, setCategories] = useState<Category[]>(() => cachedCategories ?? []);
  const [loading, setLoading] = useState(() => !cachedCategories);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [modalError, setModalError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<CategoryFormState>(EMPTY_FORM);

  useEscapeDismiss(modalOpen, () => setModalOpen(false));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi<{ categories: Category[] }>("/admin/categories");
      setCategories(res.categories);
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải chuyên mục." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setModalError("");
    setModalOpen(true);
  };

  const openEdit = (cat: Category) => {
    setForm({
      id: cat.id,
      name: cat.name,
      slug: cat.slug,
      parent_id: cat.parent_id ? String(cat.parent_id) : "",
      description: cat.description ?? "",
      display_order: String(cat.display_order ?? 0),
      show_on_menu: Boolean(cat.show_on_menu),
      show_on_home: Boolean(cat.show_on_home),
      is_active: Boolean(cat.is_active),
    });
    setModalError("");
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setModalError("");
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || null,
      parent_id: form.parent_id ? Number(form.parent_id) : null,
      description: form.description.trim() || null,
      display_order: Number(form.display_order) || 0,
      show_on_menu: form.show_on_menu,
      show_on_home: form.show_on_home,
      is_active: form.is_active,
    };

    try {
      if (form.id) {
        await adminApi(`/admin/categories/${form.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        setFeedback({ ok: true, text: "Đã cập nhật chuyên mục." });
      } else {
        await adminApi("/admin/categories", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setFeedback({ ok: true, text: "Đã tạo chuyên mục mới." });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Lưu chuyên mục thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    if (!window.confirm(`Xóa chuyên mục "${cat.name}"?`)) return;
    setFeedback(null);
    try {
      await adminApi(`/admin/categories/${cat.id}`, { method: "DELETE" });
      setFeedback({ ok: true, text: `Đã xóa "${cat.name}".` });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể xóa chuyên mục." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <h1 className="cms-page-title">Quản lý Chuyên mục</h1>
        <button type="button" onClick={openCreate} className="cms-btn cms-btn-primary">
          <Plus size={16} />
          <span>Thêm chuyên mục</span>
        </button>
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-card">
        {loading && categories.length === 0 ? (
          <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
            <div className="cms-skeleton-bar" style={{ width: "42%" }} />
            <div className="cms-skeleton-bar" style={{ width: "100%", height: 160 }} />
          </div>
        ) : (
          <div className={loading ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
            <table className="cms-table">
              <thead>
                <tr>
                  <th>Tên chuyên mục</th>
                  <th>Đường dẫn</th>
                  <th>Chuyên mục cha</th>
                  <th>Thứ tự</th>
                  <th>Menu / Trang chủ</th>
                  <th>Bài viết</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: "right" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((cat) => (
                  <tr key={cat.id}>
                    <td style={{ fontWeight: 700, color: "#2f3e42" }}>
                      {cat.parent ? (
                        <span style={{ paddingLeft: 14, color: "#3d4f54", fontWeight: 600 }}>└─ {cat.name}</span>
                      ) : (
                        cat.name
                      )}
                    </td>
                    <td>/{cat.slug}</td>
                    <td>{cat.parent?.name || "Gốc"}</td>
                    <td>{cat.display_order}</td>
                    <td>
                      {cat.show_on_menu ? "Menu" : "—"} / {cat.show_on_home ? "Home" : "—"}
                    </td>
                    <td>{cat.articles_count ?? 0}</td>
                    <td>
                      <span className={cat.is_active ? "cms-badge cms-badge-green" : "cms-badge cms-badge-gray"}>
                        {cat.is_active ? "Hiển thị" : "Ẩn"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          className="cms-btn cms-btn-secondary cms-btn-sm"
                          title="Chỉnh sửa chuyên mục"
                          aria-label={`Chỉnh sửa chuyên mục ${cat.name}`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(cat)}
                          className="cms-btn cms-btn-danger cms-btn-sm"
                          title="Xóa chuyên mục"
                          aria-label={`Xóa chuyên mục ${cat.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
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
                {form.id ? "Cập nhật chuyên mục" : "Thêm chuyên mục mới"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại chuyên mục"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label className="cms-label">Tên chuyên mục *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="cms-input"
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label className="cms-label">Đường dẫn (tùy chọn)</label>
                  <input
                    type="text"
                    value={form.slug}
                    onChange={(e) => setForm({ ...form, slug: e.target.value })}
                    placeholder="Tự sinh từ tên"
                    className="cms-input"
                  />
                </div>
                <div>
                  <label className="cms-label">Thứ tự hiển thị</label>
                  <input
                    type="number"
                    min={0}
                    value={form.display_order}
                    onChange={(e) => setForm({ ...form, display_order: e.target.value })}
                    className="cms-input"
                  />
                </div>
              </div>

              <div>
                <label className="cms-label">Chuyên mục cha</label>
                <select
                  value={form.parent_id}
                  onChange={(e) => {
                    const nextParent = e.target.value;
                    setForm({
                      ...form,
                      parent_id: nextParent,
                      show_on_home: nextParent ? false : form.show_on_home,
                    });
                  }}
                  className="cms-select"
                >
                  <option value="">Không (Chuyên mục cấp 1)</option>
                  {categories
                    .filter((c) => !c.parent_id && c.id !== form.id)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="cms-label">Mô tả</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="cms-textarea"
                />
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={form.show_on_menu}
                    onChange={(e) => setForm({ ...form, show_on_menu: e.target.checked })}
                  />
                  <span>Hiện trên Menu</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 6, opacity: form.parent_id ? 0.55 : 1 }}>
                  <input
                    type="checkbox"
                    disabled={Boolean(form.parent_id)}
                    checked={form.parent_id ? false : form.show_on_home}
                    onChange={(e) => setForm({ ...form, show_on_home: e.target.checked })}
                  />
                  <span>Hiện khối Trang chủ (chỉ chuyên mục cấp 1)</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  <span>Kích hoạt</span>
                </label>
              </div>

              {modalError && <div className="cms-alert-err">{modalError}</div>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                <button type="button" onClick={() => setModalOpen(false)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="cms-btn cms-btn-primary">
                  {saving ? "Đang lưu..." : "Lưu chuyên mục"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
