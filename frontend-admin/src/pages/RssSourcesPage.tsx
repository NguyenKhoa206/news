import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CheckCircle2, ExternalLink, Plus, Power, RefreshCw, Rss, Trash2 } from "lucide-react";
import { adminApi, formatDateTime } from "../lib/api";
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
  category?: { id: number; name: string; slug: string } | null;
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

  const [sources, setSources] = useState<RssSourceItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [presets, setPresets] = useState<RssPreset[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingAll, setSyncingAll] = useState(false);
  const [fetchingId, setFetchingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const [name, setName] = useState("");
  const [feedUrl, setFeedUrl] = useState("");
  const [categoryId, setCategoryId] = useState("");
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#0f172a] flex items-center gap-2">
            <Rss size={20} className="text-[#169c70]" />
            <span>Tự động lấy tin từ nguồn khác (RSS)</span>
          </h1>
          <p className="text-sm text-[#64748b] mt-1">
            Tự động đồng bộ mỗi 15 phút qua bộ lập lịch hoặc bấm lấy ngay về bài viết NewsUp.
          </p>
        </div>

        <div className="flex items-center gap-2">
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
              <RefreshCw size={15} className={syncingAll ? "animate-spin" : ""} />
              <span>{syncingAll ? "Đang lấy tin..." : "Đồng bộ tất cả nguồn"}</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"}>
          <div className="flex items-center justify-between gap-3">
            <span>{feedback.text}</span>
            {feedback.ok && (
              <Link to="/articles?tab=list" className="underline font-semibold whitespace-nowrap">
                Mở Bài viết →
              </Link>
            )}
          </div>
        </div>
      )}

      {canAdd && (
        <div className="cms-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0f172a]">Thêm nguồn RSS mới</h2>
            <span className="text-xs text-[#64748b]">
              Hỗ trợ chuẩn RSS 2.0 / Atom &amp; tự chống trùng bài viết
            </span>
          </div>

          {presets.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-[#64748b] mr-1">Gợi ý nhanh:</span>
              {presets.map((preset) => {
                const added = existingUrls.has(preset.feed_url.toLowerCase());
                return (
                  <button
                    key={preset.feed_url}
                    type="button"
                    disabled={added}
                    onClick={() => handleApplyPreset(preset)}
                    className={`px-2.5 py-1 rounded-full text-xs border transition-colors ${
                      added
                        ? "bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed"
                        : "bg-[#f8fafc] border-[#e2e8f0] text-[#334155] hover:border-[#32c997] hover:text-[#169c70] cursor-pointer"
                    }`}
                  >
                    {added ? `✓ ${preset.name}` : `+ ${preset.name}`}
                  </button>
                );
              })}
            </div>
          )}

          <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-3">
              <label className="cms-label">Tên nguồn báo</label>
              <input
                type="text"
                className="cms-input"
                placeholder="VD: VnExpress - Tin mới"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="md:col-span-4">
              <label className="cms-label">Đường dẫn RSS / Atom</label>
              <input
                type="url"
                className="cms-input"
                placeholder="https://vnexpress.net/rss/tin-moi-nhat.rss"
                value={feedUrl}
                onChange={(e) => setFeedUrl(e.target.value)}
                required
              />
            </div>

            <div className="md:col-span-2">
              <label className="cms-label">Chuyên mục lưu vào</label>
              <select
                className="cms-input"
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

            <div className="md:col-span-2">
              <label className="cms-label">Trạng thái sau khi lấy</label>
              <select
                className="cms-input"
                value={defaultStatus}
                onChange={(e) => setDefaultStatus(e.target.value as "published" | "draft")}
              >
                <option value="published">Xuất bản ngay</option>
                <option value="draft">Lưu nháp để duyệt</option>
              </select>
            </div>

            <div className="md:col-span-1">
              <label className="cms-label">Số bài/lần</label>
              <input
                type="number"
                min={1}
                max={20}
                className="cms-input"
                value={maxItems}
                onChange={(e) => setMaxItems(Math.min(20, Math.max(1, Number(e.target.value) || 5)))}
              />
            </div>

            <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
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

      <div className="cms-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="cms-table">
            <thead>
              <tr>
                <th>Nguồn tin</th>
                <th>Chuyên mục</th>
                <th>Cấu hình</th>
                <th>Đã lấy</th>
                <th>Đồng bộ gần nhất</th>
                <th className="text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-[#64748b]">
                    Đang tải danh sách nguồn tin...
                  </td>
                </tr>
              ) : sources.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-8 text-[#64748b]">
                    Chưa có nguồn RSS nào. Hãy chọn một gợi ý nhanh ở trên để thêm.
                  </td>
                </tr>
              ) : (
                sources.map((src) => (
                  <tr key={src.id}>
                    <td>
                      <div className="font-semibold text-[#0f172a] flex items-center gap-1.5">
                        <span>{src.name}</span>
                        {src.is_active ? (
                          <span className="cms-badge cms-badge-ok">Hoạt động</span>
                        ) : (
                          <span className="cms-badge cms-badge-muted">Tạm dừng</span>
                        )}
                      </div>
                      <a
                        href={src.feed_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-[#64748b] hover:text-[#169c70] inline-flex items-center gap-1 mt-0.5 break-all"
                      >
                        <span>{src.feed_url}</span>
                        <ExternalLink size={11} />
                      </a>
                    </td>
                    <td>
                      <span className="text-sm font-medium text-[#334155]">
                        {src.category?.name ?? `#${src.category_id}`}
                      </span>
                    </td>
                    <td className="text-xs text-[#475569] space-y-0.5">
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
                    <td>
                      <span className="font-bold text-[#0f172a]">{src.imported_count}</span> bài
                    </td>
                    <td className="text-xs">
                      <div className="text-[#475569]">
                        {src.last_fetched_at ? formatDateTime(src.last_fetched_at) : "Chưa chạy"}
                      </div>
                      {src.last_message && (
                        <div
                          className={`mt-0.5 flex items-center gap-1 ${
                            src.last_status === "error" ? "text-red-600" : "text-[#169c70]"
                          }`}
                        >
                          {src.last_status !== "error" && <CheckCircle2 size={12} />}
                          <span>{src.last_message}</span>
                        </div>
                      )}
                    </td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {canFetch && (
                          <button
                            type="button"
                            onClick={() => void handleFetchOne(src)}
                            disabled={fetchingId !== null || syncingAll}
                            className="cms-btn cms-btn-secondary text-xs py-1 px-2.5"
                            title="Lấy bài ngay"
                          >
                            <RefreshCw
                              size={13}
                              className={fetchingId === src.id ? "animate-spin" : ""}
                            />
                            <span>{fetchingId === src.id ? "Đang lấy..." : "Lấy ngay"}</span>
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => void handleToggleActive(src)}
                            className="cms-btn cms-btn-secondary text-xs py-1 px-2"
                            title={src.is_active ? "Tạm dừng tự động" : "Kích hoạt tự động"}
                          >
                            <Power size={13} />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDelete(src)}
                            className="cms-btn cms-btn-secondary text-xs py-1 px-2 text-red-600 hover:bg-red-50"
                            title="Xóa nguồn RSS"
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
