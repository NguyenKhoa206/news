<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AdminLog;
use App\Models\Article;
use App\Models\Banner;
use App\Models\Category;
use App\Models\Comment;
use App\Models\Member;
use App\Models\NewsletterSubscriber;
use App\Models\SiteSetting;
use App\Models\Tag;
use App\Support\ArticleSearchHelper;
use App\Support\ArticleViewCounter;
use App\Support\ContentHelper;
use App\Support\NewsletterMailer;
use App\Support\PortalCache;
use App\Support\RecaptchaVerifier;
use App\Support\SupportChatBroadcast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class PublicPortalController extends Controller
{
    public function home(): JsonResponse
    {
        $payload = PortalCache::remember('home', 300, function () {
            $now = now();
            $menuCategories = $this->getMenuCategories();

            $heroArticles = Article::published()
                ->cardSelect()
                ->where('is_featured', true)
                ->orderBy('featured_order')
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit(7)
                ->get();

            if ($heroArticles->isEmpty()) {
                $heroArticles = Article::published()
                    ->cardSelect()
                    ->whereNotNull('thumbnail_url')
                    ->orderByDesc('published_at')
                    ->orderByDesc('id')
                    ->limit(7)
                    ->get();
            }

            $homeCategories = Category::active()
                ->whereNull('parent_id')
                ->where('show_on_home', true)
                ->orderBy('display_order')
                ->orderBy('id')
                ->get(['id', 'name', 'slug', 'display_order']);

            $homeSections = $homeCategories->map(function (Category $category) {
                $articles = Article::published()
                    ->cardSelect()
                    ->whereIn('category_id', $category->activeBranchIds())
                    ->orderBy('category_order')
                    ->orderByDesc('view_count')
                    ->orderByDesc('published_at')
                    ->orderByDesc('id')
                    ->limit(6)
                    ->get();

                return [
                    'id' => (int) $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'articles' => $articles,
                ];
            })->values();

            $hotArticles = Article::published()
                ->cardSelect()
                ->where('is_hot', true)
                ->orderBy('hot_order')
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit(8)
                ->get();

            if ($hotArticles->isEmpty()) {
                $hotArticles = Article::published()
                    ->cardSelect()
                    ->orderByDesc('published_at')
                    ->orderByDesc('id')
                    ->limit(8)
                    ->get();
            }

            $mostViewedArticles = Article::published()
                ->cardSelect()
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->limit(6)
                ->get();

            $latestArticles = Article::published()
                ->cardSelect()
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit(8)
                ->get();

            $banners = Banner::activeAt($now)->get();

            return [
                'menuCategories' => $menuCategories,
                'heroArticles' => $heroArticles,
                'homeSections' => $homeSections,
                'hotArticles' => $hotArticles,
                'mostViewedArticles' => $mostViewedArticles,
                'latestArticles' => $latestArticles,
                'banners' => [
                    'header_top' => $banners->where('position', 'header_top')->values(),
                    'home_middle' => $banners->where('position', 'home_middle')->take(1)->values(),
                    'sidebar_top' => $banners->where('position', 'sidebar_top')->take(4)->values(),
                ],
            ];
        });

        return response()->json($payload);
    }

    public function latest(Request $request): JsonResponse
    {
        $page = max((int) $request->integer('page', 1), 1);
        $perPage = min(max((int) $request->integer('per_page', 12), 1), 24);

        $data = PortalCache::remember("latest:p{$page}:pp{$perPage}", 300, function () use ($perPage) {
            $articles = Article::published()
                ->cardSelect()
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->paginate($perPage);

            return [
                'articles' => $articles,
            ];
        });

        $data['sidebar'] = $this->buildSubpageSidebarPayload();

        return response()->json($data);
    }

    public function sidebar(): JsonResponse
    {
        return response()->json($this->buildSubpageSidebarPayload());
    }

    public function categories(): JsonResponse
    {
        return response()->json([
            'categories' => $this->getMenuCategories(),
        ]);
    }

    public function category(string $slug, Request $request): JsonResponse
    {
        $page = max((int) $request->integer('page', 1), 1);
        $perPage = min(max((int) $request->integer('per_page', 6), 1), 24);

        $data = PortalCache::remember("category:{$slug}:p{$page}:pp{$perPage}", 300, function () use ($slug, $perPage) {
            $category = Category::active()
                ->with('parent:id,name,slug')
                ->where('slug', $slug)
                ->firstOrFail();

            $articles = Article::published()
                ->cardSelect()
                ->whereIn('category_id', $category->activeBranchIds())
                ->orderBy('category_order')
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->paginate($perPage);

            return [
                'category' => $category,
                'children' => $category->activeChildren()->get(['id', 'name', 'slug']),
                'articles' => $articles,
            ];
        });

        $data['sidebar'] = $this->buildSubpageSidebarPayload();

        return response()->json($data);
    }

    public function tags(): JsonResponse
    {
        $tags = PortalCache::remember('tags:list', 300, function () {
            return Tag::query()
                ->withCount(['articles' => fn ($q) => $q->where('status', Article::STATUS_PUBLISHED)])
                ->orderByDesc('articles_count')
                ->orderBy('name')
                ->get();
        });

        return response()->json(['tags' => $tags]);
    }

    public function tag(string $slug, Request $request): JsonResponse
    {
        $page = max((int) $request->integer('page', 1), 1);
        $perPage = min(max((int) $request->integer('per_page', 6), 1), 24);

        $data = PortalCache::remember("tag:{$slug}:p{$page}:pp{$perPage}", 300, function () use ($slug, $perPage) {
            $tag = Tag::query()->where('slug', $slug)->firstOrFail();

            $articles = Article::published()
                ->cardSelect()
                ->whereHas('tags', fn ($q) => $q->where('tags.id', $tag->id))
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->paginate($perPage);

            return [
                'tag' => $tag,
                'articles' => $articles,
            ];
        });

        $data['sidebar'] = $this->buildSubpageSidebarPayload();

        return response()->json($data);
    }

    public function article(string $slug, Request $request): JsonResponse
    {
        $data = PortalCache::remember("article:{$slug}", 300, function () use ($slug) {
            $article = Article::published()
                ->with([
                    'category:id,name,slug,parent_id',
                    'category.parent:id,name,slug',
                    'author:id,username,display_name,avatar,bio',
                    'tags:id,name,slug',
                ])
                ->where('slug', $slug)
                ->firstOrFail();

            $approvedComments = Comment::query()
                ->with(['member:id,full_name', 'admin:id,display_name'])
                ->where('article_id', $article->id)
                ->where('status', Comment::STATUS_APPROVED)
                ->orderBy('created_at')
                ->get();

            $relatedArticles = Article::published()
                ->cardSelect()
                ->where('category_id', $article->category_id)
                ->where('id', '!=', $article->id)
                ->orderBy('category_order')
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit(4)
                ->get();

            $articleBottomBanners = Banner::activeAt()
                ->where('position', 'article_bottom')
                ->get();

            return [
                'article' => $article,
                'tags' => $article->tags,
                'comments' => ContentHelper::buildCommentTree($approvedComments),
                'relatedArticles' => $relatedArticles,
                'articleBottomBanners' => $articleBottomBanners,
            ];
        });

        $articleId = (int) ($data['article']['id'] ?? 0);
        if ($articleId > 0) {
            $baseViews = (int) ($data['article']['view_count'] ?? 0);
            $data['article']['view_count'] = $request->boolean('skip_view')
                ? ArticleViewCounter::currentViews($articleId, $baseViews)
                : ArticleViewCounter::recordView($articleId, $baseViews);
        }

        $data['sidebar'] = $this->buildSubpageSidebarPayload();

        return response()->json($data);
    }

    public function trackArticleView(string $slug): JsonResponse
    {
        $meta = PortalCache::remember("article_meta:{$slug}", 300, function () use ($slug) {
            $article = Article::published()
                ->where('slug', $slug)
                ->firstOrFail(['id', 'view_count']);

            return [
                'id' => (int) $article->id,
                'view_count' => (int) $article->view_count,
            ];
        });

        $views = ArticleViewCounter::recordView(
            (int) ($meta['id'] ?? 0),
            (int) ($meta['view_count'] ?? 0)
        );

        return response()->json(['view_count' => $views]);
    }

    public function search(Request $request): JsonResponse
    {
        $q = trim((string) ($request->query('query') ?? $request->query('q') ?? ''));
        $isSuggest = $request->boolean('suggest');
        $perPage = min(max((int) $request->integer('per_page', $isSuggest ? 5 : 6), 1), 24);

        if ($q === '') {
            $empty = [
                'query' => '',
                'articles' => [
                    'data' => [],
                    'current_page' => 1,
                    'last_page' => 1,
                    'per_page' => $perPage,
                    'total' => 0,
                ],
            ];
            if (! $isSuggest) {
                $empty['sidebar'] = $this->buildSubpageSidebarPayload();
            }

            return response()->json($empty);
        }

        $qLimited = mb_substr($q, 0, 100);
        $articles = null;

        if (config('scout.driver') === 'meilisearch') {
            try {
                $meiliResult = Article::search($qLimited, function ($engine, string $query, array $options) {
                    $options['matchingStrategy'] = 'all';

                    return $engine->search($query, $options);
                })
                    ->query(fn ($builder) => $builder->published()->cardSelect())
                    ->paginate($perPage);

                if (! $isSuggest && $meiliResult->total() === 0 && count(ArticleSearchHelper::tokenize($qLimited)) > 1) {
                    $meiliResult = Article::search($qLimited)
                        ->query(fn ($builder) => $builder->published()->cardSelect())
                        ->paginate($perPage);
                }

                if ($meiliResult->total() > 0) {
                    $articles = $meiliResult;
                }
            } catch (\Throwable $e) {
                report($e);
                $articles = null;
            }
        }

        if ($articles === null) {
            // High-precision multi-token AND search with Vietnamese đ->d normalization & title-first ranking
            $strictQuery = Article::published()->cardSelect();
            ArticleSearchHelper::applyRankedSearch($strictQuery, $qLimited, ! $isSuggest, true);
            $strictResult = $strictQuery->orderByDesc('published_at')->paginate($perPage);
            if ($strictResult->total() > 0 || $isSuggest) {
                $articles = $strictResult;
            }
        }

        if ($articles === null && mb_strlen($qLimited) >= 3) {
            $ftQuery = Article::published()
                ->cardSelect()
                ->addSelect(DB::raw('MATCH(articles.title, articles.summary, articles.content) AGAINST (? IN NATURAL LANGUAGE MODE) AS relevance'))
                ->addBinding($qLimited, 'select')
                ->whereRaw('MATCH(articles.title, articles.summary, articles.content) AGAINST (? IN NATURAL LANGUAGE MODE)', [$qLimited])
                ->orderByDesc('relevance')
                ->orderByDesc('published_at');

            $ftResult = $ftQuery->paginate($perPage);
            if ($ftResult->total() > 0) {
                $articles = $ftResult;
            }
        }

        if ($articles === null) {
            $broadQuery = Article::published()->cardSelect();
            ArticleSearchHelper::applyRankedSearch($broadQuery, $qLimited, true, false);
            $articles = $broadQuery->orderByDesc('published_at')->paginate($perPage);
        }

        $payload = [
            'query' => $qLimited,
            'articles' => $articles,
        ];
        if (! $isSuggest) {
            $payload['sidebar'] = $this->buildSubpageSidebarPayload();
        }

        return response()->json($payload);
    }

    public function storeComment(string $slug, Request $request): JsonResponse
    {
        $article = Article::published()->where('slug', $slug)->firstOrFail();
        $authUser = $request->user('sanctum');
        if ($authUser && $authUser->status !== 'active') {
            return response()->json([
                'message' => 'Tài khoản đang bị khóa hoặc chưa được kích hoạt.',
            ], 403);
        }

        $payload = [
            'content' => trim((string) $request->input('content', '')),
            'parent_id' => $request->input('parent_id'),
            'guest_name' => $request->has('guest_name') ? trim((string) $request->input('guest_name')) : null,
            'guest_email' => $request->has('guest_email') ? trim((string) $request->input('guest_email')) : null,
        ];

        $rules = [
            'content' => ['required', 'string', 'min:1', 'max:3000'],
            'parent_id' => ['nullable', 'integer'],
        ];

        if (! $authUser) {
            $rules['guest_name'] = ['required', 'string', 'min:2', 'max:100'];
            $rules['guest_email'] = ['required', 'email', 'max:150'];
        }

        $validator = Validator::make($payload, $rules, [
            'guest_name.required' => 'Vui lòng nhập họ và tên.',
            'guest_name.min' => 'Họ và tên phải có ít nhất 2 ký tự.',
            'guest_email.required' => 'Vui lòng nhập email.',
            'guest_email.email' => 'Định dạng email không hợp lệ.',
            'content.required' => 'Vui lòng nhập nội dung bình luận.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        if (! $authUser && ($captchaErr = RecaptchaVerifier::verifyOrFail($request->input('recaptcha_token'), $request->ip()))) {
            return $captchaErr;
        }

        $validated = $validator->validated();
        $parentId = isset($validated['parent_id']) ? (int) $validated['parent_id'] : null;

        if ($parentId !== null) {
            $parentExists = Comment::query()
                ->where('id', $parentId)
                ->where('article_id', $article->id)
                ->where('status', Comment::STATUS_APPROVED)
                ->exists();

            if (! $parentExists) {
                return response()->json([
                    'message' => 'Bình luận gốc không hợp lệ hoặc chưa được duyệt.',
                ], 422);
            }
        }

        $cleanContent = trim(strip_tags($validated['content']));
        if ($cleanContent === '') {
            return response()->json([
                'message' => 'Nội dung bình luận không hợp lệ.',
            ], 422);
        }

        $comment = Comment::query()->create([
            'article_id' => $article->id,
            'member_id' => $authUser instanceof Member ? $authUser->id : null,
            'admin_id' => $authUser instanceof Admin ? $authUser->id : null,
            'parent_id' => $parentId,
            'guest_name' => $authUser ? null : $validated['guest_name'],
            'guest_email' => $authUser ? null : mb_strtolower($validated['guest_email']),
            'content' => $cleanContent,
            'status' => Comment::STATUS_PENDING,
        ]);

        AdminLog::record(
            $authUser instanceof Admin || $authUser instanceof Member ? $authUser : null,
            'comments',
            'create',
            Comment::class,
            $comment->id,
            null,
            [
                'article_title' => $article->title,
                'content' => mb_substr($cleanContent, 0, 180),
                'status' => $comment->status,
            ],
            $request,
            "Gửi bình luận vào bài \"{$article->title}\"",
            $authUser ? null : [
                'actor_type' => 'guest',
                'actor_name' => $validated['guest_name'].' ('.mb_strtolower($validated['guest_email']).')',
                'actor_role' => 'Khách',
            ]
        );

        return response()->json([
            'message' => 'Bình luận của bạn đã được ghi nhận và đang chờ ban biên tập xét duyệt.',
            'comment' => $comment,
        ], 201);
    }

    public function subscribeNewsletter(Request $request): JsonResponse
    {
        $validator = Validator::make([
            'email' => mb_strtolower(trim((string) $request->input('email', ''))),
        ], [
            'email' => ['required', 'email', 'max:150'],
        ], [
            'email.required' => 'Vui lòng nhập địa chỉ email.',
            'email.email' => 'Địa chỉ email không đúng định dạng.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $email = $validator->validated()['email'];
        $existing = NewsletterSubscriber::query()->where('email', $email)->first();
        $authUser = $request->user('sanctum');
        $actorObj = ($authUser instanceof Admin || $authUser instanceof Member) ? $authUser : null;
        $guestOverride = $actorObj ? null : [
            'actor_type' => 'guest',
            'actor_name' => $email,
            'actor_role' => 'Khách',
        ];

        if (! $existing) {
            $subscriber = NewsletterSubscriber::query()->create([
                'email' => $email,
                'status' => NewsletterSubscriber::STATUS_ACTIVE,
                'subscribed_at' => now(),
                'unsubscribed_at' => null,
            ]);

            AdminLog::record(
                $actorObj,
                'newsletter',
                'create',
                NewsletterSubscriber::class,
                $subscriber->id,
                null,
                ['email' => $email, 'status' => NewsletterSubscriber::STATUS_ACTIVE],
                $request,
                "Đăng ký nhận bản tin ({$email})",
                $guestOverride
            );

            NewsletterMailer::sendSubscriptionConfirmation($email, false);

            return response()->json([
                'message' => 'Đăng ký nhận bản tin thành công.',
                'subscriber' => $subscriber,
            ], 201);
        }

        if ($existing->status === NewsletterSubscriber::STATUS_UNSUBSCRIBED) {
            $existing->update([
                'status' => NewsletterSubscriber::STATUS_ACTIVE,
                'subscribed_at' => now(),
                'unsubscribed_at' => null,
            ]);

            AdminLog::record(
                $actorObj,
                'newsletter',
                'update',
                NewsletterSubscriber::class,
                $existing->id,
                ['status' => NewsletterSubscriber::STATUS_UNSUBSCRIBED],
                ['email' => $email, 'status' => NewsletterSubscriber::STATUS_ACTIVE],
                $request,
                "Kích hoạt lại nhận bản tin ({$email})",
                $guestOverride
            );

            NewsletterMailer::sendSubscriptionConfirmation($email, true);

            return response()->json([
                'message' => 'Đã kích hoạt lại đăng ký nhận bản tin cho email của bạn.',
                'subscriber' => $existing->fresh(),
            ], 200);
        }

        return response()->json([
            'message' => 'Email này đã đăng ký nhận bản tin trước đó.',
            'subscriber' => $existing,
        ], 200);
    }

    public function settings(): JsonResponse
    {
        $settings = PortalCache::remember('settings:public', 300, function () {
            return SiteSetting::query()
                ->where('is_public', true)
                ->pluck('setting_value', 'setting_key')
                ->all();
        });

        return response()->json([
            'settings' => array_merge(
                is_array($settings) ? $settings : [],
                RecaptchaVerifier::publicConfig(),
                SupportChatBroadcast::publicConfig(),
            ),
        ]);
    }

    private function getMenuCategories()
    {
        return PortalCache::remember('menu_categories', 300, function () {
            $roots = Category::active()
                ->whereNull('parent_id')
                ->where('show_on_menu', true)
                ->orderBy('display_order')
                ->orderBy('id')
                ->get(['id', 'parent_id', 'name', 'slug', 'display_order']);

            $childrenByParent = Category::active()
                ->whereNotNull('parent_id')
                ->where('show_on_menu', true)
                ->orderBy('display_order')
                ->orderBy('id')
                ->get(['id', 'parent_id', 'name', 'slug', 'display_order'])
                ->groupBy('parent_id');

            return $roots->map(function (Category $root) use ($childrenByParent) {
                $children = $childrenByParent->get($root->id, collect())->values();

                return [
                    'id' => (int) $root->id,
                    'name' => $root->name,
                    'slug' => $root->slug,
                    'display_order' => (int) $root->display_order,
                    'children' => $children->map(fn (Category $c) => [
                        'id' => (int) $c->id,
                        'name' => $c->name,
                        'slug' => $c->slug,
                        'display_order' => (int) $c->display_order,
                    ])->values(),
                ];
            })->values();
        });
    }

    private function buildSubpageSidebarPayload(): array
    {
        return PortalCache::remember('sidebar', 300, function () {
            $now = now();
            $featuredArticles = Article::published()
                ->cardSelect()
                ->where('is_featured', true)
                ->orderBy('featured_order')
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit(6)
                ->get();

            $latestArticles = Article::published()
                ->cardSelect()
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit(8)
                ->get();

            $latestVideoArticle = Article::published()
                ->cardSelect()
                ->whereNotNull('video_url')
                ->where('video_url', '!=', '')
                ->orderByDesc('published_at')
                ->first();

            $sidebarBanners = Banner::activeAt($now)
                ->where('position', 'sidebar_top')
                ->limit(4)
                ->get();

            return [
                'featuredArticles' => $featuredArticles,
                'latestArticles' => $latestArticles,
                'sidebarBanners' => $sidebarBanners,
                'latestVideoArticle' => $latestVideoArticle,
            ];
        });
    }
}
