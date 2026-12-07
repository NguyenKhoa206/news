import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  CheckCircle,
  Edit3,
  ExternalLink,
  EyeOff,
  Flame,
  ImagePlus,
  LayoutGrid,
  List,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { adminApi, formatDateTime, peekAdminCache } from "../lib/api";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";
import { useAuth } from "../lib/auth";
import type {
  Article,
  ArticlePlacementPayload,
  Category,
  HeroSlotItem,
  HomeSectionPlacement,
  Paginated,
} from "../lib/types";
import { StatusBadge } from "../components/StatusBadge";
import { PlacementWorkspace } from "../components/PlacementWorkspace";
import { LogoConfigModal } from "../components/LogoConfigModal";
import { FooterConfigModal } from "../components/FooterConfigModal";
import { PaginationBar } from "../components/PaginationBar";

const HERO_SLOT_OPTIONS = [
  { value: 0, label: "— Không ghim Hero —" },
  { value: 9999, label: "Nổi bật · Tự sắp theo lượt xem" },
  { value: 1, label: "Hero Trái · Banner chính (Slide 1 · Mặc định)" },
  { value: 2, label: "Hero Trái · Banner chính (Slide 2)" },
  { value: 3, label: "Hero Trái · Banner chính (Slide 3)" },
  { value: 4, label: "Hero Trái · Banner chính (Slide 4)" },
  { value: 5, label: "Hero Trái · Banner chính (Slide 5)" },
  { value: 6, label: "Hero Phải · Banner 1 (Ô trên)" },
  { value: 7, label: "Hero Phải · Banner 2 (Ô dưới)" },
];

interface StatusCounts {
  all: number;
  published: number;
  draft: number;
  hidden: number;
}

const ARTICLES_RETURN_KEY = "newsup_articles_return_url";

