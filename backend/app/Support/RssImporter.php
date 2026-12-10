<?php

namespace App\Support;

use App\Models\Admin;
use App\Models\Article;
use App\Models\RssSource;
use Carbon\Carbon;
use DOMDocument;
use DOMElement;
use DOMXPath;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use InvalidArgumentException;
use SimpleXMLElement;
use Throwable;

class RssImporter
{
    private const USER_AGENT = 'Mozilla/5.0 (compatible; NewsUpBot/1.0; +https://newsup.local)';

    /**
     * Validate that an external RSS or article URL is public HTTP/HTTPS and not pointing to local/private networks.
     */
    public static function validateExternalUrl(string $url): void
    {
        $url = trim($url);
        $parts = parse_url($url);
        if (! is_array($parts)) {
            throw new InvalidArgumentException('URL nguồn tin không hợp lệ.');
        }

        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = strtolower((string) ($parts['host'] ?? ''));
        if (! in_array($scheme, ['http', 'https'], true) || $host === '') {
            throw new InvalidArgumentException('Chỉ hỗ trợ đường dẫn HTTP hoặc HTTPS hợp lệ.');
        }

        if (
            $host === 'localhost'
            || $host === '0.0.0.0'
            || str_ends_with($host, '.local')
            || str_ends_with($host, '.internal')
        ) {
            throw new InvalidArgumentException('Không cho phép truy cập địa chỉ nội bộ.');
        }

        if (filter_var($host, FILTER_VALIDATE_IP)) {
            if (! filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                throw new InvalidArgumentException('Không cho phép truy cập IP mạng nội bộ hoặc IP đặc biệt.');
            }

            return;
        }

        if (app()->environment('testing')) {
            return;
        }

        $ips = @gethostbynamel($host);
        if (is_array($ips) && $ips !== []) {
            foreach ($ips as $ip) {
                if (! filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                    throw new InvalidArgumentException('Tên miền nguồn tin trỏ tới địa chỉ nội bộ không hợp lệ.');
                }
            }
        }
    }

    public static function normalizeSourceUrl(string $url): string
    {
        $trimmed = trim($url);
        $hashPos = strpos($trimmed, '#');
        if ($hashPos !== false) {
            $trimmed = substr($trimmed, 0, $hashPos);
        }

        return rtrim($trimmed, '/');
    }

    /**
     * Fetch and import new articles from all active RSS sources.
     *
     * @return array{sources: int, imported: int, skipped: int, errors: list<string>}
     */
    public static function importAllActive(): array
    {
        $sources = RssSource::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->get();

        $totalImported = 0;
        $totalSkipped = 0;
        $errors = [];

        foreach ($sources as $source) {
            $res = self::importSource($source, false);
            $totalImported += $res['imported'];
            $totalSkipped += $res['skipped'];
            if ($res['error'] !== null) {
                $errors[] = "{$source->name}: {$res['error']}";
            }
        }

        if ($totalImported > 0) {
            PortalCache::invalidate();
        }

        return [
            'sources' => $sources->count(),
            'imported' => $totalImported,
            'skipped' => $totalSkipped,
            'errors' => $errors,
        ];
    }

