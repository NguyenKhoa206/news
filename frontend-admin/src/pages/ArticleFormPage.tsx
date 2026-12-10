import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, EyeOff, ExternalLink, Save, SlidersHorizontal, Trash2, Upload } from "lucide-react";
import { adminApi, peekAdminCache, uploadMediaFile } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Article, Category, Tag } from "../lib/types";
import { ImageEditorModal } from "../components/ImageEditorModal";
import { RichArticleEditor } from "../components/RichArticleEditor";

interface EditorProps {
  initialArticle: Article | null;
  categories: Category[];
  availableTags: Tag[];
  canPublish: boolean;
  defaultCategoryId?: string;
  initialFlash?: { ok: boolean; text: string } | null;
}

function formatCategoryZoneOption(cat: Category): string {
  const prefix = cat.parent ? `— ${cat.name}` : cat.name;
  if (!cat.is_active) return `${prefix} (Chuyên mục đang ẩn)`;
  if (cat.parent) return `${prefix} (Mục con · hiện ở ${cat.parent.name} & trang con)`;
  return `${prefix} (${cat.show_on_home ? "Trang chủ & Chuyên mục" : "Trang chuyên mục"})`;
}

const HERO_SLOT_LABELS: Record<number, string> = {
  1: "Hero Trái · Slide 1",
  2: "Hero Trái · Slide 2",
  3: "Hero Trái · Slide 3",
  4: "Hero Trái · Slide 4",
  5: "Hero Trái · Slide 5",
  6: "Hero Phải · Banner 1 (Trên)",
  7: "Hero Phải · Banner 2 (Dưới)",
};

