import React, { useCallback, useEffect, useState } from "react";
import { Edit3, Image as ImageIcon, Plus, Trash2, Upload, X } from "lucide-react";
import { LogoConfigModal } from "../components/LogoConfigModal";
import { adminApi, peekAdminCache, toDatetimeLocalValue, uploadMediaFile } from "../lib/api";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";
import type { Banner } from "../lib/types";

const POSITION_LABELS: Record<Banner["position"], string> = {
  header_top: "Banner đầu trang chủ",
  home_middle: "Banner giữa trang chủ",
  sidebar_top: "Quảng cáo 2×2 (Sidebar Trang chủ & Trang con)",
  sidebar_bottom: "Banner cột phải dưới (Dự phòng)",
  article_bottom: "Banner cuối bài viết",
};

interface BannerFormState {
  id: number | null;
  title: string;
  image_url: string;
  target_url: string;
  position: Banner["position"];
  display_order: string;
  is_active: boolean;
  start_at: string;
  end_at: string;
}

const EMPTY_BANNER: BannerFormState = {
  id: null,
  title: "",
  image_url: "",
  target_url: "#",
  position: "sidebar_top",
  display_order: "1",
  is_active: true,
  start_at: "",
  end_at: "",
};

export function BannersPage() {
  const cachedBanners = peekAdminCache<{ banners: Banner[] }>("/admin/banners")?.banners;
  const [banners, setBanners] = useState<Banner[]>(() => cachedBanners ?? []);
  const [loading, setLoading] = useState(() => !cachedBanners);
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [modalError, setModalError] = useState("");
  const [form, setForm] = useState<BannerFormState>(EMPTY_BANNER);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [siteLogo, setSiteLogo] = useState<string | null>(null);
  const [logoModalOpen, setLogoModalOpen] = useState(false);

  useEscapeDismiss(modalOpen, () => setModalOpen(false));

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [bannersRes, settingsRes] = await Promise.all([
        adminApi<{ banners: Banner[] }>("/admin/banners"),
        adminApi<{ settings?: Array<{ setting_key: string; setting_value: string | null }> }>("/admin/settings").catch(() => null),
      ]);
      setBanners(bannersRes.banners);
      if (settingsRes?.settings) {
        const found = settingsRes.settings.find((s) => s.setting_key === "site_logo");
        setSiteLogo(found?.setting_value?.trim() || null);
      }
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải banner." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const openCreate = () => {
    setForm(EMPTY_BANNER);
    setModalError("");
    setModalOpen(true);
  };

  const openEdit = (b: Banner) => {
    setForm({
      id: b.id,
      title: b.title,
      image_url: b.image_url,
      target_url: b.target_url ?? "#",
      position: b.position,
      display_order: String(b.display_order ?? 0),
      is_active: Boolean(b.is_active),
      start_at: toDatetimeLocalValue(b.start_at),
      end_at: toDatetimeLocalValue(b.end_at),
    });
    setModalError("");
    setModalOpen(true);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setModalError("");
    try {
      const res = await uploadMediaFile(file);
      setForm((prev) => ({ ...prev, image_url: res.url }));
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Tải ảnh banner thất bại.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setModalError("");
    const payload = {
      title: form.title.trim(),
      image_url: form.image_url.trim(),
      target_url: form.target_url.trim() || "#",
      position: form.position,
      display_order: Number(form.display_order) || 0,
      is_active: form.is_active,
      start_at: form.start_at ? new Date(form.start_at).toISOString() : null,
      end_at: form.end_at ? new Date(form.end_at).toISOString() : null,
    };

    try {
      if (form.id) {
        await adminApi(`/admin/banners/${form.id}`, { method: "PUT", body: JSON.stringify(payload) });
        setFeedback({ ok: true, text: "Đã cập nhật banner." });
      } else {
        await adminApi("/admin/banners", { method: "POST", body: JSON.stringify(payload) });
        setFeedback({ ok: true, text: "Đã tạo banner mới." });
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : "Lưu banner thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (b: Banner) => {
    if (!window.confirm(`Xóa banner "${b.title}"?`)) return;
    setFeedback(null);
    try {
      await adminApi(`/admin/banners/${b.id}`, { method: "DELETE" });
      setFeedback({ ok: true, text: `Đã xóa banner "${b.title}".` });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Xóa banner thất bại." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <h1 className="cms-page-title">Quản lý Banner Quảng cáo</h1>
        <button type="button" onClick={openCreate} className="cms-btn cms-btn-primary">
          <Plus size={16} />
          <span>Thêm banner</span>
        </button>
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-card" style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <div
              style={{
                width: 140,
                height: 48,
                border: "1px solid #e2e6ea",
                borderRadius: 6,
                background: "#fff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: 6,
              }}
            >
              <img
                src={siteLogo || "/images/logo.png"}
                alt="Logo trang web"
                style={{ width: "auto", height: "auto", maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block" }}
              />
            </div>
            <div>
              <div style={{ fontWeight: 600, color: "#1d2327", marginBottom: 2 }}>Logo trang web</div>
              <div style={{ fontSize: 12.5, color: "#6c7781" }}>
                {siteLogo ? siteLogo : "Đang dùng logo mặc định (/images/logo.png)"}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLogoModalOpen(true)}
            className="cms-btn cms-btn-secondary"
          >
            <ImageIcon size={15} />
            <span>Thay đổi Logo trang web</span>
          </button>
        </div>
      </div>

      <div className="cms-card">
        {loading && banners.length === 0 ? (
          <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
            <div className="cms-skeleton-bar" style={{ width: "40%" }} />
            <div className="cms-skeleton-bar" style={{ width: "100%", height: 150 }} />
          </div>
        ) : (
          <div className={loading ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
            <table className="cms-table">
              <thead>
                <tr>
                  <th style={{ width: 96 }}>Hình ảnh</th>
                  <th>Tiêu đề &amp; Liên kết</th>
                  <th>Vị trí</th>
                  <th>Thứ tự</th>
                  <th>Trạng thái</th>
                  <th style={{ textAlign: "right" }}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {banners.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <img
                        src={b.image_url}
                        alt={b.title}
                        referrerPolicy="no-referrer"
                        style={{ width: 84, height: 42, objectFit: "cover", border: "1px solid #e2e6ea", display: "block" }}
                      />
                    </td>
                    <td>
                      <strong>{b.title}</strong>
                      <div style={{ fontSize: 12, color: "#6c7781" }}>{b.target_url || "#"}</div>
                    </td>
                    <td>{POSITION_LABELS[b.position] || b.position}</td>
                    <td>{b.display_order}</td>
                    <td>
                      <span className={b.is_active ? "cms-badge cms-badge-green" : "cms-badge cms-badge-gray"}>
                        {b.is_active ? "Hiển thị" : "Tắt"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <div style={{ display: "inline-flex", gap: 6 }}>
                        <button
                          type="button"
                          onClick={() => openEdit(b)}
                          className="cms-btn cms-btn-secondary cms-btn-sm"
                          title="Chỉnh sửa banner"
                          aria-label={`Chỉnh sửa banner ${b.title}`}
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDelete(b)}
                          className="cms-btn cms-btn-danger cms-btn-sm"
                          title="Xóa banner"
                          aria-label={`Xóa banner ${b.title}`}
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
                {form.id ? "Cập nhật banner" : "Thêm banner mới"}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="cms-btn cms-btn-secondary cms-btn-sm">
                <X size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label className="cms-label">Tiêu đề banner *</label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="cms-input"
                />
              </div>

              <div>
                <label className="cms-label">Hình ảnh banner *</label>
                <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                  <input
                    type="text"
                    required
                    value={form.image_url}
                    onChange={(e) => setForm({ ...form, image_url: e.target.value })}
                    placeholder="/storage/uploads/... hoặc URL ảnh"
                    className="cms-input"
                  />
                  <label className="cms-btn cms-btn-secondary" style={{ whiteSpace: "nowrap" }}>
                    <Upload size={14} />
                    <span>{uploading ? "..." : "Tải ảnh"}</span>
                    <input type="file" accept="image/*" onChange={handleUpload} style={{ display: "none" }} />
                  </label>
                </div>
                {form.image_url && (
                  <img
                    src={form.image_url}
                    alt=""
                    referrerPolicy="no-referrer"
                    style={{ maxWidth: "100%", maxHeight: 120, border: "1px solid #e2e6ea", display: "block" }}
                  />
                )}
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label className="cms-label">Vị trí hiển thị *</label>
                  <select
                    value={form.position}
                    onChange={(e) => setForm({ ...form, position: e.target.value as Banner["position"] })}
                    className="cms-select"
                  >
                    {Object.entries(POSITION_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="cms-label">Thứ tự</label>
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
                <label className="cms-label">Liên kết đích (URL)</label>
                <input
                  type="text"
                  value={form.target_url}
                  onChange={(e) => setForm({ ...form, target_url: e.target.value })}
                  className="cms-input"
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div>
                  <label className="cms-label">Bắt đầu</label>
                  <input
                    type="datetime-local"
                    value={form.start_at}
                    onChange={(e) => setForm({ ...form, start_at: e.target.value })}
                    className="cms-input"
                  />
                </div>
                <div>
                  <label className="cms-label">Kết thúc</label>
                  <input
                    type="datetime-local"
                    value={form.end_at}
                    onChange={(e) => setForm({ ...form, end_at: e.target.value })}
                    className="cms-input"
                  />
                </div>
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                />
                <span>Kích hoạt banner</span>
              </label>

              {modalError && <div className="cms-alert-err">{modalError}</div>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 8 }}>
                <button type="button" onClick={() => setModalOpen(false)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="submit" disabled={saving} className="cms-btn cms-btn-primary">
                  {saving ? "Đang lưu..." : "Lưu banner"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <LogoConfigModal
        open={logoModalOpen}
        initialLogo={siteLogo}
        onClose={() => setLogoModalOpen(false)}
        onSaved={(nextLogoUrl, message) => {
          setSiteLogo(nextLogoUrl);
          setLogoModalOpen(false);
          setFeedback({ ok: true, text: message });
        }}
      />
    </div>
  );
}
