<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\SeedsNewsupTestDatabase;
use Tests\TestCase;

class CmsWorkflowTest extends TestCase
{
    use SeedsNewsupTestDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->resetNewsupTestDatabase();
    }

    public function test_author_creates_draft_editor_publishes_with_tags_and_pins_to_hero(): void
    {
        $authorToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->json('token');

        Storage::fake('public');
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC');
        $uploadRes = $this->withToken($authorToken)->postJson('/api/v1/admin/upload', [
            'file' => UploadedFile::fake()->createWithContent('hero-new.png', $pngBytes),
        ])->assertCreated();

        $imgUrl = $uploadRes->json('url');

        $richHtml = '<figure style="margin:16px auto;max-width:100%;text-align:center;"><img src="'
            .$imgUrl
            .'" alt="Ảnh minh họa" referrerpolicy="no-referrer" data-custom-size="1" style="width:480px;max-width:100%;height:auto;" /><figcaption>Chú thích ảnh</figcaption></figure><p>Nội dung chi tiết bài mới</p>';

        $createRes = $this->withToken($authorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Tin mới viết thật',
            'summary' => 'Mô tả ngắn',
            'content' => $richHtml,
            'thumbnail_url' => $imgUrl,
            'video_url' => 'https://www.youtube.com/watch?v=rsCD_XoMLQE',
            'tags' => ['Chuyện lạ', 'Đời sống'],
        ])->assertCreated()
            ->assertJsonPath('article.status', 'draft')
            ->assertJsonPath('article.thumbnail_url', $imgUrl);

        $savedContent = (string) $createRes->json('article.content');
        $this->assertStringContainsString($imgUrl, $savedContent);
        $this->assertStringContainsString('data-custom-size="1"', $savedContent);
        $this->assertStringContainsString('Chú thích ảnh', $savedContent);

        $articleId = $createRes->json('article.id');

        $editorToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($editorToken)->patchJson("/api/v1/admin/articles/{$articleId}/publish", [
            'status' => 'published',
            'is_featured' => true,
            'is_hot' => true,
        ])->assertOk()
            ->assertJsonPath('article.status', 'published')
            ->assertJsonPath('article.is_featured', true)
            ->assertJsonPath('article.featured_order', 9999)
            ->assertJsonPath('article.hot_order', 9999);

        $this->getJson('/api/v1/articles/tin-moi-viet-that')
            ->assertOk()
            ->assertJsonPath('article.video_url', 'https://www.youtube.com/embed/rsCD_XoMLQE')
            ->assertJsonCount(2, 'tags');
    }

    public function test_comment_moderation_and_reply_keep_comment_count_synced(): void
    {
        $guestCmt = $this->postJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do/comments', [
            'guest_name' => 'Thanh Bình',
            'guest_email' => 'binh@example.com',
            'content' => 'Xe quá chất!',
        ])->assertCreated();

        $commentId = $guestCmt->json('comment.id');

        $editorToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->json('token');

        // Pending comment cannot be hidden or replied to before approval
        $this->withToken($editorToken)->patchJson("/api/v1/admin/comments/{$commentId}/moderate", [
            'status' => 'hidden',
        ])->assertStatus(422);

        $this->withToken($editorToken)->postJson("/api/v1/admin/comments/{$commentId}/reply", [
            'content' => 'Trả lời trước khi duyệt sẽ bị chặn.',
        ])->assertStatus(422);

        $this->withToken($editorToken)->patchJson("/api/v1/admin/comments/{$commentId}/moderate", [
            'status' => 'approved',
        ])->assertOk();

        $this->assertEquals(1, DB::table('articles')->where('id', 1)->value('comment_count'));

        // Approved comment cannot be rejected anymore
        $this->withToken($editorToken)->patchJson("/api/v1/admin/comments/{$commentId}/moderate", [
            'status' => 'rejected',
        ])->assertStatus(422);

        $this->withToken($editorToken)->postJson("/api/v1/admin/comments/{$commentId}/reply", [
            'content' => 'Cảm ơn bạn đã quan tâm.',
        ])->assertCreated();

        $this->assertEquals(2, DB::table('articles')->where('id', 1)->value('comment_count'));

        $this->getJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do')
            ->assertOk()
            ->assertJsonCount(1, 'comments')
            ->assertJsonCount(1, 'comments.0.replies');

        $this->withToken($editorToken)->patchJson("/api/v1/admin/comments/{$commentId}/moderate", [
            'status' => 'hidden',
        ])->assertOk();

        // Hidden parent hides its child replies from the public tree, so visible count drops to 0
        $this->assertEquals(0, DB::table('articles')->where('id', 1)->value('comment_count'));

        // Hidden parent comment's reply must not leak as a root comment on public endpoint
        $this->getJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do')
            ->assertOk()
            ->assertJsonCount(0, 'comments');

        $this->withToken($editorToken)->patchJson("/api/v1/admin/comments/{$commentId}/moderate", [
            'status' => 'approved',
        ])->assertOk();

        $this->assertEquals(2, DB::table('articles')->where('id', 1)->value('comment_count'));
    }

    public function test_category_cycle_and_restrict_delete_guards(): void
    {
        $editorToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->json('token');

        $this->withToken($editorToken)->putJson('/api/v1/admin/categories/5', [
            'name' => 'Thể thao',
            'parent_id' => 6,
        ])->assertStatus(422);

        // Parent category with active child (category 5 has child 6) cannot be deleted
        $this->withToken($editorToken)->deleteJson('/api/v1/admin/categories/5')
            ->assertStatus(422);

        $this->withToken($editorToken)->deleteJson('/api/v1/admin/categories/1')
            ->assertStatus(422);
    }

    public function test_admin_can_manage_banners_tags_users_and_newsletter(): void
    {
        $adminToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'avent.team@newsup.local',
            'password' => 'Newsup@2026',
        ])->json('token');

        $tag = $this->withToken($adminToken)->postJson('/api/v1/admin/tags', [
            'name' => 'Xe độ',
        ])->assertCreated()->json('tag');

        $this->withToken($adminToken)->putJson("/api/v1/admin/tags/{$tag['id']}", [
            'name' => 'Xe độ 2026',
        ])->assertOk();

        $banner = $this->withToken($adminToken)->postJson('/api/v1/admin/banners', [
            'title' => 'Banner Test',
            'image_url' => '/storage/uploads/test.jpg',
            'target_url' => 'https://example.com',
            'position' => 'sidebar_top',
            'display_order' => 1,
            'is_active' => true,
        ])->assertCreated()->json('banner');

        $this->withToken($adminToken)->putJson("/api/v1/admin/banners/{$banner['id']}", [
            'is_active' => false,
        ])->assertOk();

        $sub = $this->postJson('/api/v1/newsletter/subscribe', [
            'email' => 'member@example.com',
        ])->assertCreated()->json('subscriber');

        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)->patchJson("/api/v1/admin/newsletter/{$sub['id']}", [
            'status' => 'unsubscribed',
        ])->assertOk()->assertJsonPath('subscriber.status', 'unsubscribed');

        $this->withToken($adminToken)->deleteJson('/api/v1/admin/users/2')
            ->assertStatus(422);
    }

    public function test_article_placement_map_and_hero_left_right_slot_assignment(): void
    {
        $editorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->assertOk()->json('token');

        $authorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        // Author without articles.update cannot modify Hero slots
        $this->withToken($authorToken)->postJson('/api/v1/admin/articles/assign-hero-slot', [
            'article_id' => 2,
            'slot' => 6,
        ])->assertStatus(403);

        $this->app['auth']->forgetGuards();
        $placement = $this->withToken($editorToken)->getJson('/api/v1/admin/articles/placement')
            ->assertOk()
            ->assertJsonCount(5, 'hero.left')
            ->assertJsonPath('hero.left.0.article.id', 1)
            ->assertJsonPath('hero.right_1.slot', 6)
            ->assertJsonPath('hero.right_2.slot', 7)
            ->assertJsonPath('most_viewed.limit', 6)
            ->assertJsonPath('latest.limit', 6);

        $this->assertNotEmpty($placement->json('most_viewed.items'));
        $this->assertNotEmpty($placement->json('latest.items'));
        $this->assertNotEmpty($placement->json('sections'));

        // Cannot assign draft article #3 into Hero slot 6
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-hero-slot', [
            'article_id' => 3,
            'slot' => 6,
        ])->assertStatus(422);

        // Cannot hide a draft article (only already-published articles can be hidden)
        $this->withToken($editorToken)->patchJson('/api/v1/admin/articles/3/publish', [
            'status' => 'hidden',
        ])->assertStatus(422);

        // Publishing draft #3 directly into Right Banner 1 (slot 6) immediately surfaces it on /home
        $this->withToken($editorToken)->patchJson('/api/v1/admin/articles/3/publish', [
            'status' => 'published',
            'is_featured' => true,
            'featured_order' => 6,
            'is_hot' => true,
        ])->assertOk()
            ->assertJsonPath('article.status', 'published')
            ->assertJsonPath('article.featured_order', 6);

        $homeHeroIds = collect($this->getJson('/api/v1/home')->assertOk()->json('heroArticles'))->pluck('id')->all();
        $this->assertContains(3, $homeHeroIds);

        // Now that #3 is published, hiding #3 succeeds and removes it from /home & Hero/Hot
        $this->withToken($editorToken)->patchJson('/api/v1/admin/articles/3/publish', [
            'status' => 'hidden',
        ])->assertOk()
            ->assertJsonPath('article.status', 'hidden')
            ->assertJsonPath('article.is_featured', false)
            ->assertJsonPath('article.is_hot', false);

        $homeHeroIdsAfterHide = collect($this->getJson('/api/v1/home')->assertOk()->json('heroArticles'))->pluck('id')->all();
        $this->assertNotContains(3, $homeHeroIdsAfterHide);

        // Assign published article #2 to Hero Phải - Banner 1 (slot 6) replaces #3 cleanly
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-hero-slot', [
            'article_id' => 2,
            'slot' => 6,
        ])->assertOk()
            ->assertJsonPath('placement.hero.right_1.article.id', 2)
            ->assertJsonPath('placement.hero.left.0.article.id', 1);

        // Swap Hero Phải - Banner 1 (6) with Hero Phải - Banner 2 (7)
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-hero-slot', [
            'action' => 'swap',
            'slot' => 6,
            'target_slot' => 7,
        ])->assertOk()
            ->assertJsonPath('placement.hero.right_2.article.id', 2)
            ->assertJsonPath('placement.hero.right_1.article', null);
    }

    public function test_category_slot_reordering_other_categories_and_quick_thumbnail_sync(): void
    {
        $editorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->assertOk()->json('token');

        $authorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk()->json('token');

        // Publish draft #3 (Chuyện lạ) and create another published article in Chuyện lạ
        $this->app['auth']->forgetGuards();
        $this->withToken($editorToken)->patchJson('/api/v1/admin/articles/3/publish', [
            'status' => 'published',
        ])->assertOk();

        $art4Id = $this->withToken($editorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Bài Chuyện lạ số 2',
            'content' => '<p>Nội dung chuyện lạ 2</p>',
            'status' => 'published',
        ])->assertCreated()->json('article.id');

        // Even if a child category has show_on_home=1, it must still appear in other_categories (never dropped)
        DB::table('categories')->where('id', 6)->update(['show_on_home' => 1]);

        // Placement includes home `sections`, all `other_categories` (Tin tức + Bóng đá Việt Nam), and full `subpage_sidebar`
        $placement = $this->withToken($editorToken)->getJson('/api/v1/admin/articles/placement')
            ->assertOk()
            ->assertJsonPath('subpage_sidebar.video.id', 1)
            ->assertJsonPath('subpage_sidebar.video_count', 1);
        $otherSlugs = collect($placement->json('other_categories'))->pluck('slug')->all();
        $this->assertContains('tin-tuc', $otherSlugs);
        $this->assertContains('bong-da-viet-nam', $otherSlugs);
        $this->assertNotEmpty($placement->json('subpage_sidebar.featured'));
        $this->assertNotEmpty($placement->json('subpage_sidebar.latest'));
        $this->assertNotEmpty($placement->json('subpage_sidebar.sidebar_banners'));
        $this->assertIsInt($placement->json('subpage_sidebar.active_subscribers'));

        // Assign #3 into slot #1 and $art4Id into slot #2 of Chuyện lạ, then swap 1 <-> 2
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-category-slot', [
            'action' => 'assign',
            'category_id' => 2,
            'article_id' => 3,
            'slot' => 1,
        ])->assertOk();

        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-category-slot', [
            'action' => 'swap',
            'category_id' => 2,
            'slot' => 1,
            'target_slot' => 2,
        ])->assertOk();

        // Public /home and /categories/chuyen-la reflect the exact swapped order: [$art4Id, 3]
        $homeStrange = collect($this->getJson('/api/v1/home')->assertOk()->json('homeSections'))
            ->firstWhere('slug', 'chuyen-la');
        $this->assertEquals($art4Id, $homeStrange['articles'][0]['id']);
        $this->assertEquals(3, $homeStrange['articles'][1]['id']);

        $catStrange = $this->getJson('/api/v1/categories/chuyen-la')->assertOk();
        $this->assertEquals($art4Id, $catStrange->json('articles.data.0.id'));
        $this->assertEquals(3, $catStrange->json('articles.data.1.id'));

        // Assign published article #2 into non-home category Tin tức (id=1) slot #1 -> moves & orders #1 on /categories/tin-tuc
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-category-slot', [
            'action' => 'assign',
            'category_id' => 1,
            'article_id' => 2,
            'slot' => 1,
        ])->assertOk();

        $catNews = $this->getJson('/api/v1/categories/tin-tuc')->assertOk();
        $this->assertEquals(2, $catNews->json('articles.data.0.id'));
        $this->assertEquals(1, $catNews->json('articles.data.1.id'));

        // Author cannot modify category slots (403) or change thumbnail of published article (403)
        $this->app['auth']->forgetGuards();
        $this->withToken($authorToken)->postJson('/api/v1/admin/articles/assign-category-slot', [
            'category_id' => 2,
            'article_id' => 3,
            'slot' => 1,
        ])->assertStatus(403);

        $this->withToken($authorToken)->postJson('/api/v1/admin/articles/1/thumbnail', [
            'thumbnail_url' => 'https://example.com/blocked.jpg',
        ])->assertStatus(403);

        // Editor replaces thumbnail via direct image file upload -> updates DB, Media, placement, and /home immediately
        Storage::fake('public');
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC');
        $this->app['auth']->forgetGuards();
        $thumbRes = $this->withToken($editorToken)->post('/api/v1/admin/articles/1/thumbnail', [
            'file' => UploadedFile::fake()->createWithContent('quick-swap.png', $pngBytes),
        ], ['Accept' => 'application/json'])->assertOk();

        $newThumbUrl = $thumbRes->json('thumbnail_url');
        $this->assertStringStartsWith('/storage/uploads/', (string) $newThumbUrl);
        $this->assertEquals($newThumbUrl, $thumbRes->json('placement.hero.left.0.article.thumbnail_url'));
        $this->assertEquals($newThumbUrl, $this->getJson('/api/v1/home')->assertOk()->json('heroArticles.0.thumbnail_url'));

        // Multi-page category test: add 6 more published articles to Tin tức (total 8 -> 2 pages of 6) and swap slot 6 <-> 7 across Page 1 & Page 2
        for ($i = 1; $i <= 6; $i++) {
            $this->withToken($editorToken)->postJson('/api/v1/admin/articles', [
                'category_id' => 1,
                'title' => "Bài Tin tức đa trang {$i}",
                'content' => "<p>Nội dung tin tức đa trang {$i}</p>",
                'status' => 'published',
            ])->assertCreated();
        }

        $multiPlacement = $this->withToken($editorToken)->getJson('/api/v1/admin/articles/placement')->assertOk();
        $newsPage = collect($multiPlacement->json('category_pages'))->firstWhere('slug', 'tin-tuc');
        $this->assertNotNull($newsPage);
        $this->assertEquals(8, $newsPage['total_published']);
        $this->assertEquals(2, $newsPage['total_pages']);
        $this->assertCount(8, $newsPage['articles']);
        $this->assertEquals(2, $newsPage['articles'][6]['page_number']);

        $slot6Id = $newsPage['articles'][5]['id'];
        $slot7Id = $newsPage['articles'][6]['id'];

        // Swap across Page 1 (#6) and Page 2 (#7) -> public /categories/tin-tuc?page=1 & ?page=2 match immediately
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-category-slot', [
            'action' => 'swap',
            'category_id' => 1,
            'slot' => 6,
            'target_slot' => 7,
        ])->assertOk();

        $this->assertEquals($slot7Id, $this->getJson('/api/v1/categories/tin-tuc?page=1')->assertOk()->json('articles.data.5.id'));
        $this->assertEquals($slot6Id, $this->getJson('/api/v1/categories/tin-tuc?page=2')->assertOk()->json('articles.data.0.id'));
    }

    public function test_auto_highest_views_manual_override_today_date_guard_status_counts_and_footer_settings(): void
    {
        $editorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->assertOk()->json('token');

        $authorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();

        // 1. Auto highest-view sorting + manual override + reset_auto
        $this->withToken($editorToken)->patchJson('/api/v1/admin/articles/3/publish', [
            'status' => 'published',
        ])->assertOk();

        $lowViewId = $this->withToken($editorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Bài lượt xem thấp',
            'content' => '<p>Nội dung lượt xem thấp</p>',
            'status' => 'published',
        ])->assertCreated()->json('article.id');

        $highViewId = $this->withToken($editorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Bài lượt xem cao nhất',
            'content' => '<p>Nội dung lượt xem cao nhất</p>',
            'status' => 'published',
        ])->assertCreated()->json('article.id');

        DB::table('articles')->where('id', 3)->update(['view_count' => 5, 'category_order' => 9999]);
        DB::table('articles')->where('id', $lowViewId)->update(['view_count' => 40, 'category_order' => 9999]);
        DB::table('articles')->where('id', $highViewId)->update(['view_count' => 9999, 'category_order' => 9999]);

        // Unpinned articles automatically surface highest view_count first
        $homeStrange = collect($this->getJson('/api/v1/home')->assertOk()->json('homeSections'))
            ->firstWhere('slug', 'chuyen-la');
        $this->assertEquals($highViewId, $homeStrange['articles'][0]['id']);
        $this->assertEquals($lowViewId, $homeStrange['articles'][1]['id']);
        $this->assertEquals(3, $homeStrange['articles'][2]['id']);

        $this->assertEquals($highViewId, $this->getJson('/api/v1/categories/chuyen-la')->assertOk()->json('articles.data.0.id'));

        // Manual override in Admin CMS takes precedence over view_count
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-category-slot', [
            'action' => 'assign',
            'category_id' => 2,
            'article_id' => $lowViewId,
            'slot' => 1,
        ])->assertOk();

        $this->assertEquals($lowViewId, $this->getJson('/api/v1/categories/chuyen-la')->assertOk()->json('articles.data.0.id'));
        $this->assertEquals($highViewId, $this->getJson('/api/v1/categories/chuyen-la')->assertOk()->json('articles.data.1.id'));

        // reset_auto restores automatic highest-view ordering
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-category-slot', [
            'action' => 'reset_auto',
            'category_id' => 2,
        ])->assertOk();

        $this->assertEquals($highViewId, $this->getJson('/api/v1/categories/chuyen-la')->assertOk()->json('articles.data.0.id'));

        // 2. Unified All Articles list includes status_counts (all, published, draft, hidden) & sorts by view_count DESC
        $this->withToken($editorToken)->patchJson('/api/v1/admin/articles/3/publish', [
            'status' => 'hidden',
        ])->assertOk();

        $draftId = $this->withToken($editorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Bài nháp chờ duyệt',
            'content' => '<p>Nội dung chờ duyệt</p>',
            'status' => 'draft',
        ])->assertCreated()->json('article.id');

        $listRes = $this->withToken($editorToken)->getJson('/api/v1/admin/articles')->assertOk();
        // Pending (draft) and hidden articles surface directly at the top of All Articles, followed by highest view_count published
        $this->assertEquals($draftId, $listRes->json('articles.data.0.id'));
        $this->assertEquals(3, $listRes->json('articles.data.1.id'));
        $this->assertEquals($highViewId, $listRes->json('articles.data.2.id'));
        $this->assertEquals(DB::table('articles')->count(), $listRes->json('status_counts.all'));
        $this->assertEquals(DB::table('articles')->where('status', 'published')->count(), $listRes->json('status_counts.published'));
        $this->assertEquals(DB::table('articles')->where('status', 'draft')->count(), $listRes->json('status_counts.draft'));
        $this->assertEquals(DB::table('articles')->where('status', 'hidden')->count(), $listRes->json('status_counts.hidden'));

        // highlight_id pins newly published article at the very top of the list regardless of view_count
        $highlightedRes = $this->withToken($editorToken)->getJson("/api/v1/admin/articles?highlight_id={$lowViewId}")->assertOk();
        $this->assertEquals($lowViewId, $highlightedRes->json('articles.data.0.id'));

        // 3. Publishing automatically assigns the current timestamp (ignores custom past/future dates)
        $tz = config('app.timezone', 'Asia/Ho_Chi_Minh');
        $todayDateStr = now($tz)->toDateString();

        $autoPublishedRes = $this->withToken($editorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 1,
            'title' => 'Bài tự động ngày giờ hiện tại',
            'content' => '<p>Tự động ngày giờ hiện tại</p>',
            'status' => 'published',
            'published_at' => now($tz)->subDays(3)->format('Y-m-d H:i:s'),
        ])->assertCreated();
        $this->assertSame($todayDateStr, substr((string) $autoPublishedRes->json('article.published_at'), 0, 10));

        $draftPublishedRes = $this->withToken($editorToken)->patchJson("/api/v1/admin/articles/{$draftId}/publish", [
            'status' => 'published',
        ])->assertOk();
        $this->assertSame($todayDateStr, substr((string) $draftPublishedRes->json('article.published_at'), 0, 10));

        // 4. Website Logo + full Footer configuration (columns + links) via /admin/settings (Editor allowed, Author blocked 403) & public /settings sync
        $footerColsJson = json_encode([
            ['title' => 'Giới thiệu', 'links' => [['label' => 'Về tòa soạn', 'href' => '/ve-toa-soan']]],
            ['title' => 'Trợ giúp', 'links' => [['label' => 'Liên hệ', 'href' => '/lien-he']]],
            ['title' => 'Dịch vụ số'],
            ['title' => 'Cẩm nang'],
            ['title' => 'Chính sách'],
            ['title' => 'Tin nóng'],
        ], JSON_UNESCAPED_UNICODE);

        $this->withToken($editorToken)->putJson('/api/v1/admin/settings', [
            'items' => [
                ['setting_key' => 'site_logo', 'value' => '/storage/uploads/custom-logo.png'],
                ['setting_key' => 'footer_columns', 'value' => $footerColsJson],
                ['setting_key' => 'footer_copyright_owner', 'value' => 'NewsUp Media'],
                ['setting_key' => 'footer_provider', 'value' => 'NewsUp Studio'],
                ['setting_key' => 'footer_show_contact', 'value' => '1'],
            ],
        ])->assertOk();

        $this->getJson('/api/v1/settings')
            ->assertOk()
            ->assertJsonPath('settings.site_logo', '/storage/uploads/custom-logo.png')
            ->assertJsonPath('settings.footer_copyright_owner', 'NewsUp Media')
            ->assertJsonPath('settings.footer_provider', 'NewsUp Studio')
            ->assertJsonPath('settings.footer_show_contact', '1')
            ->assertJsonPath('settings.footer_columns', $footerColsJson);

        $this->app['auth']->forgetGuards();
        $this->withToken($authorToken)->putJson('/api/v1/admin/settings', [
            'items' => [
                ['setting_key' => 'footer_copyright_owner', 'value' => 'Blocked'],
            ],
        ])->assertStatus(403);
    }

    public function test_featured_and_hot_auto_sort_by_views_and_allow_manual_editing(): void
    {
        $editorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->assertOk()->json('token');

        $authorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($authorToken)->postJson('/api/v1/admin/articles/assign-hot-slot', [
            'article_id' => 1,
            'slot' => 1,
        ])->assertStatus(403);

        $this->app['auth']->forgetGuards();
        // Publish #3 and make #1, #2, #3 featured + hot with auto view sorting (9999)
        $this->withToken($editorToken)->patchJson('/api/v1/admin/articles/3/publish', [
            'status' => 'published',
            'is_featured' => true,
            'featured_order' => 9999,
            'is_hot' => true,
            'hot_order' => 9999,
        ])->assertOk();

        DB::table('articles')->where('id', 1)->update(['is_featured' => 1, 'featured_order' => 9999, 'is_hot' => 1, 'hot_order' => 9999, 'view_count' => 120]);
        DB::table('articles')->where('id', 2)->update(['is_featured' => 1, 'featured_order' => 9999, 'is_hot' => 1, 'hot_order' => 9999, 'view_count' => 850]);
        DB::table('articles')->where('id', 3)->update(['is_featured' => 1, 'featured_order' => 9999, 'is_hot' => 1, 'hot_order' => 9999, 'view_count' => 420]);

        // Auto sort puts highest view_count first: [#2 (850), #3 (420), #1 (120)]
        $homeAuto = $this->getJson('/api/v1/home')->assertOk();
        $this->assertEquals([2, 3, 1], array_slice(collect($homeAuto->json('heroArticles'))->pluck('id')->all(), 0, 3));
        $this->assertEquals([2, 3, 1], array_slice(collect($homeAuto->json('hotArticles'))->pluck('id')->all(), 0, 3));

        // Editor manually swaps Hero slot 1 <-> 3 and assigns Hot slot 1 -> #1
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-hero-slot', [
            'action' => 'swap',
            'slot' => 1,
            'target_slot' => 3,
        ])->assertOk()
            ->assertJsonPath('placement.hero.left.0.article.id', 1)
            ->assertJsonPath('placement.hero.left.2.article.id', 2);

        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-hot-slot', [
            'action' => 'assign',
            'article_id' => 1,
            'slot' => 1,
        ])->assertOk()
            ->assertJsonPath('placement.hot.items.0.id', 1);

        $homeManual = $this->getJson('/api/v1/home')->assertOk();
        $this->assertEquals([1, 3, 2], array_slice(collect($homeManual->json('heroArticles'))->pluck('id')->all(), 0, 3));
        $this->assertEquals(1, $homeManual->json('hotArticles.0.id'));

        // Reset auto restores highest-view ordering for both Hero (Featured) and Hot
        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-hero-slot', [
            'action' => 'reset_auto',
        ])->assertOk()
            ->assertJsonPath('placement.hero.left.0.article.id', 2);

        $this->withToken($editorToken)->postJson('/api/v1/admin/articles/assign-hot-slot', [
            'action' => 'reset_auto',
        ])->assertOk()
            ->assertJsonPath('placement.hot.items.0.id', 2);

        $homeReset = $this->getJson('/api/v1/home')->assertOk();
        $this->assertEquals([2, 3, 1], array_slice(collect($homeReset->json('heroArticles'))->pluck('id')->all(), 0, 3));
        $this->assertEquals([2, 3, 1], array_slice(collect($homeReset->json('hotArticles'))->pluck('id')->all(), 0, 3));
        $this->assertEquals([2, 3, 1], array_slice(collect($this->getJson('/api/v1/sidebar')->assertOk()->json('featuredArticles'))->pluck('id')->all(), 0, 3));
    }
}
