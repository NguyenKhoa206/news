import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Clock,
  Edit3,
  ExternalLink,
  Flame,
  FolderOpen,
  Home,
  ImagePlus,
  Mail,
  PanelBottom,
  PlayCircle,
  Plus,
  RotateCcw,
  Star,
  TrendingUp,
} from "lucide-react";
import { formatDateTime } from "../lib/api";
import type {
  Article,
  ArticlePlacementPayload,
  HeroSlotItem,
  HomeSectionPlacement,
} from "../lib/types";
import { PaginationBar } from "./PaginationBar";

interface PlacementWorkspaceProps {
  placement: ArticlePlacementPayload;
  portalUrl: string;
  siteLogoUrl?: string | null;
  activePage?: string;
  onActivePageChange?: (page: string) => void;
  homeZoneFilter?: string;
  onHomeZoneFilterChange?: (tier: string) => void;
  activeCatPage?: number | "all";
  onActiveCatPageChange?: (page: number | "all") => void;
  canPublish: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canManageBanners: boolean;
  canManageNewsletter: boolean;
  canConfigureFooter: boolean;
  busyAction: boolean;
  onOpenHeroPicker: (slotItem: HeroSlotItem) => void;
  onAssignHeroSlot: (articleId: number, slot: number) => void;
  onSwapHeroSlot: (fromSlot: number, toSlot: number) => void;
  onResetHeroAutoSort: () => void;
  onOpenCategoryPicker: (
    sec: HomeSectionPlacement,
    slot: number,
    slotLabel: string,
    currentArticleId?: number | null
  ) => void;
  onSwapCategorySlot: (categoryId: number, fromSlot: number, toSlot: number) => void;
  onResetAutoSort: (categoryId: number) => void;
  onOpenHotPicker: () => void;
  onOpenHotSlotPicker: (slot: number, currentArticleId?: number | null) => void;
  onSwapHotSlot: (fromSlot: number, toSlot: number) => void;
  onResetHotAutoSort: () => void;
  onToggleHot: (art: Article) => void;
  onOpenThumbModal: (art: { id: number; title: string; thumbnail_url?: string | null }) => void;
  onOpenLogoConfig: () => void;
  onOpenFooterConfig: () => void;
}

