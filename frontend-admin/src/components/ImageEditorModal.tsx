import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  RotateCcw,
  RotateCw,
  RotateCwSquare,
  Upload,
  X,
} from "lucide-react";
import { uploadMediaFile } from "../lib/api";
import { useEscapeDismiss } from "../lib/useEscapeDismiss";

interface ImageEditorModalProps {
  open: boolean;
  imageUrl: string;
  title?: string;
  onClose: () => void;
  onSaved: (newUrl: string) => void;
}

type AspectPreset = "free" | "16:10" | "16:9" | "5:4" | "1:1";
type DragMode = "move" | "nw" | "ne" | "sw" | "se" | null;
type OutputWidthMode = "crop" | "800" | "1200" | "custom";
type OutputFormat = "image/webp" | "image/png" | "image/jpeg";

interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const ASPECT_RATIOS: { id: AspectPreset; label: string; ratio: number | null }[] = [
  { id: "free", label: "Tự do", ratio: null },
  { id: "16:10", label: "16:10 (Thẻ tin)", ratio: 16 / 10 },
  { id: "16:9", label: "16:9 (Widescreen)", ratio: 16 / 9 },
  { id: "5:4", label: "5:4 (Hero)", ratio: 5 / 4 },
  { id: "1:1", label: "1:1 (Vuông)", ratio: 1 },
];

const FULL_CROP: CropRect = { x: 0, y: 0, w: 1, h: 1 };
const MIN_CROP_SIZE = 0.08;

function toEditableImageUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("/") || trimmed.startsWith("blob:") || trimmed.startsWith("data:")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.pathname.startsWith("/storage/") &&
      ["localhost", "127.0.0.1"].includes(parsed.hostname)
    ) {
      return `${parsed.pathname}${parsed.search}`;
    }
  } catch {
    // Keep original URL if invalid URL syntax
  }
  return trimmed;
}

