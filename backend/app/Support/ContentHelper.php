<?php

namespace App\Support;

use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class ContentHelper
{
    public const PHONE_REGEX = '/^$|^0[0-9]{9}$/';
    public const PHONE_ERROR = 'Số điện thoại không hợp lệ (cần đúng 10 chữ số và bắt đầu bằng số 0).';

    public static function normalizePhone(mixed $value): ?string
    {
        $trimmed = is_string($value) ? trim($value) : '';

        return $trimmed === '' ? null : $trimmed;
    }

    public static function uniqueSlug(string $table, string $input, ?int $ignoreId = null): string
    {
        $base = Str::slug(trim($input), '-', 'vi');
        if ($base === '') {
            $base = 'item';
        }

        $candidate = Str::limit($base, 220, '');
        $suffix = 2;

        while (
            DB::table($table)
                ->where('slug', $candidate)
                ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $candidate = Str::limit($base, 210, '').'-'.$suffix;
            $suffix++;
        }

        return $candidate;
    }

    /** Strip unsafe scripts, event handlers, and javascript: URIs from stored article HTML. */
    public static function sanitizeRichHtml(string $html): string
    {
        $cleaned = preg_replace('/<\s*(script|style|object|embed|applet|form|input|button)[^>]*>.*?<\s*\/\s*\1\s*>/is', '', $html) ?? $html;
        $cleaned = preg_replace('/<\s*(script|style|object|embed|applet|form|input|button)[^>]*\/?>/is', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/\s+on[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/(href|src)\s*=\s*(["\'])\s*javascript:[^"\']*\2/i', '$1=$2#$2', $cleaned) ?? $cleaned;

        return trim($cleaned);
    }

    /** Check whether HTML body has visible text or embedded media (img/iframe/video/audio). */
    public static function hasMeaningfulHtmlContent(string $html): bool
    {
        if (trim(html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8')) !== '') {
            return true;
        }

        return preg_match('/<\s*(img|iframe|video|audio|embed|svg)\b/i', $html) === 1;
    }

    /** Convert standard YouTube links into /embed/ URLs while preserving direct MP4 URLs. */
    public static function normalizeVideoUrl(?string $url): ?string
    {
        $url = trim((string) $url);
        if ($url === '') {
            return null;
        }

        if (preg_match('#(?:youtube\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/)|youtu\.be/)([A-Za-z0-9_-]{11})#', $url, $m)) {
            return 'https://www.youtube.com/embed/'.$m[1];
        }

        return $url;
    }

    /** Build nested approved comment tree preserving chronological order. */
    public static function buildCommentTree(Collection $comments): array
    {
        $nodes = [];
        foreach ($comments as $comment) {
            $authorName = $comment->admin?->display_name
                ?? $comment->member?->full_name
                ?? $comment->guest_name
                ?? 'Độc giả';
            $authorRole = $comment->admin
                ? 'staff'
                : ($comment->member ? 'reader' : 'guest');

            $nodes[$comment->id] = [
                'id' => (int) $comment->id,
                'article_id' => (int) $comment->article_id,
                'parent_id' => $comment->parent_id ? (int) $comment->parent_id : null,
                'author_name' => $authorName,
                'author_role' => $authorRole,
                'content' => $comment->content,
                'created_at' => $comment->created_at?->toIso8601String(),
                'replies' => [],
            ];
        }

        $roots = [];
        foreach ($nodes as $id => &$node) {
            $parentId = $node['parent_id'];
            if ($parentId !== null) {
                if (isset($nodes[$parentId])) {
                    $nodes[$parentId]['replies'][] = &$node;
                }
                continue;
            }
            $roots[] = &$node;
        }
        unset($node);

        return $roots;
    }
}
