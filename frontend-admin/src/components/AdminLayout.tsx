import { useEffect, useLayoutEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ExternalLink,
  FileText,
  FolderTree,
  History,
  Image,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  MessageSquare,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { prefetchAdminRoute } from "../lib/api";
import { useAuth } from "../lib/auth";

export function AdminLayout() {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    if (!location.pathname.startsWith("/articles")) {
      window.sessionStorage.removeItem("newsup_articles_return_url");
    }
  }, [location.pathname]);

  useEffect(() => {
    if (!sidebarOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  const portalUrl = `${window.location.protocol}//${window.location.hostname}:3000`;

  const navGroups: Array<{
    title: string;
    items: Array<{ to: string; label: string; icon: typeof LayoutDashboard; end?: boolean; show: boolean }>;
  }> = [
    {
      title: "Bảng điều khiển",
      items: [
        { to: "/", label: "Tổng quan", icon: LayoutDashboard, end: true, show: true },
      ],
    },
    {
      title: "Nội dung & Hiển thị",
      items: [
        { to: "/articles", label: "Bài viết & Vị trí", icon: FileText, show: hasPermission("articles.manage") },
        { to: "/categories", label: "Chuyên mục", icon: FolderTree, show: hasPermission("categories.manage") },
        { to: "/tags", label: "Thẻ bài viết", icon: Tag, show: hasPermission("tags.manage") },
      ],
    },
    {
      title: "Tương tác & Quảng cáo",
      items: [
        { to: "/comments", label: "Duyệt bình luận", icon: MessageSquare, show: hasPermission("comments.manage") },
        { to: "/chats", label: "Tin nhắn hỗ trợ", icon: MessageCircle, show: hasPermission("comments.manage", "admins.manage") },
        { to: "/banners", label: "Banner quảng cáo", icon: Image, show: hasPermission("banners.manage") },
        { to: "/newsletter", label: "Bản tin Newsletter", icon: Mail, show: hasPermission("newsletter.manage") },
      ],
    },
    {
      title: "Hệ thống & Phân quyền",
      items: [
        { to: "/roles", label: "Vai trò & Phân quyền", icon: ShieldCheck, show: hasPermission("roles.manage") },
        { to: "/users", label: "Quản trị viên", icon: Users, show: hasPermission("admins.manage") },
        { to: "/members", label: "Độc giả", icon: UserCheck, show: hasPermission("members.manage") },
        { to: "/logs", label: "Lịch sử thay đổi", icon: History, show: hasPermission("logs.manage") },
      ],
    },
  ]
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.show),
    }))
    .filter((group) => group.items.length > 0);

  const handleLogout = async () => {
    setSidebarOpen(false);
    await logout();
    navigate("/login");
  };

  return (
    <div className="cms-shell">
      {sidebarOpen && (
        <div
          className="cms-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside className={`cms-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="cms-sidebar-brand">
          <div className="cms-logo-text">
            NEWS<span>UP</span> CMS
          </div>
          <button
            type="button"
            className="cms-mobile-menu-btn cms-btn-sm"
            style={{ background: "transparent", border: 0, color: "#fff", cursor: "pointer" }}
            onClick={() => setSidebarOpen(false)}
            aria-label="Đóng menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="cms-nav" aria-label="Menu quản trị CMS">
          {navGroups.map((group) => (
            <div key={group.title} className="cms-nav-group">
              <div className="cms-nav-group-title">{group.title}</div>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onMouseEnter={() => prefetchAdminRoute(item.to)}
                    onFocus={() => prefetchAdminRoute(item.to)}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) => `cms-nav-link ${isActive ? "active" : ""}`}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div
          style={{
            padding: "12px 16px",
            borderTop: "1px solid rgba(255,255,255,0.08)",
            background: "var(--cms-sidebar-dark)",
            fontSize: "12.5px",
            flexShrink: 0,
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div>
            <div style={{ fontWeight: 700, color: "#fff" }}>{user?.display_name || user?.full_name}</div>
            <div style={{ color: "#9eb1b8", marginTop: 2 }}>
              {user?.roles?.[0]?.title || user?.role?.name || "Nhân sự"}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLogout()}
            className="cms-sidebar-logout-btn"
          >
            <LogOut size={15} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="cms-main">
        <header className="cms-topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              className="cms-btn cms-btn-secondary cms-btn-sm cms-mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Mở menu"
            >
              <Menu size={16} />
            </button>
            <span style={{ fontWeight: 700, color: "#2f3e42" }}>
              Quản trị NewsUp
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <a
              href={portalUrl}
              target="_blank"
              rel="noreferrer"
              className="cms-btn cms-btn-secondary cms-btn-sm"
            >
              <ExternalLink size={14} />
              <span>Xem trang tin</span>
            </a>
          </div>
        </header>

        <main className="cms-content">
          <div key={location.pathname} className="cms-page-stage">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
