<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Redis;

class ArticleViewCounter
{
    private const DIRTY_SET_KEY = 'portal:article_views:dirty';
    private const DELTA_KEY_PREFIX = 'portal:article_views:delta:';
    private const AUTO_FLUSH_THRESHOLD = 25;

    public static function usesRedis(): bool
    {
        return config('cache.default') === 'redis';
    }

    public static function recordView(int $articleId, int $baseDbViews): int
    {
        if ($articleId <= 0) {
            return max(0, $baseDbViews);
        }

        if (self::usesRedis()) {
            try {
                $redis = Redis::connection('cache');
                $key = self::DELTA_KEY_PREFIX.$articleId;
                $delta = (int) $redis->incr($key);
                $redis->sadd(self::DIRTY_SET_KEY, [(string) $articleId]);

                if ($delta >= self::AUTO_FLUSH_THRESHOLD) {
                    $flushed = (int) $redis->getset($key, '0');
                    $redis->srem(self::DIRTY_SET_KEY, (string) $articleId);
                    if ($flushed > 0) {
                        DB::table('articles')->where('id', $articleId)->increment('view_count', $flushed);
                        PortalCache::invalidate();

                        return (int) DB::table('articles')->where('id', $articleId)->value('view_count');
                    }
                }

                return $baseDbViews + $delta;
            } catch (\Throwable) {
                // Fall back to direct MySQL increment when Redis is unavailable.
            }
        }

        DB::table('articles')->where('id', $articleId)->increment('view_count');

        return (int) DB::table('articles')->where('id', $articleId)->value('view_count');
    }

    public static function currentViews(int $articleId, int $baseDbViews): int
    {
        if ($articleId <= 0) {
            return max(0, $baseDbViews);
        }

        if (self::usesRedis()) {
            try {
                $delta = (int) Redis::connection('cache')->get(self::DELTA_KEY_PREFIX.$articleId);

                return $baseDbViews + max(0, $delta);
            } catch (\Throwable) {
                // Fall back to DB value when Redis is unavailable.
            }
        }

        return (int) DB::table('articles')->where('id', $articleId)->value('view_count');
    }

    /**
     * Flush buffered Redis article view increments into MySQL atomically.
     *
     * @return array{articles: int, views: int}
     */
    public static function flush(): array
    {
        $articlesFlushed = 0;
        $totalViewsFlushed = 0;

        try {
            $redis = Redis::connection('cache');
            while (($member = $redis->spop(self::DIRTY_SET_KEY)) !== null) {
                $id = (int) (is_array($member) ? ($member[0] ?? 0) : $member);
                if ($id <= 0) {
                    continue;
                }

                $delta = (int) $redis->getset(self::DELTA_KEY_PREFIX.$id, '0');
                if ($delta > 0) {
                    DB::table('articles')->where('id', $id)->increment('view_count', $delta);
                    $articlesFlushed++;
                    $totalViewsFlushed += $delta;
                }
            }
        } catch (\Throwable) {
            // Skip flush cleanly if Redis is not connected.
        }

        if ($articlesFlushed > 0) {
            PortalCache::invalidate();
        }

        return [
            'articles' => $articlesFlushed,
            'views' => $totalViewsFlushed,
        ];
    }
}
