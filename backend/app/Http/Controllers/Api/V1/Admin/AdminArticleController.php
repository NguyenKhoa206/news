<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\Article;
use App\Models\Banner;
use App\Models\Category;
use App\Models\Media;
use App\Models\NewsletterSubscriber;
use App\Models\Tag;
use App\Support\ArticleSearchHelper;
use App\Support\ContentHelper;
use App\Support\NewsletterMailer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class AdminArticleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 12), 1), 50);

        $query = Article::query()
            ->with(['category:id,name,slug', 'author:id,username,display_name', 'tags:id,name,slug']);

        if (! $user->hasPermission('articles.update')) {
            $query->where('author_id', $user->id);
        } elseif ($request->filled('author_id')) {
            $query->where('author_id', $request->integer('author_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($request->filled('category_id')) {
            $query->where('category_id', $request->integer('category_id'));
        }
        if ($request->boolean('is_featured')) {
            $query->where('is_featured', true);
        }
        if ($request->boolean('is_hot')) {
            $query->where('is_hot', true);
        }
        $searchTerm = trim((string) $request->query('search', ''));
        $meiliIds = [];
        if ($searchTerm !== '' && config('scout.driver') === 'meilisearch') {
            try {
                $meiliIds = Article::search($searchTerm)->take(100)->keys()->map(fn ($id) => (int) $id)->all();
            } catch (\Throwable $e) {
                $meiliIds = [];
            }
        }

        $baseScope = Article::query();
        if (! $user->hasPermission('articles.update')) {
            $baseScope->where('author_id', $user->id);
        } elseif ($request->filled('author_id')) {
            $baseScope->where('author_id', $request->integer('author_id'));
        }

        $countsRaw = (clone $baseScope)
            ->selectRaw('status, COUNT(*) AS cnt')
            ->groupBy('status')
            ->pluck('cnt', 'status');

        $statusCounts = [
            'all' => (int) $countsRaw->sum(),
            'published' => (int) ($countsRaw[Article::STATUS_PUBLISHED] ?? 0),
            'draft' => (int) ($countsRaw[Article::STATUS_DRAFT] ?? 0),
            'hidden' => (int) ($countsRaw[Article::STATUS_HIDDEN] ?? 0),
        ];

        $highlightId = $request->integer('highlight_id');
        if ($highlightId > 0) {
            $query->orderByRaw('CASE WHEN id = ? THEN 0 ELSE 1 END ASC', [$highlightId]);
        }

        if ($searchTerm !== '') {
            ArticleSearchHelper::applyRankedSearch($query, $searchTerm, false, true, $meiliIds);
        }

        $articles = $query
            ->orderByRaw("CASE WHEN status = 'draft' THEN 0 WHEN status = 'hidden' THEN 1 ELSE 2 END ASC")
            ->orderByDesc('view_count')
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        return response()->json([
            'articles' => $articles,
            'status_counts' => $statusCounts,
        ]);
    }

    public function placement(): JsonResponse
    {
        return response()->json($this->buildPlacementPayload());
    }

    public function assignHeroSlot(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'action' => ['nullable', 'in:assign,swap,clear,reset_auto'],
            'article_id' => ['nullable', 'integer', 'exists:articles,id'],
            'slot' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'target_slot' => ['nullable', 'integer', 'min:1', 'max:7'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $action = $data['action'] ?? 'assign';
        /** @var \App\Models\Admin $user */
        $user = $request->user();

        if ($action === 'reset_auto') {
            Article::query()
                ->where('is_featured', true)
                ->where('featured_order', '!=', 9999)
                ->update([
                    'featured_order' => 9999,
                    'updated_by' => $user->id,
                ]);

            AdminLog::record($user, 'articles', 'update', Article::class, null, null, [
                'action' => 'reset_auto_hero_view_sort',
            ], $request);

            return response()->json([
                'message' => 'Đã bật sắp xếp tự động theo lượt xem cao nhất cho khối Nổi bật (Hero).',
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        if ($action === 'clear') {
            $slot = isset($data['slot']) ? (int) $data['slot'] : null;
            $article = null;
            if (! empty($data['article_id'])) {
                $article = Article::query()->findOrFail((int) $data['article_id']);
            } elseif ($slot !== null && $slot >= 1 && $slot <= 7) {
                $payload = $this->buildPlacementPayload();
                $slotsByNum = $this->indexHeroSlots($payload);
                $slotEntry = $slotsByNum[$slot] ?? null;
                if ($slotEntry) {
                    $article = Article::query()->find((int) $slotEntry['id']);
                }
            }

            if (! $article) {
                return response()->json(['message' => 'Không tìm thấy bài viết để gỡ khỏi vị trí Hero.'], 404);
            }

            $old = ['is_featured' => $article->is_featured, 'featured_order' => $article->featured_order];
            $article->update([
                'is_featured' => false,
                'featured_order' => 9999,
                'updated_by' => $user->id,
            ]);

            AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $old, [
                'is_featured' => false,
                'featured_order' => 9999,
                'action' => 'clear_hero_slot',
            ], $request);

            return response()->json([
                'message' => 'Đã gỡ bài viết khỏi khối Hero.',
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        if ($action === 'swap') {
            $fromSlot = (int) ($data['slot'] ?? 0);
            $toSlot = (int) ($data['target_slot'] ?? 0);
            if ($fromSlot < 1 || $fromSlot > 7 || $toSlot < 1 || $toSlot > 7 || $fromSlot === $toSlot) {
                return response()->json(['message' => 'Vui lòng chọn 2 vị trí Hero khác nhau (1–7) để đổi chỗ.'], 422);
            }

            $payload = $this->buildPlacementPayload();
            $slotsByNum = $this->indexHeroSlots($payload);
            $sourceArt = $slotsByNum[$fromSlot] ?? null;
            $targetArt = $slotsByNum[$toSlot] ?? null;

            if (! $sourceArt) {
                return response()->json(['message' => 'Vị trí nguồn đang trống, không thể đổi chỗ.'], 422);
            }

            DB::transaction(function () use ($slotsByNum, $sourceArt, $targetArt, $fromSlot, $toSlot, $user) {
                foreach ($slotsByNum as $slotNum => $slotArt) {
                    if (! $slotArt || $slotNum === $fromSlot || $slotNum === $toSlot) {
                        continue;
                    }
                    Article::query()->where('id', $slotArt['id'])->update([
                        'is_featured' => true,
                        'featured_order' => (int) $slotNum,
                        'updated_by' => $user->id,
                    ]);
                }

                Article::query()->where('id', $sourceArt['id'])->update([
                    'is_featured' => true,
                    'featured_order' => $toSlot,
                    'updated_by' => $user->id,
                ]);
                if ($targetArt) {
                    Article::query()->where('id', $targetArt['id'])->update([
                        'is_featured' => true,
                        'featured_order' => $fromSlot,
                        'updated_by' => $user->id,
                    ]);
                }
            });

            AdminLog::record($user, 'articles', 'update', Article::class, (int) $sourceArt['id'], [
                'slot' => $fromSlot,
                'swapped_with' => $targetArt['id'] ?? null,
            ], [
                'slot' => $toSlot,
                'swapped_to' => $targetArt ? $fromSlot : null,
            ], $request);

            return response()->json([
                'message' => "Đã chuyển bài sang vị trí {$this->heroSlotLabel($toSlot)}.",
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        // Default: assign an article into slot 1..7, 9999 (auto by views), or 0 (unpin)
        $slot = isset($data['slot']) ? (int) $data['slot'] : 9999;
        if (empty($data['article_id'])) {
            return response()->json(['message' => 'Vui lòng chọn bài viết cần gán vị trí.'], 422);
        }
        $article = Article::query()->findOrFail((int) $data['article_id']);

        if ($slot === 0) {
            $old = ['is_featured' => $article->is_featured, 'featured_order' => $article->featured_order];
            $article->update([
                'is_featured' => false,
                'featured_order' => 9999,
                'updated_by' => $user->id,
            ]);
            AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $old, [
                'is_featured' => false,
                'featured_order' => 9999,
            ], $request);

            return response()->json([
                'message' => 'Đã gỡ bài viết khỏi khối Hero.',
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        if ($article->status !== Article::STATUS_PUBLISHED) {
            return response()->json([
                'message' => 'Chỉ có thể gán bài viết Đã xuất bản vào vị trí hiển thị Hero. Hãy xuất bản bài viết trước.',
            ], 422);
        }

        if ($slot === 9999) {
            $oldValues = [
                'title' => $article->title,
                'is_featured' => $article->is_featured,
                'featured_order' => $article->featured_order,
            ];
            $article->update([
                'is_featured' => true,
                'featured_order' => 9999,
                'updated_by' => $user->id,
            ]);
            AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $oldValues, [
                'title' => $article->title,
                'is_featured' => true,
                'featured_order' => 9999,
            ], $request);

            return response()->json([
                'message' => 'Đã bật Nổi bật (tự động sắp xếp theo lượt xem).',
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        if ($slot < 1 || $slot > 7) {
            return response()->json(['message' => 'Vị trí Hero phải là 1–7, 9999 (tự động) hoặc 0 (gỡ).'], 422);
        }

        $oldValues = [
            'title' => $article->title,
            'is_featured' => $article->is_featured,
            'featured_order' => $article->featured_order,
        ];

        $payload = $this->buildPlacementPayload();
        $slotsByNum = $this->indexHeroSlots($payload);
        $currentSlotOfArticle = null;
        foreach ($slotsByNum as $num => $slotArt) {
            if ($slotArt && (int) $slotArt['id'] === (int) $article->id) {
                $currentSlotOfArticle = (int) $num;
                break;
            }
        }
        $occupant = $slotsByNum[$slot] ?? null;

        DB::transaction(function () use ($slotsByNum, $article, $slot, $occupant, $currentSlotOfArticle, $user) {
            foreach ($slotsByNum as $slotNum => $slotArt) {
                if (! $slotArt || $slotNum === $slot || (int) $slotArt['id'] === (int) $article->id) {
                    continue;
                }
                Article::query()->where('id', $slotArt['id'])->update([
                    'is_featured' => true,
                    'featured_order' => (int) $slotNum,
                    'updated_by' => $user->id,
                ]);
            }

            if ($occupant && (int) $occupant['id'] !== (int) $article->id) {
                if ($currentSlotOfArticle !== null) {
                    Article::query()->where('id', $occupant['id'])->update([
                        'is_featured' => true,
                        'featured_order' => $currentSlotOfArticle,
                        'updated_by' => $user->id,
                    ]);
                } else {
                    Article::query()->where('id', $occupant['id'])->update([
                        'is_featured' => false,
                        'featured_order' => 9999,
                        'updated_by' => $user->id,
                    ]);
                }
            }

            $article->update([
                'is_featured' => true,
                'featured_order' => $slot,
                'updated_by' => $user->id,
            ]);
        });

        AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $oldValues, [
            'title' => $article->title,
            'is_featured' => true,
            'featured_order' => $slot,
            'hero_slot_label' => $this->heroSlotLabel($slot),
        ], $request);

        return response()->json([
            'message' => "Đã gán bài vào {$this->heroSlotLabel($slot)}.",
            'placement' => $this->buildPlacementPayload(),
        ]);
    }

    public function assignHotSlot(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'action' => ['nullable', 'in:assign,swap,clear,reset_auto'],
            'article_id' => ['nullable', 'integer', 'exists:articles,id'],
            'slot' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'target_slot' => ['nullable', 'integer', 'min:1', 'max:8'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $action = $data['action'] ?? 'assign';
        /** @var \App\Models\Admin $user */
        $user = $request->user();

        if ($action === 'reset_auto') {
            Article::query()
                ->where('hot_order', '!=', 9999)
                ->update([
                    'hot_order' => 9999,
                    'updated_by' => $user->id,
                ]);

            AdminLog::record($user, 'articles', 'update', Article::class, null, null, [
                'action' => 'reset_auto_hot_view_sort',
            ], $request);

            return response()->json([
                'message' => 'Đã bật sắp xếp tự động theo lượt xem cao nhất cho khối Tin hot.',
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        $currentList = Article::published()
            ->where('is_hot', true)
            ->orderBy('hot_order')
            ->orderByDesc('view_count')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get()
            ->values();

        if ($action === 'clear') {
            $article = null;
            if (! empty($data['article_id'])) {
                $article = Article::query()->findOrFail((int) $data['article_id']);
            } elseif (! empty($data['slot'])) {
                $article = $currentList->get((int) $data['slot'] - 1);
            }

            if (! $article) {
                return response()->json(['message' => 'Không tìm thấy bài viết để gỡ khỏi khối Tin hot.'], 404);
            }

            $old = ['is_hot' => $article->is_hot, 'hot_order' => $article->hot_order];
            $article->update([
                'is_hot' => false,
                'hot_order' => 9999,
                'updated_by' => $user->id,
            ]);

            AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $old, [
                'is_hot' => false,
                'hot_order' => 9999,
                'action' => 'clear_hot_slot',
            ], $request);

            return response()->json([
                'message' => 'Đã gỡ bài viết khỏi khối Tin hot.',
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        if ($action === 'swap') {
            $fromSlot = (int) ($data['slot'] ?? 0);
            $toSlot = (int) ($data['target_slot'] ?? 0);
            $totalCount = $currentList->count();
            if ($fromSlot < 1 || $fromSlot > $totalCount || $toSlot < 1 || $toSlot > $totalCount || $fromSlot === $toSlot) {
                return response()->json(['message' => "Vui lòng chọn 2 vị trí Tin hot hợp lệ (1–{$totalCount}) để đổi chỗ."], 422);
            }

            $orderedIds = $currentList->pluck('id')->map(fn ($id) => (int) $id)->all();
            $sourceId = $orderedIds[$fromSlot - 1];
            $targetId = $orderedIds[$toSlot - 1];
            $orderedIds[$fromSlot - 1] = $targetId;
            $orderedIds[$toSlot - 1] = $sourceId;

            DB::transaction(function () use ($orderedIds, $user) {
                foreach ($orderedIds as $idx => $artId) {
                    Article::query()->where('id', $artId)->update([
                        'is_hot' => true,
                        'hot_order' => $idx + 1,
                        'updated_by' => $user->id,
                    ]);
                }
            });

            AdminLog::record($user, 'articles', 'update', Article::class, $sourceId, [
                'slot' => $fromSlot,
            ], [
                'slot' => $toSlot,
                'swapped_with' => $targetId,
                'action' => 'swap_hot_slot',
            ], $request);

            return response()->json([
                'message' => "Đã đổi vị trí Tin hot #{$fromSlot} ↔ #{$toSlot}.",
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        // Default: assign an article into slot 1..8, 9999 (auto by views), or 0 (unpin)
        $slot = isset($data['slot']) ? (int) $data['slot'] : 9999;
        if (empty($data['article_id'])) {
            return response()->json(['message' => 'Vui lòng chọn bài viết cần gán vào Tin hot.'], 422);
        }
        $article = Article::query()->findOrFail((int) $data['article_id']);

        if ($slot === 0) {
            $old = ['is_hot' => $article->is_hot, 'hot_order' => $article->hot_order];
            $article->update([
                'is_hot' => false,
                'hot_order' => 9999,
                'updated_by' => $user->id,
            ]);
            AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $old, [
                'is_hot' => false,
                'hot_order' => 9999,
            ], $request);

            return response()->json([
                'message' => 'Đã gỡ bài viết khỏi khối Tin hot.',
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        if ($article->status !== Article::STATUS_PUBLISHED) {
            return response()->json([
                'message' => 'Chỉ có thể gán bài viết Đã xuất bản vào khối Tin hot.',
            ], 422);
        }

        if ($slot === 9999) {
            $old = ['is_hot' => $article->is_hot, 'hot_order' => $article->hot_order];
            $article->update([
                'is_hot' => true,
                'hot_order' => 9999,
                'updated_by' => $user->id,
            ]);
            AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $old, [
                'is_hot' => true,
                'hot_order' => 9999,
            ], $request);

            return response()->json([
                'message' => 'Đã ghim bài viết vào khối Tin hot (tự sắp theo lượt xem).',
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        if ($slot < 1 || $slot > 8) {
            return response()->json(['message' => 'Vị trí Tin hot phải là 1–8, 9999 (tự động) hoặc 0 (gỡ).'], 422);
        }

        $oldValues = [
            'title' => $article->title,
            'is_hot' => $article->is_hot,
            'hot_order' => $article->hot_order,
        ];

        $orderedIds = $currentList->pluck('id')->map(fn ($id) => (int) $id)->all();
        $existingIdx = array_search((int) $article->id, $orderedIds, true);
        $targetIdx = $slot - 1;
        $displacedId = null;

        if ($existingIdx !== false) {
            if (isset($orderedIds[$targetIdx])) {
                $tmp = $orderedIds[$targetIdx];
                $orderedIds[$targetIdx] = (int) $article->id;
                $orderedIds[$existingIdx] = $tmp;
            } else {
                array_splice($orderedIds, (int) $existingIdx, 1);
                $orderedIds[] = (int) $article->id;
            }
        } else {
            if (isset($orderedIds[$targetIdx])) {
                $displacedId = $orderedIds[$targetIdx];
                $orderedIds[$targetIdx] = (int) $article->id;
            } else {
                $orderedIds[] = (int) $article->id;
            }
        }

        DB::transaction(function () use ($orderedIds, $displacedId, $user) {
            if ($displacedId !== null) {
                Article::query()->where('id', $displacedId)->update([
                    'is_hot' => false,
                    'hot_order' => 9999,
                    'updated_by' => $user->id,
                ]);
            }

            foreach ($orderedIds as $idx => $artId) {
                Article::query()->where('id', $artId)->update([
                    'is_hot' => true,
                    'hot_order' => $idx + 1,
                    'updated_by' => $user->id,
                ]);
            }
        });

        AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $oldValues, [
            'title' => $article->title,
            'is_hot' => true,
            'hot_order' => $slot,
        ], $request);

        return response()->json([
            'message' => "Đã gán bài vào Tin hot #{$slot}.",
            'placement' => $this->buildPlacementPayload(),
        ]);
    }

    public function assignCategorySlot(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'action' => ['nullable', 'in:assign,swap,clear,reset_auto'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'article_id' => ['nullable', 'integer', 'exists:articles,id'],
            'slot' => ['nullable', 'integer', 'min:1', 'max:200'],
            'target_slot' => ['nullable', 'integer', 'min:1', 'max:200'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $action = $data['action'] ?? 'assign';
        /** @var \App\Models\Admin $user */
        $user = $request->user();
        $category = Category::active()->findOrFail((int) $data['category_id']);
        $branchIds = $category->activeBranchIds();

        if ($action === 'reset_auto') {
            Article::query()
                ->whereIn('category_id', $branchIds)
                ->where('category_order', '!=', 9999)
                ->update([
                    'category_order' => 9999,
                    'updated_by' => $user->id,
                ]);

            AdminLog::record($user, 'articles', 'update', Article::class, null, [
                'category_id' => $category->id,
            ], [
                'category_id' => $category->id,
                'category_name' => $category->name,
                'action' => 'reset_auto_view_sort',
            ], $request);

            return response()->json([
                'message' => "Đã bật sắp xếp tự động theo lượt xem cao nhất cho mục {$category->name}.",
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        $currentList = Article::published()
            ->whereIn('category_id', $branchIds)
            ->orderBy('category_order')
            ->orderByDesc('view_count')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->get()
            ->values();

        $maxSlot = max($currentList->count() + 1, $this->categorySectionLimit($category));

        if ($action === 'clear') {
            $article = null;
            if (! empty($data['article_id'])) {
                $article = Article::query()->findOrFail((int) $data['article_id']);
            } elseif (! empty($data['slot'])) {
                $article = $currentList->get((int) $data['slot'] - 1);
            }

            if (! $article) {
                return response()->json(['message' => 'Không tìm thấy bài viết để bỏ ghim thứ tự.'], 404);
            }

            $oldOrder = $article->category_order;
            $article->update([
                'category_order' => 9999,
                'updated_by' => $user->id,
            ]);

            AdminLog::record($user, 'articles', 'update', Article::class, $article->id, [
                'category_id' => $article->category_id,
                'category_order' => $oldOrder,
            ], [
                'category_id' => $article->category_id,
                'category_order' => 9999,
                'action' => 'clear_category_slot',
            ], $request);

            return response()->json([
                'message' => "Đã đưa bài về thứ tự mặc định trong mục {$category->name}.",
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        if ($action === 'swap') {
            $fromSlot = (int) ($data['slot'] ?? 0);
            $toSlot = (int) ($data['target_slot'] ?? 0);
            $totalCount = $currentList->count();
            if ($fromSlot < 1 || $fromSlot > $totalCount || $toSlot < 1 || $toSlot > $totalCount || $fromSlot === $toSlot) {
                return response()->json(['message' => "Vui lòng chọn 2 vị trí hợp lệ (1–{$totalCount}) để đổi chỗ."], 422);
            }

            $orderedIds = $currentList->pluck('id')->map(fn ($id) => (int) $id)->all();
            $sourceId = $orderedIds[$fromSlot - 1];
            $targetId = $orderedIds[$toSlot - 1];
            $orderedIds[$fromSlot - 1] = $targetId;
            $orderedIds[$toSlot - 1] = $sourceId;

            DB::transaction(function () use ($orderedIds, $user) {
                foreach ($orderedIds as $idx => $artId) {
                    Article::query()->where('id', $artId)->update([
                        'category_order' => $idx + 1,
                        'updated_by' => $user->id,
                    ]);
                }
            });

            AdminLog::record($user, 'articles', 'update', Article::class, $sourceId, [
                'category_id' => $category->id,
                'slot' => $fromSlot,
            ], [
                'category_id' => $category->id,
                'slot' => $toSlot,
                'swapped_with' => $targetId,
            ], $request);

            return response()->json([
                'message' => "Đã đổi vị trí #{$fromSlot} ↔ #{$toSlot} trong mục {$category->name}.",
                'placement' => $this->buildPlacementPayload(),
            ]);
        }

        // Default: assign an article into slot 1..$maxSlot of this category
        $slot = (int) ($data['slot'] ?? 1);
        if ($slot < 1 || $slot > $maxSlot) {
            return response()->json(['message' => "Vị trí phải nằm trong khoảng 1–{$maxSlot}."], 422);
        }
        if (empty($data['article_id'])) {
            return response()->json(['message' => 'Vui lòng chọn bài viết cần gán vào vị trí này.'], 422);
        }

        $article = Article::query()->findOrFail((int) $data['article_id']);
        if ($article->status !== Article::STATUS_PUBLISHED) {
            return response()->json([
                'message' => 'Chỉ có thể gán bài viết Đã xuất bản vào vị trí hiển thị chuyên mục.',
            ], 422);
        }

        $oldSnapshot = [
            'title' => $article->title,
            'category_id' => $article->category_id,
            'category_order' => $article->category_order,
        ];

        $orderedIds = $currentList->pluck('id')->map(fn ($id) => (int) $id)->all();
        $existingIdx = array_search((int) $article->id, $orderedIds, true);
        $targetIdx = $slot - 1;

        if ($existingIdx !== false) {
            if (isset($orderedIds[$targetIdx])) {
                $tmp = $orderedIds[$targetIdx];
                $orderedIds[$targetIdx] = (int) $article->id;
                $orderedIds[$existingIdx] = $tmp;
            } else {
                array_splice($orderedIds, (int) $existingIdx, 1);
                $orderedIds[] = (int) $article->id;
            }
        } else {
            if (isset($orderedIds[$targetIdx])) {
                $displacedId = $orderedIds[$targetIdx];
                $orderedIds[$targetIdx] = (int) $article->id;
                $orderedIds[] = $displacedId;
            } else {
                $orderedIds[] = (int) $article->id;
            }
        }

        $needsMoveCategory = ! in_array((int) $article->category_id, $branchIds, true);

        DB::transaction(function () use ($article, $category, $orderedIds, $needsMoveCategory, $user) {
            if ($needsMoveCategory) {
                $article->update([
                    'category_id' => $category->id,
                    'updated_by' => $user->id,
                ]);
            }

            foreach ($orderedIds as $idx => $artId) {
                Article::query()->where('id', $artId)->update([
                    'category_order' => $idx + 1,
                    'updated_by' => $user->id,
                ]);
            }
        });

        AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $oldSnapshot, [
            'title' => $article->title,
            'category_id' => $needsMoveCategory ? $category->id : $article->category_id,
            'category_name' => $category->name,
            'category_order' => $slot,
        ], $request);

        return response()->json([
            'message' => "Đã gán bài vào vị trí #{$slot} của mục {$category->name}.",
            'placement' => $this->buildPlacementPayload(),
        ]);
    }

    public function updateThumbnail(int $id, Request $request): JsonResponse
    {
        /** @var \App\Models\Admin $user */
        $user = $request->user();
        $article = Article::query()->findOrFail($id);

        if (! $user->hasPermission('articles.update')) {
            if ((int) $article->author_id !== (int) $user->id || $article->status !== Article::STATUS_DRAFT) {
                return response()->json([
                    'message' => 'Tác giả chỉ được đổi ảnh đại diện cho bài nháp của chính mình.',
                ], 403);
            }
        }

        $validator = Validator::make($request->all(), [
            'file' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp,gif,avif,bmp,jfif', 'max:15360'],
            'thumbnail_url' => ['nullable', 'string', 'max:500'],
        ], [
            'file.image' => 'Tệp tải lên phải là hình ảnh.',
            'file.mimes' => 'Chỉ hỗ trợ ảnh jpg, jpeg, png, webp, gif, avif, bmp hoặc jfif.',
            'file.max' => 'Kích thước ảnh tối đa 15MB.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        if (! $request->hasFile('file') && ! $request->exists('thumbnail_url')) {
            return response()->json([
                'message' => 'Vui lòng chọn tệp ảnh hoặc nhập đường dẫn ảnh đại diện.',
            ], 422);
        }

        $oldThumb = $article->thumbnail_url;
        $newThumb = $oldThumb;

        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $folder = 'uploads/'.now()->format('Y/m');
            $path = $file->store($folder, 'public');
            $newThumb = '/storage/'.$path;
            $dimensions = @getimagesize($file->getRealPath());

            $media = Media::query()->create([
                'disk' => 'public',
                'path' => $newThumb,
                'folder' => $folder,
                'original_name' => mb_substr((string) $file->getClientOriginalName(), 0, 255),
                'mime_type' => (string) ($file->getClientMimeType() ?: 'image/jpeg'),
                'extension' => $file->getClientOriginalExtension() ? mb_strtolower($file->getClientOriginalExtension()) : null,
                'size' => (int) ($file->getSize() ?: 0),
                'width' => is_array($dimensions) ? (int) $dimensions[0] : null,
                'height' => is_array($dimensions) ? (int) $dimensions[1] : null,
                'alt_text' => pathinfo((string) $file->getClientOriginalName(), PATHINFO_FILENAME),
                'uploaded_by' => $user->id,
            ]);

            AdminLog::record($user, 'media', 'upload', Media::class, $media->id, null, ['path' => $newThumb], $request);
        } else {
            $raw = trim((string) $request->input('thumbnail_url', ''));
            $newThumb = $raw !== '' ? $raw : null;
        }

        $article->update([
            'thumbnail_url' => $newThumb,
            'updated_by' => $user->id,
        ]);

        AdminLog::record($user, 'articles', 'update', Article::class, $article->id, [
            'thumbnail_url' => $oldThumb,
        ], [
            'title' => $article->title,
            'thumbnail_url' => $newThumb,
        ], $request);

        return response()->json([
            'message' => 'Đã cập nhật ảnh đại diện bài viết.',
            'thumbnail_url' => $newThumb,
            'article' => $article->fresh(['category:id,name,slug', 'author:id,username,display_name', 'tags:id,name,slug']),
            'placement' => $this->buildPlacementPayload(),
        ]);
    }

    public function show(int $id, Request $request): JsonResponse
    {
        $user = $request->user();
        $article = Article::query()
            ->with(['category:id,name,slug', 'author:id,username,display_name', 'tags:id,name,slug'])
            ->findOrFail($id);

        if (! $user->hasPermission('articles.update') && (int) $article->author_id !== (int) $user->id) {
            return response()->json(['message' => 'Bạn chỉ được xem bài viết của chính mình.'], 403);
        }

        return response()->json(['article' => $article]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAuthor = ! $user->hasPermission('articles.update');

        if ($isAuthor && $this->attemptsEditorialPrivilege($request)) {
            return response()->json([
                'message' => 'Tác giả chỉ được lưu bài ở trạng thái nháp (draft) và không thể tự xuất bản hoặc ghim nổi bật/tin hot.',
            ], 403);
        }

        $validator = Validator::make($request->all(), [
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'title' => ['required', 'string', 'min:3', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'content' => ['required', 'string'],
            'thumbnail_url' => ['nullable', 'string', 'max:500'],
            'video_url' => ['nullable', 'string', 'max:500'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:500'],
            'seo_keywords' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:draft,published'],
            'is_featured' => ['nullable', 'boolean'],
            'featured_order' => ['nullable', 'integer', 'min:1', 'max:9999'],
            'is_hot' => ['nullable', 'boolean'],
            'hot_order' => ['nullable', 'integer', 'min:1', 'max:9999'],
            'tags' => ['nullable', 'array'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $cleanContent = ContentHelper::sanitizeRichHtml($data['content']);
        if (! ContentHelper::hasMeaningfulHtmlContent($cleanContent)) {
            return response()->json([
                'message' => 'Vui lòng nhập nội dung chi tiết bài viết.',
            ], 422);
        }

        $status = $isAuthor ? Article::STATUS_DRAFT : ($data['status'] ?? Article::STATUS_DRAFT);
        $isFeatured = ($isAuthor || $status !== Article::STATUS_PUBLISHED) ? false : (bool) ($data['is_featured'] ?? false);
        $featuredOrder = ($isAuthor || ! $isFeatured) ? 9999 : $this->normalizeSlotOrder(true, $data['featured_order'] ?? null);
        $isHot = ($isAuthor || $status !== Article::STATUS_PUBLISHED) ? false : (bool) ($data['is_hot'] ?? false);
        $hotOrder = ($isAuthor || ! $isHot) ? 9999 : $this->normalizeSlotOrder(true, $data['hot_order'] ?? null);
        $publishedAt = $isAuthor
            ? null
            : ($status === Article::STATUS_PUBLISHED ? now() : null);

        $article = DB::transaction(function () use ($data, $user, $status, $isFeatured, $featuredOrder, $isHot, $hotOrder, $publishedAt, $cleanContent) {
            $slugSource = ! empty($data['slug']) ? $data['slug'] : $data['title'];
            $slug = ContentHelper::uniqueSlug('articles', $slugSource);

            $article = Article::query()->create([
                'category_id' => (int) $data['category_id'],
                'author_id' => $user->id,
                'updated_by' => $user->id,
                'title' => trim($data['title']),
                'slug' => $slug,
                'summary' => isset($data['summary']) ? trim((string) $data['summary']) : null,
                'content' => $cleanContent,
                'thumbnail_url' => $data['thumbnail_url'] ?? null,
                'video_url' => ContentHelper::normalizeVideoUrl($data['video_url'] ?? null),
                'seo_title' => $data['seo_title'] ?? trim($data['title']),
                'seo_description' => $data['seo_description'] ?? null,
                'seo_keywords' => $data['seo_keywords'] ?? null,
                'status' => $status,
                'is_featured' => $isFeatured,
                'featured_order' => $featuredOrder,
                'is_hot' => $isHot,
                'hot_order' => $hotOrder,
                'view_count' => 0,
                'comment_count' => 0,
                'published_at' => $publishedAt,
            ]);

            if ($status === Article::STATUS_PUBLISHED && $isFeatured && $featuredOrder >= 1 && $featuredOrder <= 7) {
                $this->syncExclusiveHeroSlot($article, $featuredOrder, null, $user->id);
            }

            if (isset($data['tags'])) {
                $this->syncArticleTags($article, $data['tags']);
            }

            return $article->load(['category:id,name,slug', 'author:id,username,display_name', 'tags:id,name,slug']);
        });

        AdminLog::record($user, 'articles', 'create', Article::class, $article->id, null, ['title' => $article->title, 'status' => $article->status], $request);

        if ($article->status === Article::STATUS_PUBLISHED) {
            NewsletterMailer::notifyPublishedArticle($article);
        }

        return response()->json([
            'message' => 'Tạo bài viết thành công.',
            'article' => $article,
        ], 201);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $user = $request->user();
        $isAuthor = ! $user->hasPermission('articles.update');
        $article = Article::query()->findOrFail($id);

        if ($isAuthor) {
            if ((int) $article->author_id !== (int) $user->id) {
                return response()->json(['message' => 'Bạn chỉ được sửa bài viết của chính mình.'], 403);
            }
            if ($article->status !== Article::STATUS_DRAFT) {
                return response()->json(['message' => 'Tác giả chỉ được chỉnh sửa bài khi đang ở trạng thái nháp (draft).'], 403);
            }
            if ($this->attemptsEditorialPrivilege($request)) {
                return response()->json(['message' => 'Tác giả không có quyền xuất bản hoặc ghim nổi bật/tin hot.'], 403);
            }
        }

        $validator = Validator::make($request->all(), [
            'category_id' => ['sometimes', 'required', 'integer', 'exists:categories,id'],
            'title' => ['sometimes', 'required', 'string', 'min:3', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255'],
            'summary' => ['nullable', 'string', 'max:2000'],
            'content' => ['sometimes', 'required', 'string'],
            'thumbnail_url' => ['nullable', 'string', 'max:500'],
            'video_url' => ['nullable', 'string', 'max:500'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:500'],
            'seo_keywords' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:draft,published,hidden'],
            'is_featured' => ['nullable', 'boolean'],
            'featured_order' => ['nullable', 'integer', 'min:1', 'max:9999'],
            'is_hot' => ['nullable', 'boolean'],
            'hot_order' => ['nullable', 'integer', 'min:1', 'max:9999'],
            'tags' => ['nullable', 'array'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        if (($data['status'] ?? null) === Article::STATUS_HIDDEN && $article->status !== Article::STATUS_PUBLISHED) {
            return response()->json([
                'message' => 'Chỉ có thể ẩn bài viết đã được xuất bản.',
            ], 422);
        }
        if (array_key_exists('content', $data)) {
            $cleanContent = ContentHelper::sanitizeRichHtml($data['content']);
            if (! ContentHelper::hasMeaningfulHtmlContent($cleanContent)) {
                return response()->json([
                    'message' => 'Vui lòng nhập nội dung chi tiết bài viết.',
                ], 422);
            }
            $data['content'] = $cleanContent;
        }

        $oldSnapshot = ['title' => $article->title, 'status' => $article->status, 'category_id' => $article->category_id];
        $previousSlot = ($article->status === Article::STATUS_PUBLISHED && $article->is_featured && $article->featured_order >= 1 && $article->featured_order <= 7)
            ? (int) $article->featured_order
            : null;

        $updated = DB::transaction(function () use ($article, $data, $isAuthor, $user, $previousSlot) {
            $fields = ['updated_by' => $user->id];

            foreach (['category_id', 'summary', 'thumbnail_url', 'seo_title', 'seo_description', 'seo_keywords'] as $key) {
                if (array_key_exists($key, $data)) {
                    $fields[$key] = $data[$key];
                }
            }
            if (array_key_exists('title', $data)) {
                $fields['title'] = trim($data['title']);
            }
            if (! empty($data['slug'])) {
                $fields['slug'] = ContentHelper::uniqueSlug('articles', $data['slug'], $article->id);
            }
            if (array_key_exists('content', $data)) {
                $fields['content'] = $data['content'];
            }
            if (array_key_exists('video_url', $data)) {
                $fields['video_url'] = ContentHelper::normalizeVideoUrl($data['video_url']);
            }

            $nextStatus = $article->status;
            if (! $isAuthor) {
                $nextStatus = $data['status'] ?? $article->status;
                if (array_key_exists('status', $data)) {
                    $fields['status'] = $nextStatus;
                    if ($nextStatus === Article::STATUS_PUBLISHED && ($article->status !== Article::STATUS_PUBLISHED || ! $article->published_at)) {
                        $fields['published_at'] = now();
                    }
                }

                if ($nextStatus !== Article::STATUS_PUBLISHED) {
                    $fields['is_featured'] = false;
                    $fields['featured_order'] = 9999;
                    $fields['is_hot'] = false;
                    $fields['hot_order'] = 9999;
                } else {
                    if (array_key_exists('is_featured', $data) || array_key_exists('featured_order', $data)) {
                        $nextFeatured = array_key_exists('is_featured', $data) ? (bool) $data['is_featured'] : (bool) $article->is_featured;
                        $fields['is_featured'] = $nextFeatured;
                        $fields['featured_order'] = $this->normalizeSlotOrder(
                            $nextFeatured,
                            array_key_exists('featured_order', $data) ? (int) $data['featured_order'] : null,
                            (int) $article->featured_order
                        );
                    }
                    if (array_key_exists('is_hot', $data) || array_key_exists('hot_order', $data)) {
                        $nextHot = array_key_exists('is_hot', $data) ? (bool) $data['is_hot'] : (bool) $article->is_hot;
                        $fields['is_hot'] = $nextHot;
                        $fields['hot_order'] = $this->normalizeSlotOrder(
                            $nextHot,
                            array_key_exists('hot_order', $data) ? (int) $data['hot_order'] : null,
                            (int) ($article->hot_order ?? 9999)
                        );
                    }
                }
            }

            $article->update($fields);

            if (! $isAuthor && $article->status === Article::STATUS_PUBLISHED && $article->is_featured && $article->featured_order >= 1 && $article->featured_order <= 7) {
                $this->syncExclusiveHeroSlot($article, (int) $article->featured_order, $previousSlot, $user->id);
            }

            if (array_key_exists('tags', $data)) {
                $this->syncArticleTags($article, $data['tags'] ?? []);
            }

            return $article->fresh(['category:id,name,slug', 'author:id,username,display_name', 'tags:id,name,slug']);
        });

        AdminLog::record($user, 'articles', 'update', Article::class, $article->id, $oldSnapshot, ['title' => $updated->title, 'status' => $updated->status], $request);

        if ($oldSnapshot['status'] !== Article::STATUS_PUBLISHED && $updated->status === Article::STATUS_PUBLISHED) {
            NewsletterMailer::notifyPublishedArticle($updated);
        }

        return response()->json([
            'message' => 'Cập nhật bài viết thành công.',
            'article' => $updated,
        ]);
    }

    public function publish(int $id, Request $request): JsonResponse
    {
        $article = Article::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'status' => ['required', 'in:draft,published,hidden'],
            'is_featured' => ['nullable', 'boolean'],
            'featured_order' => ['nullable', 'integer', 'min:1', 'max:9999'],
            'is_hot' => ['nullable', 'boolean'],
            'hot_order' => ['nullable', 'integer', 'min:1', 'max:9999'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        if ($data['status'] === Article::STATUS_HIDDEN && $article->status !== Article::STATUS_PUBLISHED) {
            return response()->json([
                'message' => 'Chỉ có thể ẩn bài viết đã được xuất bản.',
            ], 422);
        }
        $fields = ['status' => $data['status']];
        $previousSlot = ($article->status === Article::STATUS_PUBLISHED && $article->is_featured && $article->featured_order >= 1 && $article->featured_order <= 7)
            ? (int) $article->featured_order
            : null;

        if ($data['status'] === Article::STATUS_PUBLISHED) {
            $fields['published_at'] = $article->status !== Article::STATUS_PUBLISHED
                ? now()
                : ($article->published_at ?? now());

            if (array_key_exists('is_featured', $data) || array_key_exists('featured_order', $data)) {
                $nextFeatured = array_key_exists('is_featured', $data) ? (bool) $data['is_featured'] : (bool) $article->is_featured;
                $fields['is_featured'] = $nextFeatured;
                $fields['featured_order'] = $this->normalizeSlotOrder(
                    $nextFeatured,
                    array_key_exists('featured_order', $data) ? (int) $data['featured_order'] : null,
                    (int) $article->featured_order
                );
            }
            if (array_key_exists('is_hot', $data) || array_key_exists('hot_order', $data)) {
                $nextHot = array_key_exists('is_hot', $data) ? (bool) $data['is_hot'] : (bool) $article->is_hot;
                $fields['is_hot'] = $nextHot;
                $fields['hot_order'] = $this->normalizeSlotOrder(
                    $nextHot,
                    array_key_exists('hot_order', $data) ? (int) $data['hot_order'] : null,
                    (int) ($article->hot_order ?? 9999)
                );
            }
        } else {
            $fields['is_featured'] = false;
            $fields['featured_order'] = 9999;
            $fields['is_hot'] = false;
            $fields['hot_order'] = 9999;
        }

        $oldStatus = $article->status;
        $fields['updated_by'] = $request->user()->id;

        DB::transaction(function () use ($article, $fields, $request, $previousSlot) {
            $article->update($fields);
            if ($article->status === Article::STATUS_PUBLISHED && $article->is_featured && $article->featured_order >= 1 && $article->featured_order <= 7) {
                $this->syncExclusiveHeroSlot($article, (int) $article->featured_order, $previousSlot, (int) $request->user()->id);
            }
        });

        AdminLog::record(
            $request->user(),
            'articles',
            'publish',
            Article::class,
            $article->id,
            ['status' => $oldStatus],
            ['status' => $article->status, 'is_featured' => $article->is_featured, 'is_hot' => $article->is_hot],
            $request
        );

        $freshArticle = $article->fresh(['category:id,name,slug', 'author:id,username,display_name', 'tags:id,name,slug']);
        if ($oldStatus !== Article::STATUS_PUBLISHED && $freshArticle && $freshArticle->status === Article::STATUS_PUBLISHED) {
            NewsletterMailer::notifyPublishedArticle($freshArticle);
        }

        return response()->json([
            'message' => 'Cập nhật trạng thái & hiển thị bài viết thành công.',
            'article' => $freshArticle,
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $user = $request->user();
        $article = Article::query()->findOrFail($id);

        if (! $user->hasPermission('articles.update')) {
            if ((int) $article->author_id !== (int) $user->id || $article->status !== Article::STATUS_DRAFT) {
                return response()->json([
                    'message' => 'Tác giả chỉ được xóa bài nháp của chính mình.',
                ], 403);
            }
        }

        $old = ['title' => $article->title, 'slug' => $article->slug, 'status' => $article->status];
        $article->delete();
        AdminLog::record($user, 'articles', 'delete', Article::class, $id, $old, null, $request);

        return response()->json([
            'message' => 'Đã xóa bài viết.',
        ]);
    }

    public function upload(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'file' => ['required', 'image', 'mimes:jpg,jpeg,png,webp,gif,avif,bmp,jfif', 'max:15360'],
        ], [
            'file.required' => 'Vui lòng chọn tệp ảnh.',
            'file.image' => 'Tệp tải lên phải là hình ảnh.',
            'file.mimes' => 'Chỉ hỗ trợ ảnh jpg, jpeg, png, webp, gif, avif, bmp hoặc jfif.',
            'file.max' => 'Kích thước ảnh tối đa 15MB.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $file = $request->file('file');
        $folder = 'uploads/'.now()->format('Y/m');
        $path = $file->store($folder, 'public');
        $relativeUrl = '/storage/'.$path;
        $dimensions = @getimagesize($file->getRealPath());

        $media = Media::query()->create([
            'disk' => 'public',
            'path' => $relativeUrl,
            'folder' => $folder,
            'original_name' => mb_substr((string) $file->getClientOriginalName(), 0, 255),
            'mime_type' => (string) ($file->getClientMimeType() ?: 'image/jpeg'),
            'extension' => $file->getClientOriginalExtension() ? mb_strtolower($file->getClientOriginalExtension()) : null,
            'size' => (int) ($file->getSize() ?: 0),
            'width' => is_array($dimensions) ? (int) $dimensions[0] : null,
            'height' => is_array($dimensions) ? (int) $dimensions[1] : null,
            'alt_text' => pathinfo((string) $file->getClientOriginalName(), PATHINFO_FILENAME),
            'uploaded_by' => $request->user()?->id,
        ]);

        AdminLog::record($request->user(), 'media', 'upload', Media::class, $media->id, null, ['path' => $relativeUrl], $request);

        return response()->json([
            'message' => 'Tải ảnh thành công.',
            'media' => $media,
            'url' => $relativeUrl,
            'full_url' => rtrim($request->getSchemeAndHttpHost(), '/').$relativeUrl,
        ], 201);
    }

    private function attemptsEditorialPrivilege(Request $request): bool
    {
        if ($request->filled('status') && $request->input('status') !== Article::STATUS_DRAFT) {
            return true;
        }
        if ($request->boolean('is_featured') || $request->boolean('is_hot')) {
            return true;
        }
        if ($request->filled('featured_order') && (int) $request->input('featured_order') !== 9999) {
            return true;
        }
        if ($request->filled('hot_order') && (int) $request->input('hot_order') !== 9999) {
            return true;
        }
        if ($request->filled('published_at')) {
            return true;
        }

        return false;
    }

    private function normalizeSlotOrder(bool $enabled, ?int $requestedOrder, int $fallbackOrder = 9999): int
    {
        if (! $enabled) {
            return 9999;
        }

        if ($requestedOrder !== null) {
            return $requestedOrder >= 9999 ? 9999 : max($requestedOrder, 1);
        }

        return $fallbackOrder < 9999 ? max($fallbackOrder, 1) : 9999;
    }

    private function syncArticleTags(Article $article, array $rawTags): void
    {
        $tagIds = [];
        foreach ($rawTags as $item) {
            if (is_numeric($item)) {
                if (Tag::query()->where('id', (int) $item)->exists()) {
                    $tagIds[] = (int) $item;
                }
                continue;
            }

            $name = trim((string) $item);
            if ($name === '') {
                continue;
            }

            $existing = Tag::query()->whereRaw('LOWER(name) = ?', [mb_strtolower($name)])->first();
            if (! $existing) {
                $existing = Tag::query()->create([
                    'name' => mb_substr($name, 0, 100),
                    'slug' => ContentHelper::uniqueSlug('tags', $name),
                ]);
            }
            $tagIds[] = (int) $existing->id;
        }

        $article->tags()->sync(array_values(array_unique($tagIds)));
    }

    private function syncExclusiveHeroSlot(Article $article, int $targetSlot, ?int $previousSlot, int $actorId): void
    {
        if ($targetSlot < 1 || $targetSlot > 7) {
            return;
        }

        $occupant = Article::query()
            ->where('id', '!=', $article->id)
            ->where('status', Article::STATUS_PUBLISHED)
            ->where('is_featured', true)
            ->where('featured_order', $targetSlot)
            ->orderByDesc('published_at')
            ->first();

        if (! $occupant) {
            return;
        }

        if ($previousSlot !== null && $previousSlot !== $targetSlot) {
            $occupant->update([
                'is_featured' => true,
                'featured_order' => $previousSlot,
                'updated_by' => $actorId,
            ]);
        } else {
            $occupant->update([
                'is_featured' => false,
                'featured_order' => 9999,
                'updated_by' => $actorId,
            ]);
        }
    }

    private function heroSlotLabel(int $slot): string
    {
        if ($slot >= 1 && $slot <= 5) {
            return "Hero Trái · Banner chính (Slide {$slot})";
        }
        if ($slot === 6) {
            return 'Hero Phải · Banner 1 (Trên)';
        }
        if ($slot === 7) {
            return 'Hero Phải · Banner 2 (Dưới)';
        }

        return "Vị trí Hero #{$slot}";
    }

    private function indexHeroSlots(array $payload): array
    {
        $map = [];
        foreach ($payload['hero']['left'] ?? [] as $entry) {
            $map[(int) $entry['slot']] = $entry['article'];
        }
        if (isset($payload['hero']['right_1'])) {
            $map[6] = $payload['hero']['right_1']['article'];
        }
        if (isset($payload['hero']['right_2'])) {
            $map[7] = $payload['hero']['right_2']['article'];
        }

        return $map;
    }

    private function buildPlacementPayload(): array
    {
        $activeHero = Article::published()
            ->cardSelect()
            ->where('is_featured', true)
            ->orderBy('featured_order')
            ->orderByDesc('view_count')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(7)
            ->get();

        $explicitRight = $activeHero->filter(fn (Article $a) => in_array((int) $a->featured_order, [6, 7], true))->values();
        $explicitLeft = $activeHero->reject(fn (Article $a) => in_array((int) $a->featured_order, [6, 7], true))->values();

        $leftMap = array_fill(1, 5, null);
        $right1Article = null;
        $right2Article = null;

        if ($explicitRight->isNotEmpty() && $explicitLeft->count() <= 5) {
            $unplacedLeft = [];
            foreach ($explicitLeft as $art) {
                $ord = (int) $art->featured_order;
                if ($ord >= 1 && $ord <= 5 && $leftMap[$ord] === null) {
                    $leftMap[$ord] = $art;
                } else {
                    $unplacedLeft[] = $art;
                }
            }
            foreach ($unplacedLeft as $art) {
                for ($s = 1; $s <= 5; $s++) {
                    if ($leftMap[$s] === null) {
                        $leftMap[$s] = $art;
                        break;
                    }
                }
            }

            foreach ($explicitRight as $art) {
                if ((int) $art->featured_order === 6 && $right1Article === null) {
                    $right1Article = $art;
                } elseif ((int) $art->featured_order === 7 && $right2Article === null) {
                    $right2Article = $art;
                } elseif ($right1Article === null) {
                    $right1Article = $art;
                } elseif ($right2Article === null) {
                    $right2Article = $art;
                }
            }
        } else {
            foreach ($activeHero->slice(0, 5)->values() as $idx => $art) {
                $leftMap[$idx + 1] = $art;
            }
            $right1Article = $activeHero->get(5);
            $right2Article = $activeHero->get(6);
        }

        $activeHeroIds = $activeHero->pluck('id')->map(fn ($id) => (int) $id)->all();
        $heroOverflow = Article::query()
            ->with(['category:id,name,slug', 'author:id,username,display_name'])
            ->where('is_featured', true)
            ->when($activeHeroIds !== [], fn ($q) => $q->whereNotIn('id', $activeHeroIds))
            ->orderBy('featured_order')
            ->orderByDesc('updated_at')
            ->limit(20)
            ->get();

        $hotItems = Article::published()
            ->cardSelect()
            ->where('is_hot', true)
            ->orderBy('hot_order')
            ->orderByDesc('view_count')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get();

        $hotIds = $hotItems->pluck('id')->map(fn ($id) => (int) $id)->all();
        $hotOverflowCount = Article::query()
            ->where('is_hot', true)
            ->when($hotIds !== [], fn ($q) => $q->whereNotIn('id', $hotIds))
            ->count();

        $mostViewedItems = Article::published()
            ->cardSelect()
            ->orderByDesc('view_count')
            ->orderByDesc('published_at')
            ->limit(6)
            ->get();

        $latestItems = Article::published()
            ->cardSelect()
            ->orderByDesc('published_at')
            ->limit(6)
            ->get();

        $homeSectionMeta = [
            'chuyen-la' => ['layout' => 'grid_4', 'layout_label' => 'Lưới 4 cột ngang (4 bài)'],
            'suc-manh-so' => ['layout' => 'asymmetric_1_4', 'layout_label' => 'Bên trái 1 bài lớn + Bên phải 4 bài nhỏ'],
            'du-lich' => ['layout' => 'asymmetric_1_4', 'layout_label' => 'Bên trái 1 bài lớn + Bên phải 4 bài nhỏ'],
            'tin-the-thao' => ['layout' => 'vertical_6', 'layout_label' => 'Cột trái danh sách dọc (6 bài)'],
        ];

        $homeCategories = Category::active()
            ->whereNull('parent_id')
            ->where('show_on_home', true)
            ->orderBy('display_order')
            ->orderBy('id')
            ->get(['id', 'name', 'slug', 'display_order', 'show_on_home']);

        $hasLegacyHomeSlugs = $homeCategories->contains(
            fn (Category $c) => in_array($c->slug, ['chuyen-la', 'suc-manh-so', 'tin-the-thao'], true)
        );

        $sections = $homeCategories->values()->map(function (Category $category, int $secIdx) use ($homeSectionMeta, $hasLegacyHomeSlugs) {
            if ($hasLegacyHomeSlugs && isset($homeSectionMeta[$category->slug])) {
                $meta = $homeSectionMeta[$category->slug];
                $limit = $this->categorySectionLimit($category);
            } else {
                [$meta, $limit] = match (true) {
                    $secIdx === 0 || $secIdx === 3 => [
                        ['layout' => 'grid_4', 'layout_label' => 'Lưới 4 cột ngang (4 bài)'],
                        4,
                    ],
                    $secIdx === 1 || $secIdx === 2 => [
                        ['layout' => 'asymmetric_1_4', 'layout_label' => 'Bên trái 1 bài lớn + Bên phải 4 bài nhỏ'],
                        5,
                    ],
                    $secIdx === 4 => [
                        ['layout' => 'vertical_6', 'layout_label' => 'Cột trái danh sách dọc (6 bài)'],
                        6,
                    ],
                    default => [
                        ['layout' => 'grid_2', 'layout_label' => 'Lưới 2 cột ngang (4 bài)'],
                        4,
                    ],
                };
            }
            $branchIds = $category->activeBranchIds();
            $totalPublished = Article::published()->whereIn('category_id', $branchIds)->count();
            $articles = Article::published()
                ->cardSelect()
                ->whereIn('category_id', $branchIds)
                ->orderBy('category_order')
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit($limit)
                ->get()
                ->values()
                ->map(function (Article $art, int $idx) use ($meta) {
                    $arr = $art->toArray();
                    $arr['position_index'] = $idx + 1;
                    if ($meta['layout'] === 'asymmetric_1_4') {
                        $arr['position_side'] = $idx === 0 ? 'left' : 'right';
                        $arr['position_label'] = $idx === 0 ? 'Bên trái (Bài lớn)' : "Bên phải · Bài #{$idx}";
                    } elseif ($meta['layout'] === 'grid_4' || $meta['layout'] === 'grid_2') {
                        $cols = $meta['layout'] === 'grid_2' ? 2 : 4;
                        $arr['position_side'] = 'grid';
                        $arr['position_label'] = $meta['layout'] === 'grid_2'
                            ? 'Ô #'.($idx + 1)
                            : 'Cột '.($idx + 1)."/{$cols}";
                    } else {
                        $arr['position_side'] = 'left';
                        $arr['position_label'] = 'Cột trái · Bài #'.($idx + 1);
                    }

                    return $arr;
                });

            return [
                'id' => (int) $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'show_on_home' => true,
                'layout' => $meta['layout'],
                'layout_label' => $meta['layout_label'],
                'limit' => $limit,
                'total_published' => $totalPublished,
                'articles' => $articles,
            ];
        })->values();

        $homeCategoryIds = $homeCategories->pluck('id')->map(fn ($id) => (int) $id)->all();

        $rawActiveCategories = Category::active()
            ->with('parent:id,name,slug')
            ->orderBy('display_order')
            ->orderBy('id')
            ->get(['id', 'parent_id', 'name', 'slug', 'display_order', 'show_on_home']);

        $childrenByParent = $rawActiveCategories->whereNotNull('parent_id')->groupBy('parent_id');
        $allActiveCategories = collect();
        foreach ($rawActiveCategories->whereNull('parent_id') as $rootCat) {
            $allActiveCategories->push($rootCat);
            foreach ($childrenByParent->get($rootCat->id, collect()) as $childCat) {
                $allActiveCategories->push($childCat);
            }
        }
        foreach ($rawActiveCategories as $maybeOrphan) {
            if (! $allActiveCategories->contains('id', $maybeOrphan->id)) {
                $allActiveCategories->push($maybeOrphan);
            }
        }

        $categoryPages = $allActiveCategories->map(function (Category $category) {
            $perPage = 6;
            $branchIds = $category->activeBranchIds();
            $articles = Article::published()
                ->cardSelect()
                ->whereIn('category_id', $branchIds)
                ->orderBy('category_order')
                ->orderByDesc('view_count')
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->get()
                ->values()
                ->map(function (Article $art, int $idx) use ($perPage) {
                    $arr = $art->toArray();
                    $pos = $idx + 1;
                    $pageNum = (int) floor($idx / $perPage) + 1;
                    $arr['position_index'] = $pos;
                    $arr['page_number'] = $pageNum;
                    $arr['position_side'] = 'grid';
                    $arr['position_label'] = "Trang {$pageNum} · Vị trí #{$pos}";

                    return $arr;
                });

            $totalPublished = $articles->count();
            $totalPages = max(1, (int) ceil($totalPublished / $perPage));

            return [
                'id' => (int) $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'parent_id' => $category->parent_id ? (int) $category->parent_id : null,
                'parent_name' => $category->parent?->name,
                'show_on_home' => (bool) $category->show_on_home,
                'layout' => 'grid_2',
                'layout_label' => "Lưới 2 cột · {$perPage} bài/trang ({$totalPages} trang)",
                'limit' => $perPage,
                'per_page' => $perPage,
                'total_pages' => $totalPages,
                'total_published' => $totalPublished,
                'articles' => $articles,
            ];
        })->values();

        $otherCategories = $categoryPages
            ->reject(fn (array $item) => in_array((int) $item['id'], $homeCategoryIds, true))
            ->values();

        $subpageFeatured = Article::published()
            ->cardSelect()
            ->where('is_featured', true)
            ->orderBy('featured_order')
            ->orderByDesc('view_count')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->limit(6)
            ->get();

        $latestVideoArticle = Article::published()
            ->cardSelect()
            ->whereNotNull('video_url')
            ->where('video_url', '!=', '')
            ->orderByDesc('published_at')
            ->first();

        $videoArticlesCount = Article::published()
            ->whereNotNull('video_url')
            ->where('video_url', '!=', '')
            ->count();

        $sidebarBanners = Banner::activeAt(now())
            ->where('position', 'sidebar_top')
            ->limit(4)
            ->get(['id', 'title', 'image_url', 'target_url', 'display_order']);

        $activeSubscribersCount = NewsletterSubscriber::query()
            ->where('status', NewsletterSubscriber::STATUS_ACTIVE)
            ->count();

        $candidates = Article::published()
            ->select(['id', 'category_id', 'title', 'slug', 'thumbnail_url', 'status', 'is_featured', 'featured_order', 'category_order', 'is_hot', 'hot_order', 'view_count', 'published_at'])
            ->with('category:id,name,slug')
            ->orderByDesc('view_count')
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->get();

        $leftSlots = [];
        for ($s = 1; $s <= 5; $s++) {
            $leftSlots[] = [
                'slot' => $s,
                'side' => 'left',
                'label' => "Banner chính Trái · Slide {$s}".($s === 1 ? ' (Mặc định)' : ''),
                'article' => $leftMap[$s],
            ];
        }

        return [
            'hero' => [
                'left' => $leftSlots,
                'right_1' => [
                    'slot' => 6,
                    'side' => 'right',
                    'label' => 'Banner Phải 1 (Ô trên)',
                    'article' => $right1Article,
                ],
                'right_2' => [
                    'slot' => 7,
                    'side' => 'right',
                    'label' => 'Banner Phải 2 (Ô dưới)',
                    'article' => $right2Article,
                ],
                'overflow' => $heroOverflow,
            ],
            'hot' => [
                'items' => $hotItems,
                'overflow_count' => $hotOverflowCount,
            ],
            'most_viewed' => [
                'items' => $mostViewedItems,
                'limit' => 6,
            ],
            'latest' => [
                'items' => $latestItems,
                'limit' => 6,
            ],
            'sections' => $sections,
            'other_categories' => $otherCategories,
            'category_pages' => $categoryPages,
            'subpage_sidebar' => [
                'featured' => $subpageFeatured,
                'latest' => $latestItems,
                'video' => $latestVideoArticle,
                'video_count' => $videoArticlesCount,
                'sidebar_banners' => $sidebarBanners,
                'active_subscribers' => $activeSubscribersCount,
            ],
            'candidates' => $candidates,
        ];
    }

    private function categorySectionLimit(Category $category): int
    {
        if ($category->parent_id !== null) {
            return 6;
        }

        $homeRoots = Category::active()
            ->whereNull('parent_id')
            ->where('show_on_home', true)
            ->orderBy('display_order')
            ->orderBy('id')
            ->pluck('slug')
            ->all();

        $hasLegacy = in_array('chuyen-la', $homeRoots, true)
            || in_array('suc-manh-so', $homeRoots, true)
            || in_array('tin-the-thao', $homeRoots, true);

        if ($hasLegacy) {
            return match ($category->slug) {
                'chuyen-la' => 4,
                'suc-manh-so', 'du-lich' => 5,
                'tin-the-thao' => 6,
                default => $category->show_on_home ? 4 : 6,
            };
        }

        $idx = array_search($category->slug, $homeRoots, true);
        if ($idx === 1 || $idx === 2) {
            return 5;
        }
        if ($idx === 4) {
            return 6;
        }

        return $category->show_on_home ? 4 : 6;
    }
}
