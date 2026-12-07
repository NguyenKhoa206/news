<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GroupPermission extends Model
{
    protected $table = 'group_permissions';

    protected $fillable = [
        'name',
        'slug',
        'description',
        'parentId',
        'display_order',
    ];

    protected function casts(): array
    {
        return [
            'parentId' => 'integer',
            'display_order' => 'integer',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(GroupPermission::class, 'parentId');
    }

    public function children(): HasMany
    {
        return $this->hasMany(GroupPermission::class, 'parentId')
            ->orderBy('display_order')
            ->orderBy('id');
    }

    public function permissions(): HasMany
    {
        return $this->hasMany(Permission::class, 'groupPermission')->orderBy('id');
    }
}
