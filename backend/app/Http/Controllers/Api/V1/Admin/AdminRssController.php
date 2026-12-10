<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\Category;
use App\Models\RssSource;
use App\Support\RssImporter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use InvalidArgumentException;

class AdminRssController extends Controller
{
    /**
     * Curated starter Vietnamese news RSS feeds for 1-click setup in CMS.
     *
     * @return list<array{name: string, feed_url: string, category_slug: string, provider: string}>
     */
    private function presetCatalog(): array
    {
        return [
            [
                'name' => 'VnExpress — Tin mới nhất',
                'feed_url' => 'https://vnexpress.net/rss/tin-moi-nhat.rss',
                'category_slug' => 'tin-tuc',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'VnExpress — Thời sự',
                'feed_url' => 'https://vnexpress.net/rss/thoi-su.rss',
                'category_slug' => 'tin-tuc',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'VnExpress — Thể thao',
                'feed_url' => 'https://vnexpress.net/rss/the-thao.rss',
                'category_slug' => 'tin-the-thao',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'VnExpress — Số hóa',
                'feed_url' => 'https://vnexpress.net/rss/so-hoa.rss',
                'category_slug' => 'suc-manh-so',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'VnExpress — Du lịch',
                'feed_url' => 'https://vnexpress.net/rss/du-lich.rss',
                'category_slug' => 'du-lich',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'Tuổi Trẻ — Tin mới nhất',
                'feed_url' => 'https://tuoitre.vn/rss/tin-moi-nhat.rss',
                'category_slug' => 'tin-tuc',
                'provider' => 'Tuổi Trẻ',
            ],
            [
                'name' => 'Tuổi Trẻ — Công nghệ',
                'feed_url' => 'https://tuoitre.vn/rss/nhip-song-so.rss',
                'category_slug' => 'suc-manh-so',
                'provider' => 'Tuổi Trẻ',
            ],
            [
                'name' => 'Dân Trí — Sự kiện',
                'feed_url' => 'https://dantri.com.vn/rss/su-kien.rss',
                'category_slug' => 'tin-tuc',
                'provider' => 'Dân Trí',
            ],
        ];
    }

    public function index(): JsonResponse
    {
        $sources = RssSource::query()
            ->with(['category:id,name,slug', 'author:id,username,display_name'])
            ->orderByDesc('id')
            ->get();

        $categories = Category::query()
            ->orderBy('display_order')
            ->orderBy('id')
            ->get(['id', 'name', 'slug', 'is_active']);

        return response()->json([
            'sources' => $sources,
            'categories' => $categories,
            'presets' => $this->presetCatalog(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'feed_url' => ['required', 'url', 'max:500', 'unique:rss_sources,feed_url'],
            'category_id' => ['required', 'integer', 'exists:categories,id'],
            'default_status' => ['nullable', 'in:draft,published'],
            'fetch_full_content' => ['nullable', 'boolean'],
            'max_items_per_run' => ['nullable', 'integer', 'min:1', 'max:20'],
            'is_active' => ['nullable', 'boolean'],
        ], [
            'feed_url.unique' => 'Đường dẫn RSS này đã được thêm trước đó.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        try {
            RssImporter::validateExternalUrl($data['feed_url']);
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        $user = $request->user();
        $source = RssSource::query()->create([
            'name' => trim($data['name']),
            'feed_url' => trim($data['feed_url']),
            'category_id' => (int) $data['category_id'],
            'author_id' => $user->id,
            'default_status' => $data['default_status'] ?? 'published',
            'fetch_full_content' => (bool) ($data['fetch_full_content'] ?? true),
            'max_items_per_run' => (int) ($data['max_items_per_run'] ?? 5),
            'is_active' => (bool) ($data['is_active'] ?? true),
        ]);

        $source->load(['category:id,name,slug', 'author:id,username,display_name']);
        AdminLog::record($user, 'rss', 'create', RssSource::class, $source->id, null, $source->toArray(), $request);

        return response()->json([
            'message' => 'Đã thêm nguồn lấy tin tự động.',
            'source' => $source,
        ], 201);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $source = RssSource::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'feed_url' => ['sometimes', 'required', 'url', 'max:500', Rule::unique('rss_sources', 'feed_url')->ignore($source->id)],
            'category_id' => ['sometimes', 'required', 'integer', 'exists:categories,id'],
            'default_status' => ['sometimes', 'in:draft,published'],
            'fetch_full_content' => ['sometimes', 'boolean'],
            'max_items_per_run' => ['sometimes', 'integer', 'min:1', 'max:20'],
            'is_active' => ['sometimes', 'boolean'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        if (isset($data['feed_url'])) {
            try {
                RssImporter::validateExternalUrl($data['feed_url']);
            } catch (InvalidArgumentException $e) {
                return response()->json(['message' => $e->getMessage()], 422);
            }
        }

        $old = $source->toArray();
        $source->fill($data);
        $source->save();
        $source->load(['category:id,name,slug', 'author:id,username,display_name']);

        AdminLog::record($request->user(), 'rss', 'update', RssSource::class, $source->id, $old, $source->toArray(), $request);

        return response()->json([
            'message' => 'Đã cập nhật nguồn lấy tin.',
            'source' => $source,
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $source = RssSource::query()->findOrFail($id);
        $old = $source->toArray();
        $source->delete();

        AdminLog::record($request->user(), 'rss', 'delete', RssSource::class, $id, $old, null, $request);

        return response()->json(['message' => 'Đã xóa nguồn lấy tin.']);
    }

    public function fetchOne(int $id, Request $request): JsonResponse
    {
        $source = RssSource::query()->findOrFail($id);
        $result = RssImporter::importSource($source, true);
        $source->refresh()->load(['category:id,name,slug', 'author:id,username,display_name']);

        AdminLog::record(
            $request->user(),
            'rss',
            'fetch',
            RssSource::class,
            $source->id,
            null,
            ['imported' => $result['imported'], 'skipped' => $result['skipped'], 'error' => $result['error']],
            $request
        );

        if ($result['error'] !== null && $result['imported'] === 0) {
            return response()->json([
                'message' => "Không thể lấy tin từ {$source->name}: {$result['error']}",
                'source' => $source,
                ...$result,
            ], 422);
        }

        return response()->json([
            'message' => "Đã lấy {$result['imported']} bài mới từ {$source->name} (bỏ qua {$result['skipped']} bài trùng).",
            'source' => $source,
            ...$result,
        ]);
    }

    public function fetchAll(Request $request): JsonResponse
    {
        $result = RssImporter::importAllActive();

        AdminLog::record($request->user(), 'rss', 'fetch_all', null, null, null, $result, $request);

        return response()->json([
            'message' => "Đã đồng bộ {$result['sources']} nguồn: lấy mới {$result['imported']} bài, bỏ qua {$result['skipped']} bài trùng.",
            ...$result,
        ]);
    }
}
