<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AdminLog;
use App\Models\Permission;
use App\Support\ContentHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class AdminUserController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Admin::query()
            ->where('is_default', false)
            ->with(['roles:id,title,name,slug', 'department:id,name,code']);

        if ($request->filled('role_id')) {
            $roleId = $request->integer('role_id');
            $query->whereHas('roles', fn ($q) => $q->where('roles.id', $roleId));
        }
        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $query->where(function ($q) use ($escaped) {
                $q->where('display_name', 'LIKE', "%{$escaped}%")
                    ->orWhere('username', 'LIKE', "%{$escaped}%")
                    ->orWhere('email', 'LIKE', "%{$escaped}%")
                    ->orWhere('phone', 'LIKE', "%{$escaped}%");
            });
        }

        $admins = $query->orderBy('id')->get()->map(fn (Admin $admin) => $this->serializeAdmin($admin));

        return response()->json([
            'admins' => $admins,
            'users' => $admins,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'role_ids' => ['required_without:role_id', 'array', 'size:1'],
            'role_ids.*' => ['integer', 'exists:roles,id'],
            'role_id' => ['required_without:role_ids', 'integer', 'exists:roles,id'],
            'username' => ['required', 'string', 'min:3', 'max:50', 'alpha_dash', 'unique:admin,username'],
            'email' => ['required', 'email', 'max:150', 'unique:admin,email'],
            'password' => ['required', 'string', 'min:6', 'max:100'],
            'display_name' => ['required_without:full_name', 'string', 'min:2', 'max:120'],
            'full_name' => ['required_without:display_name', 'string', 'min:2', 'max:120'],
            'depart_id' => ['nullable', 'integer', 'exists:departments,id'],
            'phone' => ['nullable', 'string', 'max:20', 'regex:'.ContentHelper::PHONE_REGEX],
            'bio' => ['nullable', 'string', 'max:500'],
            'status' => ['nullable', 'in:active,locked,pending'],
        ], [
            'phone.regex' => ContentHelper::PHONE_ERROR,
            'role_ids.size' => 'Mỗi tài khoản quản trị chỉ được chọn duy nhất 1 vai trò.',
            'role_id.required_without' => 'Vui lòng chọn 1 vai trò cho tài khoản quản trị.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $roleId = isset($data['role_id'])
            ? (int) $data['role_id']
            : (int) $data['role_ids'][0];
        $displayName = trim((string) ($data['display_name'] ?? $data['full_name']));

        $admin = DB::transaction(function () use ($data, $roleId, $displayName) {
            $admin = Admin::query()->create([
                'username' => trim($data['username']),
                'email' => mb_strtolower(trim($data['email'])),
                'password_hash' => Hash::make($data['password']),
                'display_name' => $displayName,
                'depart_id' => $data['depart_id'] ?? null,
                'phone' => ContentHelper::normalizePhone($data['phone'] ?? null),
                'bio' => $data['bio'] ?? null,
                'status' => $data['status'] ?? 'active',
            ]);

            $admin->roles()->sync([$roleId]);

            return $admin->load(['roles.permissions:id,slug', 'department:id,name,code']);
        });

        $assignedRole = $admin->roles->first();
        AdminLog::record($request->user(), 'admins', 'create', Admin::class, $admin->id, null, [
            'username' => $admin->username,
            'display_name' => $admin->display_name,
            'email' => $admin->email,
            'status' => $admin->status,
            'role_id' => $roleId,
            'role_title' => $assignedRole?->title,
        ], $request);

        return response()->json([
            'message' => 'Tạo tài khoản quản trị thành công.',
            'admin' => $this->serializeAdmin($admin),
            'user' => $this->serializeAdmin($admin),
        ], 201);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $admin = Admin::query()->with('roles.permissions:id,slug')->findOrFail($id);
        /** @var Admin $actor */
        $actor = $request->user();

        if ($admin->is_default) {
            return response()->json([
                'message' => 'Không thể chỉnh sửa tài khoản quản trị viên tối cao từ danh sách phân quyền.',
            ], 422);
        }

        $validator = Validator::make($request->all(), [
            'role_ids' => ['sometimes', 'array', 'size:1'],
            'role_ids.*' => ['integer', 'exists:roles,id'],
            'role_id' => ['sometimes', 'integer', 'exists:roles,id'],
            'email' => ['sometimes', 'required', 'email', 'max:150', Rule::unique('admin', 'email')->ignore($admin->id)],
            'display_name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'full_name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'depart_id' => ['nullable', 'integer', 'exists:departments,id'],
            'phone' => ['nullable', 'string', 'max:20', 'regex:'.ContentHelper::PHONE_REGEX],
            'bio' => ['nullable', 'string', 'max:500'],
            'status' => ['sometimes', 'required', 'in:active,locked,pending'],
            'password' => ['nullable', 'string', 'min:6', 'max:100'],
        ], [
            'phone.regex' => ContentHelper::PHONE_ERROR,
            'role_ids.size' => 'Mỗi tài khoản quản trị chỉ được chọn duy nhất 1 vai trò.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $targetStatus = $data['status'] ?? $admin->status;

        $oldRole = $admin->roles->first();
        $targetRoleId = $oldRole ? (int) $oldRole->id : null;
        $rolesChanged = false;
        if (array_key_exists('role_id', $data)) {
            $targetRoleId = (int) $data['role_id'];
            $rolesChanged = true;
        } elseif (array_key_exists('role_ids', $data)) {
            $targetRoleId = (int) $data['role_ids'][0];
            $rolesChanged = true;
        }
        $targetRoleIds = $targetRoleId ? [$targetRoleId] : [];

        if ((int) $admin->id === (int) $actor->id && $targetStatus !== 'active') {
            return response()->json([
                'message' => 'Quản trị viên không thể tự khóa tài khoản đang đăng nhập của chính mình.',
            ], 422);
        }

        if ($this->wouldLoseLastGovernanceAdmin($admin, $targetStatus, $targetRoleIds)) {
            return response()->json([
                'message' => 'Hệ thống bắt buộc phải còn ít nhất một Quản trị viên đang hoạt động có quyền quản lý tài khoản và vai trò.',
            ], 422);
        }

        $oldSnapshot = [
            'username' => $admin->username,
            'email' => $admin->email,
            'display_name' => $admin->display_name,
            'phone' => $admin->phone,
            'depart_id' => $admin->depart_id,
            'status' => $admin->status,
            'role_id' => $oldRole?->id,
            'role_title' => $oldRole?->title,
        ];

        $passwordChanged = ! empty($data['password']);
        $onlyPasswordUpdated = false;

        DB::transaction(function () use ($admin, $actor, $data, $rolesChanged, $targetRoleIds, $targetStatus, $passwordChanged, &$onlyPasswordUpdated) {
            $fields = [];
            foreach (['depart_id', 'phone', 'bio', 'status'] as $field) {
                if (array_key_exists($field, $data)) {
                    $fields[$field] = $field === 'phone'
                        ? ContentHelper::normalizePhone($data[$field])
                        : $data[$field];
                }
            }
            if (array_key_exists('email', $data)) {
                $fields['email'] = mb_strtolower(trim($data['email']));
            }
            if (array_key_exists('display_name', $data)) {
                $fields['display_name'] = trim($data['display_name']);
            } elseif (array_key_exists('full_name', $data)) {
                $fields['display_name'] = trim($data['full_name']);
            }
            if ($passwordChanged) {
                $fields['password_hash'] = Hash::make($data['password']);
            }

            $onlyPasswordUpdated = $passwordChanged && count($fields) === 1 && ! $rolesChanged;

            if ($fields !== []) {
                $admin->update($fields);
            }
            if ($rolesChanged) {
                $admin->roles()->sync($targetRoleIds);
            }
            if ($targetStatus !== 'active' || ($passwordChanged && (int) $admin->id !== (int) $actor->id)) {
                $admin->tokens()->delete();
            }
        });

        $fresh = $admin->fresh(['roles.permissions:id,slug', 'department:id,name,code']);
        $newRole = $fresh->roles->first();
        AdminLog::record($actor, 'admins', 'update', Admin::class, $admin->id, $oldSnapshot, [
            'username' => $fresh->username,
            'email' => $fresh->email,
            'display_name' => $fresh->display_name,
            'phone' => $fresh->phone,
            'depart_id' => $fresh->depart_id,
            'status' => $fresh->status,
            'role_id' => $newRole?->id,
            'role_title' => $newRole?->title,
            'password_changed' => $passwordChanged,
        ], $request);

        return response()->json([
            'message' => $onlyPasswordUpdated
                ? 'Đổi mật khẩu tài khoản thành công.'
                : 'Cập nhật tài khoản quản trị thành công.',
            'admin' => $this->serializeAdmin($fresh),
            'user' => $this->serializeAdmin($fresh),
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $admin = Admin::query()->with('roles:id,title,name')->findOrFail($id);

        if ($admin->is_default) {
            return response()->json(['message' => 'Không thể xóa tài khoản quản trị viên tối cao.'], 422);
        }

        if ((int) $admin->id === (int) $request->user()->id) {
            return response()->json(['message' => 'Không thể xóa tài khoản đang đăng nhập.'], 422);
        }

        if ($admin->articles()->exists()) {
            return response()->json([
                'message' => 'Tài khoản đã gắn với bài viết nên không thể xóa cứng. Hãy khóa tài khoản (locked) để bảo toàn dữ liệu tác giả.',
            ], 422);
        }

        if ($this->wouldLoseLastGovernanceAdmin($admin, 'locked', [])) {
            return response()->json([
                'message' => 'Không thể xóa Quản trị viên cuối cùng đang nắm quyền quản trị hệ thống.',
            ], 422);
        }

        $oldSnapshot = [
            'username' => $admin->username,
            'email' => $admin->email,
            'display_name' => $admin->display_name,
            'status' => $admin->status,
            'role_title' => $admin->roles->first()?->title,
        ];

        DB::transaction(function () use ($admin) {
            $admin->tokens()->delete();
            $admin->roles()->detach();
            $admin->delete();
        });

        AdminLog::record($request->user(), 'admins', 'delete', Admin::class, $id, $oldSnapshot, null, $request);

        return response()->json(['message' => 'Đã xóa tài khoản quản trị.']);
    }

    private function wouldLoseLastGovernanceAdmin(Admin $targetAdmin, string $targetStatus, array $targetRoleIds): bool
    {
        $requiredSlugs = ['roles.manage', 'roles.update', 'admins.manage'];
        $requiredCount = Permission::query()->whereIn('slug', $requiredSlugs)->count();
        if ($requiredCount < count($requiredSlugs)) {
            return false;
        }

        $targetHasGovernance = false;
        if ($targetStatus === 'active' && $targetRoleIds !== []) {
            $matchingCount = DB::table('role_permission')
                ->join('permissions', 'permissions.id', '=', 'role_permission.permission_id')
                ->whereIn('role_permission.role_id', $targetRoleIds)
                ->whereIn('permissions.slug', $requiredSlugs)
                ->distinct('permissions.slug')
                ->count('permissions.slug');
            $targetHasGovernance = $matchingCount === count($requiredSlugs);
        }

        if ($targetHasGovernance) {
            return false;
        }

        $otherAdmins = Admin::query()
            ->where('status', 'active')
            ->where('id', '!=', $targetAdmin->id)
            ->with('roles.permissions:id,slug')
            ->get();

        foreach ($otherAdmins as $other) {
            if ($other->hasPermission('roles.manage') && $other->hasPermission('roles.update') && $other->hasPermission('admins.manage')) {
                return false;
            }
        }

        return true;
    }

    private function serializeAdmin(Admin $admin): array
    {
        $admin->loadMissing(['roles:id,title,name,slug', 'department:id,name,code']);
        $primaryRole = $admin->roles->first();

        return [
            'id' => (int) $admin->id,
            'account_type' => 'admin',
            'username' => $admin->username,
            'email' => $admin->email,
            'display_name' => $admin->display_name,
            'full_name' => $admin->display_name,
            'avatar' => $admin->avatar,
            'avatar_url' => $admin->avatar,
            'phone' => $admin->phone,
            'bio' => $admin->bio,
            'depart_id' => $admin->depart_id ? (int) $admin->depart_id : null,
            'department' => $admin->department ? [
                'id' => (int) $admin->department->id,
                'name' => $admin->department->name,
                'code' => $admin->department->code,
            ] : null,
            'is_default' => (bool) $admin->is_default,
            'status' => $admin->status,
            'last_login_at' => $admin->last_login_at?->toIso8601String(),
            'created_at' => $admin->created_at?->toIso8601String(),
            'role_id' => $primaryRole ? (int) $primaryRole->id : null,
            'role_ids' => $admin->roles->pluck('id')->map(fn ($rid) => (int) $rid)->values()->all(),
            'role' => $primaryRole ? [
                'id' => (int) $primaryRole->id,
                'code' => $primaryRole->name,
                'name' => $primaryRole->title,
            ] : null,
            'roles' => $admin->roles->map(fn ($r) => [
                'id' => (int) $r->id,
                'title' => $r->title,
                'name' => $r->name,
                'slug' => $r->slug,
            ])->values()->all(),
        ];
    }
}
