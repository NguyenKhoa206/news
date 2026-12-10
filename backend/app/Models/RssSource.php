<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RssSource extends Model
{
    protected $fillable = [
        'name',
        'feed_url',
        'category_id',
        'author_id',
        'default_status',
        'fetch_full_content',
        'max_items_per_run',
        'is_active',
        'last_fetched_at',
        'last_status',
        'last_message',
        'imported_count',
    ];

    protected function casts(): array
    {
        return [
            'category_id' => 'integer',
            'author_id' => 'integer',
            'fetch_full_content' => 'boolean',
            'max_items_per_run' => 'integer',
            'is_active' => 'boolean',
            'last_fetched_at' => 'datetime',
            'imported_count' => 'integer',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'author_id');
    }
}
