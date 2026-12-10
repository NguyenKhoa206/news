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
                'name' => 'VnExpress — Thời sự',
                'feed_url' => 'https://vnexpress.net/rss/thoi-su.rss',
                'category_slug' => 'thoi-su',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'VnExpress — Thế giới',
                'feed_url' => 'https://vnexpress.net/rss/the-gioi.rss',
                'category_slug' => 'the-gioi',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'VnExpress — Kinh doanh',
                'feed_url' => 'https://vnexpress.net/rss/kinh-doanh.rss',
                'category_slug' => 'kinh-doanh',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'VnExpress — Số hóa (Công nghệ)',
                'feed_url' => 'https://vnexpress.net/rss/so-hoa.rss',
                'category_slug' => 'cong-nghe',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'VnExpress — Thể thao',
                'feed_url' => 'https://vnexpress.net/rss/the-thao.rss',
                'category_slug' => 'the-thao',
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
                'category_slug' => 'thoi-su',
                'provider' => 'Tuổi Trẻ',
            ],
            [
                'name' => 'Tuổi Trẻ — Công nghệ',
                'feed_url' => 'https://tuoitre.vn/rss/nhip-song-so.rss',
                'category_slug' => 'cong-nghe',
                'provider' => 'Tuổi Trẻ',
            ],
            [
                'name' => 'VnExpress — Pháp luật',
                'feed_url' => 'https://vnexpress.net/rss/phap-luat.rss',
                'category_slug' => 'phap-luat',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'Thanh Niên — Dân sinh',
                'feed_url' => 'https://thanhnien.vn/rss/thoi-su/dan-sinh.rss',
                'category_slug' => 'dan-sinh',
                'provider' => 'Thanh Niên',
            ],
            [
                'name' => 'Thanh Niên — Quân sự',
                'feed_url' => 'https://thanhnien.vn/rss/the-gioi/quan-su.rss',
                'category_slug' => 'quan-su',
                'provider' => 'Thanh Niên',
            ],
            [
                'name' => 'Thanh Niên — Kinh tế thế giới',
                'feed_url' => 'https://thanhnien.vn/rss/the-gioi/kinh-te-the-gioi.rss',
                'category_slug' => 'kinh-te-the-gioi',
                'provider' => 'Thanh Niên',
            ],
            [
                'name' => 'VnExpress — Bất động sản',
                'feed_url' => 'https://vnexpress.net/rss/bat-dong-san.rss',
                'category_slug' => 'bat-dong-san',
                'provider' => 'VnExpress',
            ],
            [
                'name' => 'Thanh Niên — Chứng khoán',
                'feed_url' => 'https://thanhnien.vn/rss/kinh-te/chung-khoan.rss',
                'category_slug' => 'chung-khoan',
                'provider' => 'Thanh Niên',
            ],
            [
                'name' => 'Dân trí — Khoa học',
                'feed_url' => 'https://dantri.com.vn/rss/khoa-hoc.rss',
                'category_slug' => 'khoa-hoc',
                'provider' => 'Dân trí',
            ],
            [
                'name' => 'Thanh Niên — Sản phẩm số',
                'feed_url' => 'https://thanhnien.vn/rss/cong-nghe/san-pham.rss',
                'category_slug' => 'san-pham-so',
                'provider' => 'Thanh Niên',
            ],
            [
                'name' => 'Thanh Niên — Bóng đá Việt Nam',
                'feed_url' => 'https://thanhnien.vn/rss/the-thao/bong-da-viet-nam.rss',
                'category_slug' => 'bong-da-viet-nam',
                'provider' => 'Thanh Niên',
            ],
            [
                'name' => 'Thanh Niên — Bóng đá Quốc tế',
                'feed_url' => 'https://thanhnien.vn/rss/the-thao/bong-da-quoc-te.rss',
                'category_slug' => 'bong-da-quoc-te',
                'provider' => 'Thanh Niên',
            ],
            [
                'name' => 'Thanh Niên — Khám phá du lịch',
                'feed_url' => 'https://thanhnien.vn/rss/du-lich/kham-pha.rss',
                'category_slug' => 'kham-pha',
                'provider' => 'Thanh Niên',
            ],
            [
                'name' => 'Thanh Niên — Chơi gì, ăn đâu',
                'feed_url' => 'https://thanhnien.vn/rss/du-lich/choi-gi-an-dau-di-the-nao.rss',
                'category_slug' => 'am-thuc-diem-den',
                'provider' => 'Thanh Niên',
            ],
        ];
    }

    public function index(): JsonResponse
    {
        $sources = RssSource::query()
            ->with(['category:id,parent_id,name,slug', 'category.parent:id,name,slug', 'author:id,username,display_name'])
            ->orderByDesc('id')
            ->get();

        $rawCategories = Category::query()
            ->with('parent:id,name,slug')
            ->orderBy('display_order')
            ->orderBy('id')
            ->get(['id', 'parent_id', 'name', 'slug', 'is_active']);

        $childrenByParent = $rawCategories->whereNotNull('parent_id')->groupBy('parent_id');
        $categories = collect();
        foreach ($rawCategories->whereNull('parent_id') as $root) {
            $categories->push($root);
            foreach ($childrenByParent->get($root->id, collect()) as $child) {
                $categories->push($child);
            }
        }
        foreach ($rawCategories as $item) {
            if (! $categories->contains('id', $item->id)) {
                $categories->push($item);
            }
        }

        return response()->json([
            'sources' => $sources,
            'categories' => $categories->values(),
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

        $source->load(['category:id,parent_id,name,slug', 'category.parent:id,name,slug', 'author:id,username,display_name']);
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
        $source->load(['category:id,parent_id,name,slug', 'category.parent:id,name,slug', 'author:id,username,display_name']);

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
        $source->refresh()->load(['category:id,parent_id,name,slug', 'category.parent:id,name,slug', 'author:id,username,display_name']);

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
