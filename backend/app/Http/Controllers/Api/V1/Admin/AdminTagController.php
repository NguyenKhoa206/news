<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\Tag;
use App\Support\ContentHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class AdminTagController extends Controller
{
    public function index(): JsonResponse
    {
        $tags = Tag::query()
            ->withCount('articles')
            ->orderByDesc('articles_count')
            ->orderBy('name')
            ->get();

        return response()->json(['tags' => $tags]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'min:1', 'max:100'],
            'slug' => ['nullable', 'string', 'max:120'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $slugSource = ! empty($data['slug']) ? $data['slug'] : $data['name'];

        $tag = DB::transaction(function () use ($data, $slugSource) {
            $tag = Tag::query()->create([
                'name' => trim($data['name']),
                'slug' => ContentHelper::uniqueSlug('tags', $slugSource),
            ]);

            return $tag;
        });

        AdminLog::record($request->user(), 'tags', 'create', Tag::class, $tag->id, null, $tag->toArray(), $request);

        return response()->json([
            'message' => 'Tạo thẻ thành công.',
            'tag' => $tag->loadCount('articles'),
        ], 201);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $tag = Tag::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'name' => ['sometimes', 'required', 'string', 'min:1', 'max:100'],
            'slug' => ['nullable', 'string', 'max:120'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $old = $tag->toArray();
        DB::transaction(function () use ($tag, $data) {
            if (array_key_exists('name', $data)) {
                $tag->name = trim($data['name']);
            }
            if (! empty($data['slug'])) {
                $tag->slug = ContentHelper::uniqueSlug('tags', $data['slug'], $tag->id);
            }
            $tag->save();
        });

        AdminLog::record($request->user(), 'tags', 'update', Tag::class, $tag->id, $old, $tag->fresh()->toArray(), $request);

        return response()->json([
            'message' => 'Cập nhật thẻ thành công.',
            'tag' => $tag->fresh()->loadCount('articles'),
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $tag = Tag::query()->findOrFail($id);
        $old = $tag->toArray();
        $tag->delete();
        AdminLog::record($request->user(), 'tags', 'delete', Tag::class, $id, $old, null, $request);

        return response()->json(['message' => 'Đã xóa thẻ.']);
    }
}
