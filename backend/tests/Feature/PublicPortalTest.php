<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Tests\Concerns\SeedsNewsupTestDatabase;
use Tests\TestCase;

class PublicPortalTest extends TestCase
{
    use SeedsNewsupTestDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->resetNewsupTestDatabase();
    }

    public function test_home_endpoint_returns_real_menu_hero_sections_sidebar_and_active_banners(): void
    {
        $res = $this->getJson('/api/v1/home');

        $res->assertOk()
            ->assertJsonPath('heroArticles.0.slug', 'general-motors-dua-colorado-toi-trien-lam-xe-do')
            ->assertJsonCount(1, 'heroArticles')
            ->assertJsonCount(2, 'hotArticles')
            ->assertJsonCount(1, 'banners.home_middle')
            ->assertJsonCount(1, 'banners.sidebar_top');

        $sections = collect($res->json('homeSections'))->keyBy('slug');
        $this->assertEquals(1, count($sections['tin-the-thao']['articles']));
    }

    public function test_category_endpoint_includes_child_category_articles_and_hides_drafts(): void
    {
        $res = $this->getJson('/api/v1/categories/tin-the-thao');

        $res->assertOk()
            ->assertJsonPath('category.slug', 'tin-the-thao')
            ->assertJsonPath('articles.data.0.slug', 'nhan-to-moi-cho-u23-viet-nam-truoc-giai-chau-a');

        $this->getJson('/api/v1/categories/chuyen-la')
            ->assertOk()
            ->assertJsonCount(0, 'articles.data');
    }

    public function test_article_detail_increments_view_count_and_blocks_draft_articles(): void
    {
        $this->getJson('/api/v1/articles/bai-viet-nhap-dang-soan')->assertNotFound();

        $res = $this->getJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do');
        $res->assertOk()
            ->assertJsonPath('article.view_count', 601)
            ->assertJsonPath('article.video_url', 'https://www.youtube.com/embed/rsCD_XoMLQE');

        $this->assertEquals(601, DB::table('articles')->where('id', 1)->value('view_count'));
    }

    public function test_search_uses_fulltext_and_short_like_fallback_without_returning_drafts(): void
    {
        $this->getJson('/api/v1/search?query=Colorado')
            ->assertOk()
            ->assertJsonPath('articles.data.0.id', 1);

        $this->getJson('/api/v1/search?query=nhap')
            ->assertOk()
            ->assertJsonCount(0, 'articles.data');

        $this->getJson('/api/v1/search?query=U23')
            ->assertOk()
            ->assertJsonPath('articles.data.0.id', 2);

        // Accent-insensitive & Vietnamese đ->d matching + non-contiguous multi-word matching
        $this->getJson('/api/v1/search?query=trien+lam+xe+do')
            ->assertOk()
            ->assertJsonPath('articles.data.0.id', 1);

        $this->getJson('/api/v1/search?query=General+Motors+Colorado')
            ->assertOk()
            ->assertJsonPath('articles.data.0.id', 1);

        // When Meilisearch driver is enabled but server is unreachable, search falls back cleanly to MySQL
        config([
            'scout.driver' => 'meilisearch',
            'scout.meilisearch.host' => 'http://127.0.0.1:59999',
        ]);
        $this->getJson('/api/v1/search?query=U23')
            ->assertOk()
            ->assertJsonPath('articles.data.0.id', 2);
    }

    public function test_guest_comment_validation_and_pending_workflow(): void
    {
        $this->postJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do/comments', [
            'guest_name' => '   ',
            'guest_email' => 'guest@example.com',
            'content' => 'Bình luận test',
        ])->assertStatus(422);

        $this->postJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do/comments', [
            'guest_name' => 'Minh Anh',
            'guest_email' => 'guest@example.com',
            'content' => '<script>alert(1)</script>Xe rất đẹp',
        ])->assertCreated()
            ->assertJsonPath('comment.status', 'pending');

        $this->assertEquals(0, DB::table('articles')->where('id', 1)->value('comment_count'));
    }

    public function test_newsletter_subscribe_handles_new_duplicate_and_reactivation(): void
    {
        $transport = app('mailer')->getSymfonyTransport();
        $transport->flush();

        $this->postJson('/api/v1/newsletter/subscribe', ['email' => 'Reader@Example.com'])
            ->assertCreated()
            ->assertJsonPath('subscriber.email', 'reader@example.com')
            ->assertJsonPath('subscriber.status', 'active');

        $this->assertCount(1, $transport->messages());
        $this->assertStringContainsString('Đăng ký nhận tin mới nhất', $transport->messages()[0]->getOriginalMessage()->getSubject());

        // Duplicate subscribe does not resend confirmation
        $this->postJson('/api/v1/newsletter/subscribe', ['email' => 'reader@example.com'])
            ->assertOk()
            ->assertJsonPath('subscriber.status', 'active');
        $this->assertCount(1, $transport->messages());

        $this->postJson('/api/v1/newsletter/subscribe', ['email' => 'second.reader@example.com'])
            ->assertCreated();
        $this->assertCount(2, $transport->messages());

        // Publishing an article notifies all active subscribers via 1 SMTP batch without rate-limit drop
        $editorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->assertOk()->json('token');

        $this->withToken($editorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Tin nóng bản tin mới nhất',
            'summary' => 'Tóm tắt tin mới',
            'content' => '<p>Nội dung bài báo mới</p>',
            'status' => 'published',
        ])->assertCreated();

        $this->assertCount(3, $transport->messages());
        $articleEmail = $transport->messages()[2]->getOriginalMessage();
        $this->assertStringContainsString('Tin nóng bản tin mới nhất', $articleEmail->getSubject());
        $recipientAddresses = array_merge(
            array_map(fn ($addr) => $addr->getAddress(), $articleEmail->getTo()),
            array_map(fn ($addr) => $addr->getAddress(), $articleEmail->getBcc())
        );
        $this->assertContains('reader@example.com', $recipientAddresses);
        $this->assertContains('second.reader@example.com', $recipientAddresses);
    }

    public function test_portal_cache_reduces_queries_and_invalidates_on_write_and_indexes_exist(): void
    {
        // First request warms cache; second request hits cache with zero SQL queries
        $this->getJson('/api/v1/home')->assertOk();

        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson('/api/v1/home')->assertOk();
        $cachedQueries = DB::getQueryLog();
        DB::disableQueryLog();
        $this->assertCount(0, $cachedQueries);

        // Article cache still keeps view_count incrementing cleanly per read
        $this->getJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do')
            ->assertOk()
            ->assertJsonPath('article.view_count', 601);
        $this->getJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do')
            ->assertOk()
            ->assertJsonPath('article.view_count', 602);

        // Model mutation invalidates cache automatically
        $beforeVer = \App\Support\PortalCache::version();
        \App\Models\SiteSetting::query()->updateOrCreate(
            ['setting_key' => 'site_tagline'],
            ['setting_value' => 'Updated Cache Tagline', 'is_public' => true]
        );
        $this->assertGreaterThan($beforeVer, \App\Support\PortalCache::version());
        $this->getJson('/api/v1/settings')
            ->assertOk()
            ->assertJsonPath('settings.site_tagline', 'Updated Cache Tagline');

        // Verify composite performance indexes exist on MySQL schema
        $indexes = collect(DB::select(
            "SELECT INDEX_NAME FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = ? AND INDEX_NAME IN (
                'idx_articles_status_del_pub',
                'idx_banners_active_order',
                'idx_comments_member_created',
                'idx_support_member_last',
                'idx_support_msg_unread',
                'idx_adminlogs_created'
            )",
            [DB::getDatabaseName()]
        ))->pluck('INDEX_NAME')->unique()->all();

        $this->assertCount(6, $indexes);
    }

    public function test_redis_view_counter_buffers_increments_and_flushes_to_mysql(): void
    {
        config(['cache.default' => 'redis']);

        $fakeRedis = \Mockery::mock();
        $fakeRedis->shouldReceive('incr')->once()->with('portal:article_views:delta:1')->andReturn(3);
        $fakeRedis->shouldReceive('sadd')->once()->with('portal:article_views:dirty', ['1'])->andReturn(1);
        $fakeRedis->shouldReceive('get')->once()->with('portal:article_views:delta:1')->andReturn('3');
        $fakeRedis->shouldReceive('spop')->twice()->with('portal:article_views:dirty')->andReturn('1', null);
        $fakeRedis->shouldReceive('getset')->once()->with('portal:article_views:delta:1', '0')->andReturn('3');

        \Illuminate\Support\Facades\Redis::shouldReceive('connection')
            ->with('cache')
            ->andReturn($fakeRedis);

        // Recording a view in Redis avoids touching MySQL directly
        $reported = \App\Support\ArticleViewCounter::recordView(1, 600);
        $this->assertSame(603, $reported);
        $this->assertSame(603, \App\Support\ArticleViewCounter::currentViews(1, 600));
        $this->assertEquals(600, DB::table('articles')->where('id', 1)->value('view_count'));

        // Flushing atomically drains Redis deltas back into MySQL
        $flushed = \App\Support\ArticleViewCounter::flush();
        $this->assertSame(['articles' => 1, 'views' => 3], $flushed);
        $this->assertEquals(603, DB::table('articles')->where('id', 1)->value('view_count'));
    }

    public function test_track_article_view_endpoint_increments_published_only(): void
    {
        $this->postJson('/api/v1/articles/bai-viet-nhap-dang-soan/view')
            ->assertNotFound();

        $this->postJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do/view')
            ->assertOk()
            ->assertJsonPath('view_count', 601);
    }
}
