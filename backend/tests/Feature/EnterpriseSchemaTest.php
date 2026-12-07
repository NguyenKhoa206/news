<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\Concerns\SeedsNewsupTestDatabase;
use Tests\TestCase;

class EnterpriseSchemaTest extends TestCase
{
    use SeedsNewsupTestDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->resetNewsupTestDatabase();
    }

    public function test_enterprise_media_audit_departments_and_settings(): void
    {
        $adminToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'avent.team@newsup.local',
            'password' => 'Newsup@2026',
        ])->assertOk()->json('token');

        // 1. Public site settings + CMS update
        $this->getJson('/api/v1/settings')
            ->assertOk()
            ->assertJsonPath('settings.site_name', 'NewsUp.');

        $this->withToken($adminToken)->putJson('/api/v1/admin/settings', [
            'items' => [
                ['setting_key' => 'site_tagline', 'value' => 'Cổng Tin tức NewsUp Cập nhật'],
            ],
        ])->assertOk();

        $this->getJson('/api/v1/settings')
            ->assertOk()
            ->assertJsonPath('settings.site_tagline', 'Cổng Tin tức NewsUp Cập nhật');

        // 2. Dynamic sidebar from DB filtered by admin permissions
        $this->withToken($adminToken)->getJson('/api/v1/admin/sidebar')
            ->assertOk()
            ->assertJsonCount(12, 'sidebar');

        // 3. Departments CRUD & ad positions
        $deptRes = $this->withToken($adminToken)->postJson('/api/v1/admin/departments', [
            'name' => 'Phòng Kinh tế',
        ])->assertCreated();
        $this->assertNotEmpty($deptRes->json('department.code'));

        $this->withToken($adminToken)->getJson('/api/v1/admin/ad-positions')
            ->assertOk()
            ->assertJsonCount(5, 'positions');

        // 4. Upload records Media + AdminLog
        Storage::fake('public');
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mP8z8BQz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC');
        $uploadRes = $this->withToken($adminToken)->postJson('/api/v1/admin/upload', [
            'file' => UploadedFile::fake()->createWithContent('enterprise-test.png', $pngBytes),
        ])->assertCreated();
        $mediaId = $uploadRes->json('media.id');
        $this->assertNotNull($mediaId);
        $this->assertEquals(1, DB::table('media')->where('id', $mediaId)->count());

        // 5. Article creation & Soft delete keeps DB row with deleted_at and hides from public API
        $articleRes = $this->withToken($adminToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Bài viết chuẩn 23 bảng',
            'slug' => 'bai-viet-chuan-23-bang',
            'summary' => 'Tóm tắt tiếng Việt',
            'content' => '<p>Nội dung tiếng Việt</p>',
            'status' => 'published',
        ])->assertCreated();
        $articleId = $articleRes->json('article.id');

        $this->getJson('/api/v1/articles/bai-viet-chuan-23-bang')
            ->assertOk()
            ->assertJsonPath('article.title', 'Bài viết chuẩn 23 bảng');

        $this->withToken($adminToken)->deleteJson("/api/v1/admin/articles/{$articleId}")->assertOk();
        $this->assertNotNull(DB::table('articles')->where('id', $articleId)->value('deleted_at'));
        $this->getJson('/api/v1/articles/bai-viet-chuan-23-bang')->assertNotFound();

        // 6. Audit logs record changes from Admin, Author, Member, and Guest & support filtering
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do/comments', [
            'guest_name' => 'Khách Mời',
            'guest_email' => 'khach@example.com',
            'content' => 'Bài viết rất hay!',
        ])->assertCreated();

        $memberToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($memberToken)->patchJson('/api/v1/auth/me', [
            'full_name' => 'Độc giả Cập nhật Hồ sơ',
        ])->assertOk();

        $authorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($authorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Bài nháp của Tác giả',
            'content' => '<p>Nội dung tác giả</p>',
        ])->assertCreated();

        $this->app['auth']->forgetGuards();
        $logsRes = $this->withToken($adminToken)->getJson('/api/v1/admin/logs')->assertOk();
        $this->assertGreaterThanOrEqual(6, count($logsRes->json('logs.data')));
        $this->assertNotEmpty($logsRes->json('roles'));

        $filteredLogs = $this->withToken($adminToken)->getJson('/api/v1/admin/logs?module=articles&action=create&search=' . urlencode('Bài viết chuẩn 23 bảng'))->assertOk();
        $this->assertGreaterThanOrEqual(1, count($filteredLogs->json('logs.data')));

        $memberLogs = $this->withToken($adminToken)->getJson('/api/v1/admin/logs?actor_type=member')->assertOk();
        $this->assertGreaterThanOrEqual(1, count($memberLogs->json('logs.data')));
        $this->assertEquals('Người dùng (Độc giả)', $memberLogs->json('logs.data.0.actor_role'));

        $guestLogs = $this->withToken($adminToken)->getJson('/api/v1/admin/logs?actor_type=guest')->assertOk();
        $this->assertGreaterThanOrEqual(1, count($guestLogs->json('logs.data')));
        $this->assertEquals('Khách', $guestLogs->json('logs.data.0.actor_role'));

        $authorRoleLogs = $this->withToken($adminToken)->getJson('/api/v1/admin/logs?actor_role=' . urlencode('Tác giả'))->assertOk();
        $this->assertGreaterThanOrEqual(1, count($authorRoleLogs->json('logs.data')));
    }
}
