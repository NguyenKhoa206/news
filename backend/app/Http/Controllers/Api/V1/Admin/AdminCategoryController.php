<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\Category;
use App\Support\ContentHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class AdminCategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $raw = Category::query()
            ->with('parent:id,name,slug')
            ->withCount('articles')
            ->orderBy('display_order')
            ->orderBy('id')
            ->get();

        $childrenByParent = $raw->whereNotNull('parent_id')->groupBy('parent_id');
        $ordered = collect();
        foreach ($raw->whereNull('parent_id') as $root) {
            $ordered->push($root);
            foreach ($childrenByParent->get($root->id, collect()) as $child) {
                $ordered->push($child);
            }
        }
        foreach ($raw as $item) {
            if (! $ordered->contains('id', $item->id)) {
                $ordered->push($item);
            }
        }

        return response()->json(['categories' => $ordered->values()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'parent_id' => ['nullable', 'integer', 'exists:categories,id'],
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140'],
            'description' => ['nullable', 'string', 'max:500'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:500'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'show_on_menu' => ['nullable', 'boolean'],
            'show_on_home' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $slugSource = ! empty($data['slug']) ? $data['slug'] : $data['name'];

        $category = DB::transaction(function () use ($data, $slugSource) {
            $category = Category::query()->create([
                'parent_id' => $data['parent_id'] ?? null,
                'name' => trim($data['name']),
                'slug' => ContentHelper::uniqueSlug('categories', $slugSource),
                'description' => $data['description'] ?? null,
                'seo_title' => $data['seo_title'] ?? trim($data['name']),
                'seo_description' => $data['seo_description'] ?? ($data['description'] ?? null),
                'display_order' => (int) ($data['display_order'] ?? 0),
                'show_on_menu' => (bool) ($data['show_on_menu'] ?? true),
                'show_on_home' => (bool) ($data['show_on_home'] ?? true),
                'is_active' => (bool) ($data['is_active'] ?? true),
            ]);

            return $category;
        });

        AdminLog::record($request->user(), 'categories', 'create', Category::class, $category->id, null, $category->toArray(), $request);

        return response()->json([
            'message' => 'Tạo chuyên mục thành công.',
            'category' => $category->load('parent:id,name,slug'),
        ], 201);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $category = Category::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'parent_id' => ['nullable', 'integer', 'exists:categories,id'],
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140'],
            'description' => ['nullable', 'string', 'max:500'],
            'seo_title' => ['nullable', 'string', 'max:255'],
            'seo_description' => ['nullable', 'string', 'max:500'],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'show_on_menu' => ['nullable', 'boolean'],
            'show_on_home' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $old = $category->toArray();
        if (array_key_exists('parent_id', $data)) {
            $parentId = $data['parent_id'] !== null ? (int) $data['parent_id'] : null;
            if ($category->wouldCycleWith($parentId)) {
                return response()->json([
                    'message' => 'Không thể chọn chính chuyên mục này hoặc chuyên mục con làm chuyên mục cha.',
                ], 422);
            }
            $category->parent_id = $parentId;
        }

        DB::transaction(function () use ($category, $data) {
            if (array_key_exists('name', $data)) {
                $category->name = trim($data['name']);
            }
            if (! empty($data['slug'])) {
                $category->slug = ContentHelper::uniqueSlug('categories', $data['slug'], $category->id);
            }
            foreach (['description', 'seo_title', 'seo_description', 'display_order', 'show_on_menu', 'show_on_home', 'is_active'] as $field) {
                if (array_key_exists($field, $data)) {
                    $category->{$field} = $data[$field];
                }
            }
            $category->save();
        });

        AdminLog::record($request->user(), 'categories', 'update', Category::class, $category->id, $old, $category->fresh()->toArray(), $request);

        return response()->json([
            'message' => 'Cập nhật chuyên mục thành công.',
            'category' => $category->fresh('parent:id,name,slug')->loadCount('articles'),
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $category = Category::query()->findOrFail($id);

        if ($category->articles()->exists()) {
            return response()->json([
                'message' => 'Không thể xóa chuyên mục đang có bài viết. Hãy chuyển bài viết sang chuyên mục khác hoặc tắt trạng thái hiển thị.',
            ], 422);
        }

        if ($category->children()->exists()) {
            return response()->json([
                'message' => 'Không thể xóa chuyên mục đang chứa chuyên mục con. Hãy xóa hoặc chuyển chuyên mục con trước.',
            ], 422);
        }

        $old = $category->toArray();
        $category->delete();
        AdminLog::record($request->user(), 'categories', 'delete', Category::class, $id, $old, null, $request);

        return response()->json([
            'message' => 'Đã xóa chuyên mục.',
        ]);
    }
}
