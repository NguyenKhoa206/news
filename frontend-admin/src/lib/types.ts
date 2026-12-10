export type RoleCode = "admin" | "editor" | "author" | "reader" | "member" | (string & {});

export type PermissionAction = "manage" | "add" | "edit" | "del" | "update";

export interface RoleSummary {
  id: number;
  title: string;
  name: string;
  slug: string;
}

export interface Role {
  id: number;
  code: RoleCode;
  name: string;
  title?: string;
  slug?: string;
  description?: string | null;
  permissions_count?: number;
  admins_count?: number;
  permission_ids?: number[];
  permission_slugs?: string[];
  created_at?: string | null;
  updated_at?: string | null;
}

export interface PermissionItem {
  id: number;
  name: string;
  slug: string;
  action: PermissionAction;
}

export interface PermissionModuleGroup {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  actions: Partial<Record<PermissionAction, PermissionItem>>;
  permissions: PermissionItem[];
}

export interface PermissionParentGroup {
  id: number;
  name: string;
  slug: string;
  description?: string | null;
  modules: PermissionModuleGroup[];
}

export interface User {
  id: number;
  account_type?: "admin" | "member";
  role_id?: number | null;
  role_ids?: number[];
  username: string;
  email: string;
  display_name?: string;
  full_name: string;
  avatar?: string | null;
  avatar_url?: string | null;
  phone?: string | null;
  bio?: string | null;
  is_default?: boolean;
  status: "active" | "locked" | "pending";
  last_login_at?: string | null;
  created_at?: string | null;
  role?: Role | null;
  roles?: RoleSummary[];
  permissions?: string[];
}

export interface MemberItem {
  id: number;
  username: string;
  mem_code: string;
  email: string;
  full_name: string;
  oauth_provider?: "google" | "facebook" | string | null;
  avatar?: string | null;
  phone?: string | null;
  gender?: "male" | "female" | "other" | null;
  bio?: string | null;
  is_default?: boolean;
  status: "active" | "locked" | "pending";
  comments_count?: number;
  last_login_at?: string | null;
  created_at?: string | null;
}

export interface Category {
  id: number;
  parent_id: number | null;
  name: string;
  slug: string;
  description?: string | null;
  display_order: number;
  show_on_menu: boolean;
  show_on_home: boolean;
  is_active: boolean;
  articles_count?: number;
  parent?: { id: number; name: string; slug: string } | null;
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
  articles_count?: number;
}

export interface Article {
  id: number;
  category_id: number;
  author_id: number;
  title: string;
  slug: string;
  summary?: string | null;
  content: string;
  thumbnail_url?: string | null;
  video_url?: string | null;
  seo_title?: string | null;
  seo_description?: string | null;
  seo_keywords?: string | null;
  status: "draft" | "published" | "hidden";
  is_featured: boolean;
  featured_order: number;
  category_order?: number;
  is_hot: boolean;
  hot_order?: number;
  view_count: number;
  comment_count: number;
  published_at?: string | null;
  updated_at?: string;
  category?: { id: number; name: string; slug: string };
  author?: { id: number; username: string; full_name: string };
  tags?: Tag[];
}

export interface CommentItem {
  id: number;
  article_id: number;
  user_id?: number | null;
  parent_id?: number | null;
  guest_name?: string | null;
  guest_email?: string | null;
  content: string;
  status: "pending" | "approved" | "rejected" | "hidden";
  created_at: string;
  article?: { id: number; title: string; slug: string };
  user?: { id: number; full_name: string; username: string } | null;
  parent?: { id: number; content: string } | null;
}

export interface Banner {
  id: number;
  title: string;
  image_url: string;
  target_url?: string | null;
  position: "header_top" | "home_middle" | "sidebar_top" | "sidebar_bottom" | "article_bottom";
  display_order: number;
  is_active: boolean;
  start_at?: string | null;
  end_at?: string | null;
}

export interface NewsletterSubscriber {
  id: number;
  email: string;
  status: "active" | "unsubscribed";
  subscribed_at?: string | null;
  unsubscribed_at?: string | null;
}

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface AdminLogFilterAdmin {
  id: number;
  username: string;
  display_name: string;
}

export interface AdminLogItem {
  id: number;
  admin_id: number | null;
  member_id?: number | null;
  actor_type?: "admin" | "member" | "guest" | "system";
  actor_name?: string | null;
  actor_role?: string | null;
  module: string;
  action: string;
  entity_type?: string | null;
  entity_id?: number | null;
  summary?: string | null;
  old_values?: Record<string, unknown> | null;
  new_values?: Record<string, unknown> | null;
  created_at: string;
  admin?: AdminLogFilterAdmin | null;
  member?: { id: number; username: string; full_name: string; mem_code: string } | null;
}

export interface HeroSlotItem {
  slot: number;
  side: "left" | "right";
  label: string;
  article: Article | null;
}

export interface HomeSectionArticle extends Article {
  position_index?: number;
  page_number?: number;
  position_side?: "left" | "right" | "grid";
  position_label?: string;
}

export interface HomeSectionPlacement {
  id: number;
  name: string;
  slug: string;
  parent_id?: number | null;
  parent_name?: string | null;
  show_on_home?: boolean;
  layout: "grid_4" | "asymmetric_1_4" | "vertical_6" | "grid_2";
  layout_label: string;
  limit: number;
  per_page?: number;
  total_pages?: number;
  total_published?: number;
  articles: HomeSectionArticle[];
}

export interface ArticlePlacementPayload {
  hero: {
    left: HeroSlotItem[];
    right_1: HeroSlotItem;
    right_2: HeroSlotItem;
    overflow: Article[];
  };
  hot: {
    items: Article[];
    overflow_count: number;
  };
  most_viewed: {
    items: Article[];
    limit: number;
  };
  latest: {
    items: Article[];
    limit: number;
  };
  sections: HomeSectionPlacement[];
  other_categories?: HomeSectionPlacement[];
  category_pages?: HomeSectionPlacement[];
  subpage_sidebar?: {
    featured: Article[];
    latest: Article[];
    video: Article | null;
    video_count: number;
    sidebar_banners: Array<{
      id: number;
      title: string;
      image_url: string;
      target_url?: string | null;
      display_order: number;
    }>;
    active_subscribers: number;
  };
  candidates: Article[];
}

export interface DashboardPayload {
  stats: {
    articles_total: number;
    articles_published: number;
    articles_draft: number;
    articles_hidden: number;
    featured_count: number;
    hot_count: number;
    total_views: number;
    pending_comments: number;
    approved_comments: number;
    categories_count: number;
    tags_count: number;
    active_banners: number;
    active_subscribers: number;
    admins_count?: number;
    members_count?: number;
    roles_count?: number;
    users_count: number;
  };
  recentArticles: Article[];
  topViewedArticles: Article[];
  pendingComments: CommentItem[];
}
