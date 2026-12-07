<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AdminLog;
use App\Models\GroupPermission;
use App\Models\Permission;
use App\Models\Role;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class AdminRoleController extends Controller
{
    public function permissionTree(): JsonResponse
    {
        $parents = GroupPermission::query()
            ->where(fn ($q) => $q->whereNull('parentId')->orWhere('parentId', 0))
            ->with([
                'children' => fn ($q) => $q->orderBy('display_order')->orderBy('id'),
                'children.permissions' => fn ($q) => $q->orderBy('id'),
            ])
            ->orderBy('display_order')
            ->orderBy('id')
            ->get();

        $tree = $parents->map(function (GroupPermission $parent) {
            return [
                'id' => (int) $parent->id,
                'name' => $parent->name,
                'slug' => $parent->slug,
                'description' => $parent->description,
                'modules' => $parent->children->map(function (GroupPermission $module) {
                    $byAction = [];
                    foreach ($module->permissions as $permission) {
                        $action = Str::afterLast($permission->slug, '.');
                        $byAction[$action] = [
                            'id' => (int) $permission->id,
                            'name' => $permission->name,
                            'slug' => $permission->slug,
                            'action' => $action,
                        ];
                    }

                    return [
                        'id' => (int) $module->id,
                        'name' => $module->name,
                        'slug' => $module->slug,
                        'description' => $module->description,
                        'actions' => $byAction,
                        'permissions' => $module->permissions->map(fn (Permission $p) => [
                            'id' => (int) $p->id,
                            'name' => $p->name,
                            'slug' => $p->slug,
                            'action' => Str::afterLast($p->slug, '.'),
                        ])->values()->all(),
                    ];
                })->values()->all(),
            ];
        })->values()->all();

        return response()->json([
            'actions' => Permission::ACTIONS,
            'tree' => $tree,
        ]);
    }

    public function index(): JsonResponse
    {
        $roles = Role::query()
            ->where('name', '!=', Role::ADMIN)
            ->withCount(['permissions', 'admins'])
            ->with('permissions:id,slug')
            ->orderBy('id')
            ->get()
            ->map(fn (Role $role) => $this->serializeRole($role));

        return response()->json([
            'roles' => $roles,
        ]);
    }

    public function show(int $id): JsonResponse
    {
        $role = Role::query()
            ->withCount(['permissions', 'admins'])
            ->with('permissions:id,slug')
            ->findOrFail($id);

        return response()->json([
            'role' => $this->serializeRole($role),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'title' => ['required', 'string', 'min:2', 'max:100'],
            'name' => ['nullable', 'string', 'min:2', 'max:60', 'alpha_dash', 'unique:roles,name'],
            'description' => ['nullable', 'string', 'max:255'],
            'permission_ids' => ['nullable', 'array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ], [
            'title.required' => 'Vui lòng nhập tên vai trò.',
            'name.unique' => 'Mã vai trò đã tồn tại.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $code = trim((string) ($data['name'] ?? ''));
        if ($code === '') {
            $code = Str::slug($data['title'], '_');
            if ($code === '') {
                $code = 'role_'.time();
            }
            $base = Str::limit($code, 45, '');
            $suffix = 1;
            while (Role::query()->where('name', $code)->exists()) {
                $code = $base.'_'.$suffix;
                $suffix++;
            }
        }

        $slug = Str::slug($code, '-');
        if (Role::query()->where('slug', $slug)->exists()) {
            $slug .= '-'.time();
        }

        $permissionIds = array_values(array_unique(array_map('intval', $data['permission_ids'] ?? [])));

        $role = DB::transaction(function () use ($data, $code, $slug, $permissionIds) {
            $role = Role::query()->create([
                'title' => trim($data['title']),
                'name' => $code,
                'slug' => $slug,
                'description' => $data['description'] ?? null,
            ]);

            if ($permissionIds !== []) {
                $role->permissions()->sync($permissionIds);
            }

            return $role->loadCount(['permissions', 'admins'])->load('permissions:id,slug');
        });

        AdminLog::record($request->user(), 'roles', 'create', Role::class, $role->id, null, [
            'title' => $role->title,
            'name' => $role->name,
            'description' => $role->description,
            'permission_slugs' => $role->permissions->pluck('slug')->values()->all(),
        ], $request);

        return response()->json([
            'message' => 'Tạo vai trò thành công.',
            'role' => $this->serializeRole($role),
        ], 201);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $role = Role::query()->with('permissions:id,slug')->findOrFail($id);

        if ($role->name === Role::ADMIN) {
            return response()->json([
                'message' => 'Vai trò Quản trị viên mặc định luôn có toàn quyền và không thể chỉnh sửa.',
            ], 422);
        }

        $validator = Validator::make($request->all(), [
            'title' => ['sometimes', 'required', 'string', 'min:2', 'max:100'],
            'name' => ['sometimes', 'required', 'string', 'min:2', 'max:60', 'alpha_dash', Rule::unique('roles', 'name')->ignore($role->id)],
            'description' => ['nullable', 'string', 'max:255'],
            'permission_ids' => ['sometimes', 'array'],
            'permission_ids.*' => ['integer', 'exists:permissions,id'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        if (array_key_exists('name', $data) && $role->name === Role::ADMIN && $data['name'] !== Role::ADMIN) {
            return response()->json([
                'message' => 'Không thể đổi mã định danh của vai trò Quản trị viên hệ thống.',
            ], 422);
        }

        $newPermissionIds = array_key_exists('permission_ids', $data)
            ? array_values(array_unique(array_map('intval', $data['permission_ids'] ?? [])))
            : null;

        if ($newPermissionIds !== null && $this->wouldLeaveSystemWithoutGovernance($role, $newPermissionIds)) {
            return response()->json([
                'message' => 'Hệ thống bắt buộc phải còn ít nhất một tài khoản quản trị đang hoạt động nắm quyền quản lý Vai trò & Quản trị viên.',
            ], 422);
        }

        $oldSnapshot = [
            'title' => $role->title,
            'name' => $role->name,
            'description' => $role->description,
            'permission_slugs' => $role->permissions->pluck('slug')->values()->all(),
        ];

        $updated = DB::transaction(function () use ($role, $data, $newPermissionIds) {
            $fields = [];
            if (array_key_exists('title', $data)) {
                $fields['title'] = trim($data['title']);
            }
            if (array_key_exists('name', $data)) {
                $fields['name'] = trim($data['name']);
                $fields['slug'] = Str::slug($fields['name'], '-');
            }
            if (array_key_exists('description', $data)) {
                $fields['description'] = $data['description'];
            }
            if ($fields !== []) {
                $role->update($fields);
            }

            if ($newPermissionIds !== null) {
                $role->permissions()->sync($newPermissionIds);
            }

            return $role->fresh(['permissions:id,slug'])->loadCount(['permissions', 'admins']);
        });

        AdminLog::record($request->user(), 'roles', 'update', Role::class, $updated->id, $oldSnapshot, [
            'title' => $updated->title,
            'name' => $updated->name,
            'description' => $updated->description,
            'permission_slugs' => $updated->permissions->pluck('slug')->values()->all(),
        ], $request);

        return response()->json([
            'message' => 'Cập nhật vai trò và phân quyền thành công.',
            'role' => $this->serializeRole($updated),
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $role = Role::query()->with('permissions:id,slug')->withCount('admins')->findOrFail($id);

        if (in_array($role->name, [Role::ADMIN, Role::EDITOR, Role::AUTHOR], true)) {
            return response()->json([
                'message' => 'Không thể xóa vai trò mặc định của hệ thống.',
            ], 422);
        }

        if ($role->admins_count > 0) {
            return response()->json([
                'message' => 'Vai trò này đang được gán cho tài khoản quản trị viên. Hãy gỡ khỏi nhân sự trước khi xóa.',
            ], 422);
        }

        $oldSnapshot = [
            'title' => $role->title,
            'name' => $role->name,
            'permission_slugs' => $role->permissions->pluck('slug')->values()->all(),
        ];

        DB::transaction(function () use ($role) {
            $role->permissions()->detach();
            $role->delete();
        });

        AdminLog::record($request->user(), 'roles', 'delete', Role::class, $id, $oldSnapshot, null, $request);

        return response()->json([
            'message' => 'Đã xóa vai trò.',
        ]);
    }

    private function wouldLeaveSystemWithoutGovernance(Role $editedRole, array $newPermissionIds): bool
    {
        $requiredSlugs = ['roles.manage', 'roles.update', 'admins.manage'];
        $requiredIds = Permission::query()->whereIn('slug', $requiredSlugs)->pluck('id', 'slug');

        if ($requiredIds->count() < count($requiredSlugs)) {
            return false;
        }

        $activeAdmins = Admin::query()
            ->where('status', 'active')
            ->with('roles.permissions:id,slug')
            ->get();

        foreach ($activeAdmins as $admin) {
            $effectivePermIds = collect();
            foreach ($admin->roles as $role) {
                if ((int) $role->id === (int) $editedRole->id) {
                    $effectivePermIds = $effectivePermIds->merge($newPermissionIds);
                } else {
                    $effectivePermIds = $effectivePermIds->merge($role->permissions->pluck('id'));
                }
            }
            $owned = $effectivePermIds->unique()->all();

            $hasAllGovernance = true;
            foreach ($requiredIds as $permId) {
                if (! in_array((int) $permId, $owned, true)) {
                    $hasAllGovernance = false;
                    break;
                }
            }

            if ($hasAllGovernance) {
                return false;
            }
        }

        return true;
    }

    private function serializeRole(Role $role): array
    {
        return [
            'id' => (int) $role->id,
            'code' => $role->name,
            'name' => $role->name,
            'title' => $role->title,
            'slug' => $role->slug,
            'description' => $role->description,
            'permissions_count' => (int) ($role->permissions_count ?? $role->permissions->count()),
            'admins_count' => (int) ($role->admins_count ?? 0),
            'permission_ids' => $role->permissions->pluck('id')->map(fn ($id) => (int) $id)->values()->all(),
            'permission_slugs' => $role->permissions->pluck('slug')->values()->all(),
            'created_at' => $role->created_at?->toIso8601String(),
            'updated_at' => $role->updated_at?->toIso8601String(),
        ];
    }
}
