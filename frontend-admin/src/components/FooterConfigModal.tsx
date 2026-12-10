import React, { useEffect, useState } from "react";
import { PanelBottom, Plus, RotateCcw, Save, Trash2, X } from "lucide-react";
import { adminApi } from "../lib/api";
import type { Category } from "../lib/types";

interface SettingRow {
  setting_key: string;
  setting_value: string | null;
}

interface FooterLinkItem {
  label: string;
  href: string;
}

interface FooterColumnState {
  title: string;
  links: FooterLinkItem[];
}

interface FooterConfigModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: (message: string) => void;
}

const DEFAULT_COLUMN_TITLES = [
  "Chuyên mục",
  "Khám phá",
  "Tòa soạn",
  "Tài khoản",
  "Hỗ trợ",
  "Chính sách",
];

const FALLBACK_LINKS: FooterLinkItem[] = [
  { label: "Thời sự", href: "/thoi-su" },
  { label: "Thế giới", href: "/the-gioi" },
  { label: "Kinh doanh", href: "/kinh-doanh" },
  { label: "Công nghệ", href: "/cong-nghe" },
  { label: "Thể thao", href: "/the-thao" },
];

function cloneLinks(links: FooterLinkItem[]): FooterLinkItem[] {
  return links.map((l) => ({ label: l.label, href: l.href }));
}

function buildDefaultColumns(categoryLinks: FooterLinkItem[]): FooterColumnState[] {
  return [
    {
      title: "Chuyên mục",
      links: cloneLinks(categoryLinks),
    },
    {
      title: "Khám phá",
      links: [
        { label: "Trang chủ", href: "/" },
        { label: "Tin mới nhất", href: "/tin-moi" },
        { label: "Du lịch", href: "/du-lich" },
        { label: "Tìm kiếm bài viết", href: "/search" },
      ],
    },
    {
      title: "Tòa soạn",
      links: [
        { label: "Giới thiệu NewsUp", href: "/gioi-thieu#gioi-thieu" },
        { label: "Quy trình biên tập", href: "/gioi-thieu#bien-tap" },
        { label: "Hợp tác & Quảng cáo", href: "/gioi-thieu#quang-cao" },
        { label: "Liên hệ tòa soạn", href: "/gioi-thieu#lien-he" },
      ],
    },
    {
      title: "Tài khoản",
      links: [
        { label: "Thông tin tài khoản", href: "/account" },
        { label: "Đăng nhập", href: "/account/login" },
        { label: "Đăng ký thành viên", href: "/account/register" },
        { label: "Quên mật khẩu", href: "/account/forgot-password" },
      ],
    },
    {
      title: "Hỗ trợ",
      links: [
        { label: "Hướng dẫn sử dụng", href: "/gioi-thieu#huong-dan" },
        { label: "Góp ý & Báo lỗi", href: "/gioi-thieu#lien-he" },
        { label: "Tìm kiếm nhanh", href: "/search" },
      ],
    },
    {
      title: "Chính sách",
      links: [
        { label: "Điều khoản sử dụng", href: "/gioi-thieu#dieu-khoan" },
        { label: "Chính sách bảo mật", href: "/gioi-thieu#bao-mat" },
        { label: "Chính sách Cookie", href: "/gioi-thieu#cookie" },
      ],
    },
  ];
}

function parseFooterColumns(raw: string | null | undefined, defaultLinks: FooterLinkItem[]): FooterColumnState[] {
  const defaults = buildDefaultColumns(defaultLinks);
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return DEFAULT_COLUMN_TITLES.map((fallbackTitle, idx) => {
        const fallbackCol = defaults[idx] ?? { title: fallbackTitle, links: cloneLinks(defaultLinks) };
        const item = parsed[idx];
        if (typeof item === "string") {
          return {
            title: item.trim() || fallbackCol.title,
            links: cloneLinks(fallbackCol.links),
          };
        }
        if (item && typeof item === "object") {
          const obj = item as { title?: unknown; links?: unknown };
          const title = typeof obj.title === "string" && obj.title.trim() ? obj.title.trim() : fallbackCol.title;
          const links = Array.isArray(obj.links)
            ? obj.links
                .filter(
                  (l): l is { label: string; href?: unknown } =>
                    Boolean(
                      l &&
                        typeof l === "object" &&
                        typeof (l as { label?: unknown }).label === "string" &&
                        (l as { label: string }).label.trim()
                    )
                )
                .map((l) => ({
                  label: l.label.trim(),
                  href: typeof l.href === "string" && l.href.trim() ? l.href.trim() : "/",
                }))
            : [];
          return {
            title,
            links: links.length > 0 ? links : cloneLinks(fallbackCol.links),
          };
        }
        return fallbackCol;
      });
    }
  } catch {
    // Fallback to default columns
  }
  return defaults;
}

