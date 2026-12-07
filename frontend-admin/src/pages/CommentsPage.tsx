import React, { useCallback, useEffect, useState } from "react";
import { Check, EyeOff, MessageSquare, Trash2, XCircle } from "lucide-react";
import { adminApi, formatDateTime, peekAdminCache } from "../lib/api";
import type { CommentItem, Paginated } from "../lib/types";
import { StatusBadge } from "../components/StatusBadge";
import { PaginationBar } from "../components/PaginationBar";

export function CommentsPage() {
  const initialCache = peekAdminCache<{ comments: Paginated<CommentItem> }>("/admin/comments?page=1&per_page=15");
  const [comments, setComments] = useState<Paginated<CommentItem> | null>(() => initialCache?.comments ?? null);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(() => !initialCache?.comments);
  const [replyingId, setReplyingId] = useState<number | null>(null);
  const [replyText, setReplyText] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "15" });
      if (statusFilter) qs.set("status", statusFilter);
      if (debouncedSearch) qs.set("search", debouncedSearch);

      const res = await adminApi<{ comments: Paginated<CommentItem> }>(`/admin/comments?${qs.toString()}`);
      setComments(res.comments);
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải bình luận." });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const handleModerate = async (id: number, status: "approved" | "hidden" | "rejected") => {
    setFeedback(null);
    try {
      await adminApi(`/admin/comments/${id}/moderate`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      if (replyingId === id && status !== "approved") {
        setReplyingId(null);
        setReplyText("");
      }
      setFeedback({ ok: true, text: "Đã cập nhật trạng thái bình luận." });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Cập nhật thất bại." });
    }
  };

  const handleReplySubmit = async (id: number) => {
    if (!replyText.trim()) return;
    setFeedback(null);
    try {
      await adminApi(`/admin/comments/${id}/reply`, {
        method: "POST",
        body: JSON.stringify({ content: replyText.trim() }),
      });
      setReplyingId(null);
      setReplyText("");
      setFeedback({ ok: true, text: "Đã gửi phản hồi chính thức của tòa soạn." });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Gửi phản hồi thất bại." });
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Xóa bình luận này?")) return;
    setFeedback(null);
    try {
      await adminApi(`/admin/comments/${id}`, { method: "DELETE" });
      setFeedback({ ok: true, text: "Đã xóa bình luận." });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Xóa thất bại." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <h1 className="cms-page-title">Kiểm duyệt Bình luận</h1>
      </div>

      <div className="cms-card" style={{ marginBottom: 16 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Tìm theo nội dung, tên hoặc email độc giả..."
            className="cms-input"
          />

          <select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="cms-select"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="pending">Chờ duyệt</option>
            <option value="approved">Đã duyệt</option>
            <option value="hidden">Đã ẩn</option>
            <option value="rejected">Từ chối</option>
          </select>
        </div>
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-card">
        {loading && !comments ? (
          <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
            <div className="cms-skeleton-bar" style={{ width: "42%" }} />
            <div className="cms-skeleton-bar" style={{ width: "100%", height: 160 }} />
          </div>
        ) : !comments || comments.data.length === 0 ? (
          <div style={{ color: "#6c7781" }}>Không có bình luận nào.</div>
        ) : (
          <>
            <div className={loading ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
              <table className="cms-table">
                <thead>
                  <tr>
                    <th>Độc giả</th>
                    <th>Nội dung bình luận &amp; Bài viết</th>
                    <th>Trạng thái</th>
                    <th>Thời gian</th>
                    <th style={{ textAlign: "right" }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {comments.data.map((c) => (
                    <React.Fragment key={c.id}>
                      <tr>
                        <td>
                          <strong>{c.user?.full_name || c.guest_name || "Độc giả"}</strong>
                          {c.guest_email && (
                            <div style={{ fontSize: 12, color: "#6c7781" }}>{c.guest_email}</div>
                          )}
                        </td>
                        <td>
                          <div style={{ marginBottom: 4 }}>{c.content}</div>
                          {c.article && (
                            <div style={{ fontSize: 12, color: "#6c7781" }}>
                              Bài: <strong>{c.article.title}</strong>
                            </div>
                          )}
                        </td>
                        <td>
                          <StatusBadge status={c.status} />
                        </td>
                        <td style={{ whiteSpace: "nowrap", color: "#6c7781" }}>{formatDateTime(c.created_at)}</td>
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                          <div style={{ display: "inline-flex", gap: 6 }}>
                            {c.status !== "approved" && (
                              <button
                                type="button"
                                onClick={() => void handleModerate(c.id, "approved")}
                                className="cms-btn cms-btn-primary cms-btn-sm"
                                title="Duyệt hiển thị"
                                aria-label="Duyệt bình luận"
                              >
                                <Check size={14} />
                              </button>
                            )}
                            {c.status === "approved" && (
                              <button
                                type="button"
                                onClick={() => void handleModerate(c.id, "hidden")}
                                className="cms-btn cms-btn-secondary cms-btn-sm"
                                title="Ẩn bình luận"
                                aria-label="Ẩn bình luận"
                              >
                                <EyeOff size={14} />
                              </button>
                            )}
                            {c.status === "pending" && (
                              <button
                                type="button"
                                onClick={() => void handleModerate(c.id, "rejected")}
                                className="cms-btn cms-btn-secondary cms-btn-sm"
                                title="Từ chối"
                                aria-label="Từ chối bình luận"
                              >
                                <XCircle size={14} />
                              </button>
                            )}
                            {c.status === "approved" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setReplyingId(replyingId === c.id ? null : c.id);
                                  setReplyText("");
                                }}
                                className="cms-btn cms-btn-secondary cms-btn-sm"
                                title="Trả lời bình luận"
                                aria-label="Trả lời bình luận"
                              >
                                <MessageSquare size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => void handleDelete(c.id)}
                              className="cms-btn cms-btn-danger cms-btn-sm"
                              title="Xóa bình luận"
                              aria-label="Xóa bình luận"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                      {c.status === "approved" && replyingId === c.id && (
                        <tr>
                          <td colSpan={5} style={{ background: "#f8fafb" }}>
                            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                              <input
                                type="text"
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value)}
                                placeholder="Nhập phản hồi từ Ban biên tập..."
                                className="cms-input"
                              />
                              <button
                                type="button"
                                onClick={() => void handleReplySubmit(c.id)}
                                className="cms-btn cms-btn-primary cms-btn-sm"
                              >
                                Gửi trả lời
                              </button>
                              <button
                                type="button"
                                onClick={() => setReplyingId(null)}
                                className="cms-btn cms-btn-secondary cms-btn-sm"
                              >
                                Hủy
                              </button>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              currentPage={comments.current_page}
              lastPage={comments.last_page}
              total={comments.total}
              unitLabel="bình luận"
              onPageChange={(nextPage) => setPage(nextPage)}
            />
          </>
        )}
      </div>
    </div>
  );
}
