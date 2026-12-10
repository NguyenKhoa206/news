<?php

namespace App\Models;

use App\Support\ArticleSearchHelper;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Log;
use Laravel\Scout\Searchable;

class Article extends Model
{
    use Searchable {
        queueMakeSearchable as protected scoutQueueMakeSearchable;
        queueRemoveFromSearch as protected scoutQueueRemoveFromSearch;
    }
    use SoftDeletes;

    public const STATUS_DRAFT = 'draft';
    public const STATUS_PUBLISHED = 'published';
    public const STATUS_HIDDEN = 'hidden';

    protected $fillable = [
        'category_id',
        'author_id',
        'updated_by',
        'title',
        'slug',
        'summary',
        'content',
        'thumbnail_url',
        'video_url',
        'seo_title',
        'seo_description',
        'seo_keywords',
        'status',
        'is_featured',
        'featured_order',
        'category_order',
        'is_hot',
        'hot_order',
        'view_count',
        'comment_count',
        'published_at',
        'source_url',
        'source_hash',
        'source_name',
    ];

    protected function casts(): array
    {
        return [
            'category_id' => 'integer',
            'author_id' => 'integer',
            'updated_by' => 'integer',
            'is_featured' => 'boolean',
            'featured_order' => 'integer',
            'category_order' => 'integer',
            'is_hot' => 'boolean',
            'hot_order' => 'integer',
            'view_count' => 'integer',
            'comment_count' => 'integer',
            'published_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
            'deleted_at' => 'datetime',
        ];
    }

    public function editor(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'updated_by');
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class, 'category_id');
    }

    public function author(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'author_id');
    }

    public function tags(): BelongsToMany
    {
        return $this->belongsToMany(Tag::class, 'article_tags', 'article_id', 'tag_id');
    }

    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class, 'article_id');
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('articles.status', self::STATUS_PUBLISHED)
            ->whereHas('category', fn (Builder $q) => $q->where('is_active', true));
    }

    public function scopeCardSelect(Builder $query): Builder
    {
        return $query->select([
            'articles.id',
            'articles.category_id',
            'articles.author_id',
            'articles.title',
            'articles.slug',
            'articles.summary',
            'articles.thumbnail_url',
            'articles.video_url',
            'articles.status',
            'articles.is_featured',
            'articles.featured_order',
            'articles.category_order',
            'articles.is_hot',
            'articles.hot_order',
            'articles.view_count',
            'articles.comment_count',
            'articles.published_at',
        ])->with([
            'category:id,name,slug',
            'author:id,username,display_name',
        ]);
    }

    public function shouldBeSearchable(): bool
    {
        if ($this->status !== self::STATUS_PUBLISHED) {
            return false;
        }

        return (bool) ($this->category?->is_active ?? false);
    }

    protected function makeAllSearchableUsing(Builder $query): Builder
    {
        return $query->with([
            'category:id,name,slug,is_active',
            'author:id,username,display_name',
            'tags:id,name,slug',
        ]);
    }

    public function toSearchableArray(): array
    {
        $this->loadMissing([
            'category:id,name,slug,is_active',
            'author:id,username,display_name',
            'tags:id,name,slug',
        ]);

        $title = (string) $this->title;
        $summary = (string) ($this->summary ?? '');
        $categoryName = (string) ($this->category?->name ?? '');
        $tags = $this->tags->pluck('name')->values()->all();

        return [
            'id' => (int) $this->id,
            'title' => $title,
            'title_plain' => ArticleSearchHelper::normalizeVietnamese($title),
            'slug' => (string) $this->slug,
            'summary' => $summary,
            'summary_plain' => ArticleSearchHelper::normalizeVietnamese($summary),
            'content' => trim(html_entity_decode(strip_tags((string) ($this->content ?? '')), ENT_QUOTES | ENT_HTML5, 'UTF-8')),
            'category_id' => (int) $this->category_id,
            'category_name' => $categoryName,
            'category_plain' => ArticleSearchHelper::normalizeVietnamese($categoryName),
            'author_name' => (string) ($this->author?->display_name ?? ''),
            'tags' => $tags,
            'tags_plain' => array_map(
                static fn ($t) => ArticleSearchHelper::normalizeVietnamese((string) $t),
                $tags
            ),
            'status' => (string) $this->status,
            'published_timestamp' => $this->published_at?->timestamp ?? 0,
        ];
    }

    public function queueMakeSearchable($models)
    {
        try {
            return $this->scoutQueueMakeSearchable($models);
        } catch (\Throwable $e) {
            if ($this->shouldRethrowScoutError()) {
                throw $e;
            }
            Log::warning('Meilisearch sync skipped: '.$e->getMessage());

            return null;
        }
    }

    public function queueRemoveFromSearch($models)
    {
        try {
            return $this->scoutQueueRemoveFromSearch($models);
        } catch (\Throwable $e) {
            if ($this->shouldRethrowScoutError()) {
                throw $e;
            }
            Log::warning('Meilisearch remove skipped: '.$e->getMessage());

            return null;
        }
    }

    private function shouldRethrowScoutError(): bool
    {
        if (! app()->runningInConsole() || app()->runningUnitTests()) {
            return false;
        }

        $command = (string) ($_SERVER['argv'][1] ?? '');

        return str_starts_with($command, 'scout:');
    }
}
