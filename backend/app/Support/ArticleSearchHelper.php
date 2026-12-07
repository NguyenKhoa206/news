<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

class ArticleSearchHelper
{
    /**
     * Normalize Vietnamese text to lowercase ASCII (including đ/Đ -> d) for Meilisearch & token matching.
     */
    public static function normalizeVietnamese(string $text): string
    {
        $replaced = str_replace(['đ', 'Đ'], ['d', 'd'], $text);
        $ascii = Str::ascii($replaced);
        $clean = preg_replace('/\s+/u', ' ', mb_strtolower(trim($ascii), 'UTF-8')) ?? '';

        return $clean;
    }

    /**
     * Prepare a term for MySQL utf8mb4_unicode_ci LIKE matching with đ -> d normalization.
     */
    public static function escapeSqlLike(string $term): string
    {
        $normalized = str_replace(['đ', 'Đ'], ['d', 'd'], mb_strtolower(trim($term), 'UTF-8'));
        $normalized = preg_replace('/\s+/u', ' ', $normalized) ?? '';

        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $normalized);
    }

    /**
     * Split a search query into clean deduplicated tokens (max 6).
     *
     * @return list<string>
     */
    public static function tokenize(string $rawQuery, int $maxTokens = 6): array
    {
        $cleaned = preg_replace('/[^\p{L}\p{N}\s]+/u', ' ', trim($rawQuery)) ?? trim($rawQuery);
        $parts = preg_split('/\s+/u', trim($cleaned), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        $tokens = [];
        $seen = [];
        foreach ($parts as $part) {
            $key = self::normalizeVietnamese($part);
            if ($key === '' || isset($seen[$key])) {
                continue;
            }
            $seen[$key] = true;
            $tokens[] = $part;
            if (count($tokens) >= $maxTokens) {
                break;
            }
        }

        return $tokens;
    }

    /**
     * Apply Vietnamese-aware multi-token search and relevance scoring to an Article query.
     *
     * @param  list<int>  $meiliIds
     */
    public static function applyRankedSearch(
        Builder $query,
        string $rawQuery,
        bool $includeContent = true,
        bool $requireAllTokens = true,
        array $meiliIds = []
    ): Builder {
        $phraseLike = '%'.self::escapeSqlLike($rawQuery).'%';
        $slugPhrase = '%'.str_replace(' ', '-', self::escapeSqlLike(self::normalizeVietnamese($rawQuery))).'%';
        $tokens = self::tokenize($rawQuery);
        if ($tokens === []) {
            $tokens = [trim($rawQuery)];
        }

        $query->where(function (Builder $outer) use ($tokens, $phraseLike, $slugPhrase, $includeContent, $requireAllTokens, $meiliIds) {
            if ($meiliIds !== []) {
                $outer->orWhereIn('articles.id', $meiliIds);
            }

            $outer->orWhere(function (Builder $matchGroup) use ($tokens, $phraseLike, $slugPhrase, $includeContent, $requireAllTokens) {
                if ($requireAllTokens && count($tokens) > 1) {
                    foreach ($tokens as $token) {
                        $tokLike = '%'.self::escapeSqlLike($token).'%';
                        $tokSlug = '%'.self::escapeSqlLike(self::normalizeVietnamese($token)).'%';
                        $matchGroup->where(function (Builder $tokQuery) use ($tokLike, $tokSlug, $includeContent) {
                            self::whereTokenMatchesFields($tokQuery, $tokLike, $tokSlug, $includeContent);
                        });
                    }
                } else {
                    self::whereTokenMatchesFields($matchGroup, $phraseLike, $slugPhrase, $includeContent);
                    foreach ($tokens as $token) {
                        if (mb_strlen($token) < 2 && count($tokens) > 1) {
                            continue;
                        }
                        $tokLike = '%'.self::escapeSqlLike($token).'%';
                        $tokSlug = '%'.self::escapeSqlLike(self::normalizeVietnamese($token)).'%';
                        $matchGroup->orWhere(function (Builder $tokQuery) use ($tokLike, $tokSlug, $includeContent) {
                            self::whereTokenMatchesFields($tokQuery, $tokLike, $tokSlug, $includeContent);
                        });
                    }
                }
            });
        });

        // Build relevance score expression with safe parameter bindings
        $scoreParts = [];
        $bindings = [];

        $scoreParts[] = "CASE WHEN REPLACE(LOWER(articles.title), 'đ', 'd') LIKE ? THEN 120 ELSE 0 END";
        $bindings[] = $phraseLike;

        $scoreParts[] = "CASE WHEN LOWER(articles.slug) LIKE ? THEN 80 ELSE 0 END";
        $bindings[] = $slugPhrase;

        $scoreParts[] = "CASE WHEN REPLACE(LOWER(COALESCE(articles.summary, '')), 'đ', 'd') LIKE ? THEN 45 ELSE 0 END";
        $bindings[] = $phraseLike;

        if ($includeContent) {
            $scoreParts[] = "CASE WHEN REPLACE(LOWER(COALESCE(articles.content, '')), 'đ', 'd') LIKE ? THEN 20 ELSE 0 END";
            $bindings[] = $phraseLike;
        }

        foreach ($tokens as $token) {
            $tokLike = '%'.self::escapeSqlLike($token).'%';
            $scoreParts[] = "CASE WHEN REPLACE(LOWER(articles.title), 'đ', 'd') LIKE ? THEN 30 ELSE 0 END";
            $bindings[] = $tokLike;

            $scoreParts[] = "CASE WHEN REPLACE(LOWER(COALESCE(articles.summary, '')), 'đ', 'd') LIKE ? THEN 12 ELSE 0 END";
            $bindings[] = $tokLike;

            if ($includeContent) {
                $scoreParts[] = "CASE WHEN REPLACE(LOWER(COALESCE(articles.content, '')), 'đ', 'd') LIKE ? THEN 4 ELSE 0 END";
                $bindings[] = $tokLike;
            }
        }

        $scoreExpr = '('.implode(' + ', $scoreParts).')';

        return $query->orderByRaw("{$scoreExpr} DESC", $bindings);
    }

    private static function whereTokenMatchesFields(
        Builder $q,
        string $likePattern,
        string $slugPattern,
        bool $includeContent
    ): void {
        $q->whereRaw("REPLACE(LOWER(articles.title), 'đ', 'd') LIKE ?", [$likePattern])
            ->orWhereRaw('LOWER(articles.slug) LIKE ?', [$slugPattern])
            ->orWhereRaw("REPLACE(LOWER(COALESCE(articles.summary, '')), 'đ', 'd') LIKE ?", [$likePattern])
            ->orWhereHas('category', fn (Builder $catQ) => $catQ->whereRaw("REPLACE(LOWER(name), 'đ', 'd') LIKE ?", [$likePattern]))
            ->orWhereHas('tags', fn (Builder $tagQ) => $tagQ->whereRaw("REPLACE(LOWER(name), 'đ', 'd') LIKE ?", [$likePattern]));

        if ($includeContent) {
            $q->orWhereRaw("REPLACE(LOWER(COALESCE(articles.content, '')), 'đ', 'd') LIKE ?", [$likePattern]);
        }
    }
}
