import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ExternalLink, Plus, Power, RefreshCw, Rss, Trash2 } from "lucide-react";
import { adminApi, formatDateTime, peekAdminCache } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Category } from "../lib/types";

interface RssSourceItem {
  id: number;
  name: string;
  feed_url: string;
  category_id: number;
  default_status: "draft" | "published";
  fetch_full_content: boolean;
  max_items_per_run: number;
  is_active: boolean;
  last_fetched_at?: string | null;
  last_status?: string | null;
  last_message?: string | null;
  imported_count: number;
  category?: {
    id: number;
    parent_id?: number | null;
    name: string;
    slug: string;
    parent?: { id: number; name: string; slug: string } | null;
  } | null;
}

interface RssPreset {
  name: string;
  feed_url: string;
  category_slug: string;
  provider: string;
}

interface RssIndexPayload {
  sources: RssSourceItem[];
  categories: Category[];
  presets: RssPreset[];
}

export function RssSourcesPage() {
  const { hasPermission } = useAuth();
  const canAdd = hasPermission("articles.add");
  const canEdit = hasPermission("articles.edit", "articles.update");
  const canDelete = hasPermission("articles.del");
  const canFetch = hasPermission("articles.add", "articles.update");

  const cached = peekAdminCache<RssIndexPayload>("/admin/rss-sources");
  const [sources, setSources] = useState<RssSourceItem[]>(() => cached?.sources ?? []);
  const [categories, setCategories] = useState<Category[]>(() => cached?.categories ?? []);
  const [presets, setPresets] = useState<RssPreset[]>(() => cached?.presets ?? []);
  const [loading, setLoading] = useState(() => !cached);
  const [syncingAll, setSyncingAll] = useState(false);
  const [fetchingId, setFetchingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [name, setName] = useState("");
  const [feedUrl, setFeedUrl] = useState("");
  const [categoryId, setCategoryId] = useState(() => String(cached?.categories?.[0]?.id ?? ""));
  const [defaultStatus, setDefaultStatus] = useState<"published" | "draft">("published");
  const [maxItems, setMaxItems] = useState(5);
  const [fetchFullContent, setFetchFullContent] = useState(true);

  const reloadSources = useCallback(async () => {
    const res = await adminApi<RssIndexPayload>("/admin/rss-sources");
    setSources(res.sources ?? []);
    setCategories(res.categories ?? []);
    setPresets(res.presets ?? []);
    setCategoryId((prev) => prev || String(res.categories?.[0]?.id ?? ""));
  }, []);

  useEffect(() => {
    let active = true;
    adminApi<RssIndexPayload>("/admin/rss-sources")
      .then((res) => {
        if (!active) return;
        setSources(res.sources ?? []);
        setCategories(res.categories ?? []);
        setPresets(res.presets ?? []);
        setCategoryId((prev) => prev || String(res.categories?.[0]?.id ?? ""));
      })
      .catch((err) => {
        if (!active) return;
        setFeedback({
          ok: false,
          text: err instanceof Error ? err.message : "Không thể tải danh sách nguồn RSS.",
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleApplyPreset = (preset: RssPreset) => {
    setName(preset.name);
    setFeedUrl(preset.feed_url);
    const matchedCat = categories.find((c) => c.slug === preset.category_slug);
    if (matchedCat) {
      setCategoryId(String(matchedCat.id));
    }
    setFeedback(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAdd || submitting) return;
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await adminApi<{ message: string }>("/admin/rss-sources", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          feed_url: feedUrl.trim(),
          category_id: Number(categoryId),
          default_status: defaultStatus,
          max_items_per_run: maxItems,
          fetch_full_content: fetchFullContent,
          is_active: true,
        }),
      });
      setName("");
      setFeedUrl("");
      setFeedback({ ok: true, text: res.message });
      await reloadSources();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Không thể thêm nguồn tin.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleFetchOne = async (source: RssSourceItem) => {
    if (!canFetch || fetchingId !== null) return;
    setFetchingId(source.id);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; imported: number }>(
        `/admin/rss-sources/${source.id}/fetch`,
        { method: "POST" }
      );
      setFeedback({ ok: true, text: res.message });
      await reloadSources();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Lấy tin thất bại.",
      });
      await reloadSources().catch(() => undefined);
    } finally {
      setFetchingId(null);
    }
  };

  const handleFetchAll = async () => {
    if (!canFetch || syncingAll) return;
    setSyncingAll(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; errors?: string[] }>(
        "/admin/rss-sources/fetch-all",
        { method: "POST" }
      );
      const errNote = res.errors && res.errors.length > 0 ? ` (${res.errors.join("; ")})` : "";
      setFeedback({ ok: true, text: `${res.message}${errNote}` });
      await reloadSources();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Đồng bộ tất cả nguồn thất bại.",
      });
    } finally {
      setSyncingAll(false);
    }
  };

  const handleToggleActive = async (source: RssSourceItem) => {
    if (!canEdit) return;
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string }>(`/admin/rss-sources/${source.id}`, {
        method: "PUT",
        body: JSON.stringify({ is_active: !source.is_active }),
      });
      setFeedback({ ok: true, text: res.message });
      await reloadSources();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Không thể cập nhật trạng thái nguồn.",
      });
    }
  };

  const handleDelete = async (source: RssSourceItem) => {
    if (!canDelete || !window.confirm(`Xóa nguồn RSS "${source.name}"?`)) return;
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string }>(`/admin/rss-sources/${source.id}`, {
        method: "DELETE",
      });
      setFeedback({ ok: true, text: res.message });
      await reloadSources();
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : "Không thể xóa nguồn RSS.",
      });
    }
  };

  const existingUrls = new Set(sources.map((s) => s.feed_url.toLowerCase()));

  return (
    <div>
      <div className="cms-page-header">
        <div>
          <h1 className="cms-page-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <Rss size={20} color="#127a58" />
            <span>Tự động lấy tin từ nguồn khác (RSS)</span>
          </h1>
          <div style={{ fontSize: 13, color: "#59646d", marginTop: 4 }}>
            Tự động đồng bộ mỗi 15 phút qua bộ lập lịch hoặc bấm lấy ngay về bài viết NewsUp.
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <Link to="/articles?tab=list" className="cms-btn cms-btn-secondary">
            Xem danh sách bài viết
          </Link>
          {canFetch && (
            <button
              type="button"
              onClick={() => void handleFetchAll()}
              disabled={syncingAll || sources.length === 0}
              className="cms-btn cms-btn-primary"
            >
              <RefreshCw size={15} />
              <span>{syncingAll ? "Đang lấy tin..." : "Đồng bộ tất cả nguồn"}</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"}
          style={{
            marginBottom: 16,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <span>{feedback.text}</span>
          {feedback.ok && (
            <Link to="/articles?tab=list" style={{ fontWeight: 700, textDecoration: "underline", whiteSpace: "nowrap" }}>
              Mở Bài viết →
            </Link>
          )}
        </div>
      )}

      {canAdd && (
        <div className="cms-card" style={{ marginBottom: 18, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 15.5, color: "#2f3e42" }}>Thêm nguồn RSS mới</h2>
            <span style={{ fontSize: 12.5, color: "#59646d" }}>
              Hỗ trợ chuẩn RSS 2.0 / Atom &amp; tự chống trùng bài viết
            </span>
          </div>

          {presets.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12.5, fontWeight: 600, color: "#59646d", marginRight: 4 }}>
                Gợi ý nhanh ({presets.length}):
              </span>
              {presets.map((preset) => {
                const added = existingUrls.has(preset.feed_url.toLowerCase());
                return (
                  <button
                    key={preset.feed_url}
                    type="button"
                    disabled={added}
                    onClick={() => handleApplyPreset(preset)}
                    className={`cms-btn cms-btn-sm ${added ? "cms-btn-secondary" : "cms-btn-secondary"}`}
                    style={{
                      borderRadius: 999,
                      height: 27,
                      fontSize: 12,
                      opacity: added ? 0.55 : 1,
                      background: added ? "#f1f3f5" : "#f8fafb",
                      borderColor: added ? "#dce1e6" : "#cfd8df",
                      color: added ? "#6c7781" : "#2f3e42",
                      cursor: added ? "not-allowed" : "pointer",
                    }}
                  >
                    {added ? `✓ ${preset.name}` : `+ ${preset.name}`}
                  </button>
                );
              })}
            </div>
          )}

          <form
            onSubmit={(e) => void handleCreate(e)}
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: 12,
              alignItems: "end",
            }}
          >
            <div>
              <label className="cms-label">Tên nguồn báo *</label>
              <input
                type="text"
                className="cms-input"
                placeholder="VD: VnExpress — Thời sự"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="cms-label">Đường dẫn RSS / Atom *</label>
              <input
                type="url"
                className="cms-input"
                placeholder="https://vnexpress.net/rss/tin-moi-nhat.rss"
                value={feedUrl}
                onChange={(e) => setFeedUrl(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="cms-label">Chuyên mục lưu vào *</label>
              <select
                className="cms-select"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                required
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.parent ? `— ${cat.name} (${cat.parent.name})` : cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="cms-label">Trạng thái sau khi lấy</label>
              <select
                className="cms-select"
                value={defaultStatus}
                onChange={(e) => setDefaultStatus(e.target.value as "published" | "draft")}
              >
                <option value="published">Xuất bản ngay</option>
                <option value="draft">Lưu nháp để duyệt</option>
              </select>
            </div>

            <div>
              <label className="cms-label">Số bài/lần (1–20)</label>
              <input
                type="number"
                min={1}
                max={20}
                className="cms-input"
                value={maxItems}
                onChange={(e) => setMaxItems(Math.min(20, Math.max(1, Number(e.target.value) || 5)))}
              />
            </div>

            <div
              style={{
                gridColumn: "1 / -1",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                paddingTop: 4,
              }}
            >
              <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, color: "#2f3e42", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={fetchFullContent}
                  onChange={(e) => setFetchFullContent(e.target.checked)}
                />
                <span>Tự động bóc tách toàn văn bài viết và ảnh gốc từ link nguồn (kèm trích dẫn nguồn)</span>
              </label>

              <button type="submit" disabled={submitting} className="cms-btn cms-btn-primary">
                <Plus size={15} />
                <span>{submitting ? "Đang lưu..." : "Thêm nguồn RSS"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="cms-card">
        <div className={loading && sources.length > 0 ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
          <table className="cms-table">
            <thead>
              <tr>
                <th>Nguồn tin ({sources.length})</th>
                <th>Chuyên mục</th>
                <th>Cấu hình</th>
                <th>Đã lấy</th>
                <th>Đồng bộ gần nhất</th>
                <th style={{ textAlign: "right" }}>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading && sources.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "28px 12px", color: "#59646d" }}>
                    Đang tải danh sách nguồn tin...
                  </td>
                </tr>
              ) : sources.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: "center", padding: "28px 12px", color: "#59646d" }}>
                    Chưa có nguồn RSS nào. Hãy chọn một gợi ý nhanh ở trên để thêm.
                  </td>
                </tr>
              ) : (
                sources.map((src) => (
                  <tr key={src.id}>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <strong style={{ color: "#2f3e42" }}>{src.name}</strong>
                        <span className={`cms-badge ${src.is_active ? "cms-badge-green" : "cms-badge-gray"}`}>
                          {src.is_active ? "Hoạt động" : "Tạm dừng"}
                        </span>
                      </div>
                      <a
                        href={src.feed_url}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 4,
                          fontSize: 12,
                          color: "#59646d",
                          marginTop: 4,
                          wordBreak: "break-all",
                        }}
                      >
                        <span>{src.feed_url}</span>
                        <ExternalLink size={11} />
                      </a>
                    </td>
                    <td>
                      <span style={{ fontSize: 13.5, fontWeight: 600, color: "#2f3e42" }}>
                        {src.category?.parent
                          ? `${src.category.parent.name} › ${src.category.name}`
                          : (src.category?.name ?? `#${src.category_id}`)}
                      </span>
                    </td>
                    <td style={{ fontSize: 12.5, color: "#4f5d66", lineHeight: 1.55 }}>
                      <div>
                        Trạng thái:{" "}
                        <strong>
                          {src.default_status === "published" ? "Xuất bản ngay" : "Bản nháp"}
                        </strong>
                      </div>
                      <div>
                        Tối đa <strong>{src.max_items_per_run}</strong> bài/lần ·{" "}
                        {src.fetch_full_content ? "Toàn văn" : "Tóm tắt RSS"}
                      </div>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <strong>{src.imported_count}</strong> bài
                    </td>
                    <td style={{ fontSize: 12.5 }}>
                      <div style={{ color: "#4f5d66" }}>
                        {src.last_fetched_at ? formatDateTime(src.last_fetched_at) : "Chưa chạy"}
                      </div>
                      {src.last_message && (
                        <div
                          style={{
                            marginTop: 3,
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                            color: src.last_status === "error" ? "#b42828" : "#127a58",
                          }}
                        >
                          {src.last_status !== "error" && <CheckCircle2 size={12} />}
                          <span>{src.last_message}</span>
                        </div>
                      )}
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                        {canFetch && (
                          <button
                            type="button"
                            onClick={() => void handleFetchOne(src)}
                            disabled={fetchingId !== null || syncingAll}
                            className="cms-btn cms-btn-secondary cms-btn-sm"
                            title="Lấy bài ngay"
                          >
                            <RefreshCw size={13} />
                            <span>{fetchingId === src.id ? "Đang lấy..." : "Lấy ngay"}</span>
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(src)}
                            className="cms-btn cms-btn-secondary cms-btn-sm"
                            title={src.is_active ? "Tạm dừng tự động" : "Kích hoạt tự động"}
                            aria-label={src.is_active ? `Tạm dừng ${src.name}` : `Kích hoạt ${src.name}`}
                          >
                            <Power size={13} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(src)}
                            className="cms-btn cms-btn-danger cms-btn-sm"
                            title="Xóa nguồn RSS"
                            aria-label={`Xóa nguồn RSS ${src.name}`}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
