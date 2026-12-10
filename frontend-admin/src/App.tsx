import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./lib/auth";
import { AdminLayout } from "./components/AdminLayout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { ArticlesPage } from "./pages/ArticlesPage";
import { ArticleFormPage } from "./pages/ArticleFormPage";
import { CategoriesPage } from "./pages/CategoriesPage";
import { TagsPage } from "./pages/TagsPage";
import { CommentsPage } from "./pages/CommentsPage";
import { ChatsPage } from "./pages/ChatsPage";
import { BannersPage } from "./pages/BannersPage";
import { NewsletterPage } from "./pages/NewsletterPage";
import { UsersPage } from "./pages/UsersPage";
import { RolesPage } from "./pages/RolesPage";
import { MembersPage } from "./pages/MembersPage";
import { LogsPage } from "./pages/LogsPage";
import { RssSourcesPage } from "./pages/RssSourcesPage";

function RequireStaff({
  children,
  permissions,
}: {
  children: React.ReactNode;
  permissions?: string[];
}) {
  const { user, loading, hasPermission } = useAuth();

  if (loading) {
    return <div style={{ padding: 32, color: "#6c7781" }}>Đang kiểm tra phiên đăng nhập...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (permissions && permissions.length > 0 && !hasPermission(...permissions)) {
    return (
      <div className="cms-alert-err">
        Tài khoản của bạn ({user.roles?.map((r) => r.title).join(", ") || user.role?.name || "Nhân sự"}) chưa được cấp quyền truy cập chức năng này.
      </div>
    );
  }

  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <RequireStaff>
                <AdminLayout />
              </RequireStaff>
            }
          >
            <Route index element={<DashboardPage />} />
            <Route
              path="articles"
              element={
                <RequireStaff permissions={["articles.manage"]}>
                  <ArticlesPage />
                </RequireStaff>
              }
            />
            <Route
              path="articles/new"
              element={
                <RequireStaff permissions={["articles.add"]}>
                  <ArticleFormPage />
                </RequireStaff>
              }
            />
            <Route
              path="articles/:id"
              element={
                <RequireStaff permissions={["articles.manage", "articles.edit"]}>
                  <ArticleFormPage />
                </RequireStaff>
              }
            />
            <Route
              path="rss-sources"
              element={
                <RequireStaff permissions={["articles.manage"]}>
                  <RssSourcesPage />
                </RequireStaff>
              }
            />
            <Route
              path="categories"
              element={
                <RequireStaff permissions={["categories.manage"]}>
                  <CategoriesPage />
                </RequireStaff>
              }
            />
            <Route
              path="tags"
              element={
                <RequireStaff permissions={["tags.manage"]}>
                  <TagsPage />
                </RequireStaff>
              }
            />
            <Route
              path="comments"
              element={
                <RequireStaff permissions={["comments.manage"]}>
                  <CommentsPage />
                </RequireStaff>
              }
            />
            <Route
              path="chats"
              element={
                <RequireStaff permissions={["comments.manage", "admins.manage"]}>
                  <ChatsPage />
                </RequireStaff>
              }
            />
            <Route
              path="banners"
              element={
                <RequireStaff permissions={["banners.manage"]}>
                  <BannersPage />
                </RequireStaff>
              }
            />
            <Route
              path="newsletter"
              element={
                <RequireStaff permissions={["newsletter.manage"]}>
                  <NewsletterPage />
                </RequireStaff>
              }
            />
            <Route
              path="roles"
              element={
                <RequireStaff permissions={["roles.manage"]}>
                  <RolesPage />
                </RequireStaff>
              }
            />
            <Route
              path="users"
              element={
                <RequireStaff permissions={["admins.manage"]}>
                  <UsersPage />
                </RequireStaff>
              }
            />
            <Route
              path="members"
              element={
                <RequireStaff permissions={["members.manage"]}>
                  <MembersPage />
                </RequireStaff>
              }
            />
            <Route
              path="logs"
              element={
                <RequireStaff permissions={["logs.manage"]}>
                  <LogsPage />
                </RequireStaff>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
