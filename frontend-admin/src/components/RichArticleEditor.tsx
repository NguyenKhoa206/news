import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Eraser,
  Eye,
  Highlighter,
  ImagePlus,
  Indent,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Outdent,
  Palette,
  Quote,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Strikethrough,
  Subscript,
  Superscript,
  Table as TableIcon,
  Trash2,
  Underline,
  Undo2,
  Unlink,
  Upload,
  Video,
  X,
} from "lucide-react";
import { uploadMediaFile } from "../lib/api";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";
import { ImageEditorModal } from "./ImageEditorModal";

interface RichArticleEditorProps {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  articleTitle?: string;
}

type EditorMode = "visual" | "html" | "preview";
type ActiveModal = "link" | "image" | "video" | "table" | null;
type ImageAlign = "center" | "left" | "right";

interface SelectedImageMeta {
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  renderedWidth: number;
  size: string;
  align: ImageAlign;
}

const IMAGE_SIZE_PRESETS = ["auto", "25%", "50%", "75%", "100%"] as const;

function normalizeImageSize(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed || trimmed === "auto") return "auto";
  if (/^\d+(\.\d+)?$/.test(trimmed)) {
    const num = Math.round(Number(trimmed));
    return num >= 20 ? `${num}px` : null;
  }
  const pxMatch = trimmed.match(/^(\d+(?:\.\d+)?)px$/);
  if (pxMatch) {
    const num = Math.round(Number(pxMatch[1]));
    return num >= 20 ? `${num}px` : null;
  }
  const pctMatch = trimmed.match(/^(\d+(?:\.\d+)?)%$/);
  if (pctMatch) {
    const num = Math.round(Number(pctMatch[1]));
    return num > 0 ? `${Math.min(100, Math.max(5, num))}%` : null;
  }
  return null;
}

function readImageAlign(imgEl: HTMLImageElement): ImageAlign {
  const target: HTMLElement = imgEl.closest("figure") ?? imgEl;
  if (target.style.float === "left") return "left";
  if (target.style.float === "right") return "right";
  return "center";
}

function readImageSize(imgEl: HTMLImageElement): string {
  const figure = imgEl.closest("figure");
  if (figure && (figure.style.float === "left" || figure.style.float === "right")) {
    if (figure.style.width && figure.style.width !== "auto") {
      return figure.style.width;
    }
  }
  if (imgEl.dataset.customSize === "1" && imgEl.style.width && imgEl.style.width !== "auto") {
    return imgEl.style.width;
  }
  if (imgEl.style.width && imgEl.style.width !== "auto" && imgEl.style.width !== "100%") {
    return imgEl.style.width;
  }
  if (imgEl.style.maxWidth && imgEl.style.maxWidth !== "100%" && imgEl.style.maxWidth !== "none") {
    return imgEl.style.maxWidth;
  }
  return "auto";
}

function applyImageDisplay(
  imgEl: HTMLImageElement,
  sizeValue: string,
  alignValue: ImageAlign
) {
  const figure = imgEl.closest("figure");
  imgEl.style.maxWidth = "100%";
  imgEl.style.height = "auto";

  if (figure) {
    figure.style.maxWidth = "100%";
    figure.style.textAlign = "center";

    if (alignValue === "left" || alignValue === "right") {
      figure.style.float = alignValue;
      figure.style.margin =
        alignValue === "left" ? "6px 18px 12px 0" : "6px 0 12px 18px";
      if (sizeValue === "auto") {
        figure.style.width = "";
        imgEl.removeAttribute("data-custom-size");
        imgEl.style.width = "auto";
      } else {
        figure.style.width = sizeValue;
        imgEl.setAttribute("data-custom-size", "1");
        imgEl.style.width = "100%";
      }
      return;
    }

    figure.style.float = "";
    figure.style.width = "";
    figure.style.margin = "16px auto";
    if (sizeValue === "auto") {
      imgEl.removeAttribute("data-custom-size");
      imgEl.style.width = "auto";
    } else {
      imgEl.setAttribute("data-custom-size", "1");
      imgEl.style.width = sizeValue;
    }
    return;
  }

  if (alignValue === "left") {
    imgEl.style.float = "left";
    imgEl.style.margin = "6px 18px 12px 0";
  } else if (alignValue === "right") {
    imgEl.style.float = "right";
    imgEl.style.margin = "6px 0 12px 18px";
  } else {
    imgEl.style.float = "";
    imgEl.style.margin = "10px auto";
    imgEl.style.display = "block";
  }

  if (sizeValue === "auto") {
    imgEl.removeAttribute("data-custom-size");
    imgEl.style.width = "auto";
  } else {
    imgEl.setAttribute("data-custom-size", "1");
    imgEl.style.width = sizeValue;
  }
}

const TEXT_COLORS = [
  { label: "Mặc định", value: "#0c0c0c" },
  { label: "Xám đậm", value: "#4b5563" },
  { label: "Xanh ngọc", value: "#198761" },
  { label: "Đỏ nhấn", value: "#d94343" },
  { label: "Xanh dương", value: "#1d4ed8" },
  { label: "Cam đất", value: "#b45309" },
];

