<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class Category extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'parent_id',
        'name',
        'slug',
        'description',
        'seo_title',
        'seo_description',
        'display_order',
        'show_on_menu',
        'show_on_home',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'parent_id' => 'integer',
            'display_order' => 'integer',
            'show_on_menu' => 'boolean',
            'show_on_home' => 'boolean',
            'is_active' => 'boolean',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'parent_id');
    }

    public function children(): HasMany
    {
        return $this->hasMany(Category::class, 'parent_id')->orderBy('display_order');
    }

    public function activeChildren(): HasMany
    {
        return $this->children()->where('is_active', true);
    }

    public function articles(): HasMany
    {
        return $this->hasMany(Article::class, 'category_id');
    }

    public function scopeActive(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    /** Collect IDs of this category and all active descendants for inclusive queries. */
    public function activeBranchIds(): array
    {
        $all = self::query()->where('is_active', true)->get(['id', 'parent_id']);
        $byParent = [];
        foreach ($all as $cat) {
            $byParent[$cat->parent_id ?? 0][] = (int) $cat->id;
        }

        $ids = [(int) $this->id];
        $queue = [(int) $this->id];
        while ($queue !== []) {
            $current = array_shift($queue);
            foreach ($byParent[$current] ?? [] as $childId) {
                if (! in_array($childId, $ids, true)) {
                    $ids[] = $childId;
                    $queue[] = $childId;
                }
            }
        }

        return $ids;
    }

    /** Detect cycles when assigning a parent_id in CMS category management. */
    public function wouldCycleWith(?int $candidateParentId): bool
    {
        if ($candidateParentId === null) {
            return false;
        }
        if ($candidateParentId === (int) $this->id) {
            return true;
        }

        $all = self::query()->pluck('parent_id', 'id');
        $cursor = $candidateParentId;
        $visited = [];
        while ($cursor !== null) {
            if ($cursor === (int) $this->id) {
                return true;
            }
            if (in_array($cursor, $visited, true)) {
                return true;
            }
            $visited[] = $cursor;
            $next = $all->get($cursor);
            $cursor = $next !== null ? (int) $next : null;
        }

        return false;
    }
}