function isLikelyImageUrl(raw: string): boolean {
  const s = raw.trim();
  if (!s) return false;
  if (s.startsWith("data:image/") || s.startsWith("blob:")) return true;
  if (/^https?:\/\/[^/\s]+\/.+/i.test(s)) return true;
  if (s.startsWith("/") && /\.(?:jpe?g|png|webp|gif|avif|bmp|svg|jfif)(?:[?#].*)?$/i.test(s)) {
    return true;
  }
  return false;
}

function hasMeaningfulContent(html: string): boolean {
  const plain = html.replace(/<[^>]*>/g, "").replace(/&nbsp;/gi, " ").trim();
  if (plain.length > 0) return true;
  return /<\s*(img|iframe|video|audio|embed)\b/i.test(html);
}

function ArticleEditorForm({
  initialArticle,
  categories,
  availableTags,
  canPublish,
  defaultCategoryId,
  initialFlash,
}: EditorProps) {
  const navigate = useNavigate();
  const returnArticlesUrl = window.sessionStorage.getItem("newsup_articles_return_url") || "/articles";

  const isEdit = Boolean(initialArticle);
  const authorLocked = !canPublish && isEdit && initialArticle?.status !== "draft";
  const portalUrl = `${window.location.protocol}//${window.location.hostname}:3000`;

  const [title, setTitle] = useState(initialArticle?.title ?? "");
  const [categoryId, setCategoryId] = useState<string>(() => {
    if (initialArticle?.category_id) return String(initialArticle.category_id);
    if (defaultCategoryId && categories.some((c) => String(c.id) === defaultCategoryId)) {
      return defaultCategoryId;
    }
    return String(categories[0]?.id ?? "");
  });
  const [summary, setSummary] = useState(initialArticle?.summary ?? "");
  const [content, setContent] = useState(initialArticle?.content ?? "<p><br></p>");
  const [thumbnailUrl, setThumbnailUrl] = useState(initialArticle?.thumbnail_url ?? "");
  const [videoUrl, setVideoUrl] = useState(initialArticle?.video_url ?? "");

  const [persistedStatus, setPersistedStatus] = useState<"draft" | "published" | "hidden">(
    initialArticle?.status ?? "draft"
  );
  const [persistedSlug, setPersistedSlug] = useState(initialArticle?.slug ?? "");
  const [status, setStatus] = useState<"draft" | "published">(
    canPublish ? (isEdit ? (initialArticle?.status === "published" ? "published" : "draft") : "published") : "draft"
  );
  const [heroSlot, setHeroSlot] = useState<number>(() => {
    if (!initialArticle?.is_featured) return 0;
    const ord = Number(initialArticle.featured_order ?? 9999);
    return ord >= 1 && ord <= 7 ? ord : 9999;
  });
  const [isHot, setIsHot] = useState(Boolean(initialArticle?.is_hot));
  const [selectedTagIds, setSelectedTagIds] = useState<number[]>(
    () => initialArticle?.tags?.map((t) => t.id) ?? []
  );
  const [extraTags, setExtraTags] = useState("");
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [thumbDims, setThumbDims] = useState<{ w: number; h: number } | null>(null);
  const [thumbPreviewError, setThumbPreviewError] = useState(false);
  const [thumbEditorOpen, setThumbEditorOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(initialFlash ?? null);

  const handleThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThumb(true);
    setFeedback(null);
    try {
      const res = await uploadMediaFile(file);
      setThumbPreviewError(false);
      setThumbnailUrl(res.url);
      const w = res.media?.width;
      const h = res.media?.height;
      if (w && h) {
        setThumbDims({ w, h });
      }
      if (w && w < 600) {
        setFeedback({
          ok: true,
          text: `Đã tải ảnh đại diện (${w}×${h ?? "?"}px). Lưu ý: ảnh hơi nhỏ, có thể bị mờ khi hiển thị ở khối Hero (785px). Khuyên dùng ảnh rộng >= 800px.`,
        });
      } else {
        setFeedback({ ok: true, text: "Đã tải ảnh đại diện lên giữ nguyên chất lượng gốc." });
      }
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Tải ảnh thất bại." });
    } finally {
      setUploadingThumb(false);
      e.target.value = "";
    }
  };

  const toggleTagId = (id: number) => {
    setSelectedTagIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (authorLocked) return;
    if (!title.trim() || title.trim().length < 3) {
      setFeedback({ ok: false, text: "Vui lòng nhập tiêu đề bài viết ít nhất 3 ký tự." });
      return;
    }
    if (!hasMeaningfulContent(content)) {
      setFeedback({ ok: false, text: "Vui lòng nhập nội dung chi tiết bài viết." });
      return;
    }

    setSaving(true);
    setFeedback(null);

    const parsedExtraTags = extraTags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const nextStatus = canPublish ? status : "draft";
    const activeHero = nextStatus === "published" && heroSlot > 0;

    const payload: Record<string, unknown> = {
      category_id: Number(categoryId),
      title: title.trim(),
      summary: summary.trim() || null,
      content,
      thumbnail_url: thumbnailUrl.trim() || null,
      video_url: videoUrl.trim() || null,
      tags: [...selectedTagIds, ...parsedExtraTags],
    };

    if (canPublish) {
      payload.status = nextStatus;
      payload.is_featured = activeHero;
      payload.featured_order = activeHero ? heroSlot : 9999;
      payload.is_hot = nextStatus === "published" ? isHot : false;
    }

    try {
      if (isEdit && initialArticle) {
        const wasPublished = persistedStatus === "published";
        const res = await adminApi<{ article: Article; message: string }>(`/admin/articles/${initialArticle.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        if (res.article.status === "published" && !wasPublished) {
          navigate(`/articles?tab=list&highlight=${res.article.id}`, {
            replace: true,
            state: {
              flash: { ok: true, text: `Đã đăng bài viết "${res.article.title}" lên Web.` },
              newArticleSlug: res.article.slug,
            },
          });
          return;
        }
        setPersistedStatus(res.article.status);
        setPersistedSlug(res.article.slug);
        setStatus(res.article.status === "published" ? "published" : "draft");
        setHeroSlot(
          res.article.status === "published" && res.article.is_featured
            ? res.article.featured_order >= 1 && res.article.featured_order <= 7
              ? res.article.featured_order
              : 9999
            : 0
        );
        setIsHot(Boolean(res.article.is_hot));
        setExtraTags("");
        setSelectedTagIds(res.article.tags?.map((t) => t.id) ?? selectedTagIds);
        setFeedback({
          ok: true,
          text:
            res.article.status === "published"
              ? "Đã lưu và hiển thị bài viết lên Web."
              : canPublish
                ? "Đã lưu bài viết ở trạng thái Chờ duyệt / Bản nháp."
                : "Đã cập nhật bài viết trong danh sách chờ duyệt.",
        });
      } else {
        const res = await adminApi<{ article: Article; message: string }>("/admin/articles", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if (res.article.status === "published") {
          navigate(`/articles?tab=list&highlight=${res.article.id}`, {
            replace: true,
            state: {
              flash: { ok: true, text: `Đã đăng bài viết "${res.article.title}" lên Web.` },
              newArticleSlug: res.article.slug,
            },
          });
          return;
        }
        const flashText = canPublish
          ? "Đã lưu bài viết ở trạng thái Chờ duyệt / Bản nháp."
          : "Đã gửi bài viết vào danh sách chờ duyệt. Bài sẽ lên Web sau khi Quản trị viên / Biên tập viên duyệt.";
        navigate(`/articles/${res.article.id}`, { replace: true, state: { flash: { ok: true, text: flashText } } });
      }
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Lưu bài viết thất bại." });
    } finally {
      setSaving(false);
    }
  };

  const handleHidePublishedArticle = async () => {
    if (!isEdit || !initialArticle || !canPublish || persistedStatus !== "published") return;
    if (!window.confirm(`Ẩn bài viết "${title}" khỏi trang web?`)) return;

    setSaving(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ article: Article; message: string }>(`/admin/articles/${initialArticle.id}/publish`, {
        method: "PATCH",
        body: JSON.stringify({ status: "hidden" }),
      });
      setPersistedStatus(res.article.status);
      setStatus("draft");
      setHeroSlot(0);
      setIsHot(false);
      setFeedback({ ok: true, text: "Đã ẩn bài viết khỏi trang web." });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể ẩn bài viết." });
    } finally {
      setSaving(false);
    }
  };

  const selectedCategory = categories.find((c) => String(c.id) === categoryId) ?? null;

  return (
    <>
    <form onSubmit={handleSubmit}>
      <div className="cms-page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <Link to={returnArticlesUrl} className="cms-btn cms-btn-secondary cms-btn-sm">
            <ArrowLeft size={15} />
            <span>Danh sách</span>
          </Link>
          <h1 className="cms-page-title">{isEdit ? "Chỉnh sửa bài viết" : "Tạo bài viết mới"}</h1>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {isEdit && persistedStatus === "published" && persistedSlug && (
            <a
              href={`${portalUrl}/${persistedSlug}`}
              target="_blank"
              rel="noreferrer"
              className="cms-btn cms-btn-secondary"
            >
              <ExternalLink size={15} />
              <span>Xem trên Web</span>
            </a>
          )}

          {isEdit && canPublish && persistedStatus === "published" && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleHidePublishedArticle()}
              className="cms-btn cms-btn-secondary"
            >
              <EyeOff size={15} />
              <span>Ẩn bài viết</span>
            </button>
          )}

          <button type="submit" disabled={saving || authorLocked} className="cms-btn cms-btn-primary">
            <Save size={16} />
            <span>
              {saving
                ? "Đang lưu..."
                : !canPublish
                  ? isEdit
                    ? "Lưu bài chờ duyệt"
                    : "Gửi bài chờ duyệt"
                  : status === "draft"
                    ? "Lưu bản nháp"
                    : persistedStatus === "published"
                      ? "Lưu thay đổi"
                      : isEdit && persistedStatus === "draft"
                        ? "Duyệt & Xuất bản"
                        : "Lưu & Xuất bản"}
            </span>
          </button>
        </div>
      </div>

      {isEdit && canPublish && persistedStatus === "draft" && (
        <div
          className="cms-alert-err"
          style={{ marginBottom: 14, background: "#fff7e6", borderColor: "#f3dba8", color: "#a86400" }}
        >
          Bài viết này đang ở mục <strong>Chờ duyệt</strong>. Chọn <strong>Xuất bản (hiển thị thẳng lên Web)</strong> và khu hiển thị bên phải rồi bấm <strong>Duyệt &amp; Xuất bản</strong> để đăng lên trang web.
        </div>
      )}

      {persistedStatus === "hidden" && (
        <div className="cms-alert-err" style={{ marginBottom: 14, background: "#fff7e6", borderColor: "#f3dba8", color: "#a86400" }}>
          Bài viết này đang bị ẩn khỏi trang web. Chọn <strong>Xuất bản</strong> và lưu lại để hiển thị trở lại.
        </div>
      )}

      {authorLocked && (
        <div className="cms-alert-err" style={{ marginBottom: 14 }}>
          Bài viết đã xuất bản hoặc bị ẩn. Tác giả chỉ có thể chỉnh sửa bài khi đang chờ duyệt.
        </div>
      )}

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-article-grid">
        <div className="cms-card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <label htmlFor="art-title" className="cms-label">
              Tiêu đề bài viết *
            </label>
            <input
              id="art-title"
              type="text"
              required
              disabled={authorLocked}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Nhập tiêu đề bài báo..."
              className="cms-input"
            />
          </div>

          <div>
            <label htmlFor="art-summary" className="cms-label">
              Tóm tắt / Sapo bài viết
            </label>
            <textarea
              id="art-summary"
              rows={3}
              disabled={authorLocked}
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Đoạn mô tả ngắn hiển thị ngoài trang chủ và chuyên mục..."
              className="cms-textarea"
            />
          </div>

          <div>
            <label className="cms-label">Nội dung chi tiết bài viết *</label>
            <RichArticleEditor
              value={content}
              onChange={setContent}
              disabled={authorLocked}
              articleTitle={title}
            />
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="cms-card">
            <h2 style={{ margin: "0 0 12px", fontSize: 15.5, color: "#2f3e42" }}>Khu hiển thị trên Web</h2>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label htmlFor="art-category" className="cms-label">
                  Mục / Chuyên mục hiển thị *
                </label>
                <select
                  id="art-category"
                  required
                  disabled={authorLocked}
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="cms-select"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {formatCategoryZoneOption(c)}
                    </option>
                  ))}
                </select>
              </div>

              {canPublish ? (
                <>
                  <div>
                    <label htmlFor="art-status" className="cms-label">
                      Trạng thái đăng bài
                    </label>
                    <select
                      id="art-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as "draft" | "published")}
                      className="cms-select"
                    >
                      <option value="published">Xuất bản (hiển thị thẳng lên Web)</option>
                      <option value="draft">Bản nháp / Chờ duyệt</option>
                    </select>
                  </div>

                  {status === "published" && (
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 12,
                        padding: 12,
                        background: "#f2fbf8",
                        border: "1px solid #bcebd9",
                      }}
                    >
                      <div style={{ fontWeight: 700, fontSize: 13, color: "#198761" }}>
                        Vị trí ghim trên Trang chủ
                      </div>

                      <div>
                        <label htmlFor="art-featured-order" className="cms-label">
                          Khối Hero đầu trang
                        </label>
                        <select
                          id="art-featured-order"
                          value={heroSlot}
                          onChange={(e) => setHeroSlot(Number(e.target.value))}
                          className="cms-select"
                        >
                          <option value={0}>Không ghim vào Hero</option>
                          <option value={9999}>Nổi bật — Tự sắp theo lượt xem</option>
                          <option value={1}>Bên trái — Banner chính (Slide 1 · Mặc định)</option>
                          <option value={2}>Bên trái — Banner chính (Slide 2)</option>
                          <option value={3}>Bên trái — Banner chính (Slide 3)</option>
                          <option value={4}>Bên trái — Banner chính (Slide 4)</option>
                          <option value={5}>Bên trái — Banner chính (Slide 5)</option>
                          <option value={6}>Bên phải — Banner 1 (Ô trên)</option>
                          <option value={7}>Bên phải — Banner 2 (Ô dưới)</option>
                        </select>
                      </div>

                      <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
                        <input type="checkbox" checked={isHot} onChange={(e) => setIsHot(e.target.checked)} />
                        <span>Hiển thị tại Tin Hot (Cột phải)</span>
                      </label>

                      <div style={{ fontSize: 12, color: "#2f3e42", borderTop: "1px solid #bcebd9", paddingTop: 8 }}>
                        <strong>Hiển thị ngay tại:</strong>{" "}
                        {selectedCategory ? selectedCategory.name : "Chuyên mục đã chọn"} · Mới nhất
                        {heroSlot === 9999
                          ? " · Nổi bật (Tự sắp theo lượt xem)"
                          : heroSlot >= 1 && heroSlot <= 7
                            ? ` · ${HERO_SLOT_LABELS[heroSlot]}`
                            : ""}
                        {isHot ? " · Tin Hot" : ""}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div
                  style={{
                    padding: 12,
                    background: "#fff7e6",
                    border: "1px solid #f3dba8",
                    color: "#7a4b00",
                    fontSize: 13,
                    lineHeight: 1.5,
                  }}
                >
                  <strong>Trạng thái: Chờ duyệt</strong>
                  <div style={{ marginTop: 4 }}>
                    Bài viết của tác giả sẽ được đưa vào mục <strong>Bài viết chờ duyệt</strong>. Sau khi Quản trị viên hoặc Biên tập viên duyệt, bài sẽ hiển thị lên Web tại mục{" "}
                    <strong>{selectedCategory ? selectedCategory.name : "đã chọn"}</strong>.
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="cms-card">
            <h2 style={{ margin: "0 0 12px", fontSize: 15.5, color: "#2f3e42" }}>Ảnh đại diện &amp; Video</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label className="cms-btn cms-btn-secondary" style={{ width: "100%" }}>
                <Upload size={15} />
                <span>{uploadingThumb ? "Đang tải ảnh lên..." : "Tải ảnh đại diện"}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={authorLocked || uploadingThumb}
                  onChange={handleThumbUpload}
                  style={{ display: "none" }}
                />
              </label>

              <input
                id="art-thumb-url"
                type="text"
                disabled={authorLocked}
                value={thumbnailUrl}
                onChange={(e) => {
                  setThumbPreviewError(false);
                  setThumbDims(null);
                  setThumbnailUrl(e.target.value);
                }}
                placeholder="Hoặc dán đường dẫn ảnh..."
                aria-label="Đường dẫn ảnh đại diện"
                className="cms-input"
              />

              {isLikelyImageUrl(thumbnailUrl) && (
                <div style={{ position: "relative" }}>
                  {!thumbPreviewError ? (
                    <img
                      src={thumbnailUrl}
                      alt="Xem trước ảnh đại diện"
                      referrerPolicy="no-referrer"
                      title={authorLocked ? undefined : "Nhấn để chỉnh sửa ảnh đại diện"}
                      onLoad={(e) => {
                        setThumbPreviewError(false);
                        const w = e.currentTarget.naturalWidth;
                        const h = e.currentTarget.naturalHeight;
                        if (w > 0 && h > 0) setThumbDims({ w, h });
                      }}
                      onError={() => {
                        setThumbPreviewError(true);
                        setThumbDims(null);
                      }}
                      onClick={() => {
                        if (!authorLocked) setThumbEditorOpen(true);
                      }}
                      style={{
                        width: "100%",
                        maxHeight: 180,
                        objectFit: "cover",
                        border: "1px solid #e2e6ea",
                        cursor: authorLocked ? "default" : "pointer",
                        display: "block",
                      }}
                    />
                  ) : (
                    <div className="cms-alert-err" style={{ fontSize: 12.5 }}>
                      Không tải được ảnh đại diện từ đường dẫn này. Kiểm tra lại URL hoặc bấm &quot;Tải ảnh đại diện&quot; từ máy.
                    </div>
                  )}
                  {thumbDims && !thumbPreviewError && (
                    <div
                      style={{
                        fontSize: 11.5,
                        marginTop: 5,
                        color: thumbDims.w < 600 ? "#b45309" : "#6c7781",
                      }}
                    >
                      Kích thước gốc: <strong>{thumbDims.w}×{thumbDims.h}px</strong>
                      {thumbDims.w < 600
                        ? " — hơi nhỏ cho Hero (785px), nên chọn ảnh >= 800px để sắc nét."
                        : " — đạt độ nét tốt."}
                    </div>
                  )}
                </div>
              )}

              {!authorLocked && (
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => setThumbEditorOpen(true)}
                    className="cms-btn cms-btn-secondary cms-btn-sm"
                    style={{ flex: 1 }}
                  >
                    <SlidersHorizontal size={14} />
                    <span>{thumbnailUrl ? "Chỉnh sửa ảnh (Cắt / Xoay / Cỡ)" : "Chọn & chỉnh sửa ảnh"}</span>
                  </button>
                  {thumbnailUrl && (
                    <button
                      type="button"
                      title="Xóa ảnh đại diện"
                      onClick={() => {
                        setThumbnailUrl("");
                        setThumbDims(null);
                      }}
                      className="cms-btn cms-btn-secondary cms-btn-sm"
                      style={{ color: "#b91c1c" }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              )}

              <div>
                <label htmlFor="art-video-url" className="cms-label">
                  Link Video (nếu là bài Video)
                </label>
                <input
                  id="art-video-url"
                  type="text"
                  disabled={authorLocked}
                  value={videoUrl}
                  onChange={(e) => setVideoUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="cms-input"
                />
              </div>
            </div>
          </div>

          <div className="cms-card">
            <h2 style={{ margin: "0 0 12px", fontSize: 15.5, color: "#2f3e42" }}>Thẻ bài viết</h2>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 12 }}>
              {availableTags.map((tag) => {
                const active = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    disabled={authorLocked}
                    onClick={() => toggleTagId(tag.id)}
                    className={`cms-btn cms-btn-sm ${active ? "cms-btn-primary" : "cms-btn-secondary"}`}
                  >
                    #{tag.name}
                  </button>
                );
              })}
            </div>

            <input
              id="art-extra-tags"
              type="text"
              disabled={authorLocked}
              value={extraTags}
              onChange={(e) => setExtraTags(e.target.value)}
              placeholder="Thêm thẻ mới (cách nhau bằng dấu phẩy)"
              aria-label="Thêm thẻ mới"
              className="cms-input"
            />
          </div>
        </div>
      </div>
    </form>
    {thumbEditorOpen && (
      <ImageEditorModal
        open={thumbEditorOpen}
        imageUrl={thumbnailUrl}
        title="Trình chỉnh sửa ảnh đại diện bài viết"
        onClose={() => setThumbEditorOpen(false)}
        onSaved={(newUrl) => {
          setThumbPreviewError(false);
          setThumbnailUrl(newUrl);
          setFeedback({ ok: true, text: "Đã lưu ảnh đại diện sau khi chỉnh sửa." });
        }}
      />
    )}
    </>
  );
}

export function ArticleFormPage() {
  const { id } = useParams();
  const location = useLocation();
  const { hasPermission } = useAuth();
  const canPublish = hasPermission("articles.update");
  const initialFlash = (location.state as { flash?: { ok: boolean; text: string } } | null)?.flash ?? null;
  const queryCategoryId = new URLSearchParams(location.search).get("category_id") ?? undefined;

  const cachedCats = peekAdminCache<{ categories: Category[] }>("/admin/categories")?.categories;
  const cachedTags = peekAdminCache<{ tags: Tag[] }>("/admin/tags")?.tags;
  const cachedArticle = id ? peekAdminCache<{ article: Article }>(`/admin/articles/${id}`)?.article ?? null : null;
  const hasReadyCache = Boolean(cachedCats && cachedTags && (!id || cachedArticle));

  const [article, setArticle] = useState<Article | null>(() => cachedArticle);
  const [categories, setCategories] = useState<Category[]>(() => cachedCats ?? []);
  const [tags, setTags] = useState<Tag[]>(() => cachedTags ?? []);
  const [loading, setLoading] = useState(() => !hasReadyCache);
  const [error, setError] = useState("");
  const loadedRouteKeyRef = React.useRef<string | null>(hasReadyCache ? (id ?? "new") : null);

  useEffect(() => {
    let active = true;
    const routeKey = id ?? "new";
    const freshCats = peekAdminCache<{ categories: Category[] }>("/admin/categories")?.categories;
    const freshTags = peekAdminCache<{ tags: Tag[] }>("/admin/tags")?.tags;
    const freshArticle = id ? peekAdminCache<{ article: Article }>(`/admin/articles/${id}`)?.article ?? null : null;
    const readyNow = Boolean(freshCats && freshTags && (!id || freshArticle));

    Promise.resolve().then(async () => {
      if (!active) return;
      if (loadedRouteKeyRef.current !== routeKey && !readyNow) {
        setLoading(true);
      }
      setError("");

      try {
        const [catRes, tagRes, artRes] = await Promise.all([
          adminApi<{ categories: Category[] }>("/admin/categories"),
          adminApi<{ tags: Tag[] }>("/admin/tags"),
          id ? adminApi<{ article: Article }>(`/admin/articles/${id}`) : Promise.resolve(null),
        ]);
        if (!active) return;
        loadedRouteKeyRef.current = routeKey;
        setCategories(catRes.categories);
        setTags(tagRes.tags);
        setArticle(artRes ? artRes.article : null);
      } catch (err) {
        if (!active) return;
        if (loadedRouteKeyRef.current !== routeKey) {
          setArticle(null);
          setError(err instanceof Error ? err.message : "Không thể tải biểu mẫu bài viết.");
        }
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [id]);

  if (error) return <div className="cms-alert-err">{error}</div>;
  const isMismatch = id ? String(article?.id ?? "") !== id : article !== null;
  if (loading || isMismatch) {
    return (
      <div className="cms-skeleton-panel">
        <div className="cms-skeleton-bar" style={{ width: "34%" }} />
        <div className="cms-skeleton-bar" style={{ width: "100%", height: 52 }} />
        <div className="cms-skeleton-bar" style={{ width: "100%", height: 240 }} />
      </div>
    );
  }

  return (
    <ArticleEditorForm
      key={article ? `edit-${article.id}` : `new-article-${queryCategoryId ?? "default"}`}
      initialArticle={article}
      categories={categories}
      availableTags={tags}
      canPublish={canPublish}
      defaultCategoryId={queryCategoryId}
      initialFlash={initialFlash}
    />
  );
}