export function FooterConfigModal({ open, onClose, onSaved }: FooterConfigModalProps) {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [defaultLinks, setDefaultLinks] = useState<FooterLinkItem[]>(() => cloneLinks(FALLBACK_LINKS));
  const [columns, setColumns] = useState<FooterColumnState[]>(() => buildDefaultColumns(FALLBACK_LINKS));
  const [activeColIdx, setActiveColIdx] = useState(0);
  const [copyrightOwner, setCopyrightOwner] = useState("NewsUp");
  const [providerName, setProviderName] = useState("Avent Team");
  const [contactPhone, setContactPhone] = useState("1900 6750");
  const [contactEmail, setContactEmail] = useState("nvakhoahcb06@gmail.com");
  const [showContact, setShowContact] = useState(true);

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
        const [settingsRes, catsRes] = await Promise.all([
          adminApi<{ settings: SettingRow[] }>("/admin/settings"),
          adminApi<{ categories: Category[] }>("/admin/categories").catch(() => ({ categories: [] as Category[] })),
        ]);
        if (!active) return;

        const rootMenuCats = (catsRes.categories ?? [])
          .filter((c) => !c.parent_id && c.is_active && c.show_on_menu)
          .slice(0, 5);
        const computedDefaultLinks: FooterLinkItem[] =
          rootMenuCats.length > 0
            ? rootMenuCats.map((c) => ({ label: c.name, href: `/${c.slug}` }))
            : cloneLinks(FALLBACK_LINKS);

        const map = new Map<string, string | null>();
        for (const item of settingsRes.settings ?? []) {
          map.set(item.setting_key, item.setting_value);
        }

        setDefaultLinks(computedDefaultLinks);
        setColumns(parseFooterColumns(map.get("footer_columns"), computedDefaultLinks));
        setActiveColIdx(0);
        setCopyrightOwner((map.get("footer_copyright_owner") || "").trim() || "NewsUp");
        setProviderName((map.get("footer_provider") || "").trim() || "Avent Team");
        setContactPhone((map.get("contact_phone") || "").trim() || "1900 6750");
        setContactEmail((map.get("contact_email") || "").trim() || "nvakhoahcb06@gmail.com");
        setShowContact(map.get("footer_show_contact") !== "0");
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Không thể tải cấu hình Giao diện & Footer.");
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

  const activeCol = columns[activeColIdx] ?? columns[0];

  const handleResetAllDefaults = () => {
    setColumns(buildDefaultColumns(defaultLinks));
    setCopyrightOwner("NewsUp");
    setProviderName("Avent Team");
    setShowContact(true);
  };

  const updateColTitle = (idx: number, nextTitle: string) => {
    setColumns((prev) => prev.map((col, i) => (i === idx ? { ...col, title: nextTitle } : col)));
  };

  const updateColLink = (colIdx: number, linkIdx: number, field: "label" | "href", value: string) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === colIdx
          ? {
              ...col,
              links: col.links.map((lnk, j) => (j === linkIdx ? { ...lnk, [field]: value } : lnk)),
            }
          : col
      )
    );
  };

  const addColLink = (colIdx: number) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === colIdx ? { ...col, links: [...col.links, { label: "Liên kết mới", href: "/" }] } : col
      )
    );
  };

  const removeColLink = (colIdx: number, linkIdx: number) => {
    setColumns((prev) =>
      prev.map((col, i) =>
        i === colIdx
          ? { ...col, links: col.links.filter((_, j) => j !== linkIdx) }
          : col
      )
    );
  };

  const resetColumnLinks = (colIdx: number) => {
    const defaults = buildDefaultColumns(defaultLinks);
    const fallback = defaults[colIdx] ?? { title: DEFAULT_COLUMN_TITLES[colIdx], links: cloneLinks(defaultLinks) };
    setColumns((prev) =>
      prev.map((col, i) => (i === colIdx ? fallback : col))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCols = columns.map((c, idx) => ({
      title: c.title.trim() || DEFAULT_COLUMN_TITLES[idx],
      links: c.links
        .filter((l) => l.label.trim() !== "")
        .map((l) => ({
          label: l.label.trim(),
          href: l.href.trim() || "/",
        })),
    }));

    setSaving(true);
    setError("");
    try {
      const owner = copyrightOwner.trim() || "NewsUp";
      const provider = providerName.trim() || "Avent Team";
      await adminApi("/admin/settings", {
        method: "PUT",
        body: JSON.stringify({
          items: [
            { setting_key: "footer_columns", value: JSON.stringify(cleanedCols) },
            { setting_key: "footer_copyright_owner", value: owner },
            { setting_key: "footer_provider", value: provider },
            { setting_key: "footer_copyright", value: `© Bản quyền thuộc về ${owner} | Cung cấp bởi ${provider}` },
            { setting_key: "contact_phone", value: contactPhone.trim() || null },
            { setting_key: "contact_email", value: contactEmail.trim() || null },
            { setting_key: "footer_show_contact", value: showContact ? "1" : "0" },
          ],
        }),
      });
      onSaved("Đã lưu cấu hình Footer và đồng bộ lên mọi trang Web.");
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu cấu hình thất bại.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="cms-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="footer-config-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="cms-modal" style={{ maxWidth: 820 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <h2
            id="footer-config-title"
            style={{ margin: 0, fontSize: 18, color: "#2f3e42", display: "flex", alignItems: "center", gap: 8 }}
          >
            <PanelBottom size={19} color="#127a58" />
            <span>Cấu hình Chân trang (Footer)</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="cms-btn cms-btn-secondary cms-btn-sm"
            aria-label="Đóng cửa sổ cấu hình"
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
          <div style={{ padding: "24px 0", color: "#59646d" }}>Đang tải cấu hình Footer...</div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            {/* ALL 6 FOOTER COLUMNS + LINKS */}
            <div style={{ border: "1px solid #dce1e6", padding: 14 }}>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <label className="cms-label" style={{ margin: 0 }}>
                  6 cột Footer &amp; Toàn bộ liên kết bên trong
                </label>
                <button
                  type="button"
                  onClick={handleResetAllDefaults}
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                >
                  <RotateCcw size={12} />
                  <span>Khôi phục tất cả mặc định</span>
                </button>
              </div>

              {/* Column Selector Tabs */}
              <div className="cms-webmap-pills" style={{ marginBottom: 12 }}>
                {columns.map((col, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveColIdx(idx)}
                    className={`cms-webmap-pill ${activeColIdx === idx ? "active" : ""}`}
                  >
                    {idx + 1}. {col.title.trim() || DEFAULT_COLUMN_TITLES[idx]} ({col.links.length})
                  </button>
                ))}
              </div>

              {/* Active Column Editor */}
              {activeCol && (
                <div style={{ background: "#f8fafb", border: "1px solid #e2e6ea", padding: 12, display: "flex", flexDirection: "column", gap: 10 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "flex-end" }}>
                    <div style={{ flex: 1, minWidth: 200 }}>
                      <label htmlFor={`footer-col-title-${activeColIdx}`} className="cms-label">
                        Tiêu đề Cột {activeColIdx + 1} *
                      </label>
                      <input
                        id={`footer-col-title-${activeColIdx}`}
                        type="text"
                        required
                        value={activeCol.title}
                        onChange={(e) => updateColTitle(activeColIdx, e.target.value)}
                        className="cms-input"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => resetColumnLinks(activeColIdx)}
                      className="cms-btn cms-btn-secondary cms-btn-sm"
                    >
                      <RotateCcw size={12} />
                      <span>Mặc định cột {activeColIdx + 1}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addColLink(activeColIdx)}
                      className="cms-btn cms-btn-primary cms-btn-sm"
                    >
                      <Plus size={13} />
                      <span>Thêm dòng liên kết</span>
                    </button>
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8, fontSize: 11.5, fontWeight: 700, color: "#59646d" }}>
                      <span>Tên hiển thị</span>
                      <span>Đường dẫn (URL / slug)</span>
                      <span style={{ width: 32, textAlign: "center" }}>Xóa</span>
                    </div>
                    {activeCol.links.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: "#59646d", padding: "6px 0" }}>
                        Cột này đang trống (nếu để trống hoàn toàn, web sẽ tự lấy danh sách chuyên mục mặc định).
                      </div>
                    ) : (
                      activeCol.links.map((lnk, linkIdx) => (
                        <div
                          key={linkIdx}
                          style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr) auto", gap: 8, alignItems: "center" }}
                        >
                          <input
                            type="text"
                            value={lnk.label}
                            aria-label={`Tên dòng ${linkIdx + 1} cột ${activeColIdx + 1}`}
                            onChange={(e) => updateColLink(activeColIdx, linkIdx, "label", e.target.value)}
                            placeholder="Ví dụ: Trang chủ"
                            className="cms-input"
                          />
                          <input
                            type="text"
                            value={lnk.href}
                            aria-label={`Đường dẫn dòng ${linkIdx + 1} cột ${activeColIdx + 1}`}
                            onChange={(e) => updateColLink(activeColIdx, linkIdx, "href", e.target.value)}
                            placeholder="/tin-tuc hoặc https://..."
                            className="cms-input"
                          />
                          <button
                            type="button"
                            onClick={() => removeColLink(activeColIdx, linkIdx)}
                            className="cms-btn cms-btn-danger cms-btn-sm"
                            aria-label={`Xóa dòng ${lnk.label || linkIdx + 1}`}
                            title="Xóa dòng này"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 3: COPYRIGHT & CONTACT */}
            <div className="cms-form-row-2">
              <div>
                <label htmlFor="footer-owner" className="cms-label">
                  Đơn vị bản quyền *
                </label>
                <input
                  id="footer-owner"
                  type="text"
                  required
                  value={copyrightOwner}
                  onChange={(e) => setCopyrightOwner(e.target.value)}
                  placeholder="Avent Team"
                  className="cms-input"
                />
              </div>
              <div>
                <label htmlFor="footer-provider" className="cms-label">
                  Đơn vị cung cấp *
                </label>
                <input
                  id="footer-provider"
                  type="text"
                  required
                  value={providerName}
                  onChange={(e) => setProviderName(e.target.value)}
                  placeholder="NewsUp"
                  className="cms-input"
                />
              </div>
            </div>

            <div className="cms-form-row-2">
              <div>
                <label htmlFor="footer-phone" className="cms-label">
                  Hotline liên hệ
                </label>
                <input
                  id="footer-phone"
                  type="text"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="1900 6750"
                  className="cms-input"
                />
              </div>
              <div>
                <label htmlFor="footer-email" className="cms-label">
                  Email tòa soạn
                </label>
                <input
                  id="footer-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="nvakhoahcb06@gmail.com"
                  className="cms-input"
                />
              </div>
            </div>

            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", minHeight: 28 }}>
              <input
                type="checkbox"
                checked={showContact}
                onChange={(e) => setShowContact(e.target.checked)}
                style={{ width: 16, height: 16 }}
              />
              <span>Hiển thị thêm Hotline &amp; Email ở thanh bản quyền dưới cùng</span>
            </label>

            {/* LIVE FOOTER PREVIEW */}
            <div style={{ border: "1px solid #dce1e6", background: "#ffffff", padding: 12 }}>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: "#59646d", marginBottom: 8, textTransform: "uppercase" }}>
                Xem trước thực tế (Đồng bộ tất cả các trang Web)
              </div>
              <div className="cms-footer-preview-grid">
                {columns.map((c, idx) => (
                  <div key={idx} style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "#0c0c0c", marginBottom: 4 }}>
                      {c.title.trim() || DEFAULT_COLUMN_TITLES[idx]}
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                      {(c.links.length > 0 ? c.links : defaultLinks).slice(0, 6).map((lnk, j) => (
                        <span key={j} style={{ fontSize: 11, color: "#6c7781", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {lnk.label}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ paddingTop: 8, fontSize: 12.5, color: "#0c0c0c", display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
                <span>
                  © Bản quyền thuộc về <strong style={{ color: "#127a58" }}>{copyrightOwner.trim() || "Avent Team"}</strong> | Cung cấp bởi{" "}
                  <strong style={{ color: "#127a58" }}>{providerName.trim() || "NewsUp"}</strong>
                </span>
                {showContact && (contactPhone.trim() || contactEmail.trim()) && (
                  <span style={{ color: "#55626c" }}>
                    {contactPhone.trim() && `Hotline: ${contactPhone.trim()}`}
                    {contactPhone.trim() && contactEmail.trim() && " | "}
                    {contactEmail.trim() && `Email: ${contactEmail.trim()}`}
                  </span>
                )}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
              <button type="button" onClick={onClose} className="cms-btn cms-btn-secondary">
                Hủy
              </button>
              <button type="submit" disabled={saving} className="cms-btn cms-btn-primary">
                <Save size={15} />
                <span>{saving ? "Đang lưu..." : "Lưu Footer"}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
