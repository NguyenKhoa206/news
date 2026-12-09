import React, { useEffect, useState } from "react";
import { ImagePlus, RotateCcw, Save, Upload, X } from "lucide-react";
import { adminApi, uploadMediaFile } from "../lib/api";

interface SettingRow {
  setting_key: string;
  setting_value: string | null;
}

interface LogoConfigModalProps {
  open: boolean;
  initialLogo?: string | null;
  onClose: () => void;
  onSaved: (nextLogoUrl: string | null, message: string) => void;
}

const DEFAULT_LOGO_URL = "/images/logo.png";

export function LogoConfigModal({ open, initialLogo, onClose, onSaved }: LogoConfigModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [siteLogo, setSiteLogo] = useState(() => (initialLogo || "").trim() || DEFAULT_LOGO_URL);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving, onClose]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    Promise.resolve().then(async () => {
      if (active) {
        setLoading(true);
        setError("");
      }
      try {
        const res = await adminApi<{ settings: SettingRow[] }>("/admin/settings");
        if (!active) return;
        const found = (res.settings ?? []).find((s) => s.setting_key === "site_logo");
        setSiteLogo((found?.setting_value || "").trim() || DEFAULT_LOGO_URL);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Không thể tải logo hiện tại.");
        }
      } finally {
        if (active) setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const res = await uploadMediaFile(file);
      setSiteLogo(res.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tải ảnh logo thất bại.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const normalized = siteLogo.trim() || DEFAULT_LOGO_URL;
      const persisted = normalized === DEFAULT_LOGO_URL ? null : normalized;
      await adminApi("/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          items: [{ setting_key: "site_logo", value: persisted }],
        }),
      });
      onSaved(persisted, "Đã cập nhật logo trang web.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu logo thất bại.");
    } finally {
      setSaving(false);
    }
  };

  const previewUrl = siteLogo.trim() || DEFAULT_LOGO_URL;

  return (
    <div
      className="cms-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="logo-config-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="cms-modal" style={{ maxWidth: 540 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h2
            id="logo-config-title"
            style={{ margin: 0, fontSize: 17, color: "#2f3e42", display: "flex", alignItems: "center", gap: 8 }}
          >
            <ImagePlus size={18} color="#127a58" />
            <span>Thay đổi Logo trang web</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cms-btn cms-btn-secondary cms-btn-sm"
            aria-label="Đóng cửa sổ đổi logo"
          >
            <X size={15} />
          </button>
        </div>

        {error && (
          <div className="cms-alert-err" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding: "20px 0", color: "#59646d" }}>Đang tải...</div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div
              style={{
                border: "1px solid #dce1e6",
                background: "#f8fafb",
                padding: 16,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 10,
              }}
            >
              <div
                style={{
                  background: "#ffffff",
                  border: "1px solid #d5dbe1",
                  padding: "10px 16px",
                  minWidth: 160,
                  minHeight: 68,
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <img
                  src={previewUrl}
                  alt="Logo trang web"
                  style={{
                    width: "auto",
                    height: "auto",
                    maxWidth: 180,
                    maxHeight: 54,
                    objectFit: "contain",
                    display: "block",
                  }}
                />
              </div>

              <div style={{ fontSize: 12, color: "#59646d", textAlign: "center" }}>
                Tự co giãn giữ đúng tỷ lệ (khung tối đa <strong>180 × 54 px</strong> trên Web)
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                <label
                  className="cms-btn cms-btn-primary cms-btn-sm"
                  style={{ cursor: uploading ? "wait" : "pointer" }}
                >
                  <Upload size={13} />
                  <span>{uploading ? "Đang tải..." : "Tải ảnh Logo mới"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    disabled={uploading}
                    onChange={(e) => void handleUpload(e)}
                  />
                </label>

                <button
                  type="button"
                  onClick={() => setSiteLogo(DEFAULT_LOGO_URL)}
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                >
                  <RotateCcw size={12} />
                  <span>Mặc định</span>
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="site-logo-url-input" className="cms-label">
                Đường dẫn ảnh Logo
              </label>
              <input
                id="site-logo-url-input"
                type="text"
                value={siteLogo}
                onChange={(e) => setSiteLogo(e.target.value)}
                placeholder="/images/logo.png hoặc /storage/uploads/..."
                className="cms-input"
              />
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" onClick={onClose} className="cms-btn cms-btn-secondary">
                Hủy
              </button>
              <button type="submit" disabled={saving || uploading} className="cms-btn cms-btn-primary">
                <Save size={15} />
                <span>{saving ? "Đang lưu..." : "Lưu Logo"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
