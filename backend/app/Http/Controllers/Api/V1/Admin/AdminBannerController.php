<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\AdPosition;
use App\Models\Banner;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Support\Facades\Validator;

class AdminBannerController extends Controller
{
    public function index(): JsonResponse
    {
        $banners = Banner::query()
            ->with('adPosition:id,code,name,width,height,max_items')
            ->orderBy('position')
            ->orderBy('display_order')
            ->orderBy('id')
            ->get();

        return response()->json(['banners' => $banners]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'title' => ['required', 'string', 'min:2', 'max:150'],
            'image_url' => ['required', 'string', 'max:500'],
            'target_url' => ['nullable', 'string', 'max:500'],
            'position' => ['required', Rule::in(Banner::POSITIONS)],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'start_at' => ['nullable', 'date'],
            'end_at' => ['nullable', 'date', 'after_or_equal:start_at'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $tz = config('app.timezone');
        $positionId = AdPosition::query()->where('code', $data['position'])->value('id');

        $banner = DB::transaction(function () use ($data, $tz, $positionId) {
            $banner = Banner::query()->create([
                'title' => trim($data['title']),
                'image_url' => trim($data['image_url']),
                'target_url' => $data['target_url'] ?? '#',
                'position' => $data['position'],
                'position_id' => $positionId ? (int) $positionId : null,
                'display_order' => (int) ($data['display_order'] ?? 0),
                'is_active' => (bool) ($data['is_active'] ?? true),
                'start_at' => ! empty($data['start_at']) ? Carbon::parse($data['start_at'])->timezone($tz) : null,
                'end_at' => ! empty($data['end_at']) ? Carbon::parse($data['end_at'])->timezone($tz) : null,
            ]);

            return $banner;
        });

        AdminLog::record($request->user(), 'banners', 'create', Banner::class, $banner->id, null, $banner->toArray(), $request);

        return response()->json([
            'message' => 'Tạo banner thành công.',
            'banner' => $banner->load('adPosition:id,code,name,width,height'),
        ], 201);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $banner = Banner::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'title' => ['sometimes', 'required', 'string', 'min:2', 'max:150'],
            'image_url' => ['sometimes', 'required', 'string', 'max:500'],
            'target_url' => ['nullable', 'string', 'max:500'],
            'position' => ['sometimes', 'required', Rule::in(Banner::POSITIONS)],
            'display_order' => ['nullable', 'integer', 'min:0'],
            'is_active' => ['nullable', 'boolean'],
            'start_at' => ['nullable', 'date'],
            'end_at' => ['nullable', 'date'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $old = $banner->toArray();
        $tz = config('app.timezone');
        if (array_key_exists('start_at', $data)) {
            $data['start_at'] = ! empty($data['start_at']) ? Carbon::parse($data['start_at'])->timezone($tz) : null;
        }
        if (array_key_exists('end_at', $data)) {
            $data['end_at'] = ! empty($data['end_at']) ? Carbon::parse($data['end_at'])->timezone($tz) : null;
        }
        $startAt = array_key_exists('start_at', $data) ? $data['start_at'] : $banner->start_at;
        $endAt = array_key_exists('end_at', $data) ? $data['end_at'] : $banner->end_at;
        if ($startAt && $endAt && strtotime((string) $endAt) < strtotime((string) $startAt)) {
            return response()->json([
                'message' => 'Thời gian kết thúc banner phải lớn hơn hoặc bằng thời gian bắt đầu.',
            ], 422);
        }
        if (array_key_exists('position', $data)) {
            $data['position_id'] = AdPosition::query()->where('code', $data['position'])->value('id');
        }
        $banner->update($data);

        AdminLog::record($request->user(), 'banners', 'update', Banner::class, $banner->id, $old, $banner->fresh()->toArray(), $request);

        return response()->json([
            'message' => 'Cập nhật banner thành công.',
            'banner' => $banner->fresh('adPosition:id,code,name,width,height'),
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $banner = Banner::query()->findOrFail($id);
        $old = $banner->toArray();
        $banner->delete();
        AdminLog::record($request->user(), 'banners', 'delete', Banner::class, $id, $old, null, $request);

        return response()->json(['message' => 'Đã xóa banner.']);
    }
}
