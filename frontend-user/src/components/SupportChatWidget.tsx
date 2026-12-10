"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { clientApi } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useCookieConsent } from "@/components/CookieConsent";
import {
  hasCookiePermission,
  readCookie,
  SUPPORT_VISITOR_COOKIE,
  writeCookie,
} from "@/lib/cookies";
import { getUserReverbEcho } from "@/lib/echo";
import { useSiteSettings } from "@/lib/settings-context";

interface ChatConversation {
  id: number;
  visitor_token: string;
  socket_channel?: string | null;
  sender_name: string;
  sender_email?: string | null;
  status: "open" | "closed";
  unread_user_count: number;
  last_message_at?: string | null;
}

interface ChatMessage {
  id: number;
  conversation_id: number;
  sender_type: "user" | "admin";
  sender_name: string;
  content: string;
  image_url?: string | null;
  is_read_by_user: boolean;
  created_at: string;
}

interface ChatPayload {
  conversation: ChatConversation | null;
  messages: ChatMessage[];
  unread_user_count?: number;
}

const VISITOR_TOKEN_KEY = "newsup_support_visitor_token";
const VISITOR_COOKIE_TTL_SECONDS = 86400;

function formatChatTime(iso?: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
}

export function SupportChatWidget() {
  const { user } = useAuth();
  const { consent } = useCookieConsent();
  const canPersistCookie = Boolean(consent?.functional);
  const isMember = Boolean(user && user.account_type !== "admin");
  const sessionVisitorTokenRef = useRef("");

  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<ChatConversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [content, setContent] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const isClosed = conversation?.status === "closed";

  const clearSelectedImage = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  const pickImageFile = useCallback((file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP, GIF).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("Ảnh đính kèm tối đa 5MB.");
      return;
    }
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setImageFile(file);
    setImagePreview(url);
    setError("");
  }, []);

  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (canPersistCookie && sessionVisitorTokenRef.current) {
      writeCookie(
        SUPPORT_VISITOR_COOKIE,
        sessionVisitorTokenRef.current,
        VISITOR_COOKIE_TTL_SECONDS
      );
    }
  }, [canPersistCookie]);

  const getVisitorToken = useCallback(() => {
    if (typeof window === "undefined") return "";
    if (!hasCookiePermission("functional")) {
      return sessionVisitorTokenRef.current;
    }
    const fromCookie = readCookie(VISITOR_TOKEN_KEY);
    if (fromCookie) {
      sessionVisitorTokenRef.current = fromCookie;
      return fromCookie;
    }
    try {
      const legacy = window.localStorage.getItem(VISITOR_TOKEN_KEY) || "";
      if (legacy) {
        sessionVisitorTokenRef.current = legacy;
        writeCookie(VISITOR_TOKEN_KEY, legacy, VISITOR_COOKIE_TTL_SECONDS);
        window.localStorage.removeItem(VISITOR_TOKEN_KEY);
        return legacy;
      }
    } catch {
      // Bỏ qua nếu localStorage bị chặn
    }
    return sessionVisitorTokenRef.current;
  }, []);

  const loadChat = useCallback(
    async (markRead: boolean) => {
      const vt = getVisitorToken();
      if (!isMember && !vt) {
        setConversation(null);
        setMessages([]);
        setUnreadCount(0);
        return;
      }

      try {
        const qs = new URLSearchParams();
        if (vt) qs.set("visitor_token", vt);
        if (markRead) qs.set("mark_read", "1");
        const res = await clientApi<ChatPayload>(`/support-chat?${qs.toString()}`, {
          cache: "no-store",
        });
        setConversation(res.conversation);
        setMessages(res.messages ?? []);
        setUnreadCount(markRead ? 0 : (res.unread_user_count ?? res.conversation?.unread_user_count ?? 0));
      } catch {
        // Keep current messages on transient fetch failures
      }
    },
    [isMember, getVisitorToken]
  );

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) {
        void loadChat(open);
      }
    });
    return () => {
      active = false;
    };
  }, [loadChat, open]);

  const settings = useSiteSettings();
  const reverbKey = settings.reverb_enabled === "1" ? (settings.reverb_key || "") : "";
  const socketChannel = conversation?.socket_channel || "";
  const openRef = useRef(open);

  useEffect(() => {
    openRef.current = open;
  }, [open]);

  useEffect(() => {
    if (!reverbKey || !socketChannel) return;
    const parsedPort = Number(settings.reverb_port || "8080");
    const echo = getUserReverbEcho({
      key: reverbKey,
      host: settings.reverb_host || undefined,
      port: Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8080,
      scheme: settings.reverb_scheme || undefined,
    });
    if (!echo) return;

    const channel = echo.channel(socketChannel);
    channel.listen(".support.updated", () => {
      void loadChat(openRef.current);
    });

    return () => {
      channel.stopListening(".support.updated");
      echo.leaveChannel(socketChannel);
    };
  }, [reverbKey, socketChannel, settings.reverb_host, settings.reverb_port, settings.reverb_scheme, loadChat]);

  useEffect(() => {
    const intervalMs = reverbKey ? 30000 : open ? 4000 : 15000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      if (!open && !isMember && !getVisitorToken()) return;
      void loadChat(open);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [open, isMember, reverbKey, loadChat, getVisitorToken]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [open, messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isClosed) {
      setError("Cuộc trò chuyện này đã được quản trị viên đóng.");
      return;
    }
    const trimmed = content.trim();
    if ((!trimmed && !imageFile) || sending) return;

    const needsGuestInfo = !isMember && !conversation;
    if (needsGuestInfo && senderName.trim().length < 2) {
      setError("Vui lòng nhập tên của bạn (ít nhất 2 ký tự).");
      return;
    }

    setSending(true);
    setError("");
    try {
      const vt = getVisitorToken();
      let requestBody: FormData | string;
      if (imageFile) {
        const formData = new FormData();
        if (vt) formData.append("visitor_token", vt);
        if (needsGuestInfo) {
          formData.append("sender_name", senderName.trim());
          if (senderEmail.trim()) formData.append("sender_email", senderEmail.trim());
        }
        if (trimmed) formData.append("content", trimmed);
        formData.append("image", imageFile);
        requestBody = formData;
      } else {
        requestBody = JSON.stringify({
          visitor_token: vt || undefined,
          sender_name: needsGuestInfo ? senderName.trim() : undefined,
          sender_email: needsGuestInfo && senderEmail.trim() ? senderEmail.trim() : undefined,
          content: trimmed,
        });
      }

      const res = await clientApi<ChatPayload & { conversation: ChatConversation }>("/support-chat/messages", {
        method: "POST",
        body: requestBody,
      });
      if (res.conversation?.visitor_token && typeof window !== "undefined") {
        sessionVisitorTokenRef.current = res.conversation.visitor_token;
        if (hasCookiePermission("functional")) {
          writeCookie(VISITOR_TOKEN_KEY, res.conversation.visitor_token, VISITOR_COOKIE_TTL_SECONDS);
        }
      }
      setConversation(res.conversation);
      setMessages(res.messages ?? []);
      setUnreadCount(0);
      setContent("");
      clearSelectedImage();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thể gửi tin nhắn.");
      void loadChat(true);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-[90] flex flex-col items-end gap-3">
      {open && (
        <section
          aria-label="Hộp thoại chat với quản trị viên"
          className="w-[340px] max-w-[calc(100vw-24px)] bg-[#ffffff] border border-[#e8ecf0] shadow-[0_6px_24px_rgba(12,12,12,0.16)] flex flex-col overflow-hidden"
          style={{ height: 430, maxHeight: "calc(100vh - 100px)" }}
        >
          {/* Header */}
          <div className="bg-[#223040] text-[#ffffff] px-3.5 py-2.5 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${
                  isClosed ? "bg-[#9ca3af]" : "bg-[#32c997]"
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-[13.5px] font-bold leading-tight truncate">Hỗ trợ trực tuyến</div>
                <div className="text-[11px] text-[#cfd6dc] truncate">
                  {isClosed
                    ? "Hội thoại đã được quản trị viên đóng"
                    : isMember
                      ? `Đang chat: ${user?.full_name}`
                      : "Nhắn tin với quản trị viên NewsUp"}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng hộp chat"
              className="w-7 h-7 flex items-center justify-center text-[#ffffff] hover:text-[#32c997] bg-transparent border-0 cursor-pointer text-lg leading-none"
            >
              ×
            </button>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5 bg-[#fafafa]">
            {messages.length === 0 ? (
              <div className="text-[12.5px] text-[#59646d] bg-[#ffffff] border border-[#e8ecf0] p-3 leading-relaxed">
                Xin chào! Bạn cần hỗ trợ hoặc góp ý nội dung? Hãy gửi tin nhắn để quản trị viên phản hồi trực tiếp tại đây.
              </div>
            ) : (
              messages.map((msg) => {
                const isSelf = msg.sender_type === "user";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isSelf ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[85%] px-3 py-2 text-[13px] leading-snug whitespace-pre-wrap break-words ${
                        isSelf
                          ? "bg-[#32c997] text-[#ffffff]"
                          : "bg-[#ffffff] text-[#0c0c0c] border border-[#e8ecf0]"
                      }`}
                    >
                      {!isSelf && (
                        <div className="text-[11px] font-bold text-[#127a58] mb-0.5">
                          {msg.sender_name || "Quản trị viên"}
                        </div>
                      )}
                      {msg.image_url && (
                        <a
                          href={msg.image_url}
                          target="_blank"
                          rel="noreferrer"
                          className={`block ${msg.content ? "mb-1.5" : ""}`}
                          title="Mở ảnh kích thước đầy đủ"
                        >
                          <img
                            src={msg.image_url}
                            alt="Ảnh đính kèm"
                            className="max-w-full max-h-[210px] w-auto h-auto object-contain block bg-[#ffffff]"
                          />
                        </a>
                      )}
                      {msg.content && <div>{msg.content}</div>}
                    </div>
                    <span className="text-[10.5px] text-[#898989] mt-0.5">
                      {formatChatTime(msg.created_at)}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={listEndRef} />
          </div>

          {/* Composer */}
          {isClosed ? (
            <div className="border-t border-[#e8ecf0] bg-[#f5f6f8] p-3 text-[12.5px] text-[#59646d] text-center leading-relaxed shrink-0">
              Cuộc trò chuyện này đã được quản trị viên đóng. Bạn không thể gửi thêm tin nhắn hoặc hình ảnh.
            </div>
          ) : (
          <form onSubmit={handleSend} className="border-t border-[#e8ecf0] bg-[#ffffff] p-2.5 flex flex-col gap-2 shrink-0">
            {error && (
              <div className="text-[12px] text-[#b82525] bg-[#fdf2f2] border border-[#f5c6cb] px-2.5 py-1.5">
                {error}
              </div>
            )}

            {!isMember && !conversation && (
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Tên của bạn *"
                  aria-label="Tên của bạn"
                  maxLength={120}
                  className="w-full h-8 px-2.5 text-[12.5px] border border-[#eaebf3] text-[#0c0c0c] focus:outline-none focus:border-[#32c997]"
                />
                <input
                  type="email"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                  placeholder="Email (tùy chọn)"
                  aria-label="Email liên hệ"
                  maxLength={150}
                  className="w-full h-8 px-2.5 text-[12.5px] border border-[#eaebf3] text-[#0c0c0c] focus:outline-none focus:border-[#32c997]"
                />
              </div>
            )}

            {imagePreview && (
              <div className="flex items-center justify-between gap-2 bg-[#f8fafb] border border-[#e8ecf0] p-1.5">
                <div className="flex items-center gap-2 min-w-0">
                  <img src={imagePreview} alt="Ảnh sắp gửi" className="w-10 h-10 object-cover border border-[#e2e6ea] shrink-0" />
                  <span className="text-[11.5px] text-[#4b5563] truncate">
                    {imageFile?.name || "Ảnh đính kèm"}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={clearSelectedImage}
                  aria-label="Bỏ chọn ảnh"
                  className="w-6 h-6 flex items-center justify-center text-[#6c7781] hover:text-[#b82525] bg-transparent border-0 cursor-pointer shrink-0"
                >
                  ×
                </button>
              </div>
            )}

            <div className="flex items-stretch gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => pickImageFile(e.target.files?.[0])}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                title="Đính kèm hình ảnh"
                aria-label="Đính kèm hình ảnh"
                className="w-9 h-9 flex items-center justify-center border border-[#eaebf3] bg-[#ffffff] hover:border-[#32c997] hover:text-[#32c997] text-[#59646d] cursor-pointer shrink-0"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <rect x="3" y="3" width="18" height="18" rx="1" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <path d="M21 15l-5-5L5 21" />
                </svg>
              </button>
              <input
                type="text"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                onPaste={(e) => {
                  const fileItem = Array.from(e.clipboardData.items).find((item) =>
                    item.type.startsWith("image/")
                  );
                  if (fileItem) {
                    const pasted = fileItem.getAsFile();
                    if (pasted) {
                      e.preventDefault();
                      pickImageFile(pasted);
                    }
                  }
                }}
                placeholder="Nhập tin nhắn..."
                aria-label="Nội dung tin nhắn"
                maxLength={2000}
                className="flex-1 min-w-0 h-9 px-2.5 text-[13px] border border-[#eaebf3] text-[#0c0c0c] focus:outline-none focus:border-[#32c997]"
              />
              <button
                type="submit"
                disabled={sending || (!content.trim() && !imageFile)}
                className="h-9 px-3.5 bg-[#223040] hover:bg-[#32c997] disabled:opacity-50 text-[#ffffff] text-[12.5px] font-bold border-0 cursor-pointer transition-colors shrink-0"
              >
                {sending ? "..." : "Gửi"}
              </button>
            </div>
          </form>
          )}
        </section>
      )}

      {/* Floating Circular Chat Bubble */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "Thu gọn hộp chat hỗ trợ" : "Mở chat với quản trị viên"}
        aria-expanded={open}
        className="relative w-14 h-14 rounded-full bg-[#32c997] hover:bg-[#223040] text-[#ffffff] shadow-[0_4px_14px_rgba(0,0,0,0.22)] border-2 border-[#ffffff] flex items-center justify-center cursor-pointer transition-colors"
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-2 10H6v-2h12v2zm0-3H6V7h12v2z" />
          </svg>
        )}

        {!open && unreadCount > 0 && (
          <span
            className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#d94343] text-[#ffffff] text-[11px] font-bold flex items-center justify-center border border-[#ffffff]"
            aria-label={`${unreadCount} tin nhắn chưa đọc`}
          >
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
    </div>
  );
}
