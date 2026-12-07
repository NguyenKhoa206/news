<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\Request;

class AdminLog extends Model
{
    protected $table = 'adminlogs';

    public const UPDATED_AT = null;

    protected $fillable = [
        'admin_id',
        'member_id',
        'actor_type',
        'actor_name',
        'actor_role',
        'module',
        'action',
        'entity_type',
        'entity_id',
        'summary',
        'old_values',
        'new_values',
        'ip_address',
        'user_agent',
    ];

    protected function casts(): array
    {
        return [
            'admin_id' => 'integer',
            'member_id' => 'integer',
            'entity_id' => 'integer',
            'created_at' => 'datetime',
        ];
    }

    public function getOldValuesAttribute($value): ?array
    {
        if ($value === null || $value === '') {
            return null;
        }
        $decoded = is_array($value) ? $value : json_decode((string) $value, true);

        return is_array($decoded) ? $decoded : null;
    }

    public function setOldValuesAttribute($value): void
    {
        $this->attributes['old_values'] = $value === null
            ? null
            : json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    public function getNewValuesAttribute($value): ?array
    {
        if ($value === null || $value === '') {
            return null;
        }
        $decoded = is_array($value) ? $value : json_decode((string) $value, true);

        return is_array($decoded) ? $decoded : null;
    }

    public function setNewValuesAttribute($value): void
    {
        $this->attributes['new_values'] = $value === null
            ? null
            : json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'admin_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'member_id');
    }

    public static function record(
        Admin|Member|null $actor,
        string $module,
        string $action,
        ?string $entityType = null,
        ?int $entityId = null,
        ?array $oldValues = null,
        ?array $newValues = null,
        ?Request $request = null,
        ?string $summary = null,
        ?array $actorOverride = null
    ): void {
        try {
            $req = $request ?? request();
            $adminId = null;
            $memberId = null;
            $actorType = $actorOverride['actor_type'] ?? 'guest';
            $actorName = $actorOverride['actor_name'] ?? 'Khách';
            $actorRole = $actorOverride['actor_role'] ?? 'Khách';

            if ($actor instanceof Admin) {
                $adminId = $actor->id;
                $actorType = 'admin';
                $actorName = $actor->display_name.' (@'.$actor->username.')';
                $role = $actor->relationLoaded('roles')
                    ? $actor->roles->first()
                    : $actor->roles()->first();
                $actorRole = $role?->title ?? 'Quản trị viên';
            } elseif ($actor instanceof Member) {
                $memberId = $actor->id;
                $actorType = 'member';
                $actorName = $actor->full_name.' (@'.$actor->username.')';
                $actorRole = 'Người dùng (Độc giả)';
            }

            $resolvedSummary = $summary ?? self::buildSummary($module, $action, $oldValues, $newValues);

            static::query()->create([
                'admin_id' => $adminId,
                'member_id' => $memberId,
                'actor_type' => $actorType,
                'actor_name' => mb_substr($actorName, 0, 150),
                'actor_role' => mb_substr($actorRole, 0, 100),
                'module' => $module,
                'action' => $action,
                'entity_type' => $entityType,
                'entity_id' => $entityId,
                'summary' => $resolvedSummary ? mb_substr($resolvedSummary, 0, 255) : null,
                'old_values' => $oldValues,
                'new_values' => $newValues,
                'ip_address' => $req?->ip(),
                'user_agent' => $req?->userAgent() ? mb_substr((string) $req->userAgent(), 0, 500) : null,
            ]);
        } catch (\Throwable) {
            // Do not break business transactions if audit log write fails
        }
    }

    private static function buildSummary(string $module, string $action, ?array $oldValues, ?array $newValues): string
    {
        $source = $newValues ?? $oldValues ?? [];
        $targetName = $source['title']
            ?? $source['name']
            ?? $source['display_name']
            ?? $source['full_name']
            ?? $source['username']
            ?? $source['email']
            ?? null;
        $quoted = $targetName ? ' "'.$targetName.'"' : '';

        return match ($module) {
            'articles' => match ($action) {
                'create' => "Tạo bài viết{$quoted}",
                'publish' => "Cập nhật xuất bản / hiển thị bài viết{$quoted}",
                'delete' => "Xóa bài viết{$quoted}",
                default => isset($newValues['hero_slot_label'])
                    ? "Xếp bài{$quoted} vào {$newValues['hero_slot_label']}"
                    : "Cập nhật bài viết{$quoted}",
            },
            'categories' => match ($action) {
                'create' => "Thêm chuyên mục{$quoted}",
                'delete' => "Xóa chuyên mục{$quoted}",
                default => "Cập nhật chuyên mục{$quoted}",
            },
            'tags' => match ($action) {
                'create' => "Thêm thẻ bài viết{$quoted}",
                'delete' => "Xóa thẻ bài viết{$quoted}",
                default => "Cập nhật thẻ bài viết{$quoted}",
            },
            'comments' => match ($action) {
                'create' => 'Gửi bình luận mới',
                'moderate' => 'Duyệt / đổi trạng thái bình luận',
                'reply' => 'Phản hồi bình luận độc giả',
                'delete' => 'Xóa bình luận',
                default => 'Cập nhật bình luận',
            },
            'banners' => match ($action) {
                'create' => "Thêm banner quảng cáo{$quoted}",
                'delete' => "Xóa banner quảng cáo{$quoted}",
                default => "Cập nhật banner quảng cáo{$quoted}",
            },
            'newsletter' => match ($action) {
                'create' => "Đăng ký nhận bản tin{$quoted}",
                default => "Cập nhật trạng thái nhận bản tin{$quoted}",
            },
            'roles' => match ($action) {
                'create' => "Tạo nhóm vai trò{$quoted}",
                'delete' => "Xóa nhóm vai trò{$quoted}",
                default => "Cập nhật vai trò & phân quyền{$quoted}",
            },
            'admins' => match ($action) {
                'create' => "Tạo tài khoản nhân sự{$quoted}",
                'delete' => "Xóa tài khoản nhân sự{$quoted}",
                default => "Cập nhật tài khoản nhân sự{$quoted}",
            },
            'members' => match ($action) {
                'create' => "Đăng ký tài khoản độc giả{$quoted}",
                'delete' => "Xóa tài khoản độc giả{$quoted}",
                default => "Cập nhật tài khoản độc giả{$quoted}",
            },
            'profile' => ! empty($newValues['password_changed'])
                ? 'Đổi mật khẩu / cập nhật hồ sơ cá nhân'
                : 'Cập nhật hồ sơ cá nhân',
            'media' => $action === 'delete' ? 'Xóa tệp hình ảnh' : 'Tải lên hình ảnh',
            default => ucfirst($action).' '.$module.$quoted,
        };
    }
}
