export interface Role {
  id: number;
  code: string;
  name: string;
}

export interface User {
  id: number;
  account_type?: "admin" | "member";
  mem_code?: string | null;
  role_id?: number | null;
  username: string;
  email: string;
  display_name?: string;
  full_name: string;
  oauth_provider?: "google" | "facebook" | string | null;
  avatar_url?: string | null;
  phone?: string | null;
  gender?: "male" | "female" | "other" | null;
  bio?: string | null;
  status: "active" | "locked" | "pending";
  last_login_at?: string | null;
  created_at?: string | null;
  role?: Role | null;
  roles?: Array<{ id: number; title: string; name: string; slug: string }>;
  permissions?: string[];
}

export interface Category {
  id: number;
  parent_id?: number | null;
  name: string;
  slug: string;
  description?: string | null;
  display_order?: number;
  children?: Category[];
  parent?: { id: number; name: string; slug: string } | null;
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
  articles_count?: number;
}

export interface ArticleCard {
  id: number;
  category_id: number;
  author_id: number;
  title: string;
  slug: string;
  summary?: string | null;
  thumbnail_url?: string | null;
  video_url?: string | null;
  status: "draft" | "published" | "hidden";
  is_featured: boolean;
  featured_order: number;
  is_hot: boolean;
  view_count: number;
  comment_count: number;
  published_at: string | null;
  category?: { id: number; name: string; slug: string; parent_id?: number | null; parent?: { id: number; name: string; slug: string } | null };
  author?: { id: number; username: string; full_name: string; bio?: string | null; avatar_url?: string | null };
}

export interface ArticleDetail extends ArticleCard {
  content: string;
  tags?: Tag[];
}

export interface CommentNode {
  id: number;
  article_id: number;
  parent_id: number | null;
  author_name: string;
  author_role: string;
  content: string;
  created_at: string;
  replies: CommentNode[];
}

export interface Banner {
  id: number;
  title: string;
  image_url: string;
  target_url?: string | null;
  position: string;
  display_order: number;
}

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export interface SubpageSidebarPayload {
  featuredArticles: ArticleCard[];
  latestArticles: ArticleCard[];
  sidebarBanners: Banner[];
  latestVideoArticle: ArticleCard | null;
}

export interface HomePayload {
  menuCategories: Category[];
  heroArticles: ArticleCard[];
  homeSections: Array<{
    id: number;
    name: string;
    slug: string;
    articles: ArticleCard[];
  }>;
  hotArticles: ArticleCard[];
  mostViewedArticles: ArticleCard[];
  latestArticles: ArticleCard[];
  banners: {
    header_top: Banner[];
    home_middle: Banner[];
    sidebar_top: Banner[];
  };
}

export interface UserCommentItem {
  id: number;
  article_id: number;
  content: string;
  status: "pending" | "approved" | "rejected" | "hidden";
  created_at: string;
  article?: {
    id: number;
    title: string;
    slug: string;
  } | null;
}