export function ArticlesPage() {
  const { user, hasPermission } = useAuth();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const canPublish = hasPermission("articles.update");
  const canAdd = hasPermission("articles.add");
  const canEdit = hasPermission("articles.edit");
  const canDelete = hasPermission("articles.del");
  const canManageBanners = hasPermission("banners.manage");
  const canManageNewsletter = hasPermission("newsletter.manage");
  const canConfigureFooter = hasPermission("settings.edit", "settings.update", "articles.update");
  const portalUrl = `${window.location.protocol}//${window.location.hostname}:3000`;

  const tabParam = searchParams.get("tab");
  const activeTab: "placement" | "list" =
    tabParam === "list"
      ? "list"
      : tabParam === "placement" && canPublish
        ? "placement"
        : canPublish
          ? "placement"
          : "list";
  const activeZone = searchParams.get("zone") || "home";
  const homeZoneFilter = searchParams.get("tier") || "all";
  const cpageRaw = searchParams.get("cpage");
  const activeCatPage: number | "all" =
    cpageRaw === "all" ? "all" : Math.max(1, Number(cpageRaw) || 1);

  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const statusParam = searchParams.get("status");
  const statusFilter: "" | "published" | "draft" | "hidden" =
    statusParam === "published" || statusParam === "draft" || statusParam === "hidden"
      ? statusParam
      : "";
  const categoryId = searchParams.get("category_id") || "";
  const onlyFeatured = searchParams.get("featured") === "1";
  const onlyHot = searchParams.get("hot") === "1";
  const debouncedSearch = (searchParams.get("q") || "").trim();
  const highlightId = Math.max(0, Number(searchParams.get("highlight")) || 0);
  const routeState = (location.state as { flash?: { ok: boolean; text: string }; newArticleSlug?: string } | null) ?? null;

  const initialListCacheKey = (() => {
    const qs = new URLSearchParams({ page: String(page), per_page: "20" });
    if (debouncedSearch) qs.set("search", debouncedSearch);
    if (statusFilter) qs.set("status", statusFilter);
    if (categoryId) qs.set("category_id", categoryId);
    if (onlyFeatured) qs.set("is_featured", "1");
    if (onlyHot) qs.set("is_hot", "1");
    if (highlightId > 0) qs.set("highlight_id", String(highlightId));
    return `/admin/articles?${qs.toString()}`;
  })();

  const initialListCache = peekAdminCache<{
    articles: Paginated<Article>;
    status_counts?: StatusCounts;
  }>(initialListCacheKey);
  const initialPlacementCache = peekAdminCache<ArticlePlacementPayload>("/admin/articles/placement");
  const initialCategoriesCache = peekAdminCache<{ categories: Category[] }>("/admin/categories")?.categories;

  const [articles, setArticles] = useState<Paginated<Article> | null>(() => initialListCache?.articles ?? null);
  const [statusCounts, setStatusCounts] = useState<StatusCounts>(
    () =>
      initialListCache?.status_counts ?? {
        all: 0,
        published: 0,
        draft: 0,
        hidden: 0,
      }
  );
  const [placement, setPlacement] = useState<ArticlePlacementPayload | null>(() => initialPlacementCache ?? null);
  const [categories, setCategories] = useState<Category[]>(() => initialCategoriesCache ?? []);

  const [search, setSearch] = useState(() => debouncedSearch);
  const [prevQ, setPrevQ] = useState(debouncedSearch);
  if (debouncedSearch !== prevQ) {
    setPrevQ(debouncedSearch);
    setSearch(debouncedSearch);
  }

  const [loadingList, setLoadingList] = useState(() => !initialListCache?.articles);
  const [loadingPlacement, setLoadingPlacement] = useState(() => !initialPlacementCache);
  const [busyAction, setBusyAction] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string; slug?: string } | null>(() =>
    routeState?.flash ? { ...routeState.flash, slug: routeState.newArticleSlug } : null
  );

  const [pickerSlot, setPickerSlot] = useState<HeroSlotItem | null>(null);
  const [pickerSearch, setPickerSearch] = useState("");
  const [catPicker, setCatPicker] = useState<{
    categoryId: number;
    categoryName: string;
    slot: number;
    slotLabel: string;
    currentArticleId?: number | null;
  } | null>(null);
  const [catPickerSearch, setCatPickerSearch] = useState("");
  const [catPickerAllCats, setCatPickerAllCats] = useState(false);
  const [hotPickerOpen, setHotPickerOpen] = useState(false);
  const [hotPickerSlot, setHotPickerSlot] = useState<{ slot: number; currentArticleId: number | null } | null>(null);
  const [hotPickerSearch, setHotPickerSearch] = useState("");
  const [thumbTarget, setThumbTarget] = useState<{
    id: number;
    title: string;
    thumbnail_url?: string | null;
  } | null>(null);
  const [thumbUrlInput, setThumbUrlInput] = useState("");
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [thumbError, setThumbError] = useState("");
  const [siteLogoUrl, setSiteLogoUrl] = useState<string | null>(null);
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [footerModalOpen, setFooterModalOpen] = useState(false);

  useEscapeDismiss(Boolean(catPicker || thumbTarget || hotPickerOpen || hotPickerSlot || pickerSlot), () => {
    setCatPicker(null);
    setThumbTarget(null);
    setHotPickerOpen(false);
    setHotPickerSlot(null);
    setPickerSlot(null);
  });

  const updateQuery = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams);
      for (const [k, v] of Object.entries(patch)) {
        if (v === null || v === "") {
          next.delete(k);
        } else {
          next.set(k, v);
        }
      }
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  useEffect(() => {
    const saveParams = new URLSearchParams(location.search);
    saveParams.delete("highlight");
    const qsStr = saveParams.toString();
    window.sessionStorage.setItem(ARTICLES_RETURN_KEY, qsStr ? `${location.pathname}?${qsStr}` : location.pathname);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const t = window.setTimeout(() => {
      updateQuery({ q: trimmed || null, page: null });
    }, 250);
    return () => window.clearTimeout(t);
  }, [search, debouncedSearch, updateQuery]);

  const loadArticles = useCallback(async () => {
    setLoadingList(true);
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "20" });
      if (debouncedSearch) qs.set("search", debouncedSearch);
      if (statusFilter) qs.set("status", statusFilter);
      if (categoryId) qs.set("category_id", categoryId);
      if (onlyFeatured) qs.set("is_featured", "1");
      if (onlyHot) qs.set("is_hot", "1");
      if (highlightId > 0) qs.set("highlight_id", String(highlightId));

      const res = await adminApi<{
        articles: Paginated<Article>;
        status_counts?: StatusCounts;
      }>(`/admin/articles?${qs.toString()}`);
      setArticles(res.articles);
      if (res.status_counts) {
        setStatusCounts(res.status_counts);
      }
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải danh sách bài viết." });
    } finally {
      setLoadingList(false);
    }
  }, [page, debouncedSearch, statusFilter, categoryId, onlyFeatured, onlyHot, highlightId]);

  const loadPlacement = useCallback(async () => {
    setLoadingPlacement(true);
    try {
      const res = await adminApi<ArticlePlacementPayload>("/admin/articles/placement");
      setPlacement(res);
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải sơ đồ hiển thị bài viết." });
    } finally {
      setLoadingPlacement(false);
    }
  }, []);

  useEffect(() => {
    adminApi<{ categories: Category[] }>("/admin/categories")
      .then((res) => setCategories(res.categories))
      .catch(() => undefined);
    if (canConfigureFooter) {
      adminApi<{ settings: Array<{ setting_key: string; setting_value: string | null }> }>("/admin/settings")
        .then((res) => {
          const found = (res.settings ?? []).find((s) => s.setting_key === "site_logo");
          setSiteLogoUrl(found?.setting_value ?? null);
        })
        .catch(() => undefined);
    }
  }, [canConfigureFooter]);

  useEffect(() => {
    void Promise.resolve().then(() => loadArticles());
  }, [loadArticles]);

  useEffect(() => {
    void Promise.resolve().then(() => loadPlacement());
  }, [loadPlacement]);

  const refreshAll = async () => {
    await Promise.all([loadPlacement(), loadArticles()]);
  };

  // Map article_id -> exact live placements across homepage & category pages
  const placementIndex = useMemo(() => {
    const heroMap = new Map<number, { slot: number; label: string; side: "left" | "right" }>();
    const hotMap = new Map<number, number>();
    const mostViewedMap = new Map<number, number>();
    const latestMap = new Map<number, number>();
    const sectionMap = new Map<number, { sectionName: string; positionLabel: string }[]>();

    if (!placement) {
      return { heroMap, hotMap, mostViewedMap, latestMap, sectionMap };
    }

    for (const item of placement.hero.left) {
      if (item.article) {
        heroMap.set(item.article.id, {
          slot: item.slot,
          label: `Hero Trái · Slide ${item.slot}`,
          side: "left",
        });
      }
    }
    if (placement.hero.right_1.article) {
      heroMap.set(placement.hero.right_1.article.id, {
        slot: 6,
        label: "Hero Phải · Banner 1 (Trên)",
        side: "right",
      });
    }
    if (placement.hero.right_2.article) {
      heroMap.set(placement.hero.right_2.article.id, {
        slot: 7,
        label: "Hero Phải · Banner 2 (Dưới)",
        side: "right",
      });
    }

    placement.hot.items.forEach((art, idx) => {
      hotMap.set(art.id, idx + 1);
    });

    (placement.most_viewed?.items ?? []).forEach((art, idx) => {
      mostViewedMap.set(art.id, idx + 1);
    });

    (placement.latest?.items ?? []).forEach((art, idx) => {
      latestMap.set(art.id, idx + 1);
    });

    for (const sec of [...placement.sections, ...(placement.other_categories ?? [])]) {
      for (const art of sec.articles) {
        const list = sectionMap.get(art.id) ?? [];
        list.push({
          sectionName: sec.name,
          positionLabel: art.position_label || `Vị trí #${art.position_index ?? 1}`,
        });
        sectionMap.set(art.id, list);
      }
    }

    return { heroMap, hotMap, mostViewedMap, latestMap, sectionMap };
  }, [placement]);

  const filteredCandidates = useMemo(() => {
    const all = placement?.candidates ?? [];
    const q = pickerSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        (a.category?.name ?? "").toLowerCase().includes(q)
    );
  }, [placement, pickerSearch]);

  const filteredHotCandidates = useMemo(() => {
    const all = placement?.candidates ?? [];
    const q = hotPickerSearch.trim().toLowerCase();
    if (!q) return all;
    return all.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        (a.category?.name ?? "").toLowerCase().includes(q)
    );
  }, [placement, hotPickerSearch]);

  const filteredCategoryCandidates = useMemo(() => {
    if (!catPicker) return [];
    const all = placement?.candidates ?? [];
    const q = catPickerSearch.trim().toLowerCase();
    const scoped = catPickerAllCats ? all : all.filter((a) => a.category_id === catPicker.categoryId);
    const matched = q
      ? scoped.filter(
          (a) =>
            a.title.toLowerCase().includes(q) ||
            a.slug.toLowerCase().includes(q) ||
            (a.category?.name ?? "").toLowerCase().includes(q)
        )
      : scoped;
    return [...matched].sort((a, b) => {
      const aSame = a.category_id === catPicker.categoryId ? 0 : 1;
      const bSame = b.category_id === catPicker.categoryId ? 0 : 1;
      if (aSame !== bSame) return aSame - bSame;
      const orderDiff = (a.category_order ?? 9999) - (b.category_order ?? 9999);
      if (orderDiff !== 0) return orderDiff;
      return (b.view_count ?? 0) - (a.view_count ?? 0);
    });
  }, [placement, catPicker, catPickerSearch, catPickerAllCats]);

  const openCategoryPicker = (
    sec: HomeSectionPlacement,
    slot: number,
    slotLabel: string,
    currentArticleId?: number | null
  ) => {
    setCatPickerSearch("");
    setCatPickerAllCats(false);
    setCatPicker({
      categoryId: sec.id,
      categoryName: sec.name,
      slot,
      slotLabel,
      currentArticleId: currentArticleId ?? null,
    });
  };

  const handleAssignHeroSlot = async (articleId: number, slot: number) => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-hero-slot",
        {
          method: "POST",
          body: JSON.stringify({
            action: slot === 0 ? "clear" : "assign",
            article_id: articleId,
            slot,
          }),
        }
      );
      setPlacement(res.placement);
      setPickerSlot(null);
      setPickerSearch("");
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể cập nhật vị trí Hero." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSwapHeroSlot = async (fromSlot: number, toSlot: number) => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-hero-slot",
        {
          method: "POST",
          body: JSON.stringify({
            action: "swap",
            slot: fromSlot,
            target_slot: toSlot,
          }),
        }
      );
      setPlacement(res.placement);
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể đổi vị trí Hero." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetHeroAutoSort = async () => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-hero-slot",
        {
          method: "POST",
          body: JSON.stringify({ action: "reset_auto" }),
        }
      );
      setPlacement(res.placement);
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể đặt lại sắp xếp tự động." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleAssignHotSlot = async (articleId: number, slot: number) => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-hot-slot",
        {
          method: "POST",
          body: JSON.stringify({
            action: slot === 0 ? "clear" : "assign",
            article_id: articleId,
            slot,
          }),
        }
      );
      setPlacement(res.placement);
      setHotPickerSlot(null);
      setHotPickerSearch("");
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể cập nhật vị trí Tin hot." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSwapHotSlot = async (fromSlot: number, toSlot: number) => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-hot-slot",
        {
          method: "POST",
          body: JSON.stringify({
            action: "swap",
            slot: fromSlot,
            target_slot: toSlot,
          }),
        }
      );
      setPlacement(res.placement);
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể đổi vị trí Tin hot." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetHotAutoSort = async () => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-hot-slot",
        {
          method: "POST",
          body: JSON.stringify({ action: "reset_auto" }),
        }
      );
      setPlacement(res.placement);
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể đặt lại sắp xếp tự động." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleAssignCategorySlot = async (targetCategoryId: number, articleId: number, slot: number) => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-category-slot",
        {
          method: "POST",
          body: JSON.stringify({
            action: "assign",
            category_id: targetCategoryId,
            article_id: articleId,
            slot,
          }),
        }
      );
      setPlacement(res.placement);
      setCatPicker(null);
      setCatPickerSearch("");
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể cập nhật vị trí bài viết." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleSwapCategorySlot = async (targetCategoryId: number, fromSlot: number, toSlot: number) => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-category-slot",
        {
          method: "POST",
          body: JSON.stringify({
            action: "swap",
            category_id: targetCategoryId,
            slot: fromSlot,
            target_slot: toSlot,
          }),
        }
      );
      setPlacement(res.placement);
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể đổi vị trí bài viết." });
    } finally {
      setBusyAction(false);
    }
  };

  const handleResetAutoSort = async (targetCategoryId: number) => {
    if (!canPublish) return;
    setBusyAction(true);
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; placement: ArticlePlacementPayload }>(
        "/admin/articles/assign-category-slot",
        {
          method: "POST",
          body: JSON.stringify({
            action: "reset_auto",
            category_id: targetCategoryId,
          }),
        }
      );
      setPlacement(res.placement);
      setFeedback({ ok: true, text: res.message });
      await loadArticles();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể đặt lại sắp xếp tự động." });
    } finally {
      setBusyAction(false);
    }
  };

  const openThumbModal = (art: { id: number; title: string; thumbnail_url?: string | null }) => {
    setThumbTarget(art);
    setThumbUrlInput(art.thumbnail_url ?? "");
    setThumbError("");
  };

  const handleQuickThumbUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !thumbTarget) return;
    setUploadingThumb(true);
    setThumbError("");
    setFeedback(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await adminApi<{
        message: string;
        thumbnail_url: string | null;
        placement: ArticlePlacementPayload;
      }>(`/admin/articles/${thumbTarget.id}/thumbnail`, {
        method: "POST",
        body: form,
      });
      setPlacement(res.placement);
      setThumbTarget((prev) => (prev ? { ...prev, thumbnail_url: res.thumbnail_url } : null));
      setThumbUrlInput(res.thumbnail_url ?? "");
      setFeedback({ ok: true, text: `Đã thay ảnh đại diện cho "${thumbTarget.title}".` });
      await loadArticles();
      setThumbTarget(null);
    } catch (err) {
      setThumbError(err instanceof Error ? err.message : "Tải ảnh đại diện thất bại.");
    } finally {
      setUploadingThumb(false);
      e.target.value = "";
    }
  };

  const handleQuickThumbUrlSave = async (nextUrl: string | null) => {
    if (!thumbTarget) return;
    setUploadingThumb(true);
    setThumbError("");
    setFeedback(null);
    try {
      const res = await adminApi<{
        message: string;
        thumbnail_url: string | null;
        placement: ArticlePlacementPayload;
      }>(`/admin/articles/${thumbTarget.id}/thumbnail`, {
        method: "POST",
        body: JSON.stringify({ thumbnail_url: nextUrl }),
      });
      setPlacement(res.placement);
      setFeedback({ ok: true, text: `Đã cập nhật ảnh đại diện cho "${thumbTarget.title}".` });
      await loadArticles();
      setThumbTarget(null);
    } catch (err) {
      setThumbError(err instanceof Error ? err.message : "Không thể cập nhật ảnh đại diện.");
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleQuickPublish = async (art: Article, nextStatus: "published" | "hidden") => {
    setFeedback(null);
    try {
      await adminApi(`/admin/articles/${art.id}/publish`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback({
        ok: true,
        text:
          nextStatus === "published"
            ? art.status === "draft"
              ? `Đã duyệt và xuất bản "${art.title}" lên trang web.`
              : `Đã xuất bản lại "${art.title}" lên trang web.`
            : `Đã ẩn bài viết "${art.title}" khỏi trang web.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Cập nhật thất bại." });
    }
  };

  const handleToggleHot = async (art: Article) => {
    setFeedback(null);
    const nextValue = !art.is_hot;
    try {
      await adminApi(`/admin/articles/${art.id}/publish`, {
        method: "PATCH",
        body: JSON.stringify({
          status: art.status,
          is_hot: nextValue,
        }),
      });
      setFeedback({
        ok: true,
        text: nextValue
          ? `Đã ghim "${art.title}" vào khối Tin hot (Sidebar phải).`
          : `Đã bỏ ghim "${art.title}" khỏi khối Tin hot.`,
      });
      await refreshAll();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Cập nhật thất bại." });
    }
  };

  const handleDelete = async (art: Article) => {
    if (!window.confirm(`Xóa bài viết "${art.title}"? Thao tác này không thể hoàn tác.`)) return;
    setFeedback(null);
    try {
      await adminApi(`/admin/articles/${art.id}`, { method: "DELETE" });
      setFeedback({ ok: true, text: `Đã xóa bài viết "${art.title}".` });
      await refreshAll();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể xóa bài viết." });
    }
  };

  const renderTableThumbCell = (art: Article, allowThumbChange: boolean) => (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4 }}>
      {art.thumbnail_url ? (
        <img
          src={art.thumbnail_url}
          alt=""
          decoding="async"
          style={{ width: 64, height: 42, objectFit: "cover", display: "block", border: "1px solid #e2e6ea" }}
        />
      ) : (
        <div
          style={{
            width: 64,
            height: 42,
            background: "#eef1f4",
            fontSize: 11,
            display: "grid",
            placeItems: "center",
            color: "#898989",
          }}
        >
          No img
        </div>
      )}
      {allowThumbChange && (
        <button
          type="button"
          onClick={() => openThumbModal(art)}
          className="cms-btn cms-btn-secondary cms-btn-sm"
          style={{ height: 22, padding: "0 6px", fontSize: 11 }}
          title="Đổi ảnh đại diện nhanh"
        >
          <ImagePlus size={11} />
          <span>Đổi ảnh</span>
        </button>
      )}
    </div>
  );

  return (
    <div>
      <div className="cms-page-header">
        <div>
          <h1 className="cms-page-title">Quản lý Bài viết</h1>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" onClick={() => void refreshAll()} className="cms-btn cms-btn-secondary">
            <RefreshCw size={15} />
            <span>Làm mới</span>
          </button>
          {canAdd && (
            <Link to="/articles/new" className="cms-btn cms-btn-primary">
              <Plus size={16} />
              <span>Viết bài mới</span>
            </Link>
          )}
        </div>
      </div>

      {/* MAIN VIEW SWITCHER TABS + UNIFIED SEARCH BAR */}
      <div
        style={{
          display: "flex",
          gap: 10,
          marginBottom: 16,
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => updateQuery({ tab: null })}
            className={`cms-btn ${activeTab === "placement" ? "cms-btn-primary" : "cms-btn-secondary"}`}
          >
            <LayoutGrid size={16} />
            <span>Phân khu hiển thị</span>
          </button>
          <button
            type="button"
            onClick={() => updateQuery({ tab: "list" })}
            className={`cms-btn ${activeTab === "list" ? "cms-btn-primary" : "cms-btn-secondary"}`}
          >
            <List size={16} />
            <span>Tất cả bài viết ({statusCounts.all || articles?.total || 0})</span>
            {statusCounts.draft > 0 && (
              <span
                style={{
                  padding: "1px 6px",
                  fontSize: 11,
                  fontWeight: 700,
                  background: activeTab === "list" ? "rgba(255,255,255,0.22)" : "#fff7e6",
                  color: activeTab === "list" ? "#ffffff" : "#a86400",
                  border: activeTab === "list" ? "1px solid rgba(255,255,255,0.35)" : "1px solid #f3dba8",
                }}
              >
                {statusCounts.draft} chờ duyệt
              </span>
            )}
          </button>
        </div>

        <div style={{ position: "relative", minWidth: 260, flex: "1 1 280px", maxWidth: 420 }}>
          <Search
            size={15}
            style={{
              position: "absolute",
              left: 11,
              top: "50%",
              transform: "translateY(-50%)",
              color: "#6c7781",
              pointerEvents: "none",
            }}
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm kiếm bài viết (tiêu đề, tóm tắt, slug)..."
            aria-label="Tìm kiếm bài viết"
            className="cms-input"
            style={{ paddingLeft: 34, paddingRight: search ? 32 : 12 }}
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                updateQuery({ q: null, page: null });
              }}
              aria-label="Xóa từ khóa tìm kiếm"
              style={{
                position: "absolute",
                right: 6,
                top: "50%",
                transform: "translateY(-50%)",
                border: 0,
                background: "transparent",
                color: "#6c7781",
                cursor: "pointer",
                padding: 4,
                display: "inline-flex",
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"}
          style={{ marginBottom: 14, display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}
        >
          <span>{feedback.text}</span>
          {feedback.slug && (
            <a
              href={`${portalUrl}/${feedback.slug}`}
              target="_blank"
              rel="noreferrer"
              className="cms-btn cms-btn-primary cms-btn-sm"
            >
              <ExternalLink size={13} />
              <span>Xem bài trên Web</span>
            </a>
          )}
        </div>
      )}

      <div key={activeTab} className="cms-subview-stage">
        {activeTab === "placement" ? (
          <>
          {debouncedSearch && (
            <div className="cms-card" style={{ marginBottom: 16 }}>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  marginBottom: 10,
                }}
              >
                <div style={{ fontWeight: 700, fontSize: 14, color: "#2f3e42" }}>
                  Kết quả tìm kiếm cho &ldquo;{debouncedSearch}&rdquo; ({articles?.total ?? 0} bài)
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => updateQuery({ tab: "list" })}
                    className="cms-btn cms-btn-secondary cms-btn-sm"
                  >
                    <List size={13} />
                    <span>Xem đầy đủ trong danh sách</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      updateQuery({ q: null, page: null });
                    }}
                    className="cms-btn cms-btn-secondary cms-btn-sm"
                  >
                    Đóng kết quả
                  </button>
                </div>
              </div>

              {loadingList ? (
                <div style={{ fontSize: 13, color: "#6c7781", padding: "8px 0" }}>Đang tìm kiếm bài viết...</div>
              ) : !articles || articles.data.length === 0 ? (
                <div style={{ fontSize: 13, color: "#6c7781", padding: "8px 0" }}>
                  Không tìm thấy bài viết nào khớp với từ khóa này.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {articles.data.slice(0, 8).map((art) => (
                    <div
                      key={art.id}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "8px 10px",
                        border: "1px solid #e2e6ea",
                        background: "#fbfcfd",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: "1 1 320px" }}>
                        {art.thumbnail_url ? (
                          <img
                            src={art.thumbnail_url}
                            alt={art.title}
                            style={{ width: 56, height: 38, objectFit: "cover", border: "1px solid #e2e6ea", flexShrink: 0 }}
                          />
                        ) : (
                          <div
                            style={{
                              width: 56,
                              height: 38,
                              background: "#eef2f5",
                              border: "1px solid #e2e6ea",
                              flexShrink: 0,
                              fontSize: 10,
                              display: "grid",
                              placeItems: "center",
                              color: "#898989",
                            }}
                          >
                            No img
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 13.5, color: "#2f3e42" }}>{art.title}</div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", marginTop: 4, fontSize: 12 }}>
                            <StatusBadge status={art.status} />
                            {art.category && <span className="cms-badge cms-badge-gray">{art.category.name}</span>}
                            {art.status === "published" && art.is_featured && (
                              <span className="cms-badge cms-badge-green">
                                {art.featured_order >= 1 && art.featured_order <= 7
                                  ? `Hero Ô #${art.featured_order}`
                                  : "Hero (Tự sắp)"}
                              </span>
                            )}
                            {art.status === "published" && art.is_hot && (
                              <span className="cms-badge cms-badge-amber">Tin Hot</span>
                            )}
                            <span style={{ color: "#6c7781" }}>{art.view_count} lượt xem</span>
                          </div>
                        </div>
                      </div>

                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        {art.status === "published" && art.category?.slug && (
                          <button
                            type="button"
                            onClick={() =>
                              updateQuery({
                                zone: `cat:${art.category!.slug}`,
                                tier: null,
                                cpage: null,
                              })
                            }
                            className="cms-btn cms-btn-secondary cms-btn-sm"
                          >
                            Đi tới chuyên mục
                          </button>
                        )}
                        <Link to={`/articles/${art.id}`} className="cms-btn cms-btn-secondary cms-btn-sm">
                          <Edit3 size={13} />
                          <span>Sửa</span>
                        </Link>
                        {art.status === "published" && (
                          <a
                            href={`${portalUrl}/${art.slug}`}
                            target="_blank"
                            rel="noreferrer"
                            className="cms-btn cms-btn-secondary cms-btn-sm"
                          >
                            <ExternalLink size={13} />
                            <span>Xem Web</span>
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          {loadingPlacement && !placement ? (
            <div className="cms-skeleton-panel">
              <div className="cms-skeleton-bar" style={{ width: "35%" }} />
              <div className="cms-skeleton-bar" style={{ width: "100%", height: 200 }} />
            </div>
          ) : !placement ? (
            <div className="cms-alert-err">Không có dữ liệu phân khu hiển thị.</div>
          ) : (
          <PlacementWorkspace
            placement={placement}
            portalUrl={portalUrl}
            siteLogoUrl={siteLogoUrl}
            activePage={activeZone}
            onActivePageChange={(nextZone) =>
              updateQuery({
                zone: nextZone === "home" ? null : nextZone,
                tier: null,
                cpage: null,
              })
            }
            homeZoneFilter={homeZoneFilter}
            onHomeZoneFilterChange={(nextTier) =>
              updateQuery({ tier: nextTier === "all" ? null : nextTier })
            }
            activeCatPage={activeCatPage}
            onActiveCatPageChange={(nextCatPage) =>
              updateQuery({ cpage: nextCatPage === 1 ? null : String(nextCatPage) })
            }
            canPublish={canPublish}
            canAdd={canAdd}
            canEdit={canEdit}
            canManageBanners={canManageBanners}
            canManageNewsletter={canManageNewsletter}
            canConfigureFooter={canConfigureFooter}
            busyAction={busyAction}
            onOpenHeroPicker={(slotItem) => {
              setPickerSearch("");
              setPickerSlot(slotItem);
            }}
            onAssignHeroSlot={(artId, slot) => void handleAssignHeroSlot(artId, slot)}
            onSwapHeroSlot={(from, to) => void handleSwapHeroSlot(from, to)}
            onResetHeroAutoSort={() => void handleResetHeroAutoSort()}
            onOpenCategoryPicker={openCategoryPicker}
            onSwapCategorySlot={(catId, from, to) => void handleSwapCategorySlot(catId, from, to)}
            onResetAutoSort={(catId) => void handleResetAutoSort(catId)}
            onOpenHotPicker={() => {
              setHotPickerSlot(null);
              setHotPickerSearch("");
              setHotPickerOpen(true);
            }}
            onOpenHotSlotPicker={(slot, currentArticleId) => {
              setHotPickerOpen(false);
              setHotPickerSearch("");
              setHotPickerSlot({ slot, currentArticleId: currentArticleId ?? null });
            }}
            onSwapHotSlot={(from, to) => void handleSwapHotSlot(from, to)}
            onResetHotAutoSort={() => void handleResetHotAutoSort()}
            onToggleHot={(art) => void handleToggleHot(art)}
            onOpenThumbModal={openThumbModal}
            onOpenLogoConfig={() => setLogoModalOpen(true)}
            onOpenFooterConfig={() => setFooterModalOpen(true)}
          />
          )}
          </>
      ) : (
        /* TAB: UNIFIED ALL ARTICLES (PUBLISHED + PENDING DRAFT + HIDDEN) */
        <>
          <div className="cms-card" style={{ marginBottom: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
              <select
                value={statusFilter}
                onChange={(e) =>
                  updateQuery({ status: e.target.value || null, page: null })
                }
                aria-label="Lọc theo trạng thái bài viết"
                className="cms-select"
              >
                <option value="">Tất cả trạng thái ({statusCounts.all})</option>
                <option value="published">Đã xuất bản ({statusCounts.published})</option>
                <option value="draft">Bài viết chờ duyệt ({statusCounts.draft})</option>
                {canPublish && <option value="hidden">Bài viết đã ẩn ({statusCounts.hidden})</option>}
              </select>

              <select
                value={categoryId}
                onChange={(e) =>
                  updateQuery({ category_id: e.target.value || null, page: null })
                }
                aria-label="Lọc theo chuyên mục"
                className="cms-select"
              >
                <option value="">Tất cả chuyên mục</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.parent ? `— ${c.name}` : c.name}
                  </option>
                ))}
              </select>

              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={onlyFeatured}
                    onChange={(e) =>
                      updateQuery({ featured: e.target.checked ? "1" : null, page: null })
                    }
                  />
                  <span>Hero (Nổi bật)</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={onlyHot}
                    onChange={(e) =>
                      updateQuery({ hot: e.target.checked ? "1" : null, page: null })
                    }
                  />
                  <span>Tin hot</span>
                </label>
              </div>
            </div>
          </div>

          <div className="cms-card">
            {loadingList && !articles ? (
              <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
                <div className="cms-skeleton-bar" style={{ width: "40%" }} />
                <div className="cms-skeleton-bar" style={{ width: "100%", height: 180 }} />
              </div>
            ) : !articles || articles.data.length === 0 ? (
              <div style={{ color: "#6c7781" }}>Không tìm thấy bài viết nào khớp bộ lọc.</div>
            ) : (
              <>
                <div className={loadingList ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
                  <table className="cms-table">
                    <thead>
                      <tr>
                        <th style={{ width: 78 }}>Ảnh</th>
                        <th>Tiêu đề &amp; Tác giả</th>
                        <th>Chuyên mục</th>
                        <th>Trạng thái</th>
                        <th style={{ minWidth: 250 }}>Vị trí hiển thị trên Web</th>
                        <th>Xem / BL</th>
                        <th>Thời gian</th>
                        <th style={{ textAlign: "right" }}>Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {articles.data.map((art) => {
                        const isOwnDraft = user?.id === art.author_id && art.status === "draft";
                        const canModify = canPublish || isOwnDraft;
                        const allowEdit = canEdit && canModify;
                        const allowDelete = canDelete && canModify;

                        const activeHero = placementIndex.heroMap.get(art.id);
                        const hotOrder = placementIndex.hotMap.get(art.id);
                        const mostViewedOrder = placementIndex.mostViewedMap.get(art.id);
                        const latestOrder = placementIndex.latestMap.get(art.id);
                        const secPlaces = placementIndex.sectionMap.get(art.id) ?? [];

                        const isHighlighted = highlightId > 0 && art.id === highlightId;

                        return (
                          <tr
                            key={art.id}
                            style={
                              isHighlighted
                                ? { background: "#eefbf6", boxShadow: "inset 3px 0 0 #127a58" }
                                : art.status === "draft"
                                  ? { background: "#fffdf4" }
                                  : art.status === "hidden"
                                    ? { background: "#f8f9fb" }
                                    : undefined
                            }
                          >
                            <td>{renderTableThumbCell(art, allowEdit)}</td>
                            <td>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                                <Link to={`/articles/${art.id}`} style={{ fontWeight: 700, color: "#2f3e42" }}>
                                  {art.title}
                                </Link>
                                {isHighlighted && <span className="cms-badge cms-badge-green">Mới đăng</span>}
                              </div>
                              <div style={{ fontSize: 12, color: "#6c7781" }}>{art.author?.full_name || "—"}</div>
                            </td>
                            <td>{art.category?.name || "—"}</td>
                            <td>
                              <StatusBadge status={art.status === "draft" ? "pending" : art.status} />
                            </td>
                            <td>
                              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                {art.status === "published" ? (
                                  <>
                                    <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                                      {activeHero ? (
                                        <span className={`cms-badge ${activeHero.side === "left" ? "cms-badge-green" : "cms-badge-amber"}`}>
                                          {activeHero.label}
                                        </span>
                                      ) : art.is_featured ? (
                                        <span className="cms-badge cms-badge-gray">
                                          {(art.featured_order ?? 9999) >= 9999 ? "Nổi bật (Tự động)" : `Chờ Hero (#${art.featured_order})`}
                                        </span>
                                      ) : null}

                                      {hotOrder ? (
                                        <span className="cms-badge cms-badge-red">Tin hot #{hotOrder}</span>
                                      ) : art.is_hot ? (
                                        <span className="cms-badge cms-badge-gray">Tin hot (ngoài Top 8)</span>
                                      ) : null}

                                      {mostViewedOrder && (
                                        <span className="cms-badge cms-badge-green">Đọc nhiều #{mostViewedOrder}</span>
                                      )}

                                      {latestOrder && (
                                        <span className="cms-badge cms-badge-amber">Mới nhất #{latestOrder}</span>
                                      )}

                                      {secPlaces.map((sp, i) => (
                                        <span key={i} className="cms-badge cms-badge-gray">
                                          {sp.sectionName}: {sp.positionLabel}
                                        </span>
                                      ))}

                                      {!activeHero &&
                                        !art.is_featured &&
                                        !art.is_hot &&
                                        !mostViewedOrder &&
                                        !latestOrder &&
                                        secPlaces.length === 0 && (
                                          <span style={{ fontSize: 12, color: "#898989" }}>Trang chuyên mục</span>
                                        )}
                                    </div>

                                    {canPublish && (
                                      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                                        <select
                                          value={
                                            !art.is_featured
                                              ? 0
                                              : (art.featured_order ?? 9999) >= 1 && (art.featured_order ?? 9999) <= 7
                                                ? art.featured_order
                                                : 9999
                                          }
                                          disabled={busyAction}
                                          onChange={(e) => void handleAssignHeroSlot(art.id, Number(e.target.value))}
                                          className="cms-select"
                                          style={{ minHeight: 28, padding: "2px 6px", fontSize: 12 }}
                                          aria-label={`Chọn vị trí Hero cho ${art.title}`}
                                        >
                                          {HERO_SLOT_OPTIONS.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                              {opt.label}
                                            </option>
                                          ))}
                                        </select>
                                        <button
                                          type="button"
                                          onClick={() => void handleToggleHot(art)}
                                          className={`cms-btn cms-btn-sm ${art.is_hot ? "cms-btn-primary" : "cms-btn-secondary"}`}
                                          title="Bật/tắt Tin hot (Sidebar phải)"
                                        >
                                          Hot
                                        </button>
                                      </div>
                                    )}
                                  </>
                                ) : (
                                  <span style={{ fontSize: 12, color: "#898989" }}>
                                    {art.status === "draft" ? "Đang chờ duyệt xuất bản" : "Đang ẩn khỏi trang web"}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ whiteSpace: "nowrap" }}>
                              <strong>{art.view_count.toLocaleString("vi-VN")}</strong> / {art.comment_count}
                            </td>
                            <td style={{ whiteSpace: "nowrap", color: "#6c7781" }}>
                              {formatDateTime(art.published_at || art.updated_at)}
                            </td>
                            <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                              <div style={{ display: "inline-flex", gap: 6 }}>
                                {canPublish && art.status === "draft" && (
                                  <button
                                    type="button"
                                    onClick={() => void handleQuickPublish(art, "published")}
                                    className="cms-btn cms-btn-primary cms-btn-sm"
                                    title="Duyệt và xuất bản lên Web"
                                  >
                                    <CheckCircle size={14} />
                                    <span>Duyệt</span>
                                  </button>
                                )}
                                {canPublish && art.status === "hidden" && (
                                  <button
                                    type="button"
                                    onClick={() => void handleQuickPublish(art, "published")}
                                    className="cms-btn cms-btn-primary cms-btn-sm"
                                    title="Xuất bản lại lên Web"
                                  >
                                    <CheckCircle size={14} />
                                    <span>Hiện lại</span>
                                  </button>
                                )}
                                {canPublish && art.status === "published" && (
                                  <button
                                    type="button"
                                    onClick={() => void handleQuickPublish(art, "hidden")}
                                    className="cms-btn cms-btn-secondary cms-btn-sm"
                                    title="Ẩn bài viết"
                                    aria-label={`Ẩn bài viết ${art.title}`}
                                  >
                                    <EyeOff size={14} />
                                  </button>
                                )}
                                {art.status === "published" && (
                                  <a
                                    href={`${portalUrl}/${art.slug}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="cms-btn cms-btn-secondary cms-btn-sm"
                                    title="Xem bài viết trên Web"
                                    aria-label={`Xem bài viết ${art.title} trên Web`}
                                  >
                                    <ExternalLink size={14} />
                                  </a>
                                )}
                                <Link
                                  to={`/articles/${art.id}`}
                                  className="cms-btn cms-btn-secondary cms-btn-sm"
                                  title={allowEdit ? "Chỉnh sửa" : "Xem chi tiết"}
                                  aria-label={`${allowEdit ? "Chỉnh sửa" : "Xem chi tiết"} ${art.title}`}
                                >
                                  <Edit3 size={14} />
                                </Link>
                                {allowDelete && (
                                  <button
                                    type="button"
                                    onClick={() => void handleDelete(art)}
                                    className="cms-btn cms-btn-danger cms-btn-sm"
                                    title="Xóa bài viết"
                                    aria-label={`Xóa bài viết ${art.title}`}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <PaginationBar
                  currentPage={articles.current_page}
                  lastPage={articles.last_page}
                  total={articles.total}
                  unitLabel="bài viết"
                  onPageChange={(nextPage) =>
                    updateQuery({ page: nextPage <= 1 ? null : String(nextPage) })
                  }
                />
              </>
            )}
          </div>
        </>
        )}
      </div>

      {/* LOGO CONFIGURATION MODAL */}
      <LogoConfigModal
        open={logoModalOpen}
        initialLogo={siteLogoUrl}
        onClose={() => setLogoModalOpen(false)}
        onSaved={(nextLogo, msg) => {
          setSiteLogoUrl(nextLogo);
          setFeedback({ ok: true, text: msg });
        }}
      />

      {/* FOOTER CONFIGURATION MODAL */}
      <FooterConfigModal
        open={footerModalOpen}
        onClose={() => setFooterModalOpen(false)}
        onSaved={(msg) => setFeedback({ ok: true, text: msg })}
      />

      {/* CATEGORY SLOT PICKER MODAL */}
      {catPicker && (
        <div
          className="cms-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setCatPicker(null);
          }}
        >
          <div className="cms-modal" style={{ maxWidth: 680 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 17, color: "#2f3e42" }}>
                Chọn bài cho {catPicker.categoryName} · {catPicker.slotLabel}
              </h2>
              <button
                type="button"
                onClick={() => setCatPicker(null)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại chọn bài"
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 12 }}>
              <input
                type="text"
                value={catPickerSearch}
                onChange={(e) => setCatPickerSearch(e.target.value)}
                placeholder="Tìm bài viết đã xuất bản theo tiêu đề..."
                className="cms-input"
                style={{ flex: 1, minWidth: 220 }}
              />
              <label style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "#2f3e42", cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={catPickerAllCats}
                  onChange={(e) => setCatPickerAllCats(e.target.checked)}
                />
                <span>Hiện cả bài từ mục khác</span>
              </label>
            </div>

            <div style={{ maxHeight: 380, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
              {filteredCategoryCandidates.length === 0 ? (
                <div style={{ color: "#6c7781", fontSize: 13 }}>
                  Không có bài viết phù hợp. Bạn có thể bật &quot;Hiện cả bài từ mục khác&quot; để chọn bài từ chuyên mục khác.
                </div>
              ) : (
                filteredCategoryCandidates.map((cand) => {
                  const isCurrent = catPicker.currentArticleId === cand.id;
                  const isDifferentCategory = cand.category_id !== catPicker.categoryId;
                  return (
                    <div
                      key={cand.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        padding: "8px 10px",
                        border: `1px solid ${isCurrent ? "#32c997" : "#e2e6ea"}`,
                        background: isCurrent ? "#f2fbf8" : "#fff",
                      }}
                    >
                      <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                        {cand.thumbnail_url ? (
                          <img
                            src={cand.thumbnail_url}
                            alt=""
                            style={{ width: 52, height: 36, objectFit: "cover", border: "1px solid #e2e6ea", flexShrink: 0 }}
                          />
                        ) : (
                          <div style={{ width: 52, height: 36, background: "#eef1f4", display: "grid", placeItems: "center", fontSize: 10, color: "#898989", flexShrink: 0 }}>
                            No img
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: "#2f3e42", fontSize: 13 }}>{cand.title}</div>
                          <div style={{ fontSize: 11.5, color: "#6c7781", display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <span>{cand.category?.name || "—"}</span>
                            <span>· {(cand.view_count ?? 0).toLocaleString("vi-VN")} lượt xem</span>
                            {isDifferentCategory && (
                              <span style={{ color: "#a86400", fontWeight: 600 }}>
                                · Sẽ chuyển sang mục {catPicker.categoryName}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction || isCurrent}
                        onClick={() => void handleAssignCategorySlot(catPicker.categoryId, cand.id, catPicker.slot)}
                        className={`cms-btn cms-btn-sm ${isCurrent ? "cms-btn-secondary" : "cms-btn-primary"}`}
                      >
                        {isCurrent ? "Đang ở ô này" : "Gán vào đây"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* QUICK THUMBNAIL REPLACE MODAL */}
      {thumbTarget && (
        <div
          className="cms-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setThumbTarget(null);
          }}
        >
          <div className="cms-modal" style={{ maxWidth: 480 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 17, color: "#2f3e42", display: "flex", alignItems: "center", gap: 6 }}>
                <ImagePlus size={18} color="#127a58" />
                <span>Đổi ảnh đại diện nhanh</span>
              </h2>
              <button
                type="button"
                onClick={() => setThumbTarget(null)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại đổi ảnh"
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ fontSize: 13, fontWeight: 700, color: "#2f3e42", marginBottom: 10 }}>
              {thumbTarget.title}
            </div>

            {thumbError && (
              <div className="cms-alert-err" style={{ marginBottom: 10 }}>
                {thumbError}
              </div>
            )}

            <div
              style={{
                marginBottom: 12,
                border: "1px solid #e2e6ea",
                background: "#f8fafb",
                height: 190,
                overflow: "hidden",
                display: "grid",
                placeItems: "center",
              }}
            >
              {thumbUrlInput.trim() ? (
                <img
                  src={thumbUrlInput.trim()}
                  alt=""
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
              ) : (
                <span style={{ color: "#898989", fontSize: 13 }}>Chưa có ảnh đại diện</span>
              )}
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label className="cms-btn cms-btn-primary" style={{ width: "100%" }}>
                <Upload size={15} />
                <span>{uploadingThumb ? "Đang tải ảnh lên..." : "Tải ảnh mới từ máy tính"}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={uploadingThumb}
                  onChange={(e) => void handleQuickThumbUpload(e)}
                  style={{ display: "none" }}
                />
              </label>

              <div>
                <label htmlFor="quick-thumb-url" className="cms-label">
                  Hoặc dán đường dẫn ảnh
                </label>
                <input
                  id="quick-thumb-url"
                  type="text"
                  disabled={uploadingThumb}
                  value={thumbUrlInput}
                  onChange={(e) => setThumbUrlInput(e.target.value)}
                  placeholder="/storage/uploads/... hoặc https://..."
                  className="cms-input"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  disabled={uploadingThumb || !thumbTarget.thumbnail_url}
                  onClick={() => void handleQuickThumbUrlSave(null)}
                  className="cms-btn cms-btn-danger cms-btn-sm"
                >
                  Gỡ ảnh
                </button>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" onClick={() => setThumbTarget(null)} className="cms-btn cms-btn-secondary">
                    Đóng
                  </button>
                  <button
                    type="button"
                    disabled={uploadingThumb}
                    onClick={() => void handleQuickThumbUrlSave(thumbUrlInput.trim() || null)}
                    className="cms-btn cms-btn-primary"
                  >
                    {uploadingThumb ? "Đang lưu..." : "Lưu ảnh"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* HOT NEWS PICKER MODAL */}
      {(hotPickerOpen || hotPickerSlot) && (
        <div
          className="cms-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setHotPickerOpen(false);
              setHotPickerSlot(null);
            }
          }}
        >
          <div className="cms-modal" style={{ maxWidth: 680 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 17, color: "#2f3e42", display: "flex", alignItems: "center", gap: 6 }}>
                <Flame size={18} color="#b82525" />
                <span>
                  {hotPickerSlot
                    ? `Thay bài viết cho Tin hot #${hotPickerSlot.slot}`
                    : "Chọn bài viết ghim vào khối Tin hot (Cột phải)"}
                </span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setHotPickerOpen(false);
                  setHotPickerSlot(null);
                }}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại Tin hot"
              >
                <X size={15} />
              </button>
            </div>

            <input
              type="text"
              value={hotPickerSearch}
              onChange={(e) => setHotPickerSearch(e.target.value)}
              placeholder="Tìm bài viết đã xuất bản theo tiêu đề hoặc chuyên mục..."
              className="cms-input"
              style={{ marginBottom: 12 }}
            />

            <div style={{ maxHeight: 380, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
              {filteredHotCandidates.length === 0 ? (
                <div style={{ color: "#6c7781", fontSize: 13 }}>Không tìm thấy bài viết đã xuất bản phù hợp.</div>
              ) : (
                filteredHotCandidates.map((cand) => {
                  const hotOrder = placementIndex.hotMap.get(cand.id);
                  const isHotNow = Boolean(cand.is_hot || hotOrder);
                  const isCurrentHotSlot = Boolean(hotPickerSlot && hotPickerSlot.currentArticleId === cand.id);
                  return (
                    <div
                      key={cand.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        padding: "8px 10px",
                        border: `1px solid ${isCurrentHotSlot || isHotNow ? "#32c997" : "#e2e6ea"}`,
                        background: isCurrentHotSlot || isHotNow ? "#f2fbf8" : "#fff",
                      }}
                    >
                      <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                        {cand.thumbnail_url ? (
                          <img
                            src={cand.thumbnail_url}
                            alt=""
                            style={{ width: 52, height: 36, objectFit: "cover", border: "1px solid #e2e6ea", flexShrink: 0 }}
                          />
                        ) : (
                          <div style={{ width: 52, height: 36, background: "#eef1f4", display: "grid", placeItems: "center", fontSize: 10, color: "#898989", flexShrink: 0 }}>
                            No img
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: "#2f3e42", fontSize: 13 }}>{cand.title}</div>
                          <div style={{ fontSize: 11.5, color: "#6c7781", display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <span>{cand.category?.name || "—"}</span>
                            <span>· {(cand.view_count ?? 0).toLocaleString("vi-VN")} lượt xem</span>
                            {hotOrder && (
                              <span style={{ color: "#c22b2b", fontWeight: 600 }}>· Đang ở Tin hot #{hotOrder}</span>
                            )}
                          </div>
                        </div>
                      </div>
                      {hotPickerSlot ? (
                        <button
                          type="button"
                          disabled={busyAction || isCurrentHotSlot}
                          onClick={() => void handleAssignHotSlot(cand.id, hotPickerSlot.slot)}
                          className={`cms-btn cms-btn-sm ${isCurrentHotSlot ? "cms-btn-secondary" : "cms-btn-primary"}`}
                        >
                          {isCurrentHotSlot ? "Đang ở ô này" : `Gán vào #${hotPickerSlot.slot}`}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={() => void handleToggleHot(cand)}
                          className={`cms-btn cms-btn-sm ${isHotNow ? "cms-btn-danger" : "cms-btn-primary"}`}
                        >
                          {isHotNow ? "Bỏ Hot" : "Ghim Tin hot"}
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* HERO SLOT PICKER MODAL */}
      {pickerSlot && (
        <div
          className="cms-modal-backdrop"
          role="dialog"
          aria-modal="true"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setPickerSlot(null);
          }}
        >
          <div className="cms-modal" style={{ maxWidth: 680 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h2 style={{ margin: 0, fontSize: 17, color: "#2f3e42" }}>
                Chọn bài viết cho vị trí: {pickerSlot.label}
              </h2>
              <button
                type="button"
                onClick={() => setPickerSlot(null)}
                className="cms-btn cms-btn-secondary cms-btn-sm"
                aria-label="Đóng hộp thoại chọn vị trí Hero"
              >
                <X size={15} />
              </button>
            </div>

            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Tìm bài viết đã xuất bản theo tiêu đề hoặc chuyên mục..."
              className="cms-input"
              style={{ marginBottom: 12 }}
            />

            <div style={{ maxHeight: 380, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
              {filteredCandidates.length === 0 ? (
                <div style={{ color: "#6c7781", fontSize: 13 }}>Không tìm thấy bài viết đã xuất bản phù hợp.</div>
              ) : (
                filteredCandidates.map((cand) => {
                  const isCurrent = pickerSlot.article?.id === cand.id;
                  const existingHero = placementIndex.heroMap.get(cand.id);
                  return (
                    <div
                      key={cand.id}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 10,
                        padding: "8px 10px",
                        border: `1px solid ${isCurrent ? "#32c997" : "#e2e6ea"}`,
                        background: isCurrent ? "#f2fbf8" : "#fff",
                      }}
                    >
                      <div style={{ display: "flex", gap: 10, alignItems: "center", minWidth: 0 }}>
                        {cand.thumbnail_url ? (
                          <img
                            src={cand.thumbnail_url}
                            alt=""
                            style={{ width: 52, height: 36, objectFit: "cover", border: "1px solid #e2e6ea", flexShrink: 0 }}
                          />
                        ) : (
                          <div style={{ width: 52, height: 36, background: "#eef1f4", display: "grid", placeItems: "center", fontSize: 10, color: "#898989", flexShrink: 0 }}>
                            No img
                          </div>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: "#2f3e42", fontSize: 13 }}>{cand.title}</div>
                          <div style={{ fontSize: 11.5, color: "#6c7781", display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <span>{cand.category?.name || "—"}</span>
                            <span>· {(cand.view_count ?? 0).toLocaleString("vi-VN")} lượt xem</span>
                            {existingHero && (
                              <span style={{ color: "#198761", fontWeight: 600 }}>
                                · Đang ở {existingHero.label}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction || isCurrent}
                        onClick={() => void handleAssignHeroSlot(cand.id, pickerSlot.slot)}
                        className={`cms-btn cms-btn-sm ${isCurrent ? "cms-btn-secondary" : "cms-btn-primary"}`}
                      >
                        {isCurrent ? "Đang chọn" : existingHero ? "Đổi vào đây" : "Gán vào ô này"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
