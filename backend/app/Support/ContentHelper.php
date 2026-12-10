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

    /** Strip unsafe scripts, event handlers, javascript: URIs, and broken crawler image/layout wrappers. */
    public static function sanitizeRichHtml(string $html): string
    {
        $cleaned = preg_replace('/<\s*(script|style|object|embed|applet|form|input|button)[^>]*>.*?<\s*\/\s*\1\s*>/is', '', $html) ?? $html;
        $cleaned = preg_replace('/<\s*(script|style|object|embed|applet|form|input|button)[^>]*\/?>/is', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/<\/?(?:meta|source)\b[^>]*>/i', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/<!--\[if[^\]]*\]>.*?<!\[endif\]-->/is', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/\s+on[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)/i', '', $cleaned) ?? $cleaned;
        $cleaned = preg_replace('/(href|src)\s*=\s*(["\'])\s*javascript:[^"\']*\2/i', '$1=$2#$2', $cleaned) ?? $cleaned;
        $cleaned = trim($cleaned);

        if ($cleaned === '' || ! str_contains($cleaned, '<')) {
            return $cleaned;
        }

        return self::normalizeMediaLayoutHtml($cleaned);
    }

    /** Normalize crawler <figure>, <picture>, lazy <img>, and inline box-breaking styles so media fits cleanly. */
    public static function normalizeMediaLayoutHtml(string $html): string
    {
        if (! class_exists(\DOMDocument::class)) {
            return $html;
        }

        $prevErrors = libxml_use_internal_errors(true);
        try {
            $dom = new \DOMDocument('1.0', 'UTF-8');
            $wrapped = '<?xml encoding="utf-8" ?><div id="__newsup_rte_root__">'.$html.'</div>';
            if (! @$dom->loadHTML($wrapped, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)) {
                return $html;
            }

            $xpath = new \DOMXPath($dom);
            $root = $dom->getElementById('__newsup_rte_root__');
            if (! $root) {
                return $html;
            }

            // Unwrap <picture> and <div class="fig-picture"> aspect-ratio wrappers
            foreach ($xpath->query('.//picture | .//div[contains(concat(" ", normalize-space(@class), " "), " fig-picture ")]', $root) ?: [] as $wrapper) {
                if (! $wrapper instanceof \DOMElement || ! $wrapper->parentNode) {
                    continue;
                }
                while ($wrapper->firstChild) {
                    $wrapper->parentNode->insertBefore($wrapper->firstChild, $wrapper);
                }
                $wrapper->parentNode->removeChild($wrapper);
            }

            // Unwrap redundant single-child <div> wrappers inside <figure>
            foreach ($xpath->query('.//figure/div', $root) ?: [] as $innerDiv) {
                if (! $innerDiv instanceof \DOMElement || ! $innerDiv->parentNode) {
                    continue;
                }
                if (str_contains((string) $innerDiv->getAttribute('class'), 'PhotoCMS_Author')) {
                    continue;
                }
                while ($innerDiv->firstChild) {
                    $innerDiv->parentNode->insertBefore($innerDiv->firstChild, $innerDiv);
                }
                $innerDiv->parentNode->removeChild($innerDiv);
            }

            // Deduplicate crawler captions repeated immediately after <figure>
            foreach ($xpath->query('.//figure', $root) ?: [] as $fig) {
                if (! $fig instanceof \DOMElement) {
                    continue;
                }
                $captionText = trim(preg_replace('/\s+/u', ' ', $xpath->evaluate('string(.//figcaption)', $fig)) ?? '');
                $authorText = trim(preg_replace('/\s+/u', ' ', $xpath->evaluate('string(.//*[contains(@class,"PhotoCMS_Author")])', $fig)) ?? '');
                $seen = array_filter([$captionText, $authorText], static fn ($t) => $t !== '');

                $fig->removeAttribute('data-size');
                $fig->removeAttribute('itemprop');
                $fig->removeAttribute('itemscope');
                $fig->removeAttribute('itemtype');
                $figStyle = (string) $fig->getAttribute('style');
                if ($figStyle !== '' && ! preg_match('/\bfloat\s*:\s*(left|right)\b/i', $figStyle)) {
                    $fig->removeAttribute('style');
                }

                $next = $fig->nextSibling;
                $hops = 0;
                while ($next && $hops < 4) {
                    $candidate = $next;
                    $next = $next->nextSibling;
                    if ($candidate->nodeType === XML_TEXT_NODE && trim($candidate->textContent) === '') {
                        continue;
                    }
                    $hops++;
                    if (! $candidate instanceof \DOMElement || strtolower($candidate->nodeName) !== 'p') {
                        break;
                    }
                    $pText = trim(preg_replace('/\s+/u', ' ', $candidate->textContent) ?? '');
                    if ($pText !== '' && in_array($pText, $seen, true)) {
                        $candidate->parentNode?->removeChild($candidate);
                    }
                }
            }

            // Normalize every <img>
            foreach ($xpath->query('.//img', $root) ?: [] as $img) {
                if (! $img instanceof \DOMElement) {
                    continue;
                }
                $realSrc = trim($img->getAttribute('data-src') ?: $img->getAttribute('data-original') ?: $img->getAttribute('data-lazy-src'));
                if ($realSrc === '') {
                    $srcset = trim($img->getAttribute('data-srcset') ?: $img->getAttribute('srcset'));
                    if ($srcset !== '' && preg_match('/^(https?:\/\/\S+)/i', $srcset, $sm)) {
                        $realSrc = $sm[1];
                    }
                }
                $currentSrc = trim($img->getAttribute('src'));
                $isPlaceholderSrc = $currentSrc === ''
                    || str_starts_with($currentSrc, 'data:image/gif')
                    || str_starts_with($currentSrc, 'data:image/svg')
                    || preg_match('#/thumb_w/\d{1,2}/#', $currentSrc) === 1;
                $chosen = ($realSrc !== '' && $isPlaceholderSrc) ? $realSrc : $currentSrc;
                if ($chosen === '' || str_starts_with($chosen, 'data:image/gif')) {
                    $img->parentNode?->removeChild($img);
                    continue;
                }
                $chosen = preg_replace('#/thumb_w/\d{1,2}/#', '/thumb_w/990/', $chosen) ?? $chosen;
                $img->setAttribute('src', html_entity_decode($chosen, ENT_QUOTES | ENT_HTML5, 'UTF-8'));

                foreach (['data-src', 'data-original', 'data-lazy-src', 'srcset', 'data-srcset', 'intrinsicsize', 'w', 'h', 'rel', 'photoid', 'data-nosnippet', 'data-track-content', 'data-content-name', 'data-content-piece', 'data-content-target', 'data-photo-id', 'data-width', 'data-height', 'data-custom-alt', 'fetchpriority'] as $attr) {
                    $img->removeAttribute($attr);
                }

                $isCustom = $img->getAttribute('data-custom-size') === '1';
                if (! $isCustom) {
                    $img->removeAttribute('width');
                    $img->removeAttribute('height');
                    $style = (string) $img->getAttribute('style');
                    if ($style !== '') {
                        $filtered = [];
                        foreach (explode(';', $style) as $decl) {
                            $decl = trim($decl);
                            if ($decl === '') {
                                continue;
                            }
                            $prop = strtolower(trim(strtok($decl, ':')));
                            if (in_array($prop, ['position', 'top', 'left', 'right', 'bottom', 'max-height', 'width', 'height'], true)) {
                                continue;
                            }
                            $filtered[] = $decl;
                        }
                        if ($filtered === []) {
                            $img->removeAttribute('style');
                        } else {
                            $img->setAttribute('style', implode('; ', $filtered));
                        }
                    }
                } else {
                    $style = (string) $img->getAttribute('style');
                    $cleanedStyle = preg_replace('/\bposition\s*:\s*[^;]+;?/i', '', $style) ?? $style;
                    if (trim($cleanedStyle) === '') {
                        $img->removeAttribute('style');
                    } else {
                        $img->setAttribute('style', trim($cleanedStyle));
                    }
                }
            }

            // Remove noisy hidden crawler player wrappers / fake icon overlays
            foreach ($xpath->query('.//*[contains(@class,"icon_blockvideo") or contains(@class,"bg_overlay_small") or contains(@class,"parser_title") or (contains(@class,"embed-container") and .//*[@style="display:none;"])]', $root) ?: [] as $noise) {
                $noise->parentNode?->removeChild($noise);
            }

            // Strip breaking position/padding-bottom inline styles on crawler divs
            foreach ($xpath->query('.//div[@style]', $root) ?: [] as $div) {
                if (! $div instanceof \DOMElement) {
                    continue;
                }
                $style = (string) $div->getAttribute('style');
                if (preg_match('/padding-bottom\s*:|position\s*:\s*absolute/i', $style)) {
                    $div->removeAttribute('style');
                }
            }

            $out = '';
            foreach ($root->childNodes as $child) {
                $out .= $dom->saveHTML($child);
            }

            return trim($out);
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($prevErrors);
        }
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