export function PlacementWorkspace({
  placement,
  portalUrl,
  siteLogoUrl,
  activePage: controlledActivePage,
  onActivePageChange,
  homeZoneFilter: controlledHomeZoneFilter,
  onHomeZoneFilterChange,
  activeCatPage: controlledActiveCatPage,
  onActiveCatPageChange,
  canPublish,
  canAdd,
  canEdit,
  canManageBanners,
  canManageNewsletter,
  canConfigureFooter,
  busyAction,
  onOpenHeroPicker,
  onAssignHeroSlot,
  onSwapHeroSlot,
  onResetHeroAutoSort,
  onOpenCategoryPicker,
  onSwapCategorySlot,
  onResetAutoSort,
  onOpenHotPicker,
  onOpenHotSlotPicker,
  onSwapHotSlot,
  onResetHotAutoSort,
  onToggleHot,
  onOpenThumbModal,
  onOpenLogoConfig,
  onOpenFooterConfig,
}: PlacementWorkspaceProps) {
  // Active page: "home" OR `cat:${slug}` for any full multi-page category
  const [localActivePage, setLocalActivePage] = useState<string>("home");
  const [localHomeZoneFilter, setLocalHomeZoneFilter] = useState<string>("all");
  const [catPageBySlug, setCatPageBySlug] = useState<Record<string, number | "all">>({});
  const activePage = controlledActivePage ?? localActivePage;
  const setActivePage = (nextPage: string) => {
    if (onActivePageChange) {
      onActivePageChange(nextPage);
    } else {
      setLocalActivePage(nextPage);
    }
  };
  const homeZoneFilter = controlledHomeZoneFilter ?? localHomeZoneFilter;
  const setHomeZoneFilter = (nextTier: string) => {
    if (onHomeZoneFilterChange) {
      onHomeZoneFilterChange(nextTier);
    } else {
      setLocalHomeZoneFilter(nextTier);
    }
  };
  const [hotSlide, setHotSlide] = useState<0 | 1>(0);
  const [homeRankTab, setHomeRankTab] = useState<"most_viewed" | "latest">("most_viewed");
  const [subpageRankTab, setSubpageRankTab] = useState<"featured" | "latest">("featured");

  const homeSections = useMemo(() => {
    const all = placement.sections ?? [];
    const strange = all.find((s) => s.slug === "chuyen-la") ?? null;
    const power = all.find((s) => s.slug === "suc-manh-so") ?? null;
    const travel = all.find((s) => s.slug === "du-lich") ?? null;
    const sport = all.find((s) => s.slug === "tin-the-thao") ?? null;
    const extras = all.filter(
      (s) => !["chuyen-la", "suc-manh-so", "du-lich", "tin-the-thao"].includes(s.slug)
    );
    return { strange, power, travel, sport, extras };
  }, [placement.sections]);

  const categoryPages = useMemo<HomeSectionPlacement[]>(() => {
    if (placement.category_pages && placement.category_pages.length > 0) {
      return placement.category_pages;
    }
    return [...(placement.other_categories ?? []), ...(placement.sections ?? [])];
  }, [placement.category_pages, placement.other_categories, placement.sections]);

  const activeCategory = useMemo(() => {
    if (!activePage.startsWith("cat:")) return null;
    const slug = activePage.slice(4);
    return categoryPages.find((c) => c.slug === slug) ?? null;
  }, [activePage, categoryPages]);

  const currentCatPage: number | "all" = useMemo(() => {
    if (!activeCategory) return 1;
    const raw =
      controlledActiveCatPage !== undefined
        ? controlledActiveCatPage
        : (catPageBySlug[activeCategory.slug] ?? 1);
    if (raw === "all") return "all";
    const maxPage = Math.max(1, activeCategory.total_pages ?? 1);
    return Math.min(Math.max(1, raw), maxPage);
  }, [activeCategory, catPageBySlug, controlledActiveCatPage]);

  const setCurrentCatPage = (nextPage: number | "all") => {
    if (!activeCategory) return;
    if (onActiveCatPageChange) {
      onActiveCatPageChange(nextPage);
    } else {
      setCatPageBySlug((prev) => ({ ...prev, [activeCategory.slug]: nextPage }));
    }
  };

  const openCategoryPage = (slug: string) => {
    setActivePage(`cat:${slug}`);
  };

  const renderThumb = (url: string | null | undefined, width: number, height: number) =>
    url ? (
      <img
        src={url}
        alt=""
        decoding="async"
        style={{ width, height, objectFit: "cover", border: "1px solid #e2e6ea", flexShrink: 0, display: "block" }}
      />
    ) : (
      <div
        style={{
          width,
          height,
          background: "#eef1f4",
          display: "grid",
          placeItems: "center",
          fontSize: 10,
          color: "#59646d",
          flexShrink: 0,
        }}
      >
        No img
      </div>
    );

  const renderAdGrid2x2 = (title: string) => {
    const banners = placement.subpage_sidebar?.sidebar_banners ?? [];
    return (
      <div className="cms-webmap-col">
        <div className="cms-webmap-col-head">
          <strong style={{ fontSize: 13.5, color: "#223040" }}>
            {title} ({banners.length}/4)
          </strong>
          {canManageBanners && (
            <Link to="/banners" className="cms-btn cms-btn-secondary cms-btn-sm">
              Quản lý Banner
            </Link>
          )}
        </div>
        {banners.length === 0 ? (
          <div style={{ fontSize: 12.5, color: "#6c7781" }}>Chưa có banner cột phải đang hoạt động.</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
            {banners.slice(0, 4).map((b) => (
              <div key={b.id} style={{ border: "1px solid #e2e6ea", background: "#fff", overflow: "hidden" }}>
                <img
                  src={b.image_url}
                  alt={b.title}
                  style={{ width: "100%", height: 60, objectFit: "cover", display: "block" }}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderHeroCard = (slotItem: HeroSlotItem, mediaHeight: number, compact = false) => {
    const art = slotItem.article;
    const isLeft = slotItem.side === "left";
    const isPrimary = slotItem.slot === 1;
    const badgeCls = isLeft ? (isPrimary ? "accent" : "") : "amber";
    const shortLabel = isLeft
      ? `Slide ${slotItem.slot}${isPrimary ? " · Mặc định" : ""}`
      : slotItem.slot === 6
        ? "Banner Phải 1 · Trên"
        : "Banner Phải 2 · Dưới";

    return (
      <div key={slotItem.slot} className={`cms-slot-card ${isPrimary ? "primary" : ""}`}>
        <div className="cms-slot-media" style={{ height: mediaHeight }}>
          {art?.thumbnail_url ? (
            <img src={art.thumbnail_url} alt="" />
          ) : (
            <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontSize: 12, color: "#59646d" }}>
              {art ? "Chưa có ảnh đại diện" : "Ô trống — chưa ghim bài"}
            </div>
          )}
          <span className={`cms-slot-badge ${badgeCls}`}>{shortLabel}</span>
          {art && canEdit && (
            <button
              type="button"
              onClick={() => onOpenThumbModal(art)}
              className="cms-slot-img-btn"
              title="Đổi ảnh đại diện"
            >
              <ImagePlus size={12} />
              <span>Đổi ảnh</span>
            </button>
          )}
        </div>

        <div className="cms-slot-body">
          {art ? (
            <>
              <div style={{ fontSize: 11.5, color: "#198761", fontWeight: 700 }}>
                {art.category?.name || "—"} · {art.view_count.toLocaleString("vi-VN")} lượt xem
              </div>
              <Link
                to={`/articles/${art.id}`}
                className="cms-line-clamp-2"
                style={{ fontWeight: 700, color: "#2f3e42", fontSize: compact ? 13 : 14.5, lineHeight: 1.38 }}
              >
                {art.title}
              </Link>
            </>
          ) : (
            <div style={{ fontSize: 12.5, color: "#6c7781", padding: "6px 0" }}>
              Chưa gán bài viết cho vị trí này.
            </div>
          )}

          <div className="cms-slot-actions">
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {canPublish && art && isLeft && slotItem.slot > 1 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => onSwapHeroSlot(slotItem.slot, slotItem.slot - 1)}
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                  title={`Đưa lên Slide ${slotItem.slot - 1}`}
                >
                  <ArrowUp size={12} />
                </button>
              )}
              {canPublish && art && isLeft && slotItem.slot < 5 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => onSwapHeroSlot(slotItem.slot, slotItem.slot + 1)}
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                  title={`Đưa xuống Slide ${slotItem.slot + 1}`}
                >
                  <ArrowDown size={12} />
                </button>
              )}
              {canPublish && art && slotItem.slot === 6 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => onSwapHeroSlot(6, 7)}
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                  title="Đổi chỗ với Banner Phải 2"
                >
                  <ArrowLeftRight size={12} />
                  <span>Đổi ô dưới</span>
                </button>
              )}
              {canPublish && art && slotItem.slot === 7 && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => onSwapHeroSlot(7, 6)}
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                  title="Đổi chỗ với Banner Phải 1"
                >
                  <ArrowLeftRight size={12} />
                  <span>Đổi ô trên</span>
                </button>
              )}
            </div>

            <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
              {canPublish && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => onOpenHeroPicker(slotItem)}
                  className="cms-btn cms-btn-primary cms-btn-sm"
                >
                  {art ? "Thay bài" : "Chọn bài"}
                </button>
              )}
              {canPublish && art && (
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={() => onAssignHeroSlot(art.id, 0)}
                  className="cms-btn cms-btn-danger cms-btn-sm"
                  title="Bỏ ghim khỏi Hero"
                >
                  Bỏ
                </button>
              )}
              {art && (
                <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                  <Edit3 size={12} />
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderGrid4Tier = (sec: HomeSectionPlacement, tierLabel: string) => {
    const slots = Array.from({ length: Math.min(sec.limit, 4) }, (_, idx) => ({
      slot: idx + 1,
      art: sec.articles[idx] ?? null,
    }));
    const fullCount = sec.total_published ?? sec.articles.length;
    const hasManualPin = sec.articles.some((a) => (a.category_order ?? 9999) < 9999);

    return (
      <div key={sec.id} className="cms-webmap-tier">
        <div className="cms-webmap-tier-head">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="cms-webmap-tier-num">{tierLabel}</span>
            <strong style={{ fontSize: 16, color: "#2f3e42" }}>{sec.name}</strong>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {canPublish && hasManualPin && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => onResetAutoSort(sec.id)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                title="Khôi phục tự động đẩy bài lượt xem cao nhất lên đầu"
              >
                <RotateCcw size={12} />
                <span>Tự sắp theo lượt xem</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openCategoryPage(sec.slug)}
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              <FolderOpen size={13} />
              <span>Xem mục ({fullCount})</span>
            </button>
            {canAdd && (
              <Link to={`/articles/new?category_id=${sec.id}`} className="cms-btn cms-btn-primary cms-btn-sm">
                <Plus size={13} />
                <span>Thêm bài</span>
              </Link>
            )}
          </div>
        </div>

        <div className="cms-webmap-tier-body">
          <div className="cms-webmap-grid4">
            {slots.map(({ slot, art }) => (
              <div key={slot} className="cms-slot-card">
                <div className="cms-slot-media" style={{ height: 132 }}>
                  {art?.thumbnail_url ? (
                    <img src={art.thumbnail_url} alt="" />
                  ) : (
                    <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontSize: 11.5, color: "#59646d" }}>
                      {art ? "Chưa có ảnh" : `Ô Cột ${slot} trống`}
                    </div>
                  )}
                  <span className="cms-slot-badge accent">Cột {slot}/4</span>
                  {art && canEdit && (
                    <button
                      type="button"
                      onClick={() => onOpenThumbModal(art)}
                      className="cms-slot-img-btn"
                      title="Đổi ảnh đại diện"
                    >
                      <ImagePlus size={12} />
                      <span>Đổi ảnh</span>
                    </button>
                  )}
                </div>

                <div className="cms-slot-body">
                  {art ? (
                    <>
                      <Link
                        to={`/articles/${art.id}`}
                        className="cms-line-clamp-2"
                        style={{ fontWeight: 700, color: "#2f3e42", fontSize: 13.5, lineHeight: 1.4 }}
                      >
                        {art.title}
                      </Link>
                      <div style={{ fontSize: 11.5, color: "#6c7781" }}>
                        {art.view_count.toLocaleString("vi-VN")} lượt xem · {formatDateTime(art.published_at)}
                      </div>
                      <div className="cms-slot-actions">
                        <div style={{ display: "flex", gap: 4 }}>
                          {canPublish && slot > 1 && (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => onSwapCategorySlot(sec.id, slot, slot - 1)}
                              className="cms-btn cms-btn-secondary cms-btn-sm"
                              title={`Chuyển sang Cột ${slot - 1}`}
                            >
                              <ArrowLeft size={12} />
                            </button>
                          )}
                          {canPublish && slot < sec.articles.length && slot < 4 && (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => onSwapCategorySlot(sec.id, slot, slot + 1)}
                              className="cms-btn cms-btn-secondary cms-btn-sm"
                              title={`Chuyển sang Cột ${slot + 1}`}
                            >
                              <ArrowRight size={12} />
                            </button>
                          )}
                        </div>
                        <div style={{ display: "flex", gap: 4 }}>
                          {canPublish && (
                            <button
                              type="button"
                              disabled={busyAction}
                              onClick={() => onOpenCategoryPicker(sec, slot, `Cột ${slot}/4`, art.id)}
                              className="cms-btn cms-btn-primary cms-btn-sm"
                            >
                              Thay
                            </button>
                          )}
                          <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                            <Edit3 size={12} />
                          </Link>
                        </div>
                      </div>
                    </>
                  ) : (
                    <div style={{ textAlign: "center", padding: "12px 4px", color: "#6c7781", fontSize: 12.5 }}>
                      <div style={{ marginBottom: 8 }}>Chưa có bài viết.</div>
                      {canPublish && (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => onOpenCategoryPicker(sec, slot, `Cột ${slot}/4`, null)}
                          className="cms-btn cms-btn-primary cms-btn-sm"
                        >
                          Chọn bài
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  const renderAsymmetricTier = (sec: HomeSectionPlacement, tierLabel: string) => {
    const lead = sec.articles[0] ?? null;
    const rightSlots = [2, 3, 4, 5].map((slot) => ({
      slot,
      art: sec.articles[slot - 1] ?? null,
    }));
    const fullCount = sec.total_published ?? sec.articles.length;
    const hasManualPin = sec.articles.some((a) => (a.category_order ?? 9999) < 9999);

    return (
      <div key={sec.id} className="cms-webmap-tier">
        <div className="cms-webmap-tier-head">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="cms-webmap-tier-num">{tierLabel}</span>
            <strong style={{ fontSize: 16, color: "#2f3e42" }}>{sec.name}</strong>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {canPublish && hasManualPin && (
              <button
                type="button"
                disabled={busyAction}
                onClick={() => onResetAutoSort(sec.id)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                title="Khôi phục tự động đẩy bài lượt xem cao nhất lên đầu"
              >
                <RotateCcw size={12} />
                <span>Tự sắp theo lượt xem</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openCategoryPage(sec.slug)}
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              <FolderOpen size={13} />
              <span>Xem mục ({fullCount})</span>
            </button>
            {canAdd && (
              <Link to={`/articles/new?category_id=${sec.id}`} className="cms-btn cms-btn-primary cms-btn-sm">
                <Plus size={13} />
                <span>Thêm bài</span>
              </Link>
            )}
          </div>
        </div>

        <div className="cms-webmap-tier-body">
          <div className="cms-webmap-asym">
            {/* LEFT: 1 LARGE LEAD CARD */}
            <div className="cms-slot-card primary">
              <div className="cms-slot-media" style={{ height: 224 }}>
                {lead?.thumbnail_url ? (
                  <img src={lead.thumbnail_url} alt="" />
                ) : (
                  <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontSize: 12, color: "#59646d" }}>
                    {lead ? "Chưa có ảnh" : "Bài lớn #1 đang trống"}
                  </div>
                )}
                <span className="cms-slot-badge accent">Bài lớn (#1)</span>
                {lead && canEdit && (
                  <button
                    type="button"
                    onClick={() => onOpenThumbModal(lead)}
                    className="cms-slot-img-btn"
                    title="Đổi ảnh đại diện"
                  >
                    <ImagePlus size={12} />
                    <span>Đổi ảnh</span>
                  </button>
                )}
              </div>
              <div className="cms-slot-body">
                {lead ? (
                  <>
                    <div style={{ fontSize: 11.5, color: "#198761", fontWeight: 700 }}>
                      {lead.view_count.toLocaleString("vi-VN")} lượt xem · {formatDateTime(lead.published_at)}
                    </div>
                    <Link
                      to={`/articles/${lead.id}`}
                      style={{ fontWeight: 700, color: "#2f3e42", fontSize: 15.5, lineHeight: 1.38 }}
                    >
                      {lead.title}
                    </Link>
                    {lead.summary && (
                      <p className="cms-line-clamp-2" style={{ margin: 0, fontSize: 12.5, color: "#55626c" }}>
                        {lead.summary}
                      </p>
                    )}
                  </>
                ) : (
                  <div style={{ color: "#6c7781", fontSize: 13 }}>Chưa có bài viết cho vị trí #1.</div>
                )}
                <div className="cms-slot-actions">
                  <div>
                    {lead && canPublish && sec.articles.length >= 2 && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => onSwapCategorySlot(sec.id, 1, 2)}
                        className="cms-btn cms-btn-secondary cms-btn-sm"
                        title="Đổi chỗ với Bài nhỏ #2"
                      >
                        <ArrowDown size={12} />
                        <span>Đổi #2</span>
                      </button>
                    )}
                  </div>
                  <div style={{ display: "flex", gap: 5 }}>
                    {canPublish && (
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => onOpenCategoryPicker(sec, 1, "Bên trái · Bài lớn (#1)", lead?.id ?? null)}
                        className="cms-btn cms-btn-primary cms-btn-sm"
                      >
                        {lead ? "Thay bài" : "Chọn bài"}
                      </button>
                    )}
                    {lead && (
                      <Link to={`/articles/${lead.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                        <Edit3 size={12} />
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT: 4 SMALL STACKED ROWS */}
            <div className="cms-webmap-col" style={{ display: "flex", flexDirection: "column" }}>
              <div className="cms-webmap-col-head">
                <strong style={{ fontSize: 13, color: "#223040" }}>Bài nhỏ (#2–#5)</strong>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 9, flex: 1 }}>
                {rightSlots.map(({ slot, art }) => (
                  <div key={slot} className="cms-slot-row">
                    {art ? (
                      <>
                        <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                          {renderThumb(art.thumbnail_url, 78, 52)}
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 11, color: "#a86400", fontWeight: 700 }}>
                              Vị trí #{slot} · {art.view_count.toLocaleString("vi-VN")} lượt xem
                            </div>
                            <Link
                              to={`/articles/${art.id}`}
                              className="cms-line-clamp-2"
                              style={{ fontWeight: 700, color: "#2f3e42", fontSize: 13, lineHeight: 1.35 }}
                            >
                              {art.title}
                            </Link>
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 4, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => onOpenThumbModal(art)}
                              className="cms-btn cms-btn-secondary cms-btn-sm"
                              title="Đổi ảnh đại diện"
                            >
                              <ImagePlus size={12} />
                            </button>
                          )}
                          {canPublish && (
                            <>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => onOpenCategoryPicker(sec, slot, `Bên phải · Vị trí #${slot}`, art.id)}
                                className="cms-btn cms-btn-primary cms-btn-sm"
                              >
                                Thay
                              </button>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() => onSwapCategorySlot(sec.id, slot, slot - 1)}
                                className="cms-btn cms-btn-secondary cms-btn-sm"
                                title={slot === 2 ? "Đưa lên làm Bài lớn (#1)" : `Đưa lên #${slot - 1}`}
                              >
                                <ArrowUp size={12} />
                              </button>
                              {slot < sec.articles.length && slot < 5 && (
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => onSwapCategorySlot(sec.id, slot, slot + 1)}
                                  className="cms-btn cms-btn-secondary cms-btn-sm"
                                  title={`Đưa xuống #${slot + 1}`}
                                >
                                  <ArrowDown size={12} />
                                </button>
                              )}
                            </>
                          )}
                          <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                            <Edit3 size={12} />
                          </Link>
                        </div>
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: 12.5, color: "#59646d" }}>Vị trí #{slot} đang trống</span>
                        {canPublish && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => onOpenCategoryPicker(sec, slot, `Bên phải · Vị trí #${slot}`, null)}
                            className="cms-btn cms-btn-primary cms-btn-sm"
                          >
                            Chọn bài
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderSubpageSidebarColumn = () => {
    const sb = placement.subpage_sidebar;
    const rankList = subpageRankTab === "featured" ? (sb?.featured ?? []) : (sb?.latest ?? []);

    return (
      <div className="cms-webmap-tier">
        <div className="cms-webmap-tier-head">
          <strong style={{ fontSize: 15, color: "#2f3e42" }}>Sidebar</strong>
        </div>

        <div className="cms-webmap-tier-body" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {/* 1. TAB NỔI BẬT | MỚI NHẤT */}
          <div className="cms-webmap-col">
            <div className="cms-webmap-col-head">
              <strong style={{ fontSize: 13.5, color: "#223040", display: "flex", alignItems: "center", gap: 5 }}>
                <Star size={14} color="#198761" />
                <span>Nổi bật &amp; Mới nhất</span>
              </strong>
            </div>

            <div className="cms-webmap-tabbar">
              <button
                type="button"
                onClick={() => setSubpageRankTab("featured")}
                className={`cms-webmap-tab ${subpageRankTab === "featured" ? "active" : ""}`}
              >
                <Star size={12} />
                <span>NỔI BẬT ({sb?.featured.length ?? 0})</span>
              </button>
              <button
                type="button"
                onClick={() => setSubpageRankTab("latest")}
                className={`cms-webmap-tab ${subpageRankTab === "latest" ? "active" : ""}`}
              >
                <Clock size={12} />
                <span>MỚI NHẤT ({sb?.latest.length ?? 0})</span>
              </button>
            </div>

            {rankList.length === 0 ? (
              <div style={{ color: "#59646d", fontSize: 12.5 }}>Chưa có bài viết.</div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                {rankList.map((art, idx) => (
                  <div key={art.id} className="cms-slot-row" style={{ padding: "7px 9px" }}>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
                      {renderThumb(art.thumbnail_url, 52, 36)}
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 11,
                            color: subpageRankTab === "featured" ? "#198761" : "#a86400",
                            fontWeight: 700,
                          }}
                        >
                          #{idx + 1} · {formatDateTime(art.published_at)}
                        </div>
                        <Link
                          to={`/articles/${art.id}`}
                          className="cms-line-clamp-2"
                          style={{ fontWeight: 600, color: "#2f3e42", fontSize: 12.5, lineHeight: 1.3 }}
                        >
                          {art.title}
                        </Link>
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => onOpenThumbModal(art)}
                          className="cms-btn cms-btn-secondary cms-btn-sm"
                          title="Đổi ảnh đại diện"
                        >
                          <ImagePlus size={12} />
                        </button>
                      )}
                      <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                        <Edit3 size={12} />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 2. QUẢNG CÁO 2x2 */}
          {renderAdGrid2x2("Quảng cáo")}

          {/* 3. VIDEO YOUTUBE */}
          <div className="cms-webmap-col">
            <div className="cms-webmap-col-head">
              <strong style={{ fontSize: 13.5, color: "#223040", display: "flex", alignItems: "center", gap: 5 }}>
                <PlayCircle size={15} color="#d94343" />
                <span>Video ({sb?.video_count ?? 0})</span>
              </strong>
              {canAdd && (
                <Link to="/articles/new" className="cms-btn cms-btn-secondary cms-btn-sm">
                  <Plus size={12} />
                  <span>Bài Video</span>
                </Link>
              )}
            </div>
            {sb?.video ? (
              <div className="cms-slot-card">
                <div className="cms-slot-media" style={{ height: 118 }}>
                  {sb.video.thumbnail_url ? (
                    <img src={sb.video.thumbnail_url} alt="" />
                  ) : (
                    <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontSize: 12, color: "#59646d" }}>
                      Chưa có ảnh
                    </div>
                  )}
                  <span className="cms-slot-badge accent">Video đang phát</span>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => onOpenThumbModal(sb.video!)}
                      className="cms-slot-img-btn"
                      title="Đổi ảnh đại diện"
                    >
                      <ImagePlus size={12} />
                      <span>Đổi ảnh</span>
                    </button>
                  )}
                </div>
                <div className="cms-slot-body">
                  <Link
                    to={`/articles/${sb.video.id}`}
                    className="cms-line-clamp-2"
                    style={{ fontWeight: 700, color: "#2f3e42", fontSize: 13 }}
                  >
                    {sb.video.title}
                  </Link>
                  <div style={{ fontSize: 11.5, color: "#6c7781" }}>{formatDateTime(sb.video.published_at)}</div>
                  <div className="cms-slot-actions" style={{ justifyContent: "flex-end" }}>
                    <a
                      href={`${portalUrl}/${sb.video.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="cms-btn cms-btn-secondary cms-btn-sm"
                      title="Xem trên Web"
                    >
                      <ExternalLink size={12} />
                    </a>
                    <Link to={`/articles/${sb.video.id}`} className="cms-btn cms-btn-primary cms-btn-sm">
                      <Edit3 size={12} />
                      <span>Sửa Video</span>
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ color: "#59646d", fontSize: 12.5 }}>Chưa có bài viết xuất bản nào gắn Link Video.</div>
            )}
          </div>

          {/* 4. ĐĂNG KÝ NHẬN TIN */}
          <div className="cms-webmap-col" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
            <div>
              <strong style={{ fontSize: 13.5, color: "#223040", display: "flex", alignItems: "center", gap: 5 }}>
                <Mail size={14} color="#198761" />
                <span>Đăng ký nhận tin</span>
              </strong>
              <span style={{ fontSize: 12, color: "#6c7781" }}>
                {sb?.active_subscribers ?? 0} người đăng ký
              </span>
            </div>
            {canManageNewsletter && (
              <Link to="/newsletter" className="cms-btn cms-btn-secondary cms-btn-sm">
                Quản lý
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  };

  const livePreviewUrl = activeCategory
    ? `${portalUrl}/${activeCategory.slug}${typeof currentCatPage === "number" && currentCatPage > 1 ? `?page=${currentCatPage}` : ""}`
    : portalUrl;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
      {/* TOP PAGE STUDIO NAVIGATOR (COMPACT) */}
      <div className="cms-studio-nav">
        <div className="cms-studio-nav-row">
          <div className="cms-studio-pages">
            <button
              type="button"
              onClick={() => setActivePage("home")}
              className={`cms-studio-page-btn ${activePage === "home" ? "active" : ""}`}
            >
              <Home size={13} />
              <span>Trang chủ</span>
            </button>

            {categoryPages.map((cat) => {
              const key = `cat:${cat.slug}`;
              const totalCount = cat.total_published ?? cat.articles.length;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActivePage(key)}
                  className={`cms-studio-page-btn ${activePage === key ? "active" : ""}`}
                >
                  <span>{cat.parent_name ? `${cat.parent_name} › ${cat.name}` : cat.name}</span>
                  <span className="cms-studio-page-count">({totalCount})</span>
                </button>
              );
            })}
          </div>

          <a href={livePreviewUrl} target="_blank" rel="noreferrer" className="cms-btn cms-btn-secondary cms-btn-sm">
            <ExternalLink size={13} />
            <span>Xem Web</span>
          </a>
        </div>

        {/* CONTEXTUAL SUB-BAR: HOMEPAGE TIERS OR CATEGORY PAGES */}
        {activePage === "home" ? (
          <div className="cms-studio-subbar">
            <div className="cms-webmap-pills">
              <button
                type="button"
                onClick={() => setHomeZoneFilter("all")}
                className={`cms-webmap-pill ${homeZoneFilter === "all" ? "active" : ""}`}
              >
                Tất cả (5 tầng)
              </button>
              <button
                type="button"
                onClick={() => setHomeZoneFilter("hero")}
                className={`cms-webmap-pill ${homeZoneFilter === "hero" ? "active" : ""}`}
              >
                1. Hero
              </button>
              {homeSections.strange && (
                <button
                  type="button"
                  onClick={() => setHomeZoneFilter(homeSections.strange!.slug)}
                  className={`cms-webmap-pill ${homeZoneFilter === homeSections.strange.slug ? "active" : ""}`}
                >
                  2. {homeSections.strange.name}
                </button>
              )}
              {homeSections.power && (
                <button
                  type="button"
                  onClick={() => setHomeZoneFilter(homeSections.power!.slug)}
                  className={`cms-webmap-pill ${homeZoneFilter === homeSections.power.slug ? "active" : ""}`}
                >
                  3. {homeSections.power.name}
                </button>
              )}
              {homeSections.travel && (
                <button
                  type="button"
                  onClick={() => setHomeZoneFilter(homeSections.travel!.slug)}
                  className={`cms-webmap-pill ${homeZoneFilter === homeSections.travel.slug ? "active" : ""}`}
                >
                  4. {homeSections.travel.name}
                </button>
              )}
              {homeSections.extras.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setHomeZoneFilter(sec.slug)}
                  className={`cms-webmap-pill ${homeZoneFilter === sec.slug ? "active" : ""}`}
                >
                  {sec.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setHomeZoneFilter("bottom")}
                className={`cms-webmap-pill ${homeZoneFilter === "bottom" ? "active" : ""}`}
              >
                5. {homeSections.sport ? homeSections.sport.name : "Thể thao"} &amp; Sidebar
              </button>
            </div>
          </div>
        ) : activeCategory ? (
          <div className="cms-studio-subbar">
            <div className="cms-webmap-pills">
              {Array.from({ length: Math.max(1, activeCategory.total_pages ?? 1) }, (_, idx) => {
                const p = idx + 1;
                const perPage = activeCategory.per_page ?? 6;
                const startPos = idx * perPage + 1;
                const endPos = Math.min(activeCategory.articles.length, (idx + 1) * perPage);
                const countInPage = Math.max(0, endPos - startPos + 1);
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setCurrentCatPage(p)}
                    className={`cms-webmap-pill ${currentCatPage === p ? "active" : ""}`}
                  >
                    Trang {p} {countInPage > 0 ? `(${startPos}–${endPos})` : "(Trống)"}
                  </button>
                );
              })}
              {(activeCategory.total_pages ?? 1) > 1 && (
                <button
                  type="button"
                  onClick={() => setCurrentCatPage("all")}
                  className={`cms-webmap-pill ${currentCatPage === "all" ? "active" : ""}`}
                >
                  Tất cả ({activeCategory.articles.length})
                </button>
              )}
            </div>

            {canAdd && (
              <Link to={`/articles/new?category_id=${activeCategory.id}`} className="cms-btn cms-btn-primary cms-btn-sm">
                <Plus size={13} />
                <span>Viết bài</span>
              </Link>
            )}
          </div>
        ) : null}
      </div>

      {/* ===================================================================== */}
      {/* VIEW 1: HOMEPAGE (5 EXACT TIERS MATCHING LIVE WEBSITE)                */}
      {/* ===================================================================== */}
      <div key={activePage} className="cms-subview-stage">
      {activePage === "home" ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {/* WEBSITE HEADER LOGO */}
          {canConfigureFooter && (homeZoneFilter === "all" || homeZoneFilter === "hero") && (
            <div
              className="cms-webmap-tier"
              style={{
                padding: "10px 14px",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                <span className="cms-webmap-tier-num">Header</span>
                <strong style={{ fontSize: 14.5, color: "#2f3e42" }}>Logo trang web</strong>
                <div
                  style={{
                    height: 34,
                    padding: "4px 10px",
                    background: "#ffffff",
                    border: "1px solid #dce1e6",
                    display: "inline-flex",
                    alignItems: "center",
                  }}
                >
                  <img
                    src={(siteLogoUrl || "").trim() || "/images/logo.png"}
                    alt="Logo trang web"
                    width={118}
                    height={21}
                    style={{ width: 118, height: 21, objectFit: "contain", display: "block" }}
                  />
                </div>
              </div>
              <button type="button" onClick={onOpenLogoConfig} className="cms-btn cms-btn-primary cms-btn-sm">
                <ImagePlus size={14} />
                <span>Thay đổi logo</span>
              </button>
            </div>
          )}

          {/* TIER 1: HERO (8/4) */}
          {(homeZoneFilter === "all" || homeZoneFilter === "hero") && (() => {
            const heroManualPin = [
              ...placement.hero.left,
              placement.hero.right_1,
              placement.hero.right_2,
            ].some((s) => s.article && (s.article.featured_order ?? 9999) < 9999);
            return (
            <div className="cms-webmap-tier">
              <div className="cms-webmap-tier-head">
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="cms-webmap-tier-num">Tầng 1</span>
                  <strong style={{ fontSize: 16, color: "#2f3e42" }}>Hero</strong>
                  <span className="cms-badge cms-badge-gray">
                    {heroManualPin ? "Đã chỉnh vị trí" : "Theo lượt xem"}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  {canPublish && heroManualPin && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={onResetHeroAutoSort}
                      className="cms-btn cms-btn-secondary cms-btn-sm"
                      title="Khôi phục tự động đẩy bài Nổi bật lượt xem cao nhất lên đầu"
                    >
                      <RotateCcw size={12} />
                      <span>Tự sắp theo lượt xem</span>
                    </button>
                  )}
                  <span style={{ fontSize: 12, color: "#6c7781" }}>
                    {placement.hero.left.filter((s) => Boolean(s.article)).length +
                      (placement.hero.right_1.article ? 1 : 0) +
                      (placement.hero.right_2.article ? 1 : 0)}
                    /7 ô
                  </span>
                </div>
              </div>

              <div className="cms-webmap-tier-body">
                <div className="cms-webmap-hero">
                  {/* LEFT 8/12: SLIDE 1 LARGE + SLIDES 2-5 IN 2x2 GRID */}
                  <div className="cms-webmap-col" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div className="cms-webmap-col-head" style={{ marginBottom: 0 }}>
                      <strong style={{ fontSize: 13.5, color: "#223040" }}>
                        Banner chính
                      </strong>
                      <span className="cms-badge cms-badge-green">
                        {placement.hero.left.filter((s) => Boolean(s.article)).length}/5
                      </span>
                    </div>

                    {placement.hero.left[0] && renderHeroCard(placement.hero.left[0], 210, false)}

                    <div className="cms-hero-subgrid">
                      {placement.hero.left.slice(1, 5).map((slotItem) => renderHeroCard(slotItem, 108, true))}
                    </div>
                  </div>

                  {/* RIGHT 4/12: 2 EQUAL STACKED BANNERS */}
                  <div className="cms-webmap-col" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <div className="cms-webmap-col-head" style={{ marginBottom: 0 }}>
                      <strong style={{ fontSize: 13.5, color: "#223040" }}>
                        Banner phải
                      </strong>
                      <span className="cms-badge cms-badge-amber">
                        {(placement.hero.right_1.article ? 1 : 0) + (placement.hero.right_2.article ? 1 : 0)}/2
                      </span>
                    </div>
                    {renderHeroCard(placement.hero.right_1, 168, false)}
                    {renderHeroCard(placement.hero.right_2, 168, false)}
                  </div>
                </div>

                {placement.hero.overflow.length > 0 && (
                  <div
                    style={{
                      marginTop: 14,
                      padding: 12,
                      background: "#fff7e6",
                      border: "1px solid #f3dba8",
                    }}
                  >
                    <div style={{ fontWeight: 700, fontSize: 13, color: "#a86400", marginBottom: 8 }}>
                      Bài đang bật Nổi bật nhưng ngoài Top 7 Hero ({placement.hero.overflow.length} bài):
                    </div>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      {placement.hero.overflow.map((art) => (
                        <div
                          key={art.id}
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            gap: 10,
                            fontSize: 13,
                            background: "#fff",
                            padding: "6px 10px",
                            border: "1px solid #f3dba8",
                          }}
                        >
                          <span>
                            <strong>{art.title}</strong>{" "}
                            <span style={{ color: "#6c7781" }}>
                              (Trạng thái: {art.status}, Thứ tự: {art.featured_order})
                            </span>
                          </span>
                          <div style={{ display: "flex", gap: 6 }}>
                            {canPublish && (
                              <button
                                type="button"
                                onClick={() => onAssignHeroSlot(art.id, 0)}
                                className="cms-btn cms-btn-danger cms-btn-sm"
                              >
                                Bỏ ghim
                              </button>
                            )}
                            <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm">
                              Sửa
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            );
          })()}

          {/* TIER 2: CHUYỆN LẠ */}
          {homeSections.strange &&
            (homeZoneFilter === "all" || homeZoneFilter === homeSections.strange.slug) &&
            renderGrid4Tier(homeSections.strange, "Tầng 2")}

          {/* TIER 3: SỨC MẠNH SỐ */}
          {homeSections.power &&
            (homeZoneFilter === "all" || homeZoneFilter === homeSections.power.slug) &&
            renderAsymmetricTier(homeSections.power, "Tầng 3")}

          {/* TIER 4: DU LỊCH */}
          {homeSections.travel &&
            (homeZoneFilter === "all" || homeZoneFilter === homeSections.travel.slug) &&
            renderAsymmetricTier(homeSections.travel, "Tầng 4")}

          {/* EXTRA HOME SECTIONS */}
          {homeSections.extras.map((sec) =>
            homeZoneFilter === "all" || homeZoneFilter === sec.slug ? renderGrid4Tier(sec, "Mục thêm") : null
          )}

          {/* TIER 5: THỂ THAO (LEFT 8/12) + SIDEBAR TRANG CHỦ (RIGHT 4/12) */}
          {(homeZoneFilter === "all" || homeZoneFilter === "bottom") && (
            <div className="cms-webmap-tier">
              <div className="cms-webmap-tier-head">
                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                  <span className="cms-webmap-tier-num">Tầng 5</span>
                  <strong style={{ fontSize: 16, color: "#2f3e42" }}>
                    {homeSections.sport ? homeSections.sport.name : "Thể thao"} &amp; Sidebar
                  </strong>
                </div>
                {homeSections.sport && (
                  <button
                    type="button"
                    onClick={() => openCategoryPage(homeSections.sport!.slug)}
                    className="cms-btn cms-btn-secondary cms-btn-sm"
                  >
                    <FolderOpen size={13} />
                    <span>Xem mục ({homeSections.sport.total_published ?? homeSections.sport.articles.length})</span>
                  </button>
                )}
              </div>

              <div className="cms-webmap-tier-body">
                <div className="cms-webmap-bottom">
                  {/* LEFT 8/12: SPORT VERTICAL LIST */}
                  <div className="cms-webmap-col">
                    <div className="cms-webmap-col-head">
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <strong style={{ fontSize: 14, color: "#223040" }}>
                          {homeSections.sport ? homeSections.sport.name : "Thể thao"}
                        </strong>
                        {homeSections.sport && (
                          <span className="cms-badge cms-badge-green">
                            {homeSections.sport.articles.length}/{homeSections.sport.limit}
                          </span>
                        )}
                      </div>
                      {homeSections.sport && canAdd && (
                        <Link
                          to={`/articles/new?category_id=${homeSections.sport.id}`}
                          className="cms-btn cms-btn-primary cms-btn-sm"
                        >
                          <Plus size={12} />
                          <span>Thêm bài</span>
                        </Link>
                      )}
                    </div>

                    {!homeSections.sport ? (
                      <div style={{ color: "#6c7781", fontSize: 13 }}>Chưa cấu hình mục Thể thao.</div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
                        {Array.from({ length: homeSections.sport.limit }, (_, idx) => {
                          const slot = idx + 1;
                          const sportSec = homeSections.sport!;
                          const art = sportSec.articles[idx] ?? null;
                          return (
                            <div key={slot} className="cms-slot-row">
                              {art ? (
                                <>
                                  <div style={{ display: "flex", gap: 11, alignItems: "center", minWidth: 0 }}>
                                    {renderThumb(art.thumbnail_url, 96, 62)}
                                    <div style={{ minWidth: 0 }}>
                                      <div style={{ fontSize: 11.5, color: "#198761", fontWeight: 700, marginBottom: 2 }}>
                                        Bài #{slot} · {art.view_count.toLocaleString("vi-VN")} lượt xem · {art.comment_count} bình luận
                                      </div>
                                      <Link
                                        to={`/articles/${art.id}`}
                                        className="cms-line-clamp-2"
                                        style={{ fontWeight: 700, color: "#2f3e42", fontSize: 13.5, lineHeight: 1.35 }}
                                      >
                                        {art.title}
                                      </Link>
                                    </div>
                                  </div>
                                  <div style={{ display: "flex", gap: 4, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
                                    {canEdit && (
                                      <button
                                        type="button"
                                        onClick={() => onOpenThumbModal(art)}
                                        className="cms-btn cms-btn-secondary cms-btn-sm"
                                        title="Đổi ảnh đại diện"
                                      >
                                        <ImagePlus size={12} />
                                      </button>
                                    )}
                                    {canPublish && (
                                      <>
                                        <button
                                          type="button"
                                          disabled={busyAction}
                                          onClick={() => onOpenCategoryPicker(sportSec, slot, `Bài #${slot}`, art.id)}
                                          className="cms-btn cms-btn-primary cms-btn-sm"
                                        >
                                          Thay
                                        </button>
                                        {slot > 1 && (
                                          <button
                                            type="button"
                                            disabled={busyAction}
                                            onClick={() => onSwapCategorySlot(sportSec.id, slot, slot - 1)}
                                            className="cms-btn cms-btn-secondary cms-btn-sm"
                                            title={`Đưa lên #${slot - 1}`}
                                          >
                                            <ArrowUp size={12} />
                                          </button>
                                        )}
                                        {slot < sportSec.articles.length && slot < sportSec.limit && (
                                          <button
                                            type="button"
                                            disabled={busyAction}
                                            onClick={() => onSwapCategorySlot(sportSec.id, slot, slot + 1)}
                                            className="cms-btn cms-btn-secondary cms-btn-sm"
                                            title={`Đưa xuống #${slot + 1}`}
                                          >
                                            <ArrowDown size={12} />
                                          </button>
                                        )}
                                      </>
                                    )}
                                    <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                                      <Edit3 size={12} />
                                    </Link>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <span style={{ fontSize: 12.5, color: "#59646d" }}>Bài #{slot} đang trống</span>
                                  {canPublish && (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => onOpenCategoryPicker(sportSec, slot, `Bài #${slot}`, null)}
                                      className="cms-btn cms-btn-primary cms-btn-sm"
                                    >
                                      Chọn bài
                                    </button>
                                  )}
                                </>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* RIGHT 4/12: HOMEPAGE SIDEBAR (TIN HOT + ĐỌC NHIỀU/MỚI NHẤT + QUẢNG CÁO 2x2) */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                    {/* A. TIN HOT */}
                    {(() => {
                      const hotManualPin = placement.hot.items.some((a) => (a.hot_order ?? 9999) < 9999);
                      return (
                    <div className="cms-webmap-col">
                      <div className="cms-webmap-col-head" style={{ gap: 6, flexWrap: "wrap" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                          <strong style={{ fontSize: 13.5, color: "#223040", display: "flex", alignItems: "center", gap: 5 }}>
                            <Flame size={15} color="#d94343" />
                            <span>Tin hot ({placement.hot.items.length}/8)</span>
                          </strong>
                          <span className="cms-badge cms-badge-gray">
                            {hotManualPin ? "Đã chỉnh" : "Theo lượt xem"}
                          </span>
                        </div>
                        {canPublish && (
                          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                            {hotManualPin && (
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={onResetHotAutoSort}
                                className="cms-btn cms-btn-secondary cms-btn-sm"
                                title="Khôi phục tự động sắp Tin hot theo lượt xem cao nhất"
                              >
                                <RotateCcw size={12} />
                                <span>Tự sắp</span>
                              </button>
                            )}
                            <button type="button" onClick={onOpenHotPicker} className="cms-btn cms-btn-primary cms-btn-sm">
                              <Plus size={12} />
                              <span>Ghim Hot</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="cms-webmap-tabbar">
                        <button
                          type="button"
                          onClick={() => setHotSlide(0)}
                          className={`cms-webmap-tab ${hotSlide === 0 ? "active" : ""}`}
                        >
                          Trang 1 (#1–4)
                        </button>
                        <button
                          type="button"
                          onClick={() => setHotSlide(1)}
                          className={`cms-webmap-tab ${hotSlide === 1 ? "active" : ""}`}
                        >
                          Trang 2 (#5–8)
                        </button>
                      </div>

                      {(() => {
                        const chunk = placement.hot.items.slice(hotSlide * 4, hotSlide * 4 + 4);
                        if (chunk.length === 0) {
                          return (
                            <div style={{ color: "#59646d", fontSize: 12.5, padding: "8px 0" }}>
                              Chưa có bài ở Trang {hotSlide + 1}.
                            </div>
                          );
                        }
                        return (
                          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                            {chunk.map((art, i) => {
                              const pos = hotSlide * 4 + i + 1;
                              return (
                              <div key={art.id} className="cms-slot-row" style={{ padding: "7px 9px" }}>
                                <div style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
                                  {renderThumb(art.thumbnail_url, 52, 36)}
                                  <div style={{ minWidth: 0 }}>
                                    <div style={{ fontSize: 11, color: "#c22b2b", fontWeight: 700 }}>
                                      #{pos} · {art.category?.name || "—"} · {art.view_count.toLocaleString("vi-VN")} lượt xem
                                    </div>
                                    <Link
                                      to={`/articles/${art.id}`}
                                      className="cms-line-clamp-2"
                                      style={{ fontWeight: 600, color: "#2f3e42", fontSize: 12.5, lineHeight: 1.3 }}
                                    >
                                      {art.title}
                                    </Link>
                                  </div>
                                </div>
                                <div style={{ display: "flex", gap: 4, flexShrink: 0, flexWrap: "wrap", justifyContent: "flex-end" }}>
                                  {canPublish && pos > 1 && (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => onSwapHotSlot(pos, pos - 1)}
                                      className="cms-btn cms-btn-secondary cms-btn-sm"
                                      title={`Đưa lên #${pos - 1}`}
                                    >
                                      <ArrowUp size={12} />
                                    </button>
                                  )}
                                  {canPublish && pos < placement.hot.items.length && (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => onSwapHotSlot(pos, pos + 1)}
                                      className="cms-btn cms-btn-secondary cms-btn-sm"
                                      title={`Đưa xuống #${pos + 1}`}
                                    >
                                      <ArrowDown size={12} />
                                    </button>
                                  )}
                                  {canPublish && (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => onOpenHotSlotPicker(pos, art.id)}
                                      className="cms-btn cms-btn-primary cms-btn-sm"
                                      title={`Thay bài ở Tin hot #${pos}`}
                                    >
                                      Thay
                                    </button>
                                  )}
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenThumbModal(art)}
                                      className="cms-btn cms-btn-secondary cms-btn-sm"
                                      title="Đổi ảnh đại diện"
                                    >
                                      <ImagePlus size={12} />
                                    </button>
                                  )}
                                  {canPublish && (
                                    <button
                                      type="button"
                                      disabled={busyAction}
                                      onClick={() => onToggleHot(art)}
                                      className="cms-btn cms-btn-danger cms-btn-sm"
                                      title="Bỏ khỏi Tin hot"
                                    >
                                      Bỏ
                                    </button>
                                  )}
                                  <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                                    <Edit3 size={12} />
                                  </Link>
                                </div>
                              </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </div>
                      );
                    })()}

                    {/* B. ĐỌC NHIỀU | MỚI NHẤT */}
                    <div className="cms-webmap-col">
                      <div className="cms-webmap-col-head">
                        <strong style={{ fontSize: 13.5, color: "#223040", display: "flex", alignItems: "center", gap: 5 }}>
                          <TrendingUp size={15} color="#198761" />
                          <span>Đọc nhiều &amp; Mới nhất</span>
                        </strong>
                      </div>

                      <div className="cms-webmap-tabbar">
                        <button
                          type="button"
                          onClick={() => setHomeRankTab("most_viewed")}
                          className={`cms-webmap-tab ${homeRankTab === "most_viewed" ? "active" : ""}`}
                        >
                          <TrendingUp size={12} />
                          <span>ĐỌC NHIỀU ({placement.most_viewed?.items.length ?? 0})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setHomeRankTab("latest")}
                          className={`cms-webmap-tab ${homeRankTab === "latest" ? "active" : ""}`}
                        >
                          <Clock size={12} />
                          <span>MỚI NHẤT ({placement.latest?.items.length ?? 0})</span>
                        </button>
                      </div>

                      {(() => {
                        const list =
                          homeRankTab === "most_viewed"
                            ? (placement.most_viewed?.items ?? [])
                            : (placement.latest?.items ?? []);
                        if (list.length === 0) {
                          return <div style={{ color: "#59646d", fontSize: 12.5 }}>Chưa có bài viết.</div>;
                        }
                        return (
                          <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
                            {list.map((art, idx) => (
                              <div key={art.id} className="cms-slot-row" style={{ padding: "7px 9px" }}>
                                <div style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
                                  {renderThumb(art.thumbnail_url, 52, 36)}
                                  <div style={{ minWidth: 0 }}>
                                    <div
                                      style={{
                                        fontSize: 11,
                                        color: homeRankTab === "most_viewed" ? "#198761" : "#a86400",
                                        fontWeight: 700,
                                      }}
                                    >
                                      #{idx + 1} ·{" "}
                                      {homeRankTab === "most_viewed"
                                        ? `${art.view_count.toLocaleString("vi-VN")} lượt xem`
                                        : formatDateTime(art.published_at)}
                                    </div>
                                    <Link
                                      to={`/articles/${art.id}`}
                                      className="cms-line-clamp-2"
                                      style={{ fontWeight: 600, color: "#2f3e42", fontSize: 12.5, lineHeight: 1.3 }}
                                    >
                                      {art.title}
                                    </Link>
                                  </div>
                                </div>
                                <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                                  {canEdit && (
                                    <button
                                      type="button"
                                      onClick={() => onOpenThumbModal(art)}
                                      className="cms-btn cms-btn-secondary cms-btn-sm"
                                      title="Đổi ảnh đại diện"
                                    >
                                      <ImagePlus size={12} />
                                    </button>
                                  )}
                                  <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                                    <Edit3 size={12} />
                                  </Link>
                                </div>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </div>

                    {/* C. QUẢNG CÁO 2x2 */}
                    {renderAdGrid2x2("Quảng cáo")}
                  </div>
                </div>
              </div>
            </div>
          )}
          {/* FOOTER BAR SUMMARY (ONLY ON HOMEPAGE VIEW — SYNCS GLOBALLY) */}
          {canConfigureFooter && (homeZoneFilter === "all" || homeZoneFilter === "bottom") && (
            <div
              className="cms-webmap-tier"
              style={{
                padding: "12px 14px",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span className="cms-webmap-tier-num">Footer</span>
                <strong style={{ fontSize: 15, color: "#2f3e42" }}>
                  Chân trang
                </strong>
              </div>
              <button type="button" onClick={onOpenFooterConfig} className="cms-btn cms-btn-primary cms-btn-sm">
                <PanelBottom size={14} />
                <span>Cấu hình Footer</span>
              </button>
            </div>
          )}
        </div>
      ) : activeCategory ? (
        /* ===================================================================== */
        /* VIEW 2: FULL MULTI-PAGE CATEGORY VIEW (8/4 MATCHING CategoryPageView) */
        /* ===================================================================== */
        <div className="cms-webmap-bottom">
          {/* LEFT 8/12: 2-COLUMN PAGINATED ARTICLE GRID */}
          <div className="cms-webmap-tier">
            <div className="cms-webmap-tier-head">
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <strong style={{ fontSize: 16, color: "#2f3e42" }}>
                  {activeCategory.parent_name ? `${activeCategory.parent_name} › ${activeCategory.name}` : activeCategory.name}
                </strong>
                <span className="cms-badge cms-badge-gray">
                  {activeCategory.articles.length} bài · {Math.max(1, activeCategory.total_pages ?? 1)} trang
                </span>
              </div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {canPublish && activeCategory.articles.some((a) => (a.category_order ?? 9999) < 9999) && (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => onResetAutoSort(activeCategory.id)}
                    className="cms-btn cms-btn-secondary cms-btn-sm"
                    title="Khôi phục tự động đẩy bài lượt xem cao nhất lên đầu"
                  >
                    <RotateCcw size={12} />
                    <span>Tự sắp theo lượt xem</span>
                  </button>
                )}
                <a
                  href={livePreviewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                >
                  <ExternalLink size={13} />
                  <span>Xem Web</span>
                </a>
              </div>
            </div>

            <div className="cms-webmap-tier-body">
              {(() => {
                const perPage = activeCategory.per_page ?? 6;
                const totalArticles = activeCategory.articles.length;
                const totalPages = Math.max(1, activeCategory.total_pages ?? 1);
                const visibleEntries =
                  currentCatPage === "all"
                    ? activeCategory.articles.map((art, i) => ({
                        art,
                        slot: i + 1,
                        pageNum: Math.floor(i / perPage) + 1,
                      }))
                    : activeCategory.articles
                        .slice((currentCatPage - 1) * perPage, currentCatPage * perPage)
                        .map((art, i) => ({
                          art,
                          slot: (currentCatPage - 1) * perPage + i + 1,
                          pageNum: currentCatPage,
                        }));

                return (
                  <>
                    <div className="cms-pager-bar">
                      <span style={{ fontSize: 13, fontWeight: 600, color: "#2f3e42" }}>
                        {currentCatPage === "all"
                          ? `Đang xem toàn bộ ${totalArticles} bài (${totalPages} trang)`
                          : `Trang ${currentCatPage} / ${totalPages} · Hiển thị ${visibleEntries.length} bài`}
                      </span>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {typeof currentCatPage === "number" && totalPages > 1 && (
                          <PaginationBar
                            compact
                            currentPage={currentCatPage}
                            lastPage={totalPages}
                            onPageChange={(nextPage) => setCurrentCatPage(nextPage)}
                          />
                        )}
                      </div>
                    </div>

                    {visibleEntries.length === 0 ? (
                      <div
                        style={{
                          padding: "32px 16px",
                          border: "1px dashed #cfd6dc",
                          textAlign: "center",
                          color: "#6c7781",
                        }}
                      >
                        <div style={{ marginBottom: 10 }}>Chưa có bài viết đã xuất bản nào trong mục này.</div>
                        {canPublish && (
                          <button
                            type="button"
                            disabled={busyAction}
                            onClick={() => onOpenCategoryPicker(activeCategory, 1, "Trang 1 · Vị trí #1", null)}
                            className="cms-btn cms-btn-primary cms-btn-sm"
                          >
                            Gán bài vào vị trí #1
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="cms-webmap-grid2">
                        {visibleEntries.map(({ art, slot, pageNum }) => {
                          const isTopOfNextPage = slot > 1 && (slot - 1) % perPage === 0;
                          const isBottomOfPage = slot < totalArticles && slot % perPage === 0;

                          return (
                            <div key={art.id} className="cms-slot-card">
                              <div className="cms-slot-media" style={{ height: 150 }}>
                                {art.thumbnail_url ? (
                                  <img src={art.thumbnail_url} alt="" />
                                ) : (
                                  <div style={{ width: "100%", height: "100%", display: "grid", placeItems: "center", fontSize: 12, color: "#59646d" }}>
                                    Chưa có ảnh đại diện
                                  </div>
                                )}
                                <span className={`cms-slot-badge ${pageNum === 1 ? "accent" : "amber"}`}>
                                  Trang {pageNum} · Vị trí #{slot}
                                </span>
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenThumbModal(art)}
                                    className="cms-slot-img-btn"
                                    title="Đổi ảnh đại diện"
                                  >
                                    <ImagePlus size={12} />
                                    <span>Đổi ảnh</span>
                                  </button>
                                )}
                              </div>

                              <div className="cms-slot-body">
                                <div style={{ fontSize: 11.5, color: "#198761", fontWeight: 700 }}>
                                  {art.view_count.toLocaleString("vi-VN")} lượt xem · {formatDateTime(art.published_at)}
                                </div>
                                <Link
                                  to={`/articles/${art.id}`}
                                  className="cms-line-clamp-2"
                                  style={{ fontWeight: 700, color: "#2f3e42", fontSize: 14, lineHeight: 1.4 }}
                                >
                                  {art.title}
                                </Link>

                                <div className="cms-slot-actions">
                                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                                    {canPublish && slot > 1 && (
                                      <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() => onSwapCategorySlot(activeCategory.id, slot, slot - 1)}
                                        className="cms-btn cms-btn-secondary cms-btn-sm"
                                        title={isTopOfNextPage ? `Đưa lên Trang ${pageNum - 1} (#${slot - 1})` : `Đưa lên vị trí #${slot - 1}`}
                                      >
                                        <ArrowUp size={12} />
                                        {isTopOfNextPage && <span>Lên T.{pageNum - 1}</span>}
                                      </button>
                                    )}
                                    {canPublish && slot < totalArticles && (
                                      <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() => onSwapCategorySlot(activeCategory.id, slot, slot + 1)}
                                        className="cms-btn cms-btn-secondary cms-btn-sm"
                                        title={isBottomOfPage ? `Đẩy sang Trang ${pageNum + 1} (#${slot + 1})` : `Đưa xuống vị trí #${slot + 1}`}
                                      >
                                        <ArrowDown size={12} />
                                        {isBottomOfPage && <span>Sang T.{pageNum + 1}</span>}
                                      </button>
                                    )}
                                  </div>

                                  <div style={{ display: "flex", gap: 4 }}>
                                    {canPublish && (
                                      <button
                                        type="button"
                                        disabled={busyAction}
                                        onClick={() =>
                                          onOpenCategoryPicker(
                                            activeCategory,
                                            slot,
                                            `Trang ${pageNum} · Vị trí #${slot}`,
                                            art.id
                                          )
                                        }
                                        className="cms-btn cms-btn-primary cms-btn-sm"
                                      >
                                        Thay bài
                                      </button>
                                    )}
                                    <a
                                      href={`${portalUrl}/${art.slug}`}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="cms-btn cms-btn-secondary cms-btn-sm"
                                      title="Xem trên Web"
                                    >
                                      <ExternalLink size={12} />
                                    </a>
                                    <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm" title="Chỉnh sửa">
                                      <Edit3 size={12} />
                                    </Link>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}

                        {/* ADD / ASSIGN SLOT CARD AT THE END OF LAST PAGE */}
                        {canPublish && (currentCatPage === "all" || currentCatPage === totalPages) && (
                          <div
                            style={{
                              border: "1px dashed #c4cfd8",
                              background: "#fafbfc",
                              minHeight: 210,
                              display: "flex",
                              flexDirection: "column",
                              alignItems: "center",
                              justifyContent: "center",
                              gap: 10,
                              padding: 16,
                              textAlign: "center",
                            }}
                          >
                            <div style={{ fontSize: 13, fontWeight: 700, color: "#2f3e42" }}>
                              Thêm bài vào vị trí #{totalArticles + 1}
                            </div>
                            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                              <button
                                type="button"
                                disabled={busyAction}
                                onClick={() =>
                                  onOpenCategoryPicker(
                                    activeCategory,
                                    totalArticles + 1,
                                    `Vị trí #${totalArticles + 1}`,
                                    null
                                  )
                                }
                                className="cms-btn cms-btn-primary cms-btn-sm"
                              >
                                <Plus size={13} />
                                <span>Chọn bài có sẵn</span>
                              </button>
                              {canAdd && (
                                <Link
                                  to={`/articles/new?category_id=${activeCategory.id}`}
                                  className="cms-btn cms-btn-secondary cms-btn-sm"
                                >
                                  Viết bài mới
                                </Link>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>

          {/* RIGHT 4/12: SHARED SUBPAGE SIDEBAR (4 BLOCKS) */}
          {renderSubpageSidebarColumn()}
        </div>
      ) : null}
      </div>
    </div>
  );
}