function fitAspectCrop(aspect: number | null, txW: number, txH: number): CropRect {
  if (!aspect || txW <= 0 || txH <= 0) return FULL_CROP;
  const imgRatio = txW / txH;
  if (Math.abs(imgRatio - aspect) < 0.005) return FULL_CROP;
  if (imgRatio > aspect) {
    const w = aspect / imgRatio;
    return { x: (1 - w) / 2, y: 0, w, h: 1 };
  }
  const h = imgRatio / aspect;
  return { x: 0, y: (1 - h) / 2, w: 1, h };
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function detectDefaultFormat(urlOrName: string): OutputFormat {
  const clean = urlOrName.split("?")[0].toLowerCase();
  if (clean.endsWith(".png")) return "image/png";
  return "image/webp";
}

function drawCroppedHighQuality(
  stageCanvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  dstW: number,
  dstH: number,
  fillWhiteBg: boolean
): HTMLCanvasElement {
  let workCanvas = document.createElement("canvas");
  workCanvas.width = sw;
  workCanvas.height = sh;
  const workCtx = workCanvas.getContext("2d");
  if (!workCtx) throw new Error("Không thể khởi tạo bộ đệm xử lý ảnh.");
  workCtx.drawImage(stageCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

  let curW = sw;
  let curH = sh;
  while (curW * 0.5 >= dstW && curH * 0.5 >= dstH) {
    const nextW = Math.max(dstW, Math.round(curW * 0.5));
    const nextH = Math.max(dstH, Math.round(curH * 0.5));
    const stepCanvas = document.createElement("canvas");
    stepCanvas.width = nextW;
    stepCanvas.height = nextH;
    const stepCtx = stepCanvas.getContext("2d");
    if (!stepCtx) break;
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = "high";
    stepCtx.drawImage(workCanvas, 0, 0, curW, curH, 0, 0, nextW, nextH);
    workCanvas = stepCanvas;
    curW = nextW;
    curH = nextH;
  }

  const outCanvas = document.createElement("canvas");
  outCanvas.width = dstW;
  outCanvas.height = dstH;
  const outCtx = outCanvas.getContext("2d");
  if (!outCtx) throw new Error("Không thể khởi tạo khung xuất ảnh.");

  if (fillWhiteBg) {
    outCtx.fillStyle = "#ffffff";
    outCtx.fillRect(0, 0, dstW, dstH);
  }
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = "high";
  outCtx.drawImage(workCanvas, 0, 0, curW, curH, 0, 0, dstW, dstH);
  return outCanvas;
}

function applyMildSharpen(canvas: HTMLCanvasElement, amount = 0.16): void {
  const { width: w, height: h } = canvas;
  if (w < 3 || h < 3 || w * h > 4_500_000) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const src = imgData.data;
  const copy = new Uint8ClampedArray(src);
  const centerWeight = 1 + 4 * amount;

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = (y * w + x) * 4;
      const up = idx - w * 4;
      const down = idx + w * 4;
      const left = idx - 4;
      const right = idx + 4;
      for (let c = 0; c < 3; c++) {
        const val =
          copy[idx + c] * centerWeight -
          (copy[up + c] + copy[down + c] + copy[left + c] + copy[right + c]) * amount;
        src[idx + c] = val < 0 ? 0 : val > 255 ? 255 : val;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

export function ImageEditorModal({
  open,
  imageUrl,
  title = "Trình chỉnh sửa hình ảnh",
  onClose,
  onSaved,
}: ImageEditorModalProps) {
  useEscapeDismiss(open, onClose);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const loadedImgRef = useRef<HTMLImageElement | null>(null);
  const localFileInputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);

  const [sourceUrl, setSourceUrl] = useState(() => toEditableImageUrl(imageUrl));
  const [loadingImg, setLoadingImg] = useState(() => Boolean(toEditableImageUrl(imageUrl)));
  const [loadError, setLoadError] = useState("");
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  // Transform & crop state
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [aspectPreset, setAspectPreset] = useState<AspectPreset>("free");
  const [crop, setCrop] = useState<CropRect>(FULL_CROP);

  const [outputWidthMode, setOutputWidthMode] = useState<OutputWidthMode>("crop");
  const [customOutputWidth, setCustomOutputWidth] = useState("800");
  const [outputFormat, setOutputFormat] = useState<OutputFormat>(() => detectDefaultFormat(imageUrl));
  const [sharpenOnExport, setSharpenOnExport] = useState(true);
  const [saving, setSaving] = useState(false);

  const dragRef = useRef<{
    mode: DragMode;
    startX: number;
    startY: number;
    startCrop: CropRect;
    boxWidth: number;
    boxHeight: number;
  } | null>(null);

  const resetAdjustments = useCallback(() => {
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    setAspectPreset("free");
    setCrop(FULL_CROP);
    setOutputWidthMode("crop");
    setCustomOutputWidth("800");
    setOutputFormat(detectDefaultFormat(imageUrl));
    setSharpenOnExport(true);
  }, [imageUrl]);

  // Cleanup local object URL
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  // Load image into HTMLImageElement
  useEffect(() => {
    if (!open || !sourceUrl) return;
    let cancelled = false;

    const img = new Image();
    if (!sourceUrl.startsWith("blob:") && !sourceUrl.startsWith("data:") && !sourceUrl.startsWith("/")) {
      img.crossOrigin = "anonymous";
    }
    img.onload = () => {
      if (cancelled) return;
      loadedImgRef.current = img;
      setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
      setLoadingImg(false);
    };
    img.onerror = () => {
      if (cancelled) return;
      loadedImgRef.current = null;
      setNaturalSize({ w: 0, h: 0 });
      setLoadingImg(false);
      setLoadError(
        "Không thể nạp ảnh từ đường dẫn này để chỉnh sửa (có thể do máy chủ ảnh chặn CORS). Hãy bấm 'Chọn ảnh từ máy' bên dưới."
      );
    };
    img.src = sourceUrl;

    return () => {
      cancelled = true;
    };
  }, [open, sourceUrl]);

  const txWidth = rotation === 90 || rotation === 270 ? naturalSize.h : naturalSize.w;
  const txHeight = rotation === 90 || rotation === 270 ? naturalSize.w : naturalSize.h;

  // Render preview canvas whenever image or transforms change
  useEffect(() => {
    if (!open || loadingImg || !loadedImgRef.current || txWidth <= 0 || txHeight <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : 1;
    const maxPreviewDim = Math.round(920 * dpr);
    const scale = Math.min(1, maxPreviewDim / Math.max(txWidth, txHeight));
    const pw = Math.max(1, Math.round(txWidth * scale));
    const ph = Math.max(1, Math.round(txHeight * scale));

    canvas.width = pw;
    canvas.height = ph;

    ctx.clearRect(0, 0, pw, ph);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.translate(pw / 2, ph / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);

    const drawW = rotation === 90 || rotation === 270 ? ph : pw;
    const drawH = rotation === 90 || rotation === 270 ? pw : ph;
    ctx.drawImage(loadedImgRef.current, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();
  }, [open, loadingImg, txWidth, txHeight, rotation, flipH, flipV]);

  const activeAspectRatio = useMemo(
    () => ASPECT_RATIOS.find((item) => item.id === aspectPreset)?.ratio ?? null,
    [aspectPreset]
  );

  // Drag crop box / corner handles
  useEffect(() => {
    if (!open) return;

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || !drag.mode || drag.boxWidth <= 0 || drag.boxHeight <= 0) return;

      const dx = (e.clientX - drag.startX) / drag.boxWidth;
      const dy = (e.clientY - drag.startY) / drag.boxHeight;
      const sc = drag.startCrop;

      if (drag.mode === "move") {
        setCrop({
          x: clamp(sc.x + dx, 0, 1 - sc.w),
          y: clamp(sc.y + dy, 0, 1 - sc.h),
          w: sc.w,
          h: sc.h,
        });
        return;
      }

      let left = sc.x;
      let top = sc.y;
      let right = sc.x + sc.w;
      let bottom = sc.y + sc.h;

      if (drag.mode === "nw") {
        left = clamp(sc.x + dx, 0, right - MIN_CROP_SIZE);
        top = clamp(sc.y + dy, 0, bottom - MIN_CROP_SIZE);
      } else if (drag.mode === "ne") {
        right = clamp(sc.x + sc.w + dx, left + MIN_CROP_SIZE, 1);
        top = clamp(sc.y + dy, 0, bottom - MIN_CROP_SIZE);
      } else if (drag.mode === "sw") {
        left = clamp(sc.x + dx, 0, right - MIN_CROP_SIZE);
        bottom = clamp(sc.y + sc.h + dy, top + MIN_CROP_SIZE, 1);
      } else if (drag.mode === "se") {
        right = clamp(sc.x + sc.w + dx, left + MIN_CROP_SIZE, 1);
        bottom = clamp(sc.y + sc.h + dy, top + MIN_CROP_SIZE, 1);
      }

      if (activeAspectRatio && txWidth > 0 && txHeight > 0) {
        const imgAspect = txWidth / txHeight;
        const targetNormRatio = activeAspectRatio / imgAspect;
        let nextW = right - left;
        let nextH = nextW / targetNormRatio;

        if (drag.mode === "nw" || drag.mode === "ne") {
          if (bottom - nextH < 0) {
            nextH = bottom;
            nextW = nextH * targetNormRatio;
          }
          if (drag.mode === "nw") {
            left = right - nextW;
            if (left < 0) {
              left = 0;
              nextW = right;
              nextH = nextW / targetNormRatio;
            }
          } else {
            right = left + nextW;
            if (right > 1) {
              right = 1;
              nextW = 1 - left;
              nextH = nextW / targetNormRatio;
            }
          }
          top = bottom - nextH;
        } else {
          if (top + nextH > 1) {
            nextH = 1 - top;
            nextW = nextH * targetNormRatio;
          }
          if (drag.mode === "sw") {
            left = right - nextW;
            if (left < 0) {
              left = 0;
              nextW = right;
              nextH = nextW / targetNormRatio;
            }
          } else {
            right = left + nextW;
            if (right > 1) {
              right = 1;
              nextW = 1 - left;
              nextH = nextW / targetNormRatio;
            }
          }
          bottom = top + nextH;
        }
      }

      setCrop({
        x: clamp(left, 0, 1 - MIN_CROP_SIZE),
        y: clamp(top, 0, 1 - MIN_CROP_SIZE),
        w: clamp(right - left, MIN_CROP_SIZE, 1),
        h: clamp(bottom - top, MIN_CROP_SIZE, 1),
      });
    };

    const handlePointerUp = () => {
      dragRef.current = null;
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [open, activeAspectRatio, txWidth, txHeight]);

  if (!open) return null;

  const cropPxW = Math.max(1, Math.round(crop.w * txWidth));
  const cropPxH = Math.max(1, Math.round(crop.h * txHeight));

  const targetOutW = (() => {
    if (outputWidthMode === "crop") return cropPxW;
    if (outputWidthMode === "custom") {
      return clamp(Math.round(Number(customOutputWidth) || cropPxW), 120, 3200);
    }
    const cap = Number(outputWidthMode);
    return clamp(Math.min(cropPxW, cap), 1, 3200);
  })();
  const targetOutH = Math.max(1, Math.round((targetOutW * cropPxH) / Math.max(1, cropPxW)));

  const startDrag = (mode: DragMode, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startCrop: crop,
      boxWidth: rect.width,
      boxHeight: rect.height,
    };
  };

  const handleRotate = (delta: -90 | 90) => {
    const nextRot = (((rotation + delta) % 360) + 360) % 360 as 0 | 90 | 180 | 270;
    const nextW = nextRot === 90 || nextRot === 270 ? naturalSize.h : naturalSize.w;
    const nextH = nextRot === 90 || nextRot === 270 ? naturalSize.w : naturalSize.h;
    setRotation(nextRot);
    setCrop(fitAspectCrop(activeAspectRatio, nextW, nextH));
  };

  const handleSelectAspect = (preset: AspectPreset) => {
    setAspectPreset(preset);
    const ratio = ASPECT_RATIOS.find((item) => item.id === preset)?.ratio ?? null;
    setCrop(fitAspectCrop(ratio, txWidth, txHeight));
  };

  const handleChooseLocalFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const localUrl = URL.createObjectURL(file);
    objectUrlRef.current = localUrl;
    resetAdjustments();
    setLoadError("");
    setLoadingImg(true);
    setSourceUrl(localUrl);
    e.target.value = "";
  };

  const handleSaveEditedImage = async () => {
    if (!loadedImgRef.current || txWidth <= 0 || txHeight <= 0) return;
    setSaving(true);
    setLoadError("");

    try {
      const stageCanvas = document.createElement("canvas");
      stageCanvas.width = txWidth;
      stageCanvas.height = txHeight;
      const stageCtx = stageCanvas.getContext("2d");
      if (!stageCtx) throw new Error("Trình duyệt không hỗ trợ xử lý ảnh Canvas.");

      stageCtx.translate(txWidth / 2, txHeight / 2);
      stageCtx.rotate((rotation * Math.PI) / 180);
      stageCtx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
      stageCtx.drawImage(
        loadedImgRef.current,
        -naturalSize.w / 2,
        -naturalSize.h / 2,
        naturalSize.w,
        naturalSize.h
      );

      const sx = clamp(Math.round(crop.x * txWidth), 0, Math.max(0, txWidth - 1));
      const sy = clamp(Math.round(crop.y * txHeight), 0, Math.max(0, txHeight - 1));
      const sw = clamp(Math.round(crop.w * txWidth), 1, txWidth - sx);
      const sh = clamp(Math.round(crop.h * txHeight), 1, txHeight - sy);

      const outCanvas = drawCroppedHighQuality(
        stageCanvas,
        sx,
        sy,
        sw,
        sh,
        targetOutW,
        targetOutH,
        outputFormat === "image/jpeg"
      );

      if (sharpenOnExport) {
        applyMildSharpen(outCanvas, 0.16);
      }

      const quality =
        outputFormat === "image/png" ? undefined : outputFormat === "image/webp" ? 0.96 : 0.98;
      const blob = await new Promise<Blob | null>((resolve) =>
        outCanvas.toBlob(resolve, outputFormat, quality)
      );
      if (!blob) {
        throw new Error("Không thể xuất ảnh đã chỉnh sửa.");
      }

      const ext =
        outputFormat === "image/png" ? "png" : outputFormat === "image/webp" ? "webp" : "jpg";
      const file = new File([blob], `edited-image-${Date.now()}.${ext}`, {
        type: outputFormat,
      });
      const res = await uploadMediaFile(file);
      onSaved(res.url);
      onClose();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : "Không thể lưu ảnh đã chỉnh sửa.";
      if (message.toLowerCase().includes("tainted")) {
        setLoadError(
          "Ảnh từ nguồn ngoài bị trình duyệt khóa xuất sửa trực tiếp (CORS). Hãy tải ảnh về máy rồi bấm 'Chọn ảnh từ máy'."
        );
      } else {
        setLoadError(message);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="cms-modal-backdrop" role="dialog" aria-modal="true" style={{ zIndex: 1200 }}>
      <div
        className="cms-modal"
        style={{
          maxWidth: 1080,
          width: "96vw",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          padding: 0,
          overflow: "hidden",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "12px 18px",
            borderBottom: "1px solid #e2e6ea",
            background: "#ffffff",
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: 16, color: "#2f3e42" }}>
              {title}
            </h3>
            {txWidth > 0 && (
              <div style={{ fontSize: 12, color: "#6c7781", marginTop: 2 }}>
                Ảnh gốc: {txWidth}×{txHeight}px · Vùng cắt: {cropPxW}×{cropPxH}px · Xuất:{" "}
                <strong style={{ color: "#198761" }}>
                  {targetOutW}×{targetOutH}px
                </strong>
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => localFileInputRef.current?.click()}
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              <Upload size={14} />
              <span>Chọn ảnh từ máy</span>
            </button>
            <input
              ref={localFileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={handleChooseLocalFile}
            />
            <button
              type="button"
              onClick={onClose}
              className="cms-btn cms-btn-secondary cms-btn-sm"
              aria-label="Đóng trình chỉnh sửa ảnh"
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Main Workspace */}
        <div className="cms-img-editor-grid">
          {/* Left Canvas + Crop Box */}
          <div
            style={{
              background: "#161b20",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 20,
              position: "relative",
              overflow: "auto",
              minHeight: 420,
            }}
          >
            {!sourceUrl ? (
              <div style={{ textAlign: "center", color: "#d1d5db", maxWidth: 340 }}>
                <p style={{ margin: "0 0 12px", fontSize: 13.5, lineHeight: 1.5 }}>
                  Chưa có ảnh nào được nạp. Chọn ảnh từ máy tính để bắt đầu cắt, xoay và chỉnh cỡ ảnh.
                </p>
                <button
                  type="button"
                  onClick={() => localFileInputRef.current?.click()}
                  className="cms-btn cms-btn-primary"
                >
                  <Upload size={15} />
                  <span>Chọn ảnh từ máy</span>
                </button>
              </div>
            ) : loadingImg ? (
              <div style={{ color: "#d1d5db", fontSize: 14 }}>Đang nạp ảnh...</div>
            ) : loadError && txWidth <= 0 ? (
              <div
                style={{
                  maxWidth: 420,
                  padding: 16,
                  background: "#fff5f5",
                  border: "1px solid #feb2b2",
                  color: "#9b2c2c",
                  fontSize: 13,
                  lineHeight: 1.5,
                }}
              >
                {loadError}
              </div>
            ) : (
              <div
                style={{
                  position: "relative",
                  display: "inline-block",
                  lineHeight: 0,
                  userSelect: "none",
                  touchAction: "none",
                }}
              >
                <canvas
                  ref={canvasRef}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "66vh",
                    display: "block",
                    background: "#0f1317",
                  }}
                />

                {txWidth > 0 && (
                  <div
                    onPointerDown={(e) => startDrag("move", e)}
                    style={{
                      position: "absolute",
                      left: `${crop.x * 100}%`,
                      top: `${crop.y * 100}%`,
                      width: `${crop.w * 100}%`,
                      height: `${crop.h * 100}%`,
                      border: "2px solid #32c997",
                      boxShadow: "0 0 0 9999px rgba(0, 0, 0, 0.55)",
                      cursor: "move",
                      boxSizing: "border-box",
                    }}
                  >
                    {/* Rule of thirds grid */}
                    <div
                      style={{
                        position: "absolute",
                        inset: 0,
                        pointerEvents: "none",
                        backgroundImage:
                          "linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)",
                        backgroundSize: "33.333% 33.333%",
                      }}
                    />

                    {/* Corner handles */}
                    {(
                      [
                        { key: "nw", style: { top: -6, left: -6, cursor: "nwse-resize" } },
                        { key: "ne", style: { top: -6, right: -6, cursor: "nesw-resize" } },
                        { key: "sw", style: { bottom: -6, left: -6, cursor: "nesw-resize" } },
                        { key: "se", style: { bottom: -6, right: -6, cursor: "nwse-resize" } },
                      ] as const
                    ).map((handle) => (
                      <div
                        key={handle.key}
                        onPointerDown={(e) => startDrag(handle.key, e)}
                        style={{
                          position: "absolute",
                          width: 12,
                          height: 12,
                          background: "#32c997",
                          border: "2px solid #ffffff",
                          ...handle.style,
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right Inspector Panel */}
          <div
            style={{
              background: "#f8fafb",
              borderLeft: "1px solid #e2e6ea",
              padding: 16,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 16,
            }}
          >
            {/* Rotate & Flip */}
            <div>
              <div className="cms-label" style={{ marginBottom: 6 }}>
                Xoay &amp; Lật ảnh
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => handleRotate(-90)}
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                >
                  <RotateCcw size={14} />
                  <span>Xoay trái 90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRotate(90)}
                  className="cms-btn cms-btn-secondary cms-btn-sm"
                >
                  <RotateCw size={14} />
                  <span>Xoay phải 90°</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH((v) => !v)}
                  className={`cms-btn cms-btn-sm ${flipH ? "cms-btn-primary" : "cms-btn-secondary"}`}
                >
                  <FlipHorizontal2 size={14} />
                  <span>Lật ngang</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFlipV((v) => !v)}
                  className={`cms-btn cms-btn-sm ${flipV ? "cms-btn-primary" : "cms-btn-secondary"}`}
                >
                  <FlipVertical2 size={14} />
                  <span>Lật dọc</span>
                </button>
              </div>
            </div>

            {/* Crop Aspect */}
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 6,
                }}
              >
                <span className="cms-label" style={{ margin: 0 }}>
                  Khung cắt (Crop)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setAspectPreset("free");
                    setCrop(FULL_CROP);
                  }}
                  style={{
                    background: "transparent",
                    border: 0,
                    color: "#198761",
                    fontSize: 12,
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Crop size={12} />
                  <span>Toàn ảnh</span>
                </button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {ASPECT_RATIOS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectAspect(item.id)}
                    className={`cms-btn cms-btn-sm ${
                      aspectPreset === item.id ? "cms-btn-primary" : "cms-btn-secondary"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Output size & format */}
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div>
                <label className="cms-label">Kích thước xuất ảnh</label>
                <select
                  value={outputWidthMode}
                  onChange={(e) => setOutputWidthMode(e.target.value as OutputWidthMode)}
                  className="cms-select"
                >
                  <option value="crop">Giữ nguyên cỡ cắt ({cropPxW}px)</option>
                  <option value="800">Chuẩn thẻ tin (tối đa 800px, không phóng mờ)</option>
                  <option value="1200">Chất lượng cao (tối đa 1200px, không phóng mờ)</option>
                  <option value="custom">Tùy chỉnh chiều rộng (px)</option>
                </select>
              </div>

              {outputWidthMode === "custom" && (
                <div>
                  <label className="cms-label">Chiều rộng mong muốn (px)</label>
                  <input
                    type="number"
                    min={120}
                    max={3200}
                    value={customOutputWidth}
                    onChange={(e) => setCustomOutputWidth(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                      }
                    }}
                    className="cms-input"
                  />
                </div>
              )}

              <div>
                <label className="cms-label">Định dạng lưu</label>
                <select
                  value={outputFormat}
                  onChange={(e) => setOutputFormat(e.target.value as OutputFormat)}
                  className="cms-select"
                >
                  <option value="image/webp">WebP (Siêu nét 96%, nhẹ · Khuyên dùng)</option>
                  <option value="image/png">PNG (Không nén mất nét / nền trong suốt)</option>
                  <option value="image/jpeg">JPG (Chất lượng tối đa 98%)</option>
                </select>
              </div>

              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12.5,
                  color: "#2f3e42",
                  cursor: "pointer",
                  marginTop: 2,
                }}
              >
                <input
                  type="checkbox"
                  checked={sharpenOnExport}
                  onChange={(e) => setSharpenOnExport(e.target.checked)}
                />
                <span>Tự động tăng độ nét nhẹ khi lưu ảnh</span>
              </label>
            </div>

            {loadError && txWidth > 0 && (
              <div className="cms-alert-err">{loadError}</div>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 10,
            padding: "12px 18px",
            borderTop: "1px solid #e2e6ea",
            background: "#ffffff",
          }}
        >
          <button
            type="button"
            onClick={resetAdjustments}
            className="cms-btn cms-btn-secondary"
          >
            <RotateCwSquare size={15} />
            <span>Đặt lại mặc định</span>
          </button>

          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={onClose} className="cms-btn cms-btn-secondary">
              Hủy
            </button>
            <button
              type="button"
              disabled={saving || loadingImg || txWidth <= 0}
              onClick={handleSaveEditedImage}
              className="cms-btn cms-btn-primary"
            >
              <Check size={15} />
              <span>{saving ? "Đang lưu ảnh..." : "Lưu & Áp dụng ảnh"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
