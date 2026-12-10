<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class Member extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $table = 'members';

    protected $fillable = [
        'username',
        'mem_code',
        'email',
        'password_hash',
        'oauth_provider',
        'oauth_provider_id',
        'full_name',
        'avatar',
        'phone',
        'gender',
        'bio',
        'status',
        'last_login_at',
    ];

    protected $hidden = [
        'password_hash',
    ];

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

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class, 'member_id');
    }

    public function toAuthPayload(): array
    {
        return [
            'id' => (int) $this->id,
            'account_type' => 'member',
            'username' => $this->username,
            'mem_code' => $this->mem_code,
            'email' => $this->email,
            'full_name' => $this->full_name,
            'avatar' => $this->avatar,
            'avatar_url' => $this->avatar,
            'oauth_provider' => $this->oauth_provider,
            'phone' => $this->phone,
            'gender' => $this->gender,
            'bio' => $this->bio,
            'status' => $this->status,
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'role' => [
                'id' => 0,
                'code' => 'member',
                'name' => 'Độc giả',
            ],
            'roles' => [],
            'permissions' => [],
        ];
    }
}
