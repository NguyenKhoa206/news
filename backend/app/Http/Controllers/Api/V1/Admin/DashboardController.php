<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Article;
use App\Models\Banner;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Member;
use App\Models\NewsletterSubscriber;
use App\Models\Role;
use App\Models\Tag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user();
        $isAuthorScoped = ! $admin->hasPermission('articles.update');
        $canComments = $admin->hasPermission('comments.manage');
        $canBanners = $admin->hasPermission('banners.manage');
        $canNewsletter = $admin->hasPermission('newsletter.manage');
        $canAdmins = $admin->hasPermission('admins.manage');
        $canMembers = $admin->hasPermission('members.manage');
        $canRoles = $admin->hasPermission('roles.manage');

        $articlesQuery = Article::query()
            ->when($isAuthorScoped, fn ($q) => $q->where('author_id', $admin->id));

        $recentArticles = Article::query()
            ->with(['category:id,name,slug', 'author:id,username,display_name'])
            ->when($isAuthorScoped, fn ($q) => $q->where('author_id', $admin->id))
            ->orderByDesc('updated_at')
            ->limit(6)
            ->get();

        $topViewedArticles = Article::query()
            ->with(['category:id,name,slug', 'author:id,username,display_name'])
            ->when($isAuthorScoped, fn ($q) => $q->where('author_id', $admin->id))
            ->where('status', Article::STATUS_PUBLISHED)
            ->orderByDesc('view_count')
            ->limit(5)
            ->get(['id', 'category_id', 'author_id', 'title', 'slug', 'view_count', 'comment_count', 'published_at']);

        $pendingComments = $canComments
            ? Comment::query()
                ->with(['article:id,title,slug', 'member:id,full_name', 'admin:id,display_name'])
                ->where('status', Comment::STATUS_PENDING)
                ->orderByDesc('created_at')
                ->limit(5)
                ->get()
                ->map(fn (Comment $comment) => $this->formatCommentPreview($comment))
            : collect();

        return response()->json([
            'stats' => [
                'articles_total' => (clone $articlesQuery)->count(),
                'articles_published' => (clone $articlesQuery)->where('status', Article::STATUS_PUBLISHED)->count(),
                'articles_draft' => (clone $articlesQuery)->where('status', Article::STATUS_DRAFT)->count(),
                'articles_hidden' => (clone $articlesQuery)->where('status', Article::STATUS_HIDDEN)->count(),
                'featured_count' => (clone $articlesQuery)->where('status', Article::STATUS_PUBLISHED)->where('is_featured', true)->count(),
                'hot_count' => (clone $articlesQuery)->where('status', Article::STATUS_PUBLISHED)->where('is_hot', true)->count(),
                'total_views' => (int) (clone $articlesQuery)->sum('view_count'),
                'pending_comments' => $canComments ? Comment::query()->where('status', Comment::STATUS_PENDING)->count() : 0,
                'approved_comments' => $canComments ? Comment::query()->where('status', Comment::STATUS_APPROVED)->count() : 0,
                'categories_count' => Category::query()->count(),
                'tags_count' => Tag::query()->count(),
                'active_banners' => $canBanners ? Banner::query()->where('is_active', true)->count() : 0,
                'active_subscribers' => $canNewsletter ? NewsletterSubscriber::query()->where('status', NewsletterSubscriber::STATUS_ACTIVE)->count() : 0,
                'admins_count' => $canAdmins ? Admin::query()->count() : 0,
                'members_count' => $canMembers ? Member::query()->count() : 0,
                'roles_count' => $canRoles ? Role::query()->count() : 0,
                'users_count' => $canAdmins ? Admin::query()->count() : 0,
            ],
            'recentArticles' => $recentArticles,
            'topViewedArticles' => $topViewedArticles,
            'pendingComments' => $pendingComments,
        ]);
    }

    private function formatCommentPreview(Comment $comment): array
    {
        $payload = $comment->toArray();
        $payload['user'] = $comment->admin
            ? ['id' => (int) $comment->admin->id, 'full_name' => $comment->admin->display_name]
            : ($comment->member
                ? ['id' => (int) $comment->member->id, 'full_name' => $comment->member->full_name]
                : null);

        return $payload;
    }
}
