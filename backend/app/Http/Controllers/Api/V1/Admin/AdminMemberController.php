<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\Member;
use App\Support\ContentHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;

class AdminMemberController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $query = Member::query()->withCount('comments');

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $query->where(function ($q) use ($escaped) {
                $q->where('full_name', 'LIKE', "%{$escaped}%")
                    ->orWhere('username', 'LIKE', "%{$escaped}%")
                    ->orWhere('mem_code', 'LIKE', "%{$escaped}%")
                    ->orWhere('email', 'LIKE', "%{$escaped}%")
                    ->orWhere('phone', 'LIKE', "%{$escaped}%");
            });
        }

        $members = $query->orderByDesc('id')->get();

        return response()->json([
            'members' => $members,
        ]);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $member = Member::query()->withCount('comments')->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'full_name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'phone' => ['nullable', 'string', 'max:20', 'regex:'.ContentHelper::PHONE_REGEX],
            'gender' => ['nullable', 'in:male,female,other'],
            'bio' => ['nullable', 'string', 'max:500'],
            'status' => ['sometimes', 'required', 'in:active,locked,pending'],
            'password' => ['nullable', 'string', 'min:6', 'max:100'],
        ], [
            'phone.regex' => ContentHelper::PHONE_ERROR,
            'password.min' => 'Mật khẩu mới phải có ít nhất 6 ký tự.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $fields = [];
        foreach (['phone', 'gender', 'bio', 'status'] as $field) {
            if (array_key_exists($field, $data)) {
                $fields[$field] = $field === 'phone'
                    ? ContentHelper::normalizePhone($data[$field])
                    : $data[$field];
            }
        }
        if (array_key_exists('full_name', $data)) {
            $fields['full_name'] = trim($data['full_name']);
        }
        $passwordChanged = ! empty($data['password']);
        if ($passwordChanged) {
            $fields['password_hash'] = Hash::make($data['password']);
        }

        $oldSnapshot = $member->only(['full_name', 'phone', 'gender', 'bio', 'status']);

        DB::transaction(function () use ($member, $fields, $passwordChanged) {
            if ($fields !== []) {
                $member->update($fields);
            }
            if (($fields['status'] ?? $member->status) !== 'active' || $passwordChanged) {
                $member->tokens()->delete();
            }
        });

        $fresh = $member->fresh()->loadCount('comments');
        $newSnapshot = $fresh->only(['full_name', 'phone', 'gender', 'bio', 'status']);
        $newSnapshot['password_changed'] = $passwordChanged;
        AdminLog::record($request->user(), 'members', 'update', Member::class, $member->id, $oldSnapshot, $newSnapshot, $request);

        return response()->json([
            'message' => $passwordChanged && count($fields) === 1
                ? 'Đổi mật khẩu độc giả thành công.'
                : 'Cập nhật thông tin độc giả thành công.',
            'member' => $fresh,
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $member = Member::query()->findOrFail($id);
        $oldSnapshot = $member->only(['username', 'mem_code', 'email', 'full_name', 'status']);

        DB::transaction(function () use ($member) {
            // Preserve reader attribution as guest_name before nullifying FK
            $member->comments()->update([
                'guest_name' => $member->full_name,
                'member_id' => null,
            ]);
            $member->tokens()->delete();
            $member->delete();
        });

        AdminLog::record($request->user(), 'members', 'delete', Member::class, $id, $oldSnapshot, null, $request);

        return response()->json([
            'message' => 'Đã xóa tài khoản độc giả.',
        ]);
    }
}
