<?php

use App\Http\Controllers\Api\V1\Admin\AdminArticleController;
use App\Http\Controllers\Api\V1\Admin\AdminBannerController;
use App\Http\Controllers\Api\V1\Admin\AdminCategoryController;
use App\Http\Controllers\Api\V1\Admin\AdminChatController;
use App\Http\Controllers\Api\V1\Admin\AdminCommentController;
use App\Http\Controllers\Api\V1\Admin\AdminEnterpriseController;
use App\Http\Controllers\Api\V1\Admin\AdminMemberController;
use App\Http\Controllers\Api\V1\Admin\AdminNewsletterController;
use App\Http\Controllers\Api\V1\Admin\AdminRoleController;
use App\Http\Controllers\Api\V1\Admin\AdminRssController;
use App\Http\Controllers\Api\V1\Admin\AdminTagController;
use App\Http\Controllers\Api\V1\Admin\AdminUserController;
use App\Http\Controllers\Api\V1\Admin\DashboardController;
use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\PublicPortalController;
use App\Http\Controllers\Api\V1\SupportChatController;
use App\Http\Middleware\InvalidatePortalCache;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    // Public News Portal endpoints
    Route::get('/home', [PublicPortalController::class, 'home']);
    Route::get('/latest', [PublicPortalController::class, 'latest']);
    Route::get('/sidebar', [PublicPortalController::class, 'sidebar']);
    Route::get('/categories', [PublicPortalController::class, 'categories']);
    Route::get('/categories/{slug}', [PublicPortalController::class, 'category']);
    Route::get('/tags', [PublicPortalController::class, 'tags']);
    Route::get('/tags/{slug}', [PublicPortalController::class, 'tag']);
    Route::get('/articles/{slug}', [PublicPortalController::class, 'article']);
    Route::post('/articles/{slug}/view', [PublicPortalController::class, 'trackArticleView']);
    Route::get('/search', [PublicPortalController::class, 'search']);
    Route::post('/articles/{slug}/comments', [PublicPortalController::class, 'storeComment']);
    Route::post('/newsletter/subscribe', [PublicPortalController::class, 'subscribeNewsletter']);
    Route::get('/settings', [PublicPortalController::class, 'settings']);

    // Support Chat (Members via Sanctum or Guests via visitor_token)
    Route::get('/support-chat', [SupportChatController::class, 'show']);
    Route::post('/support-chat/messages', [SupportChatController::class, 'storeMessage']);

    // Authentication & Profile (Members + Admin Portal session lookup)
    Route::prefix('auth')->group(function () {
        Route::post('/register', [AuthController::class, 'register']);
        Route::post('/login', [AuthController::class, 'login']);
        Route::post('/recover', [AuthController::class, 'recover']);
        Route::post('/reset-password', [AuthController::class, 'resetPassword']);
        Route::get('/social/{provider}/redirect', [AuthController::class, 'socialRedirect'])
            ->whereIn('provider', ['google', 'facebook']);
        Route::get('/social/{provider}/callback', [AuthController::class, 'socialCallback'])
            ->whereIn('provider', ['google', 'facebook']);

        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::get('/me', [AuthController::class, 'me']);
            Route::patch('/me', [AuthController::class, 'updateProfile']);
            Route::get('/comments', [AuthController::class, 'myComments']);
        });
    });

    // Dedicated Admin CMS Login & Cookie Session (authenticates solely against `admin` table)
    Route::prefix('admin/auth')->group(function () {
        Route::post('/login', [AuthController::class, 'adminLogin']);
        Route::middleware('auth:sanctum')->group(function () {
            Route::post('/logout', [AuthController::class, 'logout']);
            Route::get('/me', [AuthController::class, 'me'])->middleware('permission');
        });
    });

    // Admin & Editorial CMS endpoints with dynamic 5-action permission matrix
    Route::prefix('admin')->middleware(['auth:sanctum', 'permission', InvalidatePortalCache::class])->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'index']);
        Route::post('/upload', [AdminArticleController::class, 'upload'])
            ->middleware('permission:articles.add,articles.edit,banners.add,banners.edit');

        // Articles (Author scope enforced in controller when user lacks articles.update)
        Route::get('/articles/placement', [AdminArticleController::class, 'placement'])
            ->middleware('permission:articles.manage');
        Route::post('/articles/assign-hero-slot', [AdminArticleController::class, 'assignHeroSlot'])
            ->middleware('permission:articles.update');
        Route::post('/articles/assign-hot-slot', [AdminArticleController::class, 'assignHotSlot'])
            ->middleware('permission:articles.update');
        Route::post('/articles/assign-category-slot', [AdminArticleController::class, 'assignCategorySlot'])
            ->middleware('permission:articles.update');
        Route::match(['post', 'patch'], '/articles/{id}/thumbnail', [AdminArticleController::class, 'updateThumbnail'])
            ->middleware('permission:articles.edit,articles.update');
        Route::get('/articles', [AdminArticleController::class, 'index'])
            ->middleware('permission:articles.manage');
        Route::post('/articles', [AdminArticleController::class, 'store'])
            ->middleware('permission:articles.add');
        Route::get('/articles/{id}', [AdminArticleController::class, 'show'])
            ->middleware('permission:articles.manage,articles.edit');
        Route::put('/articles/{id}', [AdminArticleController::class, 'update'])
            ->middleware('permission:articles.edit');
        Route::delete('/articles/{id}', [AdminArticleController::class, 'destroy'])
            ->middleware('permission:articles.del');
        Route::patch('/articles/{id}/publish', [AdminArticleController::class, 'publish'])
            ->middleware('permission:articles.update');

        // Auto News Ingestion (RSS / Atom Sources)
        Route::get('/rss-sources', [AdminRssController::class, 'index'])
            ->middleware('permission:articles.manage');
        Route::post('/rss-sources', [AdminRssController::class, 'store'])
            ->middleware('permission:articles.add');
        Route::post('/rss-sources/fetch-all', [AdminRssController::class, 'fetchAll'])
            ->middleware('permission:articles.add,articles.update');
        Route::post('/rss-sources/{id}/fetch', [AdminRssController::class, 'fetchOne'])
            ->middleware('permission:articles.add,articles.update');
        Route::put('/rss-sources/{id}', [AdminRssController::class, 'update'])
            ->middleware('permission:articles.edit,articles.update');
        Route::delete('/rss-sources/{id}', [AdminRssController::class, 'destroy'])
            ->middleware('permission:articles.del');

        // Categories (list also readable when managing articles)
        Route::get('/categories', [AdminCategoryController::class, 'index'])
            ->middleware('permission:categories.manage,articles.manage,articles.add,articles.edit');
        Route::post('/categories', [AdminCategoryController::class, 'store'])
            ->middleware('permission:categories.add');
        Route::put('/categories/{id}', [AdminCategoryController::class, 'update'])
            ->middleware('permission:categories.edit,categories.update');
        Route::delete('/categories/{id}', [AdminCategoryController::class, 'destroy'])
            ->middleware('permission:categories.del');

        // Tags (list also readable when managing articles)
        Route::get('/tags', [AdminTagController::class, 'index'])
            ->middleware('permission:tags.manage,articles.manage,articles.add,articles.edit');
        Route::post('/tags', [AdminTagController::class, 'store'])
            ->middleware('permission:tags.add');
        Route::put('/tags/{id}', [AdminTagController::class, 'update'])
            ->middleware('permission:tags.edit,tags.update');
        Route::delete('/tags/{id}', [AdminTagController::class, 'destroy'])
            ->middleware('permission:tags.del');

        // Comments
        Route::get('/comments', [AdminCommentController::class, 'index'])
            ->middleware('permission:comments.manage');
        Route::patch('/comments/{id}/moderate', [AdminCommentController::class, 'moderate'])
            ->middleware('permission:comments.update');
        Route::post('/comments/{id}/reply', [AdminCommentController::class, 'reply'])
            ->middleware('permission:comments.add');
        Route::delete('/comments/{id}', [AdminCommentController::class, 'destroy'])
            ->middleware('permission:comments.del');

        // Support Chat (Users <-> Admin/Editor)
        Route::get('/chats', [AdminChatController::class, 'index'])
            ->middleware('permission:comments.manage,admins.manage');
        Route::get('/chats/{id}', [AdminChatController::class, 'show'])
            ->middleware('permission:comments.manage,admins.manage');
        Route::post('/chats/{id}/reply', [AdminChatController::class, 'reply'])
            ->middleware('permission:comments.add,comments.update,admins.manage');
        Route::patch('/chats/{id}', [AdminChatController::class, 'update'])
            ->middleware('permission:comments.update,admins.manage');
        Route::delete('/chats/{id}', [AdminChatController::class, 'destroy'])
            ->middleware('permission:comments.del,admins.manage');

        // Banners
        Route::get('/banners', [AdminBannerController::class, 'index'])
            ->middleware('permission:banners.manage');
        Route::post('/banners', [AdminBannerController::class, 'store'])
            ->middleware('permission:banners.add');
        Route::put('/banners/{id}', [AdminBannerController::class, 'update'])
            ->middleware('permission:banners.edit,banners.update');
        Route::delete('/banners/{id}', [AdminBannerController::class, 'destroy'])
            ->middleware('permission:banners.del');

        // Newsletter
        Route::get('/newsletter', [AdminNewsletterController::class, 'index'])
            ->middleware('permission:newsletter.manage');
        Route::patch('/newsletter/{id}', [AdminNewsletterController::class, 'update'])
            ->middleware('permission:newsletter.edit,newsletter.update');
        Route::get('/newsletter/export', [AdminNewsletterController::class, 'exportCsv'])
            ->middleware('permission:newsletter.add,newsletter.manage');

        // Dynamic Roles & Permissions Matrix
        Route::get('/permissions/tree', [AdminRoleController::class, 'permissionTree'])
            ->middleware('permission:roles.manage,roles.add,roles.edit,roles.update');
        Route::get('/roles', [AdminRoleController::class, 'index'])
            ->middleware('permission:roles.manage,admins.manage,admins.add,admins.edit');
        Route::post('/roles', [AdminRoleController::class, 'store'])
            ->middleware('permission:roles.add');
        Route::get('/roles/{id}', [AdminRoleController::class, 'show'])
            ->middleware('permission:roles.manage,roles.edit,roles.update');
        Route::put('/roles/{id}', [AdminRoleController::class, 'update'])
            ->middleware('permission:roles.edit,roles.update');
        Route::delete('/roles/{id}', [AdminRoleController::class, 'destroy'])
            ->middleware('permission:roles.del');

        // Staff Admin accounts (plus /users alias for backward compatibility)
        Route::get('/admins', [AdminUserController::class, 'index'])
            ->middleware('permission:admins.manage');
        Route::post('/admins', [AdminUserController::class, 'store'])
            ->middleware('permission:admins.add');
        Route::patch('/admins/{id}', [AdminUserController::class, 'update'])
            ->middleware('permission:admins.edit,admins.update');
        Route::put('/admins/{id}', [AdminUserController::class, 'update'])
            ->middleware('permission:admins.edit,admins.update');
        Route::delete('/admins/{id}', [AdminUserController::class, 'destroy'])
            ->middleware('permission:admins.del');

        Route::get('/users', [AdminUserController::class, 'index'])
            ->middleware('permission:admins.manage');
        Route::post('/users', [AdminUserController::class, 'store'])
            ->middleware('permission:admins.add');
        Route::patch('/users/{id}', [AdminUserController::class, 'update'])
            ->middleware('permission:admins.edit,admins.update');
        Route::put('/users/{id}', [AdminUserController::class, 'update'])
            ->middleware('permission:admins.edit,admins.update');
        Route::delete('/users/{id}', [AdminUserController::class, 'destroy'])
            ->middleware('permission:admins.del');

        // Reader Members (separate from `admin`)
        Route::get('/members', [AdminMemberController::class, 'index'])
            ->middleware('permission:members.manage');
        Route::patch('/members/{id}', [AdminMemberController::class, 'update'])
            ->middleware('permission:members.edit,members.update');
        Route::put('/members/{id}', [AdminMemberController::class, 'update'])
            ->middleware('permission:members.edit,members.update');
        Route::delete('/members/{id}', [AdminMemberController::class, 'destroy'])
            ->middleware('permission:members.del');

        // Enterprise modules: Sidebar, Departments, Media, Ad Positions, Settings, Audit Logs
        Route::get('/sidebar', [AdminEnterpriseController::class, 'sidebar']);
        Route::get('/ad-positions', [AdminEnterpriseController::class, 'adPositions'])
            ->middleware('permission:banners.manage,banners.add,banners.edit');

        Route::get('/departments', [AdminEnterpriseController::class, 'departments'])
            ->middleware('permission:departments.manage,admins.manage,admins.add,admins.edit');
        Route::post('/departments', [AdminEnterpriseController::class, 'storeDepartment'])
            ->middleware('permission:departments.add');
        Route::put('/departments/{id}', [AdminEnterpriseController::class, 'updateDepartment'])
            ->middleware('permission:departments.edit,departments.update');
        Route::delete('/departments/{id}', [AdminEnterpriseController::class, 'destroyDepartment'])
            ->middleware('permission:departments.del');

        Route::get('/media', [AdminEnterpriseController::class, 'mediaIndex'])
            ->middleware('permission:media.manage,articles.manage');
        Route::delete('/media/{id}', [AdminEnterpriseController::class, 'mediaDestroy'])
            ->middleware('permission:media.del');

        Route::get('/settings', [AdminEnterpriseController::class, 'settingsIndex'])
            ->middleware('permission:settings.manage,articles.manage,articles.update,banners.manage');
        Route::put('/settings', [AdminEnterpriseController::class, 'settingsUpdate'])
            ->middleware('permission:settings.edit,settings.update,articles.update,banners.edit');

        Route::get('/logs', [AdminEnterpriseController::class, 'logs'])
            ->middleware('permission:logs.manage');
    });
});
