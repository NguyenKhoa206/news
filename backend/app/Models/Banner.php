<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Banner extends Model
{
    public const POSITIONS = [
        'header_top',
        'home_middle',
        'sidebar_top',
        'sidebar_bottom',
        'article_bottom',
    ];

    protected $fillable = [
        'title',
        'image_url',
        'target_url',
        'position',
        'position_id',
        'display_order',
        'is_active',
        'start_at',
        'end_at',
    ];

    protected function casts(): array
    {
        return [
            'position_id' => 'integer',
            'display_order' => 'integer',
            'is_active' => 'boolean',
            'start_at' => 'datetime',
            'end_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function adPosition(): BelongsTo
    {
        return $this->belongsTo(AdPosition::class, 'position_id');
    }

    public function scopeActiveAt(Builder $query, ?CarbonInterface $now = null): Builder
    {
        $now = $now ?? now();

        return $query->where('is_active', true)
            ->where(fn (Builder $q) => $q->whereNull('start_at')->orWhere('start_at', '<=', $now))
            ->where(fn (Builder $q) => $q->whereNull('end_at')->orWhere('end_at', '>=', $now))
            ->orderBy('display_order')
            ->orderBy('id');
    }
}
