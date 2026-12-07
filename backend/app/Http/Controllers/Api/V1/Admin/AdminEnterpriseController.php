<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AdminLog;
use App\Models\AdPosition;
use App\Models\Department;
use App\Models\Media;
use App\Models\SidebarItem;
use App\Models\SiteSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminEnterpriseController extends Controller
{
    public function sidebar(Request $request): JsonResponse
    {
        /** @var Admin $admin */
        $admin = $request->user();
        $owned = $admin->permissionSlugs();

        $items = SidebarItem::query()
            ->where('is_active', true)
            ->with('permissions:id,slug')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->filter(function (SidebarItem $item) use ($owned) {
                $required = $item->permissions->pluck('slug')->all();
                if ($required === []) {
                    return true;
                }
                foreach ($required as $slug) {
                    if (in_array($slug, $owned, true)) {
                        return true;
                    }
                }
                return false;
            })
            ->map(fn (SidebarItem $item) => [
                'id' => (int) $item->id,
                'parent_id' => $item->parent_id,
                'name' => $item->name,
                'icon' => $item->icon,
                'route' => $item->route,
                'sort_order' => (int) $item->sort_order,
                'permissions' => $item->permissions->pluck('slug')->values()->all(),
            ])
            ->values();

        return response()->json(['sidebar' => $items]);
    }

    public function adPositions(): JsonResponse
    {
        return response()->json([
            'positions' => AdPosition::query()->withCount('banners')->orderBy('id')->get(),
        ]);
    }

    public function departments(): JsonResponse
    {
        return response()->json([
            'departments' => Department::query()->withCount('admins')->orderBy('id')->get(),
        ]);
    }

    public function storeDepartment(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => ['required', 'string', 'min:2', 'max:150'],
            'code' => ['nullable', 'string', 'max:50', 'alpha_dash', 'unique:departments,code'],
            'description' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        if ($validator->fails()) {
            return response()->json(['message' => $validator->errors()->first(), 'errors' => $validator->errors()], 422);
        }

        $data = $validator->validated();
        $code = trim((string) ($data['code'] ?? ''));
        if ($code === '') {
            $code = Str::slug($data['name']) ?: 'dept-'.time();
            $base = $code;
            $i = 1;
            while (Department::query()->where('code', $code)->exists()) {
                $code = $base.'-'.$i++;
            }
        }

        $dept = Department::query()->create([
            'name' => trim($data['name']),
            'code' => $code,
            'description' => $data['description'] ?? null,
            'status' => $data['status'] ?? 'active',
        ]);

        AdminLog::record($request->user(), 'departments', 'create', Department::class, $dept->id, null, $dept->toArray(), $request);

        return response()->json(['message' => 'Tạo phòng ban thành công.', 'department' => $dept], 201);
    }

    public function updateDepartment(int $id, Request $request): JsonResponse
    {
        $dept = Department::query()->findOrFail($id);
        $validator = Validator::make($request->all(), [
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:150'],
            'code' => ['sometimes', 'required', 'string', 'max:50', 'alpha_dash', Rule::unique('departments', 'code')->ignore($dept->id)],
            'description' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:active,inactive'],
        ]);

        if ($validator->fails()) {
            return response()->json(['message' => $validator->errors()->first(), 'errors' => $validator->errors()], 422);
        }

        $old = $dept->toArray();
        $dept->update($validator->validated());

        AdminLog::record($request->user(), 'departments', 'update', Department::class, $dept->id, $old, $dept->fresh()->toArray(), $request);

        return response()->json(['message' => 'Cập nhật phòng ban thành công.', 'department' => $dept->fresh()]);
    }

    public function destroyDepartment(int $id, Request $request): JsonResponse
    {
        $dept = Department::query()->findOrFail($id);
        if ($dept->admins()->exists()) {
            return response()->json(['message' => 'Phòng ban đang có nhân sự nên không thể xóa.'], 422);
        }

        $old = $dept->toArray();
        $dept->delete();
        AdminLog::record($request->user(), 'departments', 'delete', Department::class, $id, $old, null, $request);

        return response()->json(['message' => 'Đã xóa phòng ban.']);
    }

    public function logs(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 20), 1), 100);
        $query = AdminLog::query()->with([
            'admin:id,username,display_name',
            'member:id,username,full_name,mem_code',
        ]);

        if ($request->filled('module')) {
            $query->where('module', $request->string('module'));
        } else {
            // Keep audit log focused on real changes (exclude login/logout session events)
            $query->where('module', '!=', 'auth');
        }
        if ($request->filled('action')) {
            $query->where('action', $request->string('action'));
        }
        if ($request->filled('actor_type')) {
            $query->where('actor_type', $request->string('actor_type'));
        }
        if ($request->filled('actor_role')) {
            $query->where('actor_role', $request->string('actor_role'));
        }
        if ($request->filled('admin_id')) {
            $query->where('admin_id', $request->integer('admin_id'));
        }
        if ($dateFrom = trim((string) $request->query('date_from', ''))) {
            $query->where('created_at', '>=', $dateFrom.' 00:00:00');
        }
        if ($dateTo = trim((string) $request->query('date_to', ''))) {
            $query->where('created_at', '<=', $dateTo.' 23:59:59');
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $query->where(function ($q) use ($escaped) {
                $q->where('summary', 'LIKE', "%{$escaped}%")
                    ->orWhere('actor_name', 'LIKE', "%{$escaped}%")
                    ->orWhere('actor_role', 'LIKE', "%{$escaped}%")
                    ->orWhere('module', 'LIKE', "%{$escaped}%")
                    ->orWhere('action', 'LIKE', "%{$escaped}%")
                    ->orWhere('old_values', 'LIKE', "%{$escaped}%")
                    ->orWhere('new_values', 'LIKE', "%{$escaped}%")
                    ->orWhereHas('admin', function ($aq) use ($escaped) {
                        $aq->where('username', 'LIKE', "%{$escaped}%")
                            ->orWhere('display_name', 'LIKE', "%{$escaped}%");
                    })
                    ->orWhereHas('member', function ($mq) use ($escaped) {
                        $mq->where('username', 'LIKE', "%{$escaped}%")
                            ->orWhere('full_name', 'LIKE', "%{$escaped}%");
                    });
            });
        }

        $roles = AdminLog::query()
            ->where('module', '!=', 'auth')
            ->whereNotNull('actor_role')
            ->distinct()
            ->orderBy('actor_role')
            ->pluck('actor_role')
            ->values();

        return response()->json([
            'logs' => $query->orderByDesc('id')->paginate($perPage),
            'admins' => Admin::query()->orderBy('id')->get(['id', 'username', 'display_name']),
            'roles' => $roles,
        ]);
    }

    public function mediaIndex(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 20), 1), 100);
        $query = Media::query()->with('uploader:id,username,display_name');

        if ($search = trim((string) $request->query('search', ''))) {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $query->where(function ($q) use ($escaped) {
                $q->where('original_name', 'LIKE', "%{$escaped}%")
                    ->orWhere('path', 'LIKE', "%{$escaped}%");
            });
        }

        return response()->json([
            'media' => $query->orderByDesc('id')->paginate($perPage),
        ]);
    }

    public function mediaDestroy(int $id, Request $request): JsonResponse
    {
        $media = Media::query()->findOrFail($id);
        $old = $media->toArray();

        $storagePath = preg_replace('#^/storage/#', '', (string) $media->path);
        if ($storagePath && Storage::disk($media->disk ?: 'public')->exists($storagePath)) {
            Storage::disk($media->disk ?: 'public')->delete($storagePath);
        }

        $media->delete();
        AdminLog::record($request->user(), 'media', 'delete', Media::class, $id, $old, null, $request);

        return response()->json(['message' => 'Đã xóa tệp Media.']);
    }

    public function settingsIndex(): JsonResponse
    {
        $settings = SiteSetting::query()
            ->orderBy('group_name')
            ->orderBy('id')
            ->get();

        return response()->json([
            'settings' => $settings,
        ]);
    }

    public function settingsUpdate(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'items' => ['required', 'array', 'min:1'],
            'items.*.setting_key' => ['required', 'string', 'max:100'],
            'items.*.value' => ['nullable', 'string'],
        ]);

        if ($validator->fails()) {
            return response()->json(['message' => $validator->errors()->first(), 'errors' => $validator->errors()], 422);
        }

        $items = $validator->validated()['items'];
        DB::transaction(function () use ($items) {
            foreach ($items as $item) {
                SiteSetting::query()->updateOrCreate(
                    ['setting_key' => trim($item['setting_key'])],
                    [
                        'group_name' => 'general',
                        'data_type' => 'string',
                        'setting_value' => $item['value'] ?? null,
                        'is_public' => true,
                    ]
                );
            }
        });

        AdminLog::record($request->user(), 'settings', 'update', SiteSetting::class, null, null, ['items' => $items], $request);

        return response()->json(['message' => 'Cập nhật cấu hình website thành công.']);
    }
}