    /**
     * Fetch and import new articles for one RSS source.
     *
     * @return array{imported: int, skipped: int, articles: list<array{id: int, title: string, slug: string}>, error: ?string}
     */
    public static function importSource(RssSource $source, bool $invalidateCache = true): array
    {
        $imported = 0;
        $skipped = 0;
        $createdArticles = [];

        try {
            self::validateExternalUrl($source->feed_url);

            $response = Http::timeout(12)
                ->withHeaders([
                    'User-Agent' => self::USER_AGENT,
                    'Accept' => 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
                ])
                ->get($source->feed_url);

            if (! $response->successful()) {
                throw new InvalidArgumentException("Máy chủ nguồn trả về mã lỗi HTTP {$response->status()}.");
            }

            $items = self::parseFeedItems($response->body(), max(1, min(20, (int) $source->max_items_per_run)));
            $fallbackAdminId = $source->author_id ?: Admin::query()->orderBy('id')->value('id');

            foreach ($items as $item) {
                $normalizedUrl = self::normalizeSourceUrl($item['link']);
                if ($normalizedUrl === '' || $item['title'] === '') {
                    continue;
                }

                $sourceHash = hash('sha256', mb_strtolower($normalizedUrl, 'UTF-8'));
                if (Article::withTrashed()->where('source_hash', $sourceHash)->exists()) {
                    $skipped++;
                    continue;
                }

                $thumbnail = $item['thumbnail'];
                $contentHtml = $item['description_html'];

                if ($source->fetch_full_content) {
                    $extracted = self::extractFullArticle(
                        $normalizedUrl,
                        $contentHtml,
                        $thumbnail,
                        $source->name
                    );
                    $contentHtml = $extracted['content'];
                    if (! $thumbnail && $extracted['thumbnail']) {
                        $thumbnail = $extracted['thumbnail'];
                    }
                } else {
                    $contentHtml = self::appendAttribution($contentHtml, $normalizedUrl, $source->name);
                }

                $contentHtml = ContentHelper::sanitizeRichHtml($contentHtml);
                if (! ContentHelper::hasMeaningfulHtmlContent($contentHtml)) {
                    $summaryFallback = e($item['summary'] ?: $item['title']);
                    $contentHtml = self::appendAttribution("<p>{$summaryFallback}</p>", $normalizedUrl, $source->name);
                }

                $status = $source->default_status === Article::STATUS_DRAFT
                    ? Article::STATUS_DRAFT
                    : Article::STATUS_PUBLISHED;
                $publishedAt = $status === Article::STATUS_PUBLISHED
                    ? ($item['published_at'] ?? now())
                    : null;

                $article = Article::query()->create([
                    'category_id' => $source->category_id,
                    'author_id' => $fallbackAdminId,
                    'updated_by' => $fallbackAdminId,
                    'title' => Str::limit($item['title'], 250, ''),
                    'slug' => ContentHelper::uniqueSlug('articles', $item['title']),
                    'summary' => $item['summary'] !== '' ? Str::limit($item['summary'], 420, '...') : null,
                    'content' => $contentHtml,
                    'thumbnail_url' => $thumbnail ? Str::limit($thumbnail, 500, '') : null,
                    'seo_title' => Str::limit($item['title'], 250, ''),
                    'seo_description' => $item['summary'] !== '' ? Str::limit($item['summary'], 480, '...') : null,
                    'status' => $status,
                    'is_featured' => false,
                    'featured_order' => 9999,
                    'category_order' => 9999,
                    'is_hot' => false,
                    'hot_order' => 9999,
                    'view_count' => 0,
                    'comment_count' => 0,
                    'published_at' => $publishedAt,
                    'source_url' => Str::limit($normalizedUrl, 700, ''),
                    'source_hash' => $sourceHash,
                    'source_name' => Str::limit($source->name, 120, ''),
                ]);

                $imported++;
                $createdArticles[] = [
                    'id' => (int) $article->id,
                    'title' => $article->title,
                    'slug' => $article->slug,
                ];
            }

            $source->forceFill([
                'last_fetched_at' => now(),
                'last_status' => 'ok',
                'last_message' => "Lấy mới {$imported} bài, bỏ qua {$skipped} bài trùng.",
                'imported_count' => (int) $source->imported_count + $imported,
            ])->save();

            if ($invalidateCache && $imported > 0) {
                PortalCache::invalidate();
            }

            return [
                'imported' => $imported,
                'skipped' => $skipped,
                'articles' => $createdArticles,
                'error' => null,
            ];
        } catch (Throwable $e) {
            $message = Str::limit($e->getMessage(), 480, '...');
            $source->forceFill([
                'last_fetched_at' => now(),
                'last_status' => 'error',
                'last_message' => $message,
            ])->save();

            return [
                'imported' => $imported,
                'skipped' => $skipped,
                'articles' => $createdArticles,
                'error' => $message,
            ];
        }
    }

