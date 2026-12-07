import { useCallback, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { adminApi, downloadAuthenticatedCsv, formatDateTime, peekAdminCache } from "../lib/api";
import type { NewsletterSubscriber, Paginated } from "../lib/types";
import { StatusBadge } from "../components/StatusBadge";
import { PaginationBar } from "../components/PaginationBar";

export function NewsletterPage() {
  const initialCache = peekAdminCache<{ subscribers: Paginated<NewsletterSubscriber> }>(
    "/admin/newsletter?page=1&per_page=20"
  );
  const [subscribers, setSubscribers] = useState<Paginated<NewsletterSubscriber> | null>(
    () => initialCache?.subscribers ?? null
  );
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(() => !initialCache?.subscribers);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => window.clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(page), per_page: "20" });
      if (statusFilter) qs.set("status", statusFilter);
      if (debouncedSearch) qs.set("search", debouncedSearch);

      const res = await adminApi<{ subscribers: Paginated<NewsletterSubscriber> }>(
        `/admin/newsletter?${qs.toString()}`
      );
      setSubscribers(res.subscribers);
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Không thể tải danh sách Newsletter." });
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, debouncedSearch]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

  const handleToggle = async (sub: NewsletterSubscriber) => {
    const nextStatus = sub.status === "active" ? "unsubscribed" : "active";
    setFeedback(null);
    try {
      await adminApi(`/admin/newsletter/${sub.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      setFeedback({ ok: true, text: `Đã cập nhật ${sub.email}.` });
      await load();
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Cập nhật thất bại." });
    }
  };

  const handleExport = async () => {
    setFeedback(null);
    try {
      await downloadAuthenticatedCsv("/admin/newsletter/export", "newsup-newsletter-subscribers.csv");
    } catch (err) {
      setFeedback({ ok: false, text: err instanceof Error ? err.message : "Xuất CSV thất bại." });
    }
  };

  return (
    <div>
      <div className="cms-page-header">
        <h1 className="cms-page-title">Danh sách Đăng ký Bản tin (Newsletter)</h1>
        <button type="button" onClick={() => void handleExport()} className="cms-btn cms-btn-primary">
          <Download size={16} />
          <span>Xuất CSV</span>
        </button>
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
            placeholder="Tìm theo email..."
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
            <option value="active">Đang hoạt động</option>
            <option value="unsubscribed">Đã hủy đăng ký</option>
          </select>
        </div>
      </div>

      {feedback && (
        <div className={feedback.ok ? "cms-alert-ok" : "cms-alert-err"} style={{ marginBottom: 14 }}>
          {feedback.text}
        </div>
      )}

      <div className="cms-card">
        {loading && !subscribers ? (
          <div className="cms-skeleton-panel" style={{ border: 0, padding: 0 }}>
            <div className="cms-skeleton-bar" style={{ width: "40%" }} />
            <div className="cms-skeleton-bar" style={{ width: "100%", height: 150 }} />
          </div>
        ) : !subscribers || subscribers.data.length === 0 ? (
          <div style={{ color: "#6c7781" }}>Chưa có email đăng ký nào.</div>
        ) : (
          <>
            <div className={loading ? "cms-table-wrap cms-updating" : "cms-table-wrap"}>
              <table className="cms-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Trạng thái</th>
                    <th>Thời gian đăng ký</th>
                    <th style={{ textAlign: "right" }}>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {subscribers.data.map((s) => (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 600 }}>{s.email}</td>
                      <td>
                        <StatusBadge status={s.status} />
                      </td>
                      <td style={{ color: "#6c7781" }}>{formatDateTime(s.subscribed_at)}</td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          type="button"
                          onClick={() => void handleToggle(s)}
                          className="cms-btn cms-btn-secondary cms-btn-sm"
                        >
                          {s.status === "active" ? "Hủy kích hoạt" : "Kích hoạt lại"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <PaginationBar
              currentPage={subscribers.current_page}
              lastPage={subscribers.last_page}
              total={subscribers.total}
              unitLabel="email"
              onPageChange={(nextPage) => setPage(nextPage)}
            />
          </>
        )}
      </div>
    </div>
  );
}
