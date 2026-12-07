import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminApi, formatDateTime, peekAdminCache } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { DashboardPayload } from "../lib/types";
import { StatusBadge } from "../components/StatusBadge";

export function DashboardPage() {
  const { hasPermission } = useAuth();
  const canEditorial = hasPermission("articles.update");
  const canComments = hasPermission("comments.manage");
  const canNewsletter = hasPermission("newsletter.manage");
  const [data, setData] = useState<DashboardPayload | null>(
    () => peekAdminCache<DashboardPayload>("/admin/dashboard") ?? null
  );
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(() => !peekAdminCache<DashboardPayload>("/admin/dashboard"));

  useEffect(() => {
    adminApi<DashboardPayload>("/admin/dashboard")
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : "Không thể tải thống kê."))
      .finally(() => setLoading(false));
  }, []);

  if (loading && !data) {
    return (
      <div>
        <div className="cms-page-header">
          <h1 className="cms-page-title">Tổng quan</h1>
        </div>
        <div className="cms-skeleton-panel">
          <div className="cms-skeleton-bar" style={{ width: "36%" }} />
          <div className="cms-skeleton-bar" style={{ width: "100%", height: 72 }} />
          <div className="cms-skeleton-bar" style={{ width: "100%", height: 140 }} />
        </div>
      </div>
    );
  }
  if (!data) return <div className="cms-alert-err">{error || "Không có dữ liệu."}</div>;

  const { stats, recentArticles, topViewedArticles, pendingComments } = data;

  return (
    <div>
      <div className="cms-page-header">
        <h1 className="cms-page-title">Tổng quan</h1>
      </div>

      <div className="cms-stat-grid">
        <div className="cms-stat-card">
          <div className="cms-stat-label">Tổng bài viết</div>
          <div className="cms-stat-value">{stats.articles_total}</div>
        </div>
        <div className="cms-stat-card">
          <div className="cms-stat-label">Đã xuất bản</div>
          <div className="cms-stat-value" style={{ color: "#127a58" }}>{stats.articles_published}</div>
        </div>
        <div className="cms-stat-card">
          <div className="cms-stat-label">Chờ duyệt</div>
          <div className="cms-stat-value" style={{ color: "#8a4f00" }}>{stats.articles_draft}</div>
        </div>
        <div className="cms-stat-card">
          <div className="cms-stat-label">Tổng lượt xem</div>
          <div className="cms-stat-value">{stats.total_views.toLocaleString("vi-VN")}</div>
        </div>
        {canComments && (
          <div className="cms-stat-card">
            <div className="cms-stat-label">Bình luận chờ duyệt</div>
            <div className="cms-stat-value" style={{ color: stats.pending_comments > 0 ? "#d94343" : "#2f3e42" }}>
              {stats.pending_comments}
            </div>
          </div>
        )}
        {canNewsletter && (
          <div className="cms-stat-card">
            <div className="cms-stat-label">Đăng ký Newsletter</div>
            <div className="cms-stat-value">{stats.active_subscribers}</div>
          </div>
        )}
      </div>

      <div className="cms-grid-2">
        <div className="cms-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 16, color: "#2f3e42" }}>Bài viết cập nhật gần đây</h2>
            <Link to="/articles" style={{ color: "#127a58", fontWeight: 600, fontSize: 13 }}>
              Xem tất cả →
            </Link>
          </div>
          <div className="cms-table-wrap">
            <table className="cms-table">
              <thead>
                <tr>
                  <th>Tiêu đề</th>
                  <th>Chuyên mục</th>
                  <th>Trạng thái</th>
                  <th>Cập nhật</th>
                </tr>
              </thead>
              <tbody>
                {recentArticles.map((art) => (
                  <tr key={art.id}>
                    <td>
                      <Link to={`/articles/${art.id}`} style={{ fontWeight: 600, color: "#2f3e42" }}>
                        {art.title}
                      </Link>
                    </td>
                    <td>{art.category?.name || "—"}</td>
                    <td>
                      <StatusBadge status={art.status} />
                    </td>
                    <td style={{ whiteSpace: "nowrap", color: "#6c7781" }}>{formatDateTime(art.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="cms-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 16, color: "#2f3e42" }}>
              {canEditorial ? "Bài viết xem nhiều nhất" : "Bài viết xem nhiều của bạn"}
            </h2>
            <span style={{ fontSize: 12.5, color: "#6c7781" }}>
              {stats.featured_count} nổi bật · {stats.hot_count} tin hot
            </span>
          </div>
          <div className="cms-table-wrap">
            <table className="cms-table">
              <thead>
                <tr>
                  <th>Tiêu đề</th>
                  <th>Lượt xem</th>
                  <th>Bình luận</th>
                </tr>
              </thead>
              <tbody>
                {topViewedArticles.map((art) => (
                  <tr key={art.id}>
                    <td>
                      <Link to={`/articles/${art.id}`} style={{ fontWeight: 600, color: "#2f3e42" }}>
                        {art.title}
                      </Link>
                    </td>
                    <td>{art.view_count.toLocaleString("vi-VN")}</td>
                    <td>{art.comment_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {canComments && (
        <div className="cms-card" style={{ marginTop: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: 16, color: "#2f3e42" }}>Bình luận đang chờ kiểm duyệt</h2>
            <Link to="/comments" style={{ color: "#127a58", fontWeight: 600, fontSize: 13 }}>
              Đi tới duyệt bình luận →
            </Link>
          </div>
          {pendingComments.length === 0 ? (
            <p style={{ margin: 0, color: "#6c7781" }}>Không có bình luận nào đang chờ duyệt.</p>
          ) : (
            <div className="cms-table-wrap">
              <table className="cms-table">
                <thead>
                  <tr>
                    <th>Người gửi</th>
                    <th>Nội dung</th>
                    <th>Bài viết</th>
                    <th>Thời gian</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingComments.map((c) => (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 600 }}>{c.user?.full_name || c.guest_name || "Độc giả"}</td>
                      <td>{c.content}</td>
                      <td>{c.article?.title || "—"}</td>
                      <td style={{ whiteSpace: "nowrap", color: "#6c7781" }}>{formatDateTime(c.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
