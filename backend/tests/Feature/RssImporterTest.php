<?php

namespace Tests\Feature;

use App\Models\Article;
use App\Models\RssSource;
use App\Support\RssImporter;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use Tests\Concerns\SeedsNewsupTestDatabase;
use Tests\TestCase;

class RssImporterTest extends TestCase
{
    use SeedsNewsupTestDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->resetNewsupTestDatabase();
    }

    public function test_rss_url_validation_blocks_private_and_local_addresses(): void
    {
        foreach ([
            'http://localhost/feed.xml',
            'http://127.0.0.1:8000/rss',
            'http://169.254.169.254/latest/meta-data/',
            'https://intranet.local/news.rss',
            'ftp://example.com/feed.xml',
        ] as $unsafeUrl) {
            try {
                RssImporter::validateExternalUrl($unsafeUrl);
                $this->fail("Expected InvalidArgumentException for {$unsafeUrl}");
            } catch (InvalidArgumentException $e) {
                $this->assertNotEmpty($e->getMessage());
            }
        }

        RssImporter::validateExternalUrl('https://vnexpress.net/rss/tin-moi-nhat.rss');
        $this->assertTrue(true);
    }

    public function test_admin_can_create_and_fetch_rss_articles_with_deduplication(): void
    {
        $adminToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'avent.team@newsup.local',
            'password' => 'Newsup@2026',
        ])->assertOk()->json('token');

        $rssXml = <<<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>VnExpress - Số hóa</title>
    <item>
      <title>Chip AI thế hệ mới ra mắt tại Việt Nam</title>
      <description><![CDATA[<a href="https://vnexpress.net/chip-ai-the-he-moi-123.html"><img src="https://cdn.example.com/thumb-chip.jpg" /></a><br>Công nghệ xử lý AI tiết kiệm điện vừa được giới thiệu.]]></description>
      <pubDate>Wed, 09 Dec 2026 10:00:00 +0700</pubDate>
      <link>https://vnexpress.net/chip-ai-the-he-moi-123.html</link>
    </item>
  </channel>
</rss>
XML;

        $articleHtml = <<<'HTML'
<!doctype html>
<html>
<head>
  <meta property="og:image" content="https://cdn.example.com/og-chip.jpg" />
</head>
<body>
  <article class="fck_detail">
    <p>Mẫu chip AI thế hệ mới đạt hiệu năng gấp đôi so với thế hệ tiền nhiệm và tối ưu cho thiết bị biên.</p>
    <figure><img data-src="https://cdn.example.com/detail-chip.jpg" src="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==" /></figure>
    <p>Nhiều doanh nghiệp công nghệ trong nước đã thử nghiệm tích hợp vào hệ thống phân tích dữ liệu.</p>
    <script>alert("xss")</script>
  </article>
</body>
</html>
HTML;

        Http::fake([
            'https://vnexpress.net/rss/so-hoa.rss' => Http::response($rssXml, 200, ['Content-Type' => 'application/xml']),
            'https://vnexpress.net/chip-ai-the-he-moi-123.html' => Http::response($articleHtml, 200, ['Content-Type' => 'text/html']),
        ]);

        // Reject unsafe local RSS URL on create
        $this->withToken($adminToken)->postJson('/api/v1/admin/rss-sources', [
            'name' => 'Unsafe Local',
            'feed_url' => 'http://127.0.0.1/feed.xml',
            'category_id' => 1,
        ])->assertStatus(422);

        // Create valid RSS source
        $createRes = $this->withToken($adminToken)->postJson('/api/v1/admin/rss-sources', [
            'name' => 'VnExpress Số hóa',
            'feed_url' => 'https://vnexpress.net/rss/so-hoa.rss',
            'category_id' => 1,
            'default_status' => 'published',
            'fetch_full_content' => true,
            'max_items_per_run' => 5,
        ])->assertCreated();

        $sourceId = (int) $createRes->json('source.id');

        // First fetch imports 1 article cleanly and strips <script>
        $fetch1 = $this->withToken($adminToken)
            ->postJson("/api/v1/admin/rss-sources/{$sourceId}/fetch")
            ->assertOk()
            ->assertJsonPath('imported', 1)
            ->assertJsonPath('skipped', 0);

        $slug = (string) $fetch1->json('articles.0.slug');
        $article = Article::query()->where('slug', $slug)->first();
        $this->assertNotNull($article);
        $this->assertSame('published', $article->status);
        $this->assertSame('https://cdn.example.com/thumb-chip.jpg', $article->thumbnail_url);
        $this->assertStringContainsString('https://cdn.example.com/detail-chip.jpg', $article->content);
        $this->assertStringContainsString('Nguồn tổng hợp:', $article->content);
        $this->assertStringNotContainsString('<script>', $article->content);

        // Second fetch skips duplicate article cleanly
        $this->withToken($adminToken)
            ->postJson("/api/v1/admin/rss-sources/{$sourceId}/fetch")
            ->assertOk()
            ->assertJsonPath('imported', 0)
            ->assertJsonPath('skipped', 1);

        // Artisan command also runs cleanly with zero errors
        $this->artisan('news:fetch-rss')
            ->assertExitCode(0);

        $this->assertSame(1, RssSource::query()->findOrFail($sourceId)->imported_count);
    }
}
