import React, { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Lock, MessageCircle, RefreshCw, Send, Trash2, Unlock, X } from "lucide-react";
import { adminApi, formatDateTime, getVisibleMemberEmail } from "../lib/api";
import { useAuth } from "../lib/auth";
import { getAdminReverbEcho } from "../lib/echo";
import type { Paginated } from "../lib/types";
import { PaginationBar } from "../components/PaginationBar";

interface ConversationMember {
  id: number;
  mem_code: string;
  username: string;
  full_name: string;
  email: string;
}

interface SupportConversationItem {
  id: number;
  member_id: number | null;
  visitor_token: string;
  sender_name: string;
  sender_email?: string | null;
  status: "open" | "closed";
  unread_admin_count: number;
  unread_user_count: number;
  last_message_preview?: string | null;
  last_message_at?: string | null;
  member?: ConversationMember | null;
}

interface SupportMessageItem {
  id: number;
  conversation_id: number;
  sender_type: "user" | "admin";
  sender_name: string;
  content: string;
  image_url?: string | null;
  created_at: string;
  admin?: { id: number; username: string; display_name: string } | null;
}

export function ChatsPage() {
  const { hasPermission } = useAuth();
  const canReply = hasPermission("comments.add", "comments.update", "admins.manage");
  const canModerate = hasPermission("comments.update", "admins.manage");
  const canDelete = hasPermission("comments.del", "admins.manage");

  const [conversations, setConversations] = useState<Paginated<SupportConversationItem> | null>(null);
  const [totalUnread, setTotalUnread] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loadingList, setLoadingList] = useState(true);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeConv, setActiveConv] = useState<SupportConversationItem | null>(null);
  const [messages, setMessages] = useState<SupportMessageItem[]>([]);
  const [loadingThread, setLoadingThread] = useState(false);

  const [replyText, setReplyText] = useState("");
  const [replyImageFile, setReplyImageFile] = useState<File | null>(null);
  const [replyImagePreview, setReplyImagePreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const replyFileRef = useRef<HTMLInputElement | null>(null);
  const replyPreviewRef = useRef<string | null>(null);

  const clearReplyImage = useCallback(() => {
    if (replyPreviewRef.current) {
      URL.revokeObjectURL(replyPreviewRef.current);
      replyPreviewRef.current = null;
    }
    setReplyImageFile(null);
    setReplyImagePreview(null);
    if (replyFileRef.current) {
      replyFileRef.current.value = "";
    }
  }, []);

  const pickReplyImage = useCallback((file: File | null | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setFeedback({ ok: false, text: "Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP, GIF)." });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFeedback({ ok: false, text: "Ảnh đính kèm tối đa 10MB." });
      return;
    }
    if (replyPreviewRef.current) {
      URL.revokeObjectURL(replyPreviewRef.current);
    }
    const url = URL.createObjectURL(file);
    replyPreviewRef.current = url;
    setReplyImageFile(file);
    setReplyImagePreview(url);
    setFeedback(null);
  }, []);

  useEffect(() => {
    return () => {
      if (replyPreviewRef.current) {
        URL.revokeObjectURL(replyPreviewRef.current);
        replyPreviewRef.current = null;
      }
    };
  }, []);

  const loadList = useCallback(async () => {
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "20" });
      if (statusFilter) qs.set("status", statusFilter);
      if (search.trim()) qs.set("search", search.trim());
      const res = await adminApi<{
        conversations: Paginated<SupportConversationItem>;
        total_unread: number;
      }>(`/admin/chats?${qs.toString()}`);
      setConversations(res.conversations);
      setTotalUnread(res.total_unread ?? 0);
      window.dispatchEvent(
        new CustomEvent("newsup_admin_unread_chats", { detail: res.total_unread ?? 0 })
      );
      setSelectedId((prev) => {
        if (prev && res.conversations.data.some((c) => c.id === prev)) return prev;
        return res.conversations.data[0]?.id ?? null;
      });
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải danh sách chat." });
    } finally {
      setLoadingList(false);
    }
  }, [page, statusFilter, search]);

  const loadThread = useCallback(async (convId: number | null) => {
    if (!convId) {
      setActiveConv(null);
      setMessages([]);
      return;
    }
    setLoadingThread(true);
    try {
      const res = await adminApi<{
        conversation: SupportConversationItem;
        messages: SupportMessageItem[];
        total_unread?: number;
      }>(`/admin/chats/${convId}`);
      setActiveConv(res.conversation);
      setMessages(res.messages ?? []);
      if (typeof res.total_unread === "number") {
        setTotalUnread(res.total_unread);
        window.dispatchEvent(
          new CustomEvent("newsup_admin_unread_chats", { detail: res.total_unread })
        );
      }
      setConversations((prev) =>
        prev
          ? {
              ...prev,
              data: prev.data.map((c) => (c.id === convId ? { ...c, unread_admin_count: 0 } : c)),
            }
          : prev
      );
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải nội dung chat." });
    } finally {
      setLoadingThread(false);
    }
  }, []);

  const [wsConnected, setWsConnected] = useState(false);
  const selectedIdRef = useRef<number | null>(selectedId);

  useEffect(() => {
    selectedIdRef.current = selectedId;
  }, [selectedId]);

  useEffect(() => {
    void loadList();
  }, [loadList]);

  useEffect(() => {
    void loadThread(selectedId);
  }, [selectedId, loadThread]);

  useEffect(() => {
    let active = true;
    let cleanupChannel: (() => void) | null = null;

    void getAdminReverbEcho().then((echo) => {
      if (!active || !echo) return;
      setWsConnected(true);
      const channel = echo.private("support-chat.admin");
      const onSupportUpdated = (event?: { conversation_id?: number; action?: string }) => {
        void loadList();
        const activeId = selectedIdRef.current;
        if (activeId && (!event?.conversation_id || event.conversation_id === activeId)) {
          void loadThread(activeId);
        }
      };
      channel.listen(".support.updated", onSupportUpdated);
      cleanupChannel = () => {
        channel.stopListening(".support.updated", onSupportUpdated);
      };
    });

    return () => {
      active = false;
      cleanupChannel?.();
    };
  }, [loadList, loadThread]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void loadList();
      if (selectedId) {
        void loadThread(selectedId);
      }
    }, wsConnected ? 30000 : 5000);
    return () => window.clearInterval(timer);
  }, [loadList, loadThread, selectedId, wsConnected]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, selectedId]);

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !canReply || sending) return;
    const trimmed = replyText.trim();
    if (!trimmed && !replyImageFile) return;

    setSending(true);
    setFeedback(null);
    try {
      let body: FormData | string;
      if (replyImageFile) {
        const fd = new FormData();
        if (trimmed) fd.append("content", trimmed);
        fd.append("image", replyImageFile);
        body = fd;
      } else {
        body = JSON.stringify({ content: trimmed });
      }

      const res = await adminApi<{
        conversation: SupportConversationItem;
        messages: SupportMessageItem[];
      }>(`/admin/chats/${activeConv.id}/reply`, {
        method: "POST",
        body,
      });
      setActiveConv(res.conversation);
      setMessages(res.messages ?? []);
      setReplyText("");
      clearReplyImage();
      await loadList();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Gửi phản hồi thất bại." });
    } finally {
      setSending(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!activeConv || !canModerate) return;
    const nextStatus = activeConv.status === "open" ? "closed" : "open";
    setFeedback(null);
    try {
      const res = await adminApi<{ message: string; conversation: SupportConversationItem }>(
        `/admin/chats/${activeConv.id}`,
        {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      setActiveConv(res.conversation);
      setFeedback({ ok: true, text: res.message });
      await loadList();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể cập nhật trạng thái." });
    }
  };

  const handleDelete = async () => {
    if (!activeConv || !canDelete) return;
    if (!window.confirm(`Xóa hội thoại với ${activeConv.sender_name}?`)) return;
    setFeedback(null);
    try {
      await adminApi(`/admin/chats/${activeConv.id}`, { method: "DELETE" });
      setSelectedId(null);
      setActiveConv(null);
      setMessages([]);
      setFeedback({ ok: true, text: "Đã xóa hội thoại." });
      await loadList();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể xóa hội thoại." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <h1 className="cms-page-title" style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <MessageCircle size={22} />
            <span>Tin nhắn hỗ trợ</span>
          </h1>
          {totalUnread > 0 && <span className="cms-badge cms-badge-red">{totalUnread} chưa đọc</span>}
        </div>
        <button
          type="button"
          onClick={() => {
            void loadList();
            if (selectedId) void loadThread(selectedId);
          }}
          className="cms-btn cms-btn-secondary"
        >
          <RefreshCw size={15} />
          <span>Làm mới</span>
        </button>
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-chat-grid">
        {/* LEFT: CONVERSATION LIST */}
        <div className="cms-card" style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 120px", gap: 8 }}>
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              placeholder="Tìm tên, email, nội dung..."
              className="cms-input"
            />
            <select
              value={statusFilter}
              onChange={(e) => {
                setPage(1);
                setStatusFilter(e.target.value);
              }}
              className="cms-select"
              aria-label="Lọc trạng thái hội thoại"
            >
              <option value="">Tất cả</option>
              <option value="open">Đang mở</option>
              <option value="closed">Đã đóng</option>
            </select>
          </div>

          {loadingList && !conversations ? (
            <div style={{ color: "#6c7781", padding: "16px 0", fontSize: 13 }}>Đang tải...</div>
          ) : !conversations || conversations.data.length === 0 ? (
            <div style={{ color: "#6c7781", padding: "20px 4px", fontSize: 13 }}>Chưa có tin nhắn nào.</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 6, maxHeight: 520, overflowY: "auto" }}>
              {conversations.data.map((conv) => {
                const isSelected = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      border: `1px solid ${isSelected ? "#127a58" : "#e2e6ea"}`,
                      background: isSelected ? "#f2fbf8" : "#ffffff",
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      gap: 4,
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                      <strong style={{ fontSize: 13.5, color: "#2f3e42" }}>
                        {conv.sender_name}
                      </strong>
                      <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                        {conv.unread_admin_count > 0 && (
                          <span className="cms-badge cms-badge-red">{conv.unread_admin_count} mới</span>
                        )}
                        {conv.status === "closed" && (
                          <span className="cms-badge cms-badge-gray">Đóng</span>
                        )}
                      </div>
                    </div>
                    <div
                      className="cms-line-clamp-2"
                      style={{ fontSize: 12.5, color: "#55626c", lineHeight: 1.35 }}
                    >
                      {conv.last_message_preview || "—"}
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#6c7781" }}>
                      <span>{conv.member ? `Thành viên (${conv.member.mem_code})` : "Khách"}</span>
                      <span>{formatDateTime(conv.last_message_at)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {conversations && conversations.last_page > 1 && (
            <PaginationBar
              compact
              currentPage={conversations.current_page}
              lastPage={conversations.last_page}
              total={conversations.total}
              unitLabel="hội thoại"
              onPageChange={(nextPage) => setPage(nextPage)}
            />
          )}
        </div>

        {/* RIGHT: ACTIVE CONVERSATION THREAD */}
        <div className="cms-card" style={{ padding: 0, display: "flex", flexDirection: "column", minHeight: 520, maxHeight: 640 }}>
          {!activeConv ? (
            <div style={{ flex: 1, display: "grid", placeItems: "center", color: "#6c7781", padding: 24 }}>
              {loadingThread ? "Đang tải..." : "Chọn một hội thoại để xem và phản hồi."}
            </div>
          ) : (
            <>
              <div
                style={{
                  padding: "12px 16px",
                  borderBottom: "1px solid #e2e6ea",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  flexWrap: "wrap",
                  background: "#f8fafb",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: "#2f3e42" }}>
                    {activeConv.sender_name}{" "}
                    <span className={`cms-badge ${activeConv.status === "open" ? "cms-badge-green" : "cms-badge-gray"}`}>
                      {activeConv.status === "open" ? "Đang mở" : "Đã đóng"}
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: "#6c7781" }}>
                    {activeConv.member
                      ? [getVisibleMemberEmail(activeConv.member.email), activeConv.member.mem_code].filter(Boolean).join(" · ")
                      : getVisibleMemberEmail(activeConv.sender_email) || "Khách vãng lai"}
                  </div>
                </div>

                <div style={{ display: "flex", gap: 6 }}>
                  {canModerate && (
                    <button
                      type="button"
                      onClick={() => void handleToggleStatus()}
                      className="cms-btn cms-btn-secondary cms-btn-sm"
                    >
                      {activeConv.status === "open" ? <Lock size={13} /> : <Unlock size={13} />}
                      <span>{activeConv.status === "open" ? "Đóng" : "Mở lại"}</span>
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => void handleDelete()}
                      className="cms-btn cms-btn-danger cms-btn-sm"
                      title="Xóa hội thoại"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: 16,
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  background: "#fafafa",
                }}
              >
                {messages.map((msg) => {
                  const isAdmin = msg.sender_type === "admin";
                  return (
                    <div
                      key={msg.id}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: isAdmin ? "flex-end" : "flex-start",
                      }}
                    >
                      <div
                        style={{
                          maxWidth: "78%",
                          padding: "9px 12px",
                          background: isAdmin ? "#127a58" : "#ffffff",
                          color: isAdmin ? "#ffffff" : "#2f3e42",
                          border: isAdmin ? "none" : "1px solid #dfe4e9",
                          fontSize: 13.5,
                          lineHeight: 1.45,
                          whiteSpace: "pre-wrap",
                          wordBreak: "break-word",
                        }}
                      >
                        <div
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            marginBottom: 2,
                            color: isAdmin ? "rgba(255,255,255,0.85)" : "#127a58",
                          }}
                        >
                          {msg.sender_name}
                        </div>
                        {msg.image_url && (
                          <a
                            href={msg.image_url}
                            target="_blank"
                            rel="noreferrer"
                            title="Mở ảnh kích thước đầy đủ"
                            style={{ display: "block", marginBottom: msg.content ? 6 : 0 }}
                          >
                            <img
                              src={msg.image_url}
                              alt="Ảnh đính kèm"
                              style={{
                                maxWidth: 260,
                                maxHeight: 220,
                                width: "auto",
                                height: "auto",
                                objectFit: "contain",
                                display: "block",
                                background: "#ffffff",
                              }}
                            />
                          </a>
                        )}
                        {msg.content && <div>{msg.content}</div>}
                      </div>
                      <span style={{ fontSize: 11, color: "#6c7781", marginTop: 2 }}>
                        {formatDateTime(msg.created_at)}
                      </span>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {canReply && (
                <form
                  onSubmit={handleReply}
                  style={{
                    padding: 12,
                    borderTop: "1px solid #e2e6ea",
                    background: "#ffffff",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {activeConv.status === "closed" && (
                    <div style={{ fontSize: 12, color: "#6c7781" }}>
                      Hội thoại đang đóng — người dùng không thể nhắn mới cho tới khi bạn bấm <strong>Mở lại</strong> (hoặc gửi phản hồi).
                    </div>
                  )}

                  {replyImagePreview && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        padding: 6,
                        border: "1px solid #e2e6ea",
                        background: "#f8fafb",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
                        <img
                          src={replyImagePreview}
                          alt="Ảnh sắp gửi"
                          style={{ width: 42, height: 42, objectFit: "cover", border: "1px solid #dce1e6", flexShrink: 0 }}
                        />
                        <span style={{ fontSize: 12, color: "#4b5563", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {replyImageFile?.name || "Ảnh đính kèm"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={clearReplyImage}
                        className="cms-btn cms-btn-secondary cms-btn-sm"
                        aria-label="Bỏ chọn ảnh"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}

                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      ref={replyFileRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      style={{ display: "none" }}
                      onChange={(e) => pickReplyImage(e.target.files?.[0])}
                    />
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => replyFileRef.current?.click()}
                      className="cms-btn cms-btn-secondary"
                      title="Gửi hình ảnh"
                      aria-label="Đính kèm hình ảnh"
                    >
                      <ImagePlus size={15} />
                    </button>
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      onPaste={(e) => {
                        const fileItem = Array.from(e.clipboardData.items).find((item) =>
                          item.type.startsWith("image/")
                        );
                        if (fileItem) {
                          const pasted = fileItem.getAsFile();
                          if (pasted) {
                            e.preventDefault();
                            pickReplyImage(pasted);
                          }
                        }
                      }}
                      placeholder="Nhập tin nhắn phản hồi người dùng..."
                      className="cms-input"
                      maxLength={2000}
                    />
                    <button type="submit" disabled={sending || (!replyText.trim() && !replyImageFile)} className="cms-btn cms-btn-primary">
                      <Send size={14} />
                      <span>{sending ? "Đang gửi..." : "Gửi"}</span>
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