    /**
     * Parse RSS 2.0 or Atom XML string into normalized feed entries.
     *
     * @return list<array{title: string, link: string, summary: string, description_html: string, thumbnail: ?string, published_at: ?Carbon}>
     */
    public static function parseFeedItems(string $xmlContent, int $limit = 5): array
    {
        $prevUseErrors = libxml_use_internal_errors(true);
        try {
            $xml = simplexml_load_string($xmlContent, SimpleXMLElement::class, LIBXML_NOCDATA | LIBXML_NONET);
            if (! $xml instanceof SimpleXMLElement) {
                throw new InvalidArgumentException('Nội dung XML RSS/Atom không hợp lệ.');
            }

            $items = [];
            $namespaces = $xml->getNamespaces(true);

            // Standard RSS 2.0 (<rss><channel><item>)
            if (isset($xml->channel->item)) {
                foreach ($xml->channel->item as $node) {
                    $title = trim(html_entity_decode((string) $node->title, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
                    $link = trim((string) $node->link);
                    $rawDesc = (string) $node->description;
                    $contentEncoded = '';
                    if (isset($namespaces['content'])) {
                        $contentNs = $node->children($namespaces['content']);
                        if (isset($contentNs->encoded)) {
                            $contentEncoded = (string) $contentNs->encoded;
                        }
                    }

                    $thumbnail = self::extractThumbnailFromRssNode($node, $namespaces, $contentEncoded !== '' ? $contentEncoded : $rawDesc);
                    $pubDate = self::parseDate((string) $node->pubDate);
                    $summary = self::cleanSummaryText($rawDesc);
                    $descHtml = self::cleanDescriptionHtml($contentEncoded !== '' ? $contentEncoded : $rawDesc, $summary);

                    $items[] = [
                        'title' => $title,
                        'link' => $link,
                        'summary' => $summary,
                        'description_html' => $descHtml,
                        'thumbnail' => $thumbnail,
                        'published_at' => $pubDate,
                    ];

                    if (count($items) >= $limit) {
                        break;
                    }
                }

                return $items;
            }

            // Atom (<feed><entry>)
            if (isset($xml->entry)) {
                foreach ($xml->entry as $entry) {
                    $title = trim(html_entity_decode((string) $entry->title, ENT_QUOTES | ENT_HTML5, 'UTF-8'));
                    $link = '';
                    foreach ($entry->link as $lnk) {
                        $attrs = $lnk->attributes();
                        $rel = (string) ($attrs['rel'] ?? 'alternate');
                        if ($rel === 'alternate' || $link === '') {
                            $link = trim((string) ($attrs['href'] ?? ''));
                        }
                    }

                    $rawContent = (string) ($entry->content ?: $entry->summary);
                    $thumbnail = self::extractThumbnailFromHtml($rawContent);
                    $summary = self::cleanSummaryText((string) ($entry->summary ?: $rawContent));
                    $descHtml = self::cleanDescriptionHtml($rawContent, $summary);
                    $pubDate = self::parseDate((string) ($entry->published ?: $entry->updated));

                    $items[] = [
                        'title' => $title,
                        'link' => $link,
                        'summary' => $summary,
                        'description_html' => $descHtml,
                        'thumbnail' => $thumbnail,
                        'published_at' => $pubDate,
                    ];

                    if (count($items) >= $limit) {
                        break;
                    }
                }
            }

            return $items;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($prevUseErrors);
        }
    }

    private static function extractThumbnailFromRssNode(SimpleXMLElement $node, array $namespaces, string $html): ?string
    {
        if (isset($node->enclosure)) {
            foreach ($node->enclosure as $enc) {
                $attrs = $enc->attributes();
                $url = trim((string) ($attrs['url'] ?? ''));
                $type = strtolower((string) ($attrs['type'] ?? ''));
                if ($url !== '' && ($type === '' || str_starts_with($type, 'image/'))) {
                    return $url;
                }
            }
        }

        if (isset($namespaces['media'])) {
            $media = $node->children($namespaces['media']);
            foreach (['content', 'thumbnail'] as $tag) {
                if (isset($media->{$tag})) {
                    $attrs = $media->{$tag}->attributes();
                    $url = trim((string) ($attrs['url'] ?? ''));
                    if ($url !== '') {
                        return $url;
                    }
                }
            }
        }

        return self::extractThumbnailFromHtml($html);
    }

    private static function extractThumbnailFromHtml(string $html): ?string
    {
        if (preg_match('/<img[^>]+(?:data-src|data-original|src)=["\']([^"\']+)["\']/i', $html, $m)) {
            $src = html_entity_decode(trim($m[1]), ENT_QUOTES | ENT_HTML5, 'UTF-8');
            if ($src !== '' && ! str_starts_with($src, 'data:')) {
                return $src;
            }
        }

        return null;
    }

    private static function cleanSummaryText(string $html): string
    {
        $stripped = trim(preg_replace('/\s+/u', ' ', html_entity_decode(strip_tags($html), ENT_QUOTES | ENT_HTML5, 'UTF-8')) ?? '');

        return $stripped;
    }

    private static function cleanDescriptionHtml(string $html, string $summary): string
    {
        $trimmed = trim($html);
        if ($trimmed === '') {
            return $summary !== '' ? '<p>'.e($summary).'</p>' : '';
        }

        // Remove RSS wrapper anchor around tiny thumbnail while keeping readable paragraph
        $noLeadThumbLink = preg_replace('/^\s*<a[^>]*>\s*<img[^>]*>\s*<\/a>(?:\s*<\/br>|\s*<br\s*\/?>)*/is', '', $trimmed) ?? $trimmed;
        if (ContentHelper::hasMeaningfulHtmlContent($noLeadThumbLink)) {
            return trim($noLeadThumbLink);
        }

        return $summary !== '' ? '<p>'.e($summary).'</p>' : $trimmed;
    }

    /**
     * Fetch the target article HTML page and extract clean readable paragraphs & images.
     *
     * @return array{content: string, thumbnail: ?string}
     */
    private static function extractFullArticle(
        string $articleUrl,
        string $fallbackHtml,
        ?string $fallbackThumbnail,
        string $sourceName
    ): array {
        try {
            self::validateExternalUrl($articleUrl);
            $res = Http::timeout(10)
                ->withHeaders([
                    'User-Agent' => self::USER_AGENT,
                    'Accept' => 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
                ])
                ->get($articleUrl);

            if (! $res->successful()) {
                return [
                    'content' => self::appendAttribution($fallbackHtml, $articleUrl, $sourceName),
                    'thumbnail' => $fallbackThumbnail,
                ];
            }

            $html = $res->body();
            if (trim($html) === '') {
                return [
                    'content' => self::appendAttribution($fallbackHtml, $articleUrl, $sourceName),
                    'thumbnail' => $fallbackThumbnail,
                ];
            }

            $prevErrors = libxml_use_internal_errors(true);
            $dom = new DOMDocument('1.0', 'UTF-8');
            @$dom->loadHTML('<?xml encoding="utf-8" ?>'.$html, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
            libxml_clear_errors();
            libxml_use_internal_errors($prevErrors);

            $xpath = new DOMXPath($dom);

            $ogThumbnail = $fallbackThumbnail;
            if (! $ogThumbnail) {
                $metaNodes = $xpath->query('//meta[@property="og:image"]/@content | //meta[@name="twitter:image"]/@content');
                if ($metaNodes && $metaNodes->length > 0) {
                    $candidate = trim((string) $metaNodes->item(0)?->nodeValue);
                    if ($candidate !== '' && ! str_starts_with($candidate, 'data:')) {
                        $ogThumbnail = self::resolveUrl($candidate, $articleUrl);
                    }
                }
            }

            // Remove noisy non-article DOM blocks
            foreach ($xpath->query('//script|//style|//nav|//header|//footer|//aside|//form|//noscript|//*[contains(@class,"box_comment")]|//*[contains(@class,"related")]|//*[contains(@class,"tinlienquan")]|//*[contains(@class,"social")]|//*[contains(@class,"breadcrumb")]') ?: [] as $noise) {
                $noise->parentNode?->removeChild($noise);
            }

            $selectors = [
                '//article[contains(@class,"fck_detail")]',
                '//*[contains(@class,"maincontent")]',
                '//*[contains(@class,"detail-content")]',
                '//*[contains(@class,"singular-content")]',
                '//*[@itemprop="articleBody"]',
                '//article',
                '//main',
            ];

            $bodyNode = null;
            foreach ($selectors as $query) {
                $found = $xpath->query($query);
                if ($found && $found->length > 0) {
                    $candidate = $found->item(0);
                    if ($candidate && mb_strlen(trim($candidate->textContent)) >= 120) {
                        $bodyNode = $candidate;
                        break;
                    }
                }
            }

            if ($bodyNode) {
                $extractedHtml = self::serializeCleanArticleNode($dom, $bodyNode, $articleUrl);
                if (mb_strlen(trim(strip_tags($extractedHtml))) >= 120) {
                    return [
                        'content' => self::appendAttribution($extractedHtml, $articleUrl, $sourceName),
                        'thumbnail' => $ogThumbnail,
                    ];
                }
            }
        } catch (Throwable) {
            // Fall back cleanly to RSS summary HTML
        }

        return [
            'content' => self::appendAttribution($fallbackHtml, $articleUrl, $sourceName),
            'thumbnail' => $fallbackThumbnail,
        ];
    }

    private static function serializeCleanArticleNode(DOMDocument $dom, \DOMNode $root, string $baseUrl): string
    {
        $xpath = new DOMXPath($dom);

        // Remove <meta> tags and unwrap HTML5 <source> / <picture> / .fig-picture wrappers without losing nested <img>
        foreach ($xpath->query('.//meta', $root) ?: [] as $metaTag) {
            $metaTag->parentNode?->removeChild($metaTag);
        }

        foreach ($xpath->query('.//source | .//picture | .//div[contains(concat(" ", normalize-space(@class), " "), " fig-picture ")]', $root) ?: [] as $wrapper) {
            if (! $wrapper instanceof DOMElement || ! $wrapper->parentNode) {
                continue;
            }
            while ($wrapper->firstChild) {
                $wrapper->parentNode->insertBefore($wrapper->firstChild, $wrapper);
            }
            $wrapper->parentNode->removeChild($wrapper);
        }

        foreach ($xpath->query('.//img', $root) ?: [] as $img) {
            if (! $img instanceof DOMElement) {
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
            $img->setAttribute('src', self::resolveUrl(html_entity_decode($chosen, ENT_QUOTES | ENT_HTML5, 'UTF-8'), $baseUrl));
            $img->removeAttribute('data-src');
            $img->removeAttribute('data-original');
            $img->removeAttribute('data-lazy-src');
            $img->removeAttribute('srcset');
            $img->removeAttribute('data-srcset');
            $img->removeAttribute('width');
            $img->removeAttribute('height');
            $img->removeAttribute('style');
        }

        $chunks = [];
        foreach ($xpath->query('.//p|.//h2|.//h3|.//figure|.//blockquote|.//ul|.//ol', $root) ?: [] as $el) {
            if ($el->parentNode && in_array(strtolower($el->parentNode->nodeName), ['figure', 'blockquote', 'ul', 'ol'], true)) {
                continue;
            }
            $text = trim($el->textContent);
            $hasImg = $xpath->query('.//img', $el)?->length > 0;
            if ($text === '' && ! $hasImg) {
                continue;
            }
            $html = $dom->saveHTML($el);
            if ($html) {
                $chunks[] = $html;
            }
        }

        if ($chunks !== []) {
            return implode("\n", $chunks);
        }

        return (string) $dom->saveHTML($root);
    }

    private static function resolveUrl(string $target, string $baseUrl): string
    {
        if (preg_match('#^https?://#i', $target)) {
            return $target;
        }
        $base = parse_url($baseUrl);
        if (! is_array($base) || empty($base['scheme']) || empty($base['host'])) {
            return $target;
        }
        $origin = $base['scheme'].'://'.$base['host'].(isset($base['port']) ? ':'.$base['port'] : '');
        if (str_starts_with($target, '//')) {
            return $base['scheme'].':'.$target;
        }
        if (str_starts_with($target, '/')) {
            return $origin.$target;
        }

        return $origin.'/'.ltrim($target, './');
    }

    private static function appendAttribution(string $html, string $sourceUrl, string $sourceName): string
    {
        $safeUrl = e($sourceUrl);
        $safeName = e($sourceName);
        $footer = "<p><em>Nguồn tổng hợp: <a href=\"{$safeUrl}\" target=\"_blank\" rel=\"noopener noreferrer nofollow\">{$safeName}</a></em></p>";

        return trim($html)."\n".$footer;
    }

    private static function parseDate(string $raw): ?Carbon
    {
        $trimmed = trim($raw);
        if ($trimmed === '') {
            return null;
        }
        try {
            return Carbon::parse($trimmed);
        } catch (Throwable) {
            return null;
        }
    }
}