const HIGHLIGHT_COLORS = [
  { label: "Không nền", value: "transparent" },
  { label: "Vàng nhạt", value: "#fef08a" },
  { label: "Xanh ngọc nhạt", value: "#d1fae5" },
  { label: "Xanh dương nhạt", value: "#dbeafe" },
  { label: "Hồng nhạt", value: "#fee2e2" },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function extractYoutubeEmbedUrl(raw: string): string | null {
  const match = raw
    .trim()
    .match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? `https://www.youtube.com/embed/${match[1]}` : null;
}

function computeStats(html: string) {
  const plain = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = plain ? plain.split(" ").filter(Boolean).length : 0;
  const chars = plain.length;
  const images = (html.match(/<\s*img\b/gi) || []).length;
  const readingMinutes = Math.max(1, Math.ceil(words / 220));
  return { words, chars, images, readingMinutes };
}

export function RichArticleEditor({
  value,
  onChange,
  disabled = false,
  articleTitle = "",
}: RichArticleEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const savedRangeRef = useRef<Range | null>(null);
  const lastEmittedRef = useRef<string>(value);
  const selectedImgRef = useRef<HTMLImageElement | null>(null);
  const editingImgRef = useRef<HTMLImageElement | null>(null);

  const [mode, setMode] = useState<EditorMode>("visual");
  const [fullscreen, setFullscreen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [openMenu, setOpenMenu] = useState<"color" | "highlight" | null>(null);
  const [activeFormats, setActiveFormats] = useState<Record<string, boolean>>({});
  const [currentBlock, setCurrentBlock] = useState("p");

  // Modal states
  const [linkUrl, setLinkUrl] = useState("https://");
  const [linkText, setLinkText] = useState("");
  const [linkNewTab, setLinkNewTab] = useState(true);

  const [articleImgEditor, setArticleImgEditor] = useState<{
    open: boolean;
    target: "modal" | "selected";
    url: string;
  }>({ open: false, target: "modal", url: "" });

  useEscapeDismiss((activeModal !== null || openMenu !== null) && !articleImgEditor.open, () => {
    if (activeModal) setActiveModal(null);
    if (openMenu) setOpenMenu(null);
  });

  const [imgUrl, setImgUrl] = useState("");
  const [imgCaption, setImgCaption] = useState("");
  const [imgWidth, setImgWidth] = useState<string>("auto");
  const [imgCustomWidth, setImgCustomWidth] = useState("480px");
  const [imgAlign, setImgAlign] = useState<ImageAlign>("center");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [imgError, setImgError] = useState("");
  const [imgModalDims, setImgModalDims] = useState<{ w: number; h: number } | null>(null);
  const [editingExistingImg, setEditingExistingImg] = useState(false);
  const [selectedImgState, setSelectedImgState] = useState<SelectedImageMeta | null>(null);
  const [customImgSizeInput, setCustomImgSizeInput] = useState("");
  const [selectedImgError, setSelectedImgError] = useState("");

  const [videoInput, setVideoInput] = useState("");
  const [videoError, setVideoError] = useState("");

  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [tableHeader, setTableHeader] = useState(true);

  const stats = useMemo(() => computeStats(value), [value]);

  // Synchronize external value -> contentEditable only when changed outside input
  useEffect(() => {
    if (mode !== "visual") return;
    const el = editorRef.current;
    if (!el) return;
    if (value !== lastEmittedRef.current || el.innerHTML !== value) {
      if (document.activeElement !== el || value !== lastEmittedRef.current) {
        el.innerHTML = value || "<p><br></p>";
        lastEmittedRef.current = value;
      }
    }
  }, [value, mode]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !activeModal) {
        setFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [fullscreen, activeModal]);

  const refreshToolbarState = useCallback(() => {
    const el = editorRef.current;
    if (!el || mode !== "visual") return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    if (!el.contains(sel.anchorNode)) return;

    savedRangeRef.current = sel.getRangeAt(0).cloneRange();

    try {
      const next: Record<string, boolean> = {
        bold: document.queryCommandState("bold"),
        italic: document.queryCommandState("italic"),
        underline: document.queryCommandState("underline"),
        strikeThrough: document.queryCommandState("strikeThrough"),
        superscript: document.queryCommandState("superscript"),
        subscript: document.queryCommandState("subscript"),
        insertUnorderedList: document.queryCommandState("insertUnorderedList"),
        insertOrderedList: document.queryCommandState("insertOrderedList"),
        justifyLeft: document.queryCommandState("justifyLeft"),
        justifyCenter: document.queryCommandState("justifyCenter"),
        justifyRight: document.queryCommandState("justifyRight"),
        justifyFull: document.queryCommandState("justifyFull"),
      };
      setActiveFormats(next);

      const block = String(document.queryCommandValue("formatBlock") || "p")
        .replace(/[<>]/g, "")
        .toLowerCase();
      if (["p", "h2", "h3", "h4", "blockquote", "pre"].includes(block)) {
        setCurrentBlock(block);
      } else {
        setCurrentBlock("p");
      }
    } catch {
      // Ignore queryCommandState errors on detached nodes
    }
  }, [mode]);

  useEffect(() => {
    const onSelChange = () => refreshToolbarState();
    document.addEventListener("selectionchange", onSelChange);
    return () => document.removeEventListener("selectionchange", onSelChange);
  }, [refreshToolbarState]);

  const emitVisualChange = () => {
    const el = editorRef.current;
    if (!el) return;
    const html = el.innerHTML;
    lastEmittedRef.current = html;
    onChange(html);
  };

  const syncSelectedImageState = (imgEl: HTMLImageElement | null) => {
    selectedImgRef.current = imgEl;
    setSelectedImgError("");
    if (!imgEl) {
      setSelectedImgState(null);
      setCustomImgSizeInput("");
      return;
    }
    const currentSize = readImageSize(imgEl);
    setSelectedImgState({
      src: imgEl.getAttribute("src") || "",
      naturalWidth: imgEl.naturalWidth || 0,
      naturalHeight: imgEl.naturalHeight || 0,
      renderedWidth: imgEl.clientWidth || 0,
      size: currentSize,
      align: readImageAlign(imgEl),
    });
    setCustomImgSizeInput(currentSize === "auto" ? "" : currentSize);
  };

  const handleUpdateSelectedImage = (nextSize: string, nextAlign: ImageAlign) => {
    const imgEl = selectedImgRef.current;
    if (!imgEl || !editorRef.current?.contains(imgEl)) {
      syncSelectedImageState(null);
      return;
    }
    const normalized = normalizeImageSize(nextSize);
    if (!normalized) {
      setSelectedImgError("Nhập kích thước hợp lệ, ví dụ: 450px hoặc 60%.");
      return;
    }
    applyImageDisplay(imgEl, normalized, nextAlign);
    emitVisualChange();
    requestAnimationFrame(() => {
      if (selectedImgRef.current === imgEl) {
        syncSelectedImageState(imgEl);
      }
    });
  };

  const handleStepSelectedImagePx = (deltaPx: number) => {
    const imgEl = selectedImgRef.current;
    if (!imgEl || !editorRef.current?.contains(imgEl)) return;
    const basePx = imgEl.clientWidth || imgEl.naturalWidth || 320;
    const maxContainerPx = Math.max(240, editorRef.current.clientWidth - 28);
    const nextPx = Math.min(maxContainerPx, Math.max(80, Math.round(basePx + deltaPx)));
    handleUpdateSelectedImage(`${nextPx}px`, selectedImgState?.align ?? readImageAlign(imgEl));
  };

  const handleDeleteSelectedImage = () => {
    const imgEl = selectedImgRef.current;
    if (!imgEl || !editorRef.current?.contains(imgEl)) {
      syncSelectedImageState(null);
      return;
    }
    const figure = imgEl.closest("figure");
    if (figure) {
      figure.remove();
    } else {
      imgEl.remove();
    }
    emitVisualChange();
    syncSelectedImageState(null);
  };

  const openEditImageModal = (imgEl: HTMLImageElement) => {
    if (disabled) return;
    editingImgRef.current = imgEl;
    setEditingExistingImg(true);
    setImgUrl(imgEl.getAttribute("src") || "");
    const figcaption = imgEl.closest("figure")?.querySelector("figcaption");
    setImgCaption(figcaption?.textContent?.trim() || "");
    const currentSize = readImageSize(imgEl);
    if ((IMAGE_SIZE_PRESETS as readonly string[]).includes(currentSize)) {
      setImgWidth(currentSize);
      setImgCustomWidth("480px");
    } else {
      setImgWidth("custom");
      setImgCustomWidth(currentSize);
    }
    setImgAlign(readImageAlign(imgEl));
    setImgError("");
    setImgModalDims(
      imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0
        ? { w: imgEl.naturalWidth, h: imgEl.naturalHeight }
        : null
    );
    setActiveModal("image");
  };

  const restoreSelection = () => {
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    if (savedRangeRef.current && el.contains(savedRangeRef.current.startContainer)) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
  };

  const execCommand = (command: string, commandValue?: string) => {
    if (disabled || mode !== "visual") return;
    restoreSelection();
    document.execCommand(command, false, commandValue);
    emitVisualChange();
    refreshToolbarState();
  };

  const insertHtmlAtCursor = (htmlSnippet: string) => {
    if (disabled) return;
    if (mode === "html") {
      onChange(`${value}\n${htmlSnippet}`);
      return;
    }
    restoreSelection();
    const inserted = document.execCommand("insertHTML", false, htmlSnippet);
    if (!inserted && editorRef.current) {
      editorRef.current.insertAdjacentHTML("beforeend", htmlSnippet);
    }
    emitVisualChange();
    refreshToolbarState();
  };

  const openModalWithSelection = (target: ActiveModal) => {
    if (disabled) return;
    setOpenMenu(null);
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && editorRef.current?.contains(sel.anchorNode)) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
      if (target === "link") {
        setLinkText(sel.toString());
      }
    } else if (target === "link") {
      setLinkText("");
    }

    if (target === "link") {
      setLinkUrl("https://");
      setLinkNewTab(true);
    } else if (target === "image") {
      editingImgRef.current = null;
      setEditingExistingImg(false);
      setImgUrl("");
      setImgCaption("");
      setImgWidth("auto");
      setImgCustomWidth("480px");
      setImgAlign("center");
      setImgModalDims(null);
      setImgError("");
    } else if (target === "video") {
      setVideoInput("");
      setVideoError("");
    }
    setActiveModal(target);
  };

  const handleInsertLink = () => {
    const url = linkUrl.trim();
    if (!url || url === "https://") return;
    const displayText = linkText.trim() || url;
    const relTarget = linkNewTab ? ' target="_blank" rel="noopener noreferrer"' : "";
    insertHtmlAtCursor(`<a href="${escapeHtml(url)}"${relTarget}>${escapeHtml(displayText)}</a>`);
    setActiveModal(null);
  };

  const handleUploadImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setImgError("");
    try {
      const res = await uploadMediaFile(file);
      setImgUrl(res.url);
      if (res.media?.width && res.media?.height) {
        setImgModalDims({ w: res.media.width, h: res.media.height });
      }
      if (res.media?.width && res.media.width < 400) {
        setImgError(`Ảnh gốc có chiều rộng nhỏ (${res.media.width}×${res.media.height ?? "?"} px). Ảnh sẽ giữ nguyên độ nét gốc không tự kéo giãn.`);
      }
    } catch (err) {
      setImgError(err instanceof Error ? err.message : "Tải ảnh lên thất bại.");
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleInsertImage = () => {
    const cleanUrl = imgUrl.trim();
    if (!cleanUrl) {
      setImgError("Vui lòng tải ảnh từ máy hoặc nhập đường dẫn ảnh.");
      return;
    }
    const resolvedSize =
      imgWidth === "custom" ? normalizeImageSize(imgCustomWidth) : imgWidth;
    if (!resolvedSize) {
      setImgError("Kích thước tùy chỉnh không hợp lệ. Ví dụ: 480px hoặc 60%.");
      return;
    }

    const altText = imgCaption.trim() || articleTitle || "Hình minh họa bài viết";

    if (
      editingImgRef.current &&
      editorRef.current?.contains(editingImgRef.current)
    ) {
      const targetImg = editingImgRef.current;
      targetImg.setAttribute("src", cleanUrl);
      targetImg.setAttribute("alt", altText);
      const figure = targetImg.closest("figure");
      if (figure) {
        let captionEl = figure.querySelector("figcaption");
        if (imgCaption.trim()) {
          if (!captionEl) {
            captionEl = document.createElement("figcaption");
            figure.appendChild(captionEl);
          }
          captionEl.textContent = imgCaption.trim();
        } else if (captionEl) {
          captionEl.remove();
        }
      }
      applyImageDisplay(targetImg, resolvedSize, imgAlign);
      emitVisualChange();
      requestAnimationFrame(() => syncSelectedImageState(targetImg));
      editingImgRef.current = null;
      setEditingExistingImg(false);
      setActiveModal(null);
      return;
    }

    const cleanAlt = escapeHtml(altText);
    const isCustomSize = resolvedSize !== "auto";
    const dataCustomAttr = isCustomSize ? ' data-custom-size="1"' : "";

    let figureStyle = "margin:16px auto;max-width:100%;text-align:center;";
    let imgStyle = isCustomSize
      ? `width:${escapeHtml(resolvedSize)};max-width:100%;height:auto;`
      : "max-width:100%;width:auto;height:auto;";

    if (imgAlign === "left" || imgAlign === "right") {
      const floatMargin =
        imgAlign === "left" ? "6px 18px 12px 0" : "6px 0 12px 18px";
      const figureWidth = isCustomSize ? `width:${escapeHtml(resolvedSize)};` : "";
      figureStyle = `float:${imgAlign};${figureWidth}max-width:100%;margin:${floatMargin};text-align:center;`;
      imgStyle = isCustomSize
        ? "width:100%;max-width:100%;height:auto;"
        : "max-width:100%;width:auto;height:auto;";
    }

    const captionHtml = imgCaption.trim()
      ? `<figcaption>${escapeHtml(imgCaption.trim())}</figcaption>`
      : "";

    const snippet = `<figure style="${figureStyle}"><img src="${escapeHtml(cleanUrl)}" alt="${cleanAlt}"${dataCustomAttr} style="${imgStyle}" />${captionHtml}</figure><p><br></p>`;
    insertHtmlAtCursor(snippet);
    setActiveModal(null);
  };

  const handleInsertVideo = () => {
    const embedUrl = extractYoutubeEmbedUrl(videoInput);
    if (!embedUrl) {
      setVideoError("Vui lòng dán đúng link YouTube (ví dụ: https://www.youtube.com/watch?v=...).");
      return;
    }
    const snippet = `<div style="margin:16px 0;"><iframe src="${escapeHtml(embedUrl)}" title="Video minh họa" width="100%" height="380" allowfullscreen="true"></iframe></div><p><br></p>`;
    insertHtmlAtCursor(snippet);
    setActiveModal(null);
  };

  const handleInsertTable = () => {
    const rows = Math.min(Math.max(tableRows, 1), 20);
    const cols = Math.min(Math.max(tableCols, 1), 10);

    let html = "<table>";
    if (tableHeader) {
      html += "<thead><tr>";
      for (let c = 1; c <= cols; c++) {
        html += `<th>Tiêu đề ${c}</th>`;
      }
      html += "</tr></thead>";
    }
    html += "<tbody>";
    const bodyRows = tableHeader ? Math.max(1, rows - 1) : rows;
    for (let r = 1; r <= bodyRows; r++) {
      html += "<tr>";
      for (let c = 1; c <= cols; c++) {
        html += `<td>Nội dung</td>`;
      }
      html += "</tr>";
    }
    html += "</tbody></table><p><br></p>";
    insertHtmlAtCursor(html);
    setActiveModal(null);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    // Preserve clean HTML or fallback to plain text nicely
    const html = e.clipboardData.getData("text/html");
    if (html) {
      e.preventDefault();
      const cleaned = html
        .replace(/<!--[\s\S]*?-->/g, "")
        .replace(/<\s*(script|style|meta|link|xml|o:p)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, "")
        .replace(/\s+(class|lang|data-[a-z0-9_-]+)="[^"]*"/gi, "")
        .replace(/\s+style="[^"]*"/gi, "");
      document.execCommand("insertHTML", false, cleaned);
      emitVisualChange();
    }
  };

  const handleModeChange = (nextMode: EditorMode) => {
    if (nextMode === mode) return;
    if (mode === "visual" && editorRef.current) {
      const currentHtml = editorRef.current.innerHTML;
      lastEmittedRef.current = currentHtml;
      onChange(currentHtml);
    }
    setOpenMenu(null);
    syncSelectedImageState(null);
    setMode(nextMode);
  };

  return (
    <div className={`cms-rte-wrap ${fullscreen ? "fullscreen" : ""}`}>
      {/* Header mode & fullscreen bar */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 8,
          padding: "7px 10px",
          background: "#eef2f5",
          borderBottom: "1px solid #dce1e6",
        }}
      >
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => handleModeChange("visual")}
            className={`cms-btn cms-btn-sm ${mode === "visual" ? "cms-btn-primary" : "cms-btn-secondary"}`}
          >
            <span>Soạn thảo trực quan</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("html")}
            className={`cms-btn cms-btn-sm ${mode === "html" ? "cms-btn-primary" : "cms-btn-secondary"}`}
          >
            <Code size={13} />
            <span>Mã HTML</span>
          </button>
          <button
            type="button"
            onClick={() => handleModeChange("preview")}
            className={`cms-btn cms-btn-sm ${mode === "preview" ? "cms-btn-primary" : "cms-btn-secondary"}`}
          >
            <Eye size={13} />
            <span>Xem trước bài báo</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setFullscreen((f) => !f)}
          className="cms-btn cms-btn-secondary cms-btn-sm"
          title={fullscreen ? "Thu gọn khung soạn thảo" : "Mở rộng toàn màn hình để viết bài tập trung"}
        >
          {fullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          <span>{fullscreen ? "Thu gọn" : "Toàn màn hình"}</span>
        </button>
      </div>

      {/* Main Word-Processor Toolbar */}
      {mode === "visual" && !disabled && (
        <div className="cms-rte-toolbar" role="toolbar" aria-label="Công cụ soạn thảo bài viết">
          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("undo")}
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("redo")}
            title="Làm lại (Ctrl+Y)"
          >
            <Redo2 size={14} />
          </button>

          <span className="cms-rte-sep" />

          <select
            className="cms-rte-select"
            value={currentBlock}
            onChange={(e) => execCommand("formatBlock", e.target.value)}
            title="Kiểu đoạn văn & Tiêu đề"
          >
            <option value="p">Đoạn văn thường</option>
            <option value="h2">Tiêu đề mục lớn (H2)</option>
            <option value="h3">Tiêu đề phụ (H3)</option>
            <option value="h4">Tiêu đề nhỏ (H4)</option>
            <option value="blockquote">Khối trích dẫn</option>
            <option value="pre">Khối ghi chú / Mã</option>
          </select>

          <span className="cms-rte-sep" />

          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.bold ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("bold")}
            title="In đậm (Ctrl+B)"
          >
            <Bold size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.italic ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("italic")}
            title="In nghiêng (Ctrl+I)"
          >
            <Italic size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.underline ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("underline")}
            title="Gạch chân (Ctrl+U)"
          >
            <Underline size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.strikeThrough ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("strikeThrough")}
            title="Gạch ngang chữ"
          >
            <Strikethrough size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.superscript ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("superscript")}
            title="Chỉ số trên"
          >
            <Superscript size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.subscript ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("subscript")}
            title="Chỉ số dưới"
          >
            <Subscript size={14} />
          </button>

          {/* Text Color */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="cms-rte-btn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenMenu((m) => (m === "color" ? null : "color"))}
              title="Màu chữ"
            >
              <Palette size={14} />
            </button>
            {openMenu === "color" && (
              <div className="cms-rte-popover">
                {TEXT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      execCommand("foreColor", c.value);
                      setOpenMenu(null);
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      background: c.value,
                      border: "1px solid #cfd6dc",
                      cursor: "pointer",
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Highlight Color */}
          <div style={{ position: "relative" }}>
            <button
              type="button"
              className="cms-rte-btn"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => setOpenMenu((m) => (m === "highlight" ? null : "highlight"))}
              title="Tô nền nổi bật chữ"
            >
              <Highlighter size={14} />
            </button>
            {openMenu === "highlight" && (
              <div className="cms-rte-popover">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    title={c.label}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      execCommand("hiliteColor", c.value);
                      setOpenMenu(null);
                    }}
                    style={{
                      width: 22,
                      height: 22,
                      background: c.value === "transparent" ? "#fff" : c.value,
                      border: "1px solid #cfd6dc",
                      cursor: "pointer",
                      fontSize: 10,
                    }}
                  >
                    {c.value === "transparent" ? "×" : ""}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("removeFormat")}
            title="Xóa định dạng vùng đang chọn"
          >
            <Eraser size={14} />
          </button>

          <span className="cms-rte-sep" />

          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.justifyLeft ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("justifyLeft")}
            title="Căn trái"
          >
            <AlignLeft size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.justifyCenter ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("justifyCenter")}
            title="Căn giữa"
          >
            <AlignCenter size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.justifyRight ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("justifyRight")}
            title="Căn phải"
          >
            <AlignRight size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.justifyFull ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("justifyFull")}
            title="Căn đều hai bên"
          >
            <AlignJustify size={14} />
          </button>

          <span className="cms-rte-sep" />

          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.insertUnorderedList ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("insertUnorderedList")}
            title="Danh sách gạch đầu dòng"
          >
            <List size={14} />
          </button>
          <button
            type="button"
            className={`cms-rte-btn ${activeFormats.insertOrderedList ? "active" : ""}`}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("insertOrderedList")}
            title="Danh sách đánh số"
          >
            <ListOrdered size={14} />
          </button>
          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("outdent")}
            title="Giảm thụt lề"
          >
            <Outdent size={14} />
          </button>
          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("indent")}
            title="Tăng thụt lề"
          >
            <Indent size={14} />
          </button>

          <span className="cms-rte-sep" />

          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => openModalWithSelection("link")}
            title="Chèn liên kết"
          >
            <LinkIcon size={14} />
          </button>
          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("unlink")}
            title="Gỡ liên kết"
          >
            <Unlink size={14} />
          </button>

          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => openModalWithSelection("image")}
            title="Chèn hình ảnh & chú thích ảnh"
          >
            <ImagePlus size={14} />
            <span>Ảnh</span>
          </button>

          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => openModalWithSelection("video")}
            title="Nhúng video YouTube"
          >
            <Video size={14} />
            <span>Video</span>
          </button>

          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => openModalWithSelection("table")}
            title="Chèn bảng biểu"
          >
            <TableIcon size={14} />
            <span>Bảng</span>
          </button>

          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("formatBlock", "blockquote")}
            title="Khối trích dẫn lời nói"
          >
            <Quote size={14} />
          </button>

          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() =>
              insertHtmlAtCursor(
                `<div class="newsup-callout"><p><strong>Điểm nhấn bài viết:</strong> Nhập nội dung tóm tắt nổi bật tại đây...</p></div><p><br></p>`
              )
            }
            title="Chèn hộp điểm nhấn báo chí"
          >
            <Sparkles size={14} />
            <span>Hộp nhấn</span>
          </button>

          <button
            type="button"
            className="cms-rte-btn"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execCommand("insertHorizontalRule")}
            title="Chèn đường kẻ phân cách"
          >
            <Minus size={14} />
          </button>
        </div>
      )}

      {/* Selected Image Resize & Alignment Bar */}
      {mode === "visual" && selectedImgState && !disabled && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            padding: "8px 12px",
            background: "#f4fbf8",
            borderBottom: "1px solid #cce9dd",
            fontSize: 12,
          }}
        >
          <span style={{ fontWeight: 700, color: "#198761" }}>
            Cỡ ảnh
            {selectedImgState.naturalWidth > 0
              ? ` (gốc ${selectedImgState.naturalWidth}×${selectedImgState.naturalHeight}px · hiện ${selectedImgState.renderedWidth}px)`
              : ""}
            :
          </span>

          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
            {IMAGE_SIZE_PRESETS.map((preset) => {
              const active = selectedImgState.size === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() =>
                    handleUpdateSelectedImage(preset, selectedImgState.align)
                  }
                  className={`cms-btn cms-btn-sm ${
                    active ? "cms-btn-primary" : "cms-btn-secondary"
                  }`}
                >
                  {preset === "auto" ? "Gốc" : preset}
                </button>
              );
            })}
            <button
              type="button"
              title="Thu nhỏ 50px"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleStepSelectedImagePx(-50)}
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              −50px
            </button>
            <button
              type="button"
              title="Phóng to 50px"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleStepSelectedImagePx(50)}
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              +50px
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <input
              type="text"
              value={customImgSizeInput}
              onChange={(e) => setCustomImgSizeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleUpdateSelectedImage(
                    customImgSizeInput || "auto",
                    selectedImgState.align
                  );
                }
              }}
              placeholder="vd: 450px hoặc 60%"
              className="cms-input"
              style={{ width: 130, height: 28, padding: "2px 8px", fontSize: 12 }}
            />
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() =>
                handleUpdateSelectedImage(
                  customImgSizeInput || "auto",
                  selectedImgState.align
                )
              }
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              Áp dụng
            </button>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
            <span style={{ color: "#4b5563" }}>Căn:</span>
            {(
              [
                ["left", "Trái"],
                ["center", "Giữa"],
                ["right", "Phải"],
              ] as const
            ).map(([alignKey, label]) => (
              <button
                key={alignKey}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() =>
                  handleUpdateSelectedImage(selectedImgState.size, alignKey)
                }
                className={`cms-btn cms-btn-sm ${
                  selectedImgState.align === alignKey
                    ? "cms-btn-primary"
                    : "cms-btn-secondary"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", gap: 4, marginLeft: "auto" }}>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (selectedImgState) {
                  setArticleImgEditor({
                    open: true,
                    target: "selected",
                    url: selectedImgState.src,
                  });
                }
              }}
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              <SlidersHorizontal size={13} />
              <span>Cắt / Xoay ảnh</span>
            </button>
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                if (selectedImgRef.current) {
                  openEditImageModal(selectedImgRef.current);
                }
              }}
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              Sửa chú thích
            </button>
            <button
              type="button"
              title="Xóa ảnh khỏi bài"
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleDeleteSelectedImage}
              className="cms-btn cms-btn-secondary cms-btn-sm"
              style={{ color: "#b91c1c" }}
            >
              <Trash2 size={13} />
            </button>
            <button
              type="button"
              title="Đóng thanh chỉnh ảnh"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => syncSelectedImageState(null)}
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              <X size={13} />
            </button>
          </div>

          {selectedImgState.naturalWidth > 0 &&
            selectedImgState.renderedWidth > selectedImgState.naturalWidth && (
              <span style={{ width: "100%", color: "#b45309" }}>
                Lưu ý: Kích thước đang hiển thị ({selectedImgState.renderedWidth}px) lớn hơn ảnh gốc ({selectedImgState.naturalWidth}px), có thể làm mờ ảnh.
              </span>
            )}
          {selectedImgError && (
            <span style={{ width: "100%", color: "#b91c1c" }}>
              {selectedImgError}
            </span>
          )}
        </div>
      )}

      {/* Editor Canvas */}
      {mode === "visual" && (
        <div
          ref={editorRef}
          className="cms-rte-body"
          contentEditable={!disabled}
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label="Nội dung bài viết"
          data-placeholder="Bắt đầu soạn thảo nội dung bài báo tại đây..."
          onInput={emitVisualChange}
          onBlur={emitVisualChange}
          onPaste={handlePaste}
          onKeyUp={refreshToolbarState}
          onMouseUp={refreshToolbarState}
          onClick={(e) => {
            if (e.target instanceof HTMLImageElement) {
              syncSelectedImageState(e.target);
            } else if (selectedImgState) {
              syncSelectedImageState(null);
            }
          }}
          onDoubleClick={(e) => {
            if (e.target instanceof HTMLImageElement) {
              openEditImageModal(e.target);
            }
          }}
        />
      )}

      {mode === "html" && (
        <textarea
          rows={fullscreen ? 26 : 18}
          disabled={disabled}
          value={value}
          onChange={(e) => {
            lastEmittedRef.current = e.target.value;
            onChange(e.target.value);
          }}
          className="cms-textarea"
          style={{
            border: 0,
            fontFamily: "monospace",
            lineHeight: 1.55,
            minHeight: 440,
            flex: fullscreen ? 1 : undefined,
          }}
        />
      )}

      {mode === "preview" && (
        <div
          className="cms-rte-body"
          style={{ background: "#ffffff" }}
          dangerouslySetInnerHTML={{ __html: value }}
        />
      )}

      {/* Live Word / Reading Time Status Footer */}
      <div className="cms-rte-footer">
        <div>
          <span>
            <strong>{stats.words.toLocaleString("vi-VN")}</strong> từ
          </span>
          {" · "}
          <span>
            <strong>{stats.chars.toLocaleString("vi-VN")}</strong> ký tự
          </span>
          {" · "}
          <span>
            <strong>{stats.images}</strong> hình ảnh
          </span>
          {" · "}
          <span>
            Thời gian đọc: <strong>~{stats.readingMinutes} phút</strong>
          </span>
        </div>
      </div>

      {/* Insert Link Modal */}
      {activeModal === "link" && (
        <div className="cms-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cms-modal" style={{ maxWidth: 460 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 17, color: "#2f3e42" }}>Chèn liên kết</h3>
              <button type="button" onClick={() => setActiveModal(null)} className="cms-btn cms-btn-secondary cms-btn-sm">
                <X size={15} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label className="cms-label">Đường dẫn (URL) *</label>
                <input
                  type="text"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleInsertLink();
                    }
                  }}
                  placeholder="https://..."
                  className="cms-input"
                />
              </div>
              <div>
                <label className="cms-label">Văn bản hiển thị</label>
                <input
                  type="text"
                  value={linkText}
                  onChange={(e) => setLinkText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleInsertLink();
                    }
                  }}
                  placeholder="Để trống nếu dùng chính URL"
                  className="cms-input"
                />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={linkNewTab}
                  onChange={(e) => setLinkNewTab(e.target.checked)}
                />
                <span>Mở liên kết trong tab mới</span>
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" onClick={() => setActiveModal(null)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="button" onClick={handleInsertLink} className="cms-btn cms-btn-primary">
                  Chèn liên kết
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Insert Image + Caption Modal */}
      {activeModal === "image" && (
        <div className="cms-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cms-modal" style={{ maxWidth: 520 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 17, color: "#2f3e42" }}>
                {editingExistingImg ? "Chỉnh sửa hình ảnh & kích cỡ" : "Chèn hình ảnh vào bài báo"}
              </h3>
              <button type="button" onClick={() => setActiveModal(null)} className="cms-btn cms-btn-secondary cms-btn-sm">
                <X size={15} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <button
                  type="button"
                  disabled={uploadingImg}
                  onClick={() => fileInputRef.current?.click()}
                  className="cms-btn cms-btn-secondary"
                >
                  <Upload size={15} />
                  <span>{uploadingImg ? "Đang tải ảnh lên..." : "Tải ảnh từ máy"}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  style={{ display: "none" }}
                  onChange={handleUploadImageFile}
                />
                <span style={{ fontSize: 12, color: "#6c7781" }}>Hoặc dán đường dẫn ảnh bên dưới</span>
              </div>

              <div>
                <label className="cms-label">Đường dẫn ảnh *</label>
                <input
                  type="text"
                  value={imgUrl}
                  onChange={(e) => setImgUrl(e.target.value)}
                  placeholder="/storage/uploads/... hoặc https://..."
                  className="cms-input"
                />
              </div>

              {imgUrl && (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <img
                    src={imgUrl}
                    alt="Xem trước"
                    onLoad={(e) => {
                      const w = e.currentTarget.naturalWidth;
                      const h = e.currentTarget.naturalHeight;
                      if (w > 0 && h > 0) setImgModalDims({ w, h });
                    }}
                    style={{ maxWidth: "100%", maxHeight: 160, objectFit: "contain", border: "1px solid #e2e6ea" }}
                  />
                  {imgModalDims && (
                    <div style={{ fontSize: 12, color: imgModalDims.w < 400 ? "#b45309" : "#6c7781" }}>
                      Kích thước ảnh gốc: <strong>{imgModalDims.w}×{imgModalDims.h}px</strong>
                      {imgModalDims.w < 400 ? " (hơi nhỏ — nên giữ cỡ Gốc để không vỡ nét)" : ""}
                    </div>
                  )}
                  <div>
                    <button
                      type="button"
                      onClick={() =>
                        setArticleImgEditor({
                          open: true,
                          target: "modal",
                          url: imgUrl,
                        })
                      }
                      className="cms-btn cms-btn-secondary cms-btn-sm"
                    >
                      <SlidersHorizontal size={13} />
                      <span>Chỉnh sửa ảnh (Cắt / Xoay / Cỡ)</span>
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label className="cms-label">Chú thích dưới ảnh (Caption)</label>
                <input
                  type="text"
                  value={imgCaption}
                  onChange={(e) => setImgCaption(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleInsertImage();
                    }
                  }}
                  placeholder="Ví dụ: Toàn cảnh buổi lễ khai mạc sáng 12/03 (Ảnh: Minh Anh)"
                  className="cms-input"
                />
              </div>

              <div className="cms-form-row-2">
                <div>
                  <label className="cms-label">Kích thước hiển thị</label>
                  <select
                    value={imgWidth}
                    onChange={(e) => setImgWidth(e.target.value)}
                    className="cms-select"
                  >
                    <option value="auto">Kích thước gốc (khuyên dùng)</option>
                    <option value="25%">Nhỏ (25%)</option>
                    <option value="50%">Trung bình (50%)</option>
                    <option value="75%">Lớn vừa (75%)</option>
                    <option value="100%">Toàn chiều rộng (100%)</option>
                    <option value="custom">Tùy chỉnh (px hoặc %)</option>
                  </select>
                </div>
                <div>
                  <label className="cms-label">Căn vị trí ảnh</label>
                  <select
                    value={imgAlign}
                    onChange={(e) => setImgAlign(e.target.value as ImageAlign)}
                    className="cms-select"
                  >
                    <option value="center">Căn giữa bài</option>
                    <option value="left">Tràn lề trái</option>
                    <option value="right">Tràn lề phải</option>
                  </select>
                </div>
              </div>

              {imgWidth === "custom" && (
                <div>
                  <label className="cms-label">Chiều rộng tùy chỉnh (ví dụ: 480px hoặc 60%)</label>
                  <input
                    type="text"
                    value={imgCustomWidth}
                    onChange={(e) => setImgCustomWidth(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleInsertImage();
                      }
                    }}
                    placeholder="480px hoặc 60%"
                    className="cms-input"
                  />
                </div>
              )}

              {imgError && <div className="cms-alert-err">{imgError}</div>}

              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" onClick={() => setActiveModal(null)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="button" disabled={uploadingImg} onClick={handleInsertImage} className="cms-btn cms-btn-primary">
                  {editingExistingImg ? "Cập nhật ảnh" : "Chèn vào bài"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Insert YouTube Video Modal */}
      {activeModal === "video" && (
        <div className="cms-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cms-modal" style={{ maxWidth: 460 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 17, color: "#2f3e42" }}>Nhúng Video YouTube</h3>
              <button type="button" onClick={() => setActiveModal(null)} className="cms-btn cms-btn-secondary cms-btn-sm">
                <X size={15} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div>
                <label className="cms-label">Đường dẫn video YouTube *</label>
                <input
                  type="text"
                  value={videoInput}
                  onChange={(e) => setVideoInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleInsertVideo();
                    }
                  }}
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="cms-input"
                />
              </div>
              {videoError && <div className="cms-alert-err">{videoError}</div>}
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" onClick={() => setActiveModal(null)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="button" onClick={handleInsertVideo} className="cms-btn cms-btn-primary">
                  Nhúng Video
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Insert Table Modal */}
      {activeModal === "table" && (
        <div className="cms-modal-backdrop" role="dialog" aria-modal="true">
          <div className="cms-modal" style={{ maxWidth: 420 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 17, color: "#2f3e42" }}>Chèn bảng dữ liệu</h3>
              <button type="button" onClick={() => setActiveModal(null)} className="cms-btn cms-btn-secondary cms-btn-sm">
                <X size={15} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="cms-form-row-2">
                <div>
                  <label className="cms-label">Số dòng</label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={tableRows}
                    onChange={(e) => setTableRows(Number(e.target.value))}
                    className="cms-input"
                  />
                </div>
                <div>
                  <label className="cms-label">Số cột</label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={tableCols}
                    onChange={(e) => setTableCols(Number(e.target.value))}
                    className="cms-input"
                  />
                </div>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={tableHeader}
                  onChange={(e) => setTableHeader(e.target.checked)}
                />
                <span>Có dòng tiêu đề đầu bảng</span>
              </label>
              <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
                <button type="button" onClick={() => setActiveModal(null)} className="cms-btn cms-btn-secondary">
                  Hủy
                </button>
                <button type="button" onClick={handleInsertTable} className="cms-btn cms-btn-primary">
                  Chèn bảng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {articleImgEditor.open && (
        <ImageEditorModal
          open={articleImgEditor.open}
          imageUrl={articleImgEditor.url}
          title="Chỉnh sửa ảnh trong bài viết"
          onClose={() => setArticleImgEditor((prev) => ({ ...prev, open: false }))}
          onSaved={(newUrl) => {
            if (articleImgEditor.target === "modal") {
              setImgUrl(newUrl);
              setImgError("");
            } else {
              const targetImg = selectedImgRef.current;
              if (targetImg && editorRef.current?.contains(targetImg)) {
                targetImg.setAttribute("src", newUrl);
                applyImageDisplay(targetImg, "auto", readImageAlign(targetImg));
                emitVisualChange();
                requestAnimationFrame(() => syncSelectedImageState(targetImg));
              }
            }
            setArticleImgEditor((prev) => ({ ...prev, open: false }));
          }}
        />
      )}
    </div>
  );
}
