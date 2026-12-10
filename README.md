# NewsUp

[![PHP](https://img.shields.io/badge/PHP-%5E8.2-777BB4?logo=php&logoColor=white)](./backend/composer.json)
[![Laravel](https://img.shields.io/badge/Laravel-12-FF2D20?logo=laravel&logoColor=white)](./backend/composer.json)
[![Next.js](https://img.shields.io/badge/Next.js-16.4.6-000000?logo=nextdotjs&logoColor=white)](./frontend-user/package.json)
[![React](https://img.shields.io/badge/React-19.3-61DAFB?logo=react&logoColor=black)](./frontend-admin/package.json)
[![Redis](https://img.shields.io/badge/Redis-Cache%20%26%20Views-DC382D?logo=redis&logoColor=white)](./docker-compose.yml)
[![Meilisearch](https://img.shields.io/badge/Meilisearch-v1.12-FF5CAA?logo=meilisearch&logoColor=white)](./docker-compose.yml)

A full-stack digital news portal and editorial CMS built with a decoupled three-tier architecture: **Laravel 12 REST API + Reverb WebSocket**, **Next.js 16 App Router Reader Portal**, and **React 19 Vite Admin CMS**.

---

## Table of Contents

- [Architecture](#architecture)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Configuration](#configuration)
- [API Reference](#api-reference)
- [Project Structure](#project-structure)
- [Testing & Verification](#testing--verification)
- [Default Accounts](#default-accounts)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

---

## Architecture

```mermaid
flowchart LR
    Reader["Reader Browser (:3000)"] --> Next["frontend-user (Next.js 16 ISR/SSG)"]
    Editor["Admin / Editor Browser (:5173)"] --> Vite["frontend-admin (React 19 + Vite 8)"]

    Next -->|"/api/v1 & /storage rewrite"| API["backend (Laravel 12 API :8000)"]
    Vite -->|"/api & /storage proxy"| API

    Reader <-->|"WebSocket :8080"| Reverb["Laravel Reverb Server"]
    Editor <-->|"Private Channel WS :8080"| Reverb
    API -->|"Broadcast Events"| Reverb

    API --> MySQL[("MySQL / MariaDB (newsup_db)")]
    API --> Redis[("Redis Cache & View Buffer (:6379)")]
    API --> Meili[("Meilisearch Index (:7700)")]
    Scheduler["Laravel Scheduler (schedule:work)"] -->|"RSS Ingestion / View Flush"| API
```

---

## Features

### Reader Portal (`frontend-user`)
- **Modern Editorial UI & Routing:** Built against [DESIGN.md](./DESIGN.md) and [design-system/newsup/MASTER.md](./design-system/newsup/MASTER.md) with ISR (`revalidate = 60`), on-demand revalidation (`/api/revalidate`), sequential static pre-rendering (`staticGenerationMaxConcurrency: 1`), and an `/gioi-thieu` about page.
- **Hierarchical Categories & Navigation:** Supports 6 root categories (*Thời sự*, *Thế giới*, *Kinh doanh*, *Công nghệ*, *Thể thao*, *Du lịch*) and 12 nested subcategories with hover/keyboard (`:hover` / `:focus-within`) dropdown menus, horizontal nav pagination (`‹` / `›`), and parent-aggregates-children article feeds.
- **Resilient Media & Responsive Layout:** Uses `<SafeImg />` (`referrerPolicy="no-referrer"` with SVG fallback) alongside `enhanceArticleHtml` and `.article-rte` CSS containment to prevent broken hotlinks, collapsed wrappers, or horizontal overflow across articles, tables, and embeds.
- **Homepage Sections & Latest Feed:** `8/4` Hero spotlight (5 slides + 2 secondary cards), Latest News strip (`/tin-moi`), 4-column grids, `1+4` asymmetric blocks, vertical sports list, `Tin hot` widget, `ĐỌC NHIỀU | MỚI NHẤT` tabs, ad grids, and newsletter subscription.
- **Instant & Full-Page Search:** Header typeahead suggestions with Vietnamese diacritic-tolerant matching and `/search` backed by **Meilisearch** with automatic ranked MySQL fallback.
- **Authentication, Security & Consent:** `HttpOnly` Sanctum cookie sessions (`1440` min TTL), Google & Facebook OAuth (`Socialite`), Google reCAPTCHA v2 on auth and guest comments, dedicated `/account/forgot-password` flow, 10-digit Vietnamese phone validation (`^0[0-9]{9}$`), and GDPR-style **Cookie Consent** controls.
- **Realtime Support Chat:** Two-way text and image messaging over Laravel Reverb WebSockets with unread message indicators.

### Editorial Admin CMS (`frontend-admin`)
- **Dynamic 5-Action RBAC:** Strict separation between staff (`admin`) and reader (`members`) tables using a `manage / add / edit / del / update` permission matrix, protected by `HttpOnly` CMS cookies (`newsup_cms_token`) and Google reCAPTCHA v2.
- **1:1 Visual Placement Studio (`PlacementWorkspace`):** Mirrors the live homepage tiers (Hero 1–7, Hot News 1–8, category grid/asymmetric/list sections, and per-category paginated views), plus inline thumbnail replacement, Footer configuration modal, and dynamic Website Logo management inside Banners.
- **Rich Article & Image Editor:** Visual/HTML/Preview editor (`.cms-rte-body`) with anti-overflow rules, inline image sizing/alignment controls, and a built-in canvas image editor (crop, rotate, flip, sharpen, format selection).
- **Automated RSS/Atom Ingestion (`/rss-sources`):** Ships with **20 pre-configured Vietnamese news presets** (VnExpress, Tuổi Trẻ, Thanh Niên, Dân Trí across root and child categories) plus custom feeds; enforces SSRF guards, SHA-256 deduplication (`source_hash`), crawler markup cleanup (`ContentHelper::normalizeMediaLayoutHtml`), full-article extraction, and 15-minute scheduled runs.
- **Moderation & Operations:** Parent-child category tree management, tags, nested comment moderation, ad banner scheduling, newsletter subscribers, audit logs (`adminlogs`), and realtime `/chats` inbox with live unread badge counts in the sidebar.

---

## Tech Stack

| Layer | Technologies & Verified Versions |
| --- | --- |
| **Backend API** | PHP `^8.2`, Laravel `^12.0`, Sanctum `^4.0`, Reverb, Scout, Socialite, `predis/predis` `^3.8`, `meilisearch/meilisearch-php`, PHPUnit `^11.5.50` |
| **User Portal** | Next.js `16.4.6` (App Router, Turbopack, ISR/SSG), React `19.3.0`, TypeScript `^5`, Tailwind CSS `4.3.3`, `laravel-echo` `^2.6.3`, `pusher-js` `^8.6.0` |
| **Admin CMS** | React `19.3.1`, Vite `^8.4.0`, React Router `^7.18.7`, `lucide-react` `^1.85.0`, Oxlint `^1.94.0`, TypeScript `~7.0.2` |
| **Database & Cache** | MySQL / MariaDB (`newsup_db`, `InnoDB`, `utf8mb4_unicode_ci`) + Redis (`CACHE_STORE=redis`, buffered article view counter) |
| **Search & Realtime** | Meilisearch `v1.12` + Laravel Reverb WebSockets (`:8080`) |

---

## Quick Start

```bash
git clone https://github.com/NguyenKhoa206/news.git
cd news
docker compose up -d
```

1. Create `newsup_db` in MySQL and apply `database/migrations/` + `database/seeds/` SQL files.
2. Configure `backend/.env` from `backend/.env.example`, install PHP dependencies (`composer install`), run Laravel migrations, and start the API (`:8000`), Reverb (`:8080`), and Scheduler.
3. Install and run `frontend-user` (`:3000`) and `frontend-admin` (`:5173`).

See [Installation](#installation) below for exact step-by-step commands.

---

## Prerequisites

- **PHP** `>= 8.2` (e.g., XAMPP with MySQL/MariaDB) and extensions: `pdo_mysql`, `mbstring`, `fileinfo`, `simplexml`, `dom`, `curl`, `zip`
- **Composer** `>= 2.x`
- **Node.js** `>= 20.x` and **npm**
- **MySQL / MariaDB** on port `3306`
- **Redis** on port `6379` (via Docker Compose or local binary)
- **Meilisearch** on port `7700` *(optional; falls back cleanly to MySQL ranked search)*

---

## Installation

### 1. Database Setup (`newsup_db`)

Start MySQL (`3306`), create the database, and import the schema, seed data, and incremental SQL migrations in order:

```powershell
mysql -u root -e "CREATE DATABASE IF NOT EXISTS newsup_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root newsup_db < database/migrations/001_init_newsup_schema.sql
mysql -u root newsup_db < database/seeds/002_seed_newsup_data.sql
mysql -u root newsup_db < database/migrations/010_article_category_order.sql
mysql -u root newsup_db < database/migrations/011_article_hot_order.sql
mysql -u root newsup_db < database/migrations/012_support_chats.sql
mysql -u root newsup_db < database/migrations/013_support_message_image.sql
mysql -u root newsup_db < database/migrations/014_performance_indexes.sql
```

> If upgrading an older snapshot, run `003` through `009` prior to `010`–`014`.

### 2. Redis & Meilisearch

```powershell
docker compose up -d
```

### 3. Backend API, WebSockets & Scheduler

```powershell
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan storage:link
php artisan migrate --path=database/migrations/2026_12_08_000001_add_social_auth_columns_to_members_table.php --force
php artisan migrate --path=database/migrations/2026_12_10_000002_create_rss_sources_table.php --force
```

Edit `backend/.env` for your MySQL credentials, OAuth keys, reCAPTCHA keys, and SMTP settings, then sync the Meilisearch index (when `SCOUT_DRIVER=meilisearch`):

```powershell
php artisan config:clear
php artisan scout:sync-index-settings
php artisan scout:import "App\Models\Article"
```

Run the three backend processes in separate terminals:

```powershell
# 1. REST API (:8000)
php artisan serve --host=127.0.0.1 --port=8000

# 2. Reverb WebSocket Server (:8080)
php artisan reverb:start --host=127.0.0.1 --port=8080

# 3. Scheduler (Redis view flush every minute + RSS ingestion every 15 minutes)
php artisan schedule:work
```

### 4. Reader Portal (`frontend-user`)

```powershell
cd frontend-user
npm install
npm run build
npm run start
```

Available at `http://localhost:3000` (use `npm run dev -- -H 0.0.0.0 -p 3000` for development hot-reload).

### 5. Admin CMS (`frontend-admin`)

```powershell
cd frontend-admin
npm install
npm run dev -- --host 0.0.0.0 --port 5173
```

Available at `http://localhost:5173` (or run `npm run build && npm run preview -- --host 0.0.0.0 --port 5173` for production preview).

---

## Configuration

Key environment variables defined in [`backend/.env.example`](./backend/.env.example):

| Variable | Description | Default / Example |
| --- | --- | --- |
| `DB_CONNECTION` / `DB_DATABASE` | Database driver & schema name | `sqlite` (`mysql` / `newsup_db` in local setup) |
| `SANCTUM_EXPIRATION` | Auth cookie/token lifetime in minutes | `1440` (24 hours) |
| `CACHE_STORE` | Cache driver used by `PortalCache` | `redis` |
| `REDIS_HOST` / `REDIS_PORT` | Redis server address (`predis`) | `127.0.0.1` / `6379` |
| `BROADCAST_CONNECTION` | WebSocket broadcaster driver | `reverb` |
| `REVERB_HOST` / `REVERB_PORT` | Reverb endpoint exposed to clients | `127.0.0.1` / `8080` |
| `SCOUT_DRIVER` | Full-text search driver (`meilisearch` or `null`) | `meilisearch` |
| `MEILISEARCH_HOST` / `MEILISEARCH_KEY` | Meilisearch endpoint & master key | `http://127.0.0.1:7700` |
| `FRONTEND_URL` / `FRONTEND_REVALIDATE_URL` | Next.js origin & ISR invalidation webhook | `http://localhost:3000` / `.../api/revalidate` |
| `FRONTEND_REVALIDATE_SECRET` | Shared secret sent in `X-Revalidate-Secret` | *(empty)* |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Google OAuth credentials (`Socialite`) | *(empty)* |
| `FACEBOOK_CLIENT_ID` / `FACEBOOK_CLIENT_SECRET` | Facebook OAuth credentials (`Socialite`) | *(empty)* |
| `RECAPTCHA_ENABLED` / `RECAPTCHA_SITE_KEY` / `RECAPTCHA_SECRET_KEY` | Google reCAPTCHA v2 verification toggle & keys | `false` |

---

## API Reference

All routes are served under `/api/v1` (see [`backend/routes/api.php`](./backend/routes/api.php)):

- **Public Portal:** `GET /home`, `GET /latest`, `GET /categories`, `GET /categories/{slug}`, `GET /articles/{slug}`, `POST /articles/{slug}/view`, `GET /search`, `POST /articles/{slug}/comments`, `POST /newsletter/subscribe`, `GET /settings`, `GET /tags`, `GET /tags/{slug}`
- **Support Chat:** `GET /support-chat`, `POST /support-chat/messages` (supports member Sanctum cookies or guest `newsup_support_visitor_token`)
- **Reader Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `PATCH /auth/me`, `POST /auth/recover`, `POST /auth/reset-password`, `GET /auth/social/{provider}/redirect`
- **Admin CMS Auth & RBAC (`admin/*`):** `POST /admin/auth/login`, `GET /admin/dashboard`, `GET /admin/articles/placement`, CRUD for `/admin/articles`, `/admin/categories`, `/admin/tags`, `/admin/banners`, `/admin/comments`, `/admin/rss-sources`, `/admin/chats`, `/admin/roles`, `/admin/users`, `/admin/members`, `/admin/logs`, `/admin/settings`

---

## Project Structure

```text
news/
├── backend/                        # Laravel 12 REST API (:8000) & Reverb WebSocket (:8080)
│   ├── app/
│   │   ├── Console/Commands/       # news:fetch-rss, view flush commands
│   │   ├── Events/                 # SupportChatUpdated WebSocket event
│   │   ├── Http/Controllers/Api/V1/
│   │   │   ├── Admin/              # RBAC-protected CMS controllers
│   │   │   ├── AuthController.php
│   │   │   ├── PublicPortalController.php
│   │   │   └── SupportChatController.php
│   │   ├── Http/Middleware/        # AttachCookieBearerToken, EnsureAdminHasPermission, InvalidatePortalCache
│   │   ├── Models/                 # Article (+Searchable), Category, RssSource, Admin, Member, Role...
│   │   └── Support/                # ContentHelper, RssImporter, PortalCache, ArticleViewCounter, ArticleSearchHelper
│   ├── config/                     # broadcasting, reverb, scout, sanctum, services
│   ├── database/migrations/        # Laravel feature migrations
│   ├── routes/                     # api.php, channels.php, console.php
│   └── tests/Feature/              # PHPUnit feature suite
├── frontend-user/                  # Next.js 16 Reader Portal (:3000)
│   ├── public/images/
│   └── src/
│       ├── app/                    # /, /tin-moi, /gioi-thieu, /[slug], /bai-viet/[slug], /chuyen-muc/[slug], /search, /tag/[slug], /account/*, /api/revalidate
│       ├── components/             # SiteHeader, SafeImg, HeaderSearch, HeroSection, HomeSections, CategoryPageView, ArticleDetailView, CookieConsent, SupportChatWidget...
│       └── lib/                    # api.ts, auth-context.tsx, settings-context.tsx, cookies.ts, echo.ts, types.ts
├── frontend-admin/                 # React 19 + Vite Admin CMS (:5173)
│   └── src/
│       ├── components/             # AdminLayout, PlacementWorkspace, RichArticleEditor, ImageEditorModal, FooterConfigModal, LogoConfigModal...
│       ├── pages/                  # DashboardPage, ArticlesPage, ArticleFormPage, CategoriesPage, RssSourcesPage, ChatsPage...
│       └── lib/                    # api.ts, auth.tsx, echo.ts, types.ts
├── database/
│   ├── migrations/                 # 001–014 SQL schema & performance index scripts
│   └── seeds/                      # 002_seed_newsup_data.sql
├── design-system/                  # UI tokens & component design specification
├── docs/                           # Requirement analysis, ERD, deployment plans
├── docker-compose.yml              # Redis (:6379) & Meilisearch (:7700)
└── DESIGN.md                       # Visual design guidelines
```

---

## Testing & Verification

Ensure a separate MySQL test database (`newsup_test` configured in [`backend/phpunit.xml`](./backend/phpunit.xml)) exists before running backend tests:

```powershell
# Backend feature tests (latest verified run: 33 passed, 558 assertions)
cd backend
php artisan test --compact

# Reader Portal lint & production build
cd ../frontend-user
npm run lint
npm run build

# Admin CMS lint & TypeScript + Vite build
cd ../frontend-admin
npm run lint
npm run build
```

---

## Default Accounts

For **local development only** after importing `002_seed_newsup_data.sql` (change all passwords before any shared or staging deployment):

| Surface | Role | Email | Default Password |
| --- | --- | --- | --- |
| **Admin CMS** (`:5173`) | Administrator (`admin`) | `avent.team@newsup.local` | `Newsup@2026` |
| **Admin CMS** (`:5173`) | Editor (`editor`) | `nguyen.dinh@newsup.local` | `Editor@2026` |
| **Admin CMS** (`:5173`) | Author (`author`) | `nguyen.tung@newsup.local` | `Author@2026` |
| **Reader Portal** (`:3000`) | Member (`members`) | `reader@newsup.local` | `Reader@2026` |

---

## Documentation

- [DESIGN.md](./DESIGN.md) — Visual and editorial design guidelines
- [design-system/newsup/MASTER.md](./design-system/newsup/MASTER.md) — Design tokens & styling conventions
- [docs/](./docs/) — Business analysis, ERD, and database permission architecture reports

---

## Contributing

1. Create a focused feature or fix branch from `main`.
2. Keep changes scoped and verify backend PHPUnit tests plus frontend lint/build checks before opening a pull request.
3. Never commit `.env` secrets, database dumps, or generated build artifacts.

---

## License

No root `LICENSE` file is currently defined in this repository. The backend framework skeleton ([`backend/composer.json`](./backend/composer.json)) declares `MIT`.
