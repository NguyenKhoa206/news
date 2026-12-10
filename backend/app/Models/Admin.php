<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class Admin extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $table = 'admin';

    protected $fillable = [
        'username',
        'email',
        'password_hash',
        'display_name',
        'avatar',
        'phone',
        'bio',
        'depart_id',
        'status',
        'is_default',
        'last_login_at',
    ];

    protected $hidden = [
        'password_hash',
    ];

    protected $appends = [
        'full_name',
    ];

    private ?array $cachedPermissionSlugs = null;

    protected function casts(): array
    {
        return [
            'last_login_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function getAuthPassword(): string
    {
        return (string) $this->password_hash;
    }

    public function getAuthPasswordName(): string
    {
        return 'password_hash';
    }

    public function getFullNameAttribute(): string
    {
        return (string) $this->display_name;
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class, 'depart_id');
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'admin_role', 'admin_id', 'role_id')
            ->withTimestamps();
    }

    public function articles(): HasMany
    {
        return $this->hasMany(Article::class, 'author_id');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class, 'admin_id');
    }

    /** @return array<int, string> */
    public function permissionSlugs(bool $fresh = false): array
    {
        if ($this->cachedPermissionSlugs !== null && ! $fresh) {
            return $this->cachedPermissionSlugs;
        }

        $roles = $fresh
            ? $this->roles()->with('permissions:id,slug')->get()
            : $this->roles->loadMissing('permissions:id,slug');

        $slugs = $roles
            ->flatMap(fn (Role $role) => $role->permissions->pluck('slug'))
            ->unique()
            ->values()
            ->all();

        return $this->cachedPermissionSlugs = $slugs;
    }

    public function clearPermissionCache(): void
    {
        $this->cachedPermissionSlugs = null;
    }

    public function hasPermission(string ...$slugs): bool
    {
        if ($slugs === []) {
            return true;
        }

        $owned = $this->permissionSlugs();
        foreach ($slugs as $slug) {
            if (in_array($slug, $owned, true)) {
                return true;
            }
        }

        return false;
    }

    public function hasRole(string ...$names): bool
    {
        $ownedNames = $this->roles->pluck('name')->all();
        foreach ($names as $name) {
            if (in_array($name, $ownedNames, true)) {
                return true;
            }
        }

        return false;
    }

    public function toAuthPayload(): array
    {
        $this->loadMissing(['roles.permissions:id,slug', 'department:id,name,code']);
        $primaryRole = $this->roles->first();

        return [
            'id' => (int) $this->id,
            'account_type' => 'admin',
            'username' => $this->username,
            'email' => $this->email,
            'display_name' => $this->display_name,
            'full_name' => $this->display_name,
            'avatar' => $this->avatar,
            'avatar_url' => $this->avatar,
            'phone' => $this->phone,
            'bio' => $this->bio,
            'depart_id' => $this->depart_id ? (int) $this->depart_id : null,
            'department' => $this->department ? [
                'id' => (int) $this->department->id,
                'name' => $this->department->name,
                'code' => $this->department->code,
            ] : null,
            'is_default' => (bool) $this->is_default,
            'status' => $this->status,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'role' => $primaryRole ? [
                'id' => (int) $primaryRole->id,
                'code' => $primaryRole->name,
                'name' => $primaryRole->title,
            ] : null,
            'roles' => $this->roles->map(fn (Role $r) => [
                'id' => (int) $r->id,
                'title' => $r->title,
                'name' => $r->name,
                'slug' => $r->slug,
            ])->values()->all(),
            'permissions' => $this->permissionSlugs(true),
        ];
    }
}
