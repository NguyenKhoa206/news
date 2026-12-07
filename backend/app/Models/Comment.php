<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

class Comment extends Model
{
    public const STATUS_PENDING = 'pending';
    public const STATUS_APPROVED = 'approved';
    public const STATUS_REJECTED = 'rejected';
    public const STATUS_HIDDEN = 'hidden';

    protected $fillable = [
        'article_id',
        'member_id',
        'admin_id',
        'parent_id',
        'guest_name',
        'guest_email',
        'content',
        'status',
    ];

    protected function casts(): array
    {
        return [
            'article_id' => 'integer',
            'member_id' => 'integer',
            'admin_id' => 'integer',
            'parent_id' => 'integer',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class, 'article_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'member_id');
    }

    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'admin_id');
    }

    public function parent(): BelongsTo
    {
        return $this->belongsTo(Comment::class, 'parent_id');
    }

    public function replies(): HasMany
    {
        return $this->hasMany(Comment::class, 'parent_id')->orderBy('created_at');
    }

    /** Recompute and sync articles.comment_count from visible approved comments inside a transaction. */
    public static function syncArticleCount(int $articleId): int
    {
        $approved = self::query()
            ->where('article_id', $articleId)
            ->where('status', self::STATUS_APPROVED)
            ->get(['id', 'parent_id']);

        $childrenByParent = [];
        foreach ($approved as $row) {
            $childrenByParent[$row->parent_id ?? 0][] = (int) $row->id;
        }

        $count = 0;
        $queue = $childrenByParent[0] ?? [];
        $visited = [];
        while ($queue !== []) {
            $id = array_shift($queue);
            if (isset($visited[$id])) {
                continue;
            }
            $visited[$id] = true;
            $count++;
            foreach ($childrenByParent[$id] ?? [] as $childId) {
                $queue[] = $childId;
            }
        }

        DB::table('articles')
            ->where('id', $articleId)
            ->update(['comment_count' => $count]);

        return $count;
    }
}
