import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Plus, Trash2, Check, X } from "lucide-react";
import { adminApi, peekAdminCache } from "../lib/api";
import type { Tag } from "../lib/types";

export function TagsPage() {
  const cachedTags = peekAdminCache<{ tags: Tag[] }>("/admin/tags")?.tags;
  const [tags, setTags] = useState<Tag[]>(() => cachedTags ?? []);
  const [loading, setLoading] = useState(() => !cachedTags);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi<{ tags: Tag[] }>("/admin/tags");
      setTags(res.tags);
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải danh sách thẻ." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await adminApi("/admin/tags", {
        method: "POST",
        body: JSON.stringify({ name: newName.trim(), slug: newSlug.trim() || null }),
      });
      setNewName("");
      setNewSlug("");
      setFeedback({ ok: true, text: "Đã thêm thẻ mới." });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Thêm thẻ thất bại." });
    }
  };

  const handleSaveEdit = async (id: number) => {
    setFeedback(null);
    try {
      await adminApi(`/admin/tags/${id}`, {
        method: "PUT",
        body: JSON.stringify({ name: editName.trim(), slug: editSlug.trim() || null }),
      });
      setEditingId(null);
      setFeedback({ ok: true, text: "Đã cập nhật thẻ." });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Cập nhật thất bại." });
    }
  };

  const handleDelete = async (tag: Tag) => {
    if (!window.confirm(`Xóa thẻ "#${tag.name}"?`)) return;
    setFeedback(null);
    try {
      await adminApi(`/admin/tags/${tag.id}`, { method: "DELETE" });
      setFeedback({ ok: true, text: `Đã xóa thẻ "${tag.name}".` });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Xóa thẻ thất bại." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <h1 className="cms-page-title">Quản lý Thẻ bài viết (Tags)</h1>
      </div>

      <div className="cms-card" style={{ marginBottom: 16 }}>
        <form onSubmit={handleCreate} style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "end" }}>
          <div style={{ flex: "1 1 220px" }}>
            <label className="cms-label">Tên thẻ mới *</label>
            <input
              type="text"
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ví dụ: Bóng đá, Công nghệ AI..."
              className="cms-input"
            />
          </div>
          <div style={{ flex: "1 1 200px" }}>
            <label className="cms-label">Đường dẫn (tùy chọn)</label>
            <input
              type="text"
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              placeholder="bong-da"
              className="cms-input"
            />
          </div>
          <button type="submit" className="cms-btn cms-btn-primary">
            <Plus size={16} />
            <span>Thêm thẻ</span>
          </button>
        </form>
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-card">
        {loading && tags.length === 0 ? (
          <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
            <div className="cms-skeleton-bar" style={{ width: "38%" }} />
            <div className="cms-skeleton-bar" style={{ width: "100%", height: 140 }} />
          </div>
        ) : (
          <div className={loading ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
            <table className="cms-table">
              <thead>
                <tr>
                  <th>Tên thẻ</th>
                  <th>Đường dẫn</th>
                  <th>Số bài viết</th>
                  <th style={{ textAlign: "right" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {tags.map((tag) => (
                  <tr key={tag.id}>
                    <td>
                      {editingId === tag.id ? (
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="cms-input"
                        />
                      ) : (
                        <strong>#{tag.name}</strong>
                      )}
                    </td>
                    <td>
                      {editingId === tag.id ? (
                        <input
                          type="text"
                          value={editSlug}
                          onChange={(e) => setEditSlug(e.target.value)}
                          className="cms-input"
                        />
                      ) : (
                        `/tag/${tag.slug}`
                      )}
                    </td>
                    <td>{tag.articles_count ?? 0}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {editingId === tag.id ? (
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => void handleSaveEdit(tag.id)}
                            className="cms-btn cms-btn-primary cms-btn-sm"
                            aria-label={`Lưu thẻ ${tag.name}`}
                            title="Lưu"
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="cms-btn cms-btn-secondary cms-btn-sm"
                            aria-label="Hủy sửa thẻ"
                            title="Hủy"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: "inline-flex", gap: 6 }}>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(tag.id);
                              setEditName(tag.name);
                              setEditSlug(tag.slug);
                            }}
                            className="cms-btn cms-btn-secondary cms-btn-sm"
                            aria-label={`Chỉnh sửa thẻ ${tag.name}`}
                            title="Chỉnh sửa"
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(tag)}
                            className="cms-btn cms-btn-danger cms-btn-sm"
                            aria-label={`Xóa thẻ ${tag.name}`}
                            title="Xóa"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
