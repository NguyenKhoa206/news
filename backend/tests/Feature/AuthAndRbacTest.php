<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Laravel\Socialite\Contracts\User as SocialiteUserContract;
use Laravel\Socialite\Facades\Socialite;
use Mockery;
use Tests\Concerns\SeedsNewsupTestDatabase;
use Tests\TestCase;

class AuthAndRbacTest extends TestCase
{
    use SeedsNewsupTestDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->resetNewsupTestDatabase();
    }

    public function test_public_registration_creates_member_and_rejects_locked_login(): void
    {
        $res = $this->postJson('/api/v1/auth/register', [
            'first_name' => 'Ngọc',
            'last_name' => 'Lan',
            'email' => 'ngoclan@example.com',
            'password' => 'Secret@1234',
        ]);

        $res->assertCreated()
            ->assertJsonPath('user.account_type', 'member')
            ->assertJsonPath('user.role.code', 'member')
            ->assertJsonPath('user.full_name', 'Ngọc Lan');

        $this->assertTrue(str_starts_with((string) $res->json('user.mem_code'), 'MEM'));

        DB::table('members')->where('email', 'ngoclan@example.com')->update(['status' => 'locked']);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'ngoclan@example.com',
            'password' => 'Secret@1234',
        ])->assertStatus(403);

        $this->postJson('/api/v1/auth/recover', [
            'email' => 'reader@newsup.local',
        ])->assertOk();

        $this->postJson('/api/v1/auth/recover', [
            'email' => 'notfound@example.com',
        ])->assertStatus(422);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'reader@newsup.local',
            'code' => '000000',
            'password' => 'NewPass@2026',
            'password_confirmation' => 'NewPass@2026',
        ])->assertStatus(422);

        DB::table('password_reset_tokens')->where('email', 'reader@newsup.local')->update([
            'token' => \Illuminate\Support\Facades\Hash::make('654321'),
            'attempts' => 0,
            'created_at' => now(),
        ]);

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'reader@newsup.local',
            'code' => '654321',
            'password' => 'NewPass@2026',
            'password_confirmation' => 'NewPass@2026',
        ])->assertOk();

        $newToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'NewPass@2026',
        ])->assertOk()->json('token');

        $this->withToken($newToken)->patchJson('/api/v1/auth/me', [
            'full_name' => 'Độc giả Đã Đổi Tên',
            'bio' => 'SĐT: 0911222333',
        ])->assertOk()->assertJsonPath('user.full_name', 'Độc giả Đã Đổi Tên');

        $this->withToken($newToken)->getJson('/api/v1/auth/comments')
            ->assertOk()
            ->assertJsonStructure(['comments']);

        $this->postJson('/api/v1/auth/recover', [
            'email' => 'invalid-email',
        ])->assertStatus(422);

        $this->assertGreaterThanOrEqual(1, DB::table('adminlogs')->where('actor_type', 'member')->where('module', 'members')->where('action', 'create')->count());
        $this->assertGreaterThanOrEqual(1, DB::table('adminlogs')->where('actor_type', 'member')->where('module', 'profile')->where('action', 'update')->count());
    }

    public function test_rbac_prevents_member_and_author_from_privileged_actions(): void
    {
        $readerLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertOk();
        $readerToken = $readerLogin->json('token');

        // Member is blocked both from admin endpoints and /admin/auth/login
        $this->withToken($readerToken)->getJson('/api/v1/admin/dashboard')->assertStatus(403);
        $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertStatus(422);

        $authorLogin = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk();
        $authorToken = $authorLogin->json('token');
        $this->app['auth']->forgetGuards();

        $this->withToken($authorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Bài nháp tự tạo',
            'summary' => 'Tóm tắt',
            'content' => '<p>Nội dung</p>',
            'status' => 'published',
        ])->assertStatus(403);

        $this->withToken($authorToken)->patchJson('/api/v1/admin/articles/3/publish', [
            'status' => 'published',
        ])->assertStatus(403);

        $this->withToken($authorToken)->postJson('/api/v1/admin/articles', [
            'category_id' => 2,
            'title' => 'Bài nháp tự đặt ngày',
            'content' => '<p>Nội dung</p>',
            'published_at' => '2026-12-02 10:00:00',
        ])->assertStatus(403);

        $authorDash = $this->withToken($authorToken)->getJson('/api/v1/admin/dashboard')->assertOk();
        $authorDash->assertJsonCount(0, 'pendingComments');
        $authorDash->assertJsonPath('stats.pending_comments', 0);

        $this->withToken($authorToken)->getJson('/api/v1/admin/admins')->assertStatus(403);
        $this->withToken($authorToken)->getJson('/api/v1/admin/roles')->assertStatus(403);
        $this->withToken($authorToken)->getJson('/api/v1/admin/members')->assertStatus(403);
    }

    public function test_locked_member_token_is_rejected_on_profile_and_comment(): void
    {
        $readerLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertOk();
        $readerToken = $readerLogin->json('token');

        DB::table('members')->where('id', 1)->update(['status' => 'locked']);

        $this->withToken($readerToken)->getJson('/api/v1/auth/me')->assertStatus(403);

        $this->withToken($readerToken)->postJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do/comments', [
            'content' => 'Bình luận từ tài khoản vừa bị khóa',
        ])->assertStatus(403);
    }

    public function test_admin_cannot_self_lock_and_locking_staff_or_member_revokes_tokens(): void
    {
        $adminToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'avent.team@newsup.local',
            'password' => 'Newsup@2026',
        ])->json('token');

        $this->withToken($adminToken)->patchJson('/api/v1/admin/admins/1', [
            'status' => 'locked',
        ])->assertStatus(422);

        $authorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->json('token');

        $this->withToken($adminToken)->patchJson('/api/v1/admin/admins/3', [
            'status' => 'locked',
        ])->assertOk();

        $this->assertEquals(
            0,
            DB::table('personal_access_tokens')
                ->where('tokenable_type', \App\Models\Admin::class)
                ->where('tokenable_id', 3)
                ->count()
        );
        $this->app['auth']->forgetGuards();
        $this->withToken($authorToken)->getJson('/api/v1/admin/articles')->assertStatus(401);

        // Locking a member via /admin/members revokes member tokens too
        $memberToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->json('token');

        $this->withToken($adminToken)->putJson('/api/v1/admin/members/1', [
            'status' => 'locked',
        ])->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken($memberToken)->getJson('/api/v1/auth/me')->assertStatus(401);
    }

    public function test_dynamic_roles_5_action_matrix_and_single_role_super_admin_guard(): void
    {
        $adminToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'avent.team@newsup.local',
            'password' => 'Newsup@2026',
        ])->json('token');

        // Super admin (is_default = 1) is hidden from the staff/role-assignment list and protected from edits
        $listRes = $this->withToken($adminToken)->getJson('/api/v1/admin/admins')->assertOk();
        $listedUsernames = collect($listRes->json('admins'))->pluck('username')->all();
        $this->assertNotContains('avent_team', $listedUsernames);
        $this->assertContains('nguyen_dinh', $listedUsernames);
        $this->assertContains('nguyen_tung', $listedUsernames);

        $this->withToken($adminToken)->putJson('/api/v1/admin/admins/1', [
            'role_id' => 2,
        ])->assertStatus(422);

        // Super-admin role ('admin') is hidden from the roles list and protected from edits
        $rolesRes = $this->withToken($adminToken)->getJson('/api/v1/admin/roles')->assertOk();
        $roleNames = collect($rolesRes->json('roles'))->pluck('name')->all();
        $this->assertNotContains('admin', $roleNames);
        $this->assertContains('editor', $roleNames);
        $this->assertContains('author', $roleNames);

        $this->withToken($adminToken)->putJson('/api/v1/admin/roles/1', [
            'permission_ids' => [],
        ])->assertStatus(422);

        $treeRes = $this->withToken($adminToken)->getJson('/api/v1/admin/permissions/tree')->assertOk();
        $treeRes->assertJsonCount(3, 'tree');

        $tagPermIds = DB::table('permissions')
            ->whereIn('slug', ['tags.manage', 'tags.add'])
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $customRole = $this->withToken($adminToken)->postJson('/api/v1/admin/roles', [
            'title' => 'Cộng tác viên Thẻ',
            'name' => 'tag_creator',
            'description' => 'Chỉ xem và thêm thẻ',
            'permission_ids' => $tagPermIds,
        ])->assertCreated()->json('role');

        // Assigning multiple roles is rejected (single role only)
        $this->withToken($adminToken)->putJson('/api/v1/admin/admins/3', [
            'role_ids' => [3, $customRole['id']],
        ])->assertStatus(422);

        // Assign SINGLE custom role to admin #3
        $this->withToken($adminToken)->putJson('/api/v1/admin/admins/3', [
            'role_id' => $customRole['id'],
        ])->assertOk()
            ->assertJsonCount(1, 'admin.roles')
            ->assertJsonPath('admin.role_id', $customRole['id']);

        $staffToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        // Now allowed to create tags via tag_creator role
        $createdTag = $this->withToken($staffToken)->postJson('/api/v1/admin/tags', [
            'name' => 'Thẻ Vai Trò Duy Nhất',
        ])->assertCreated()->json('tag');

        // Still denied editing/deleting tags (no tags.edit / tags.del) and denied viewing articles/logs
        $this->withToken($staffToken)->putJson("/api/v1/admin/tags/{$createdTag['id']}", [
            'name' => 'Bị chặn sửa',
        ])->assertStatus(403);
        $this->withToken($staffToken)->deleteJson("/api/v1/admin/tags/{$createdTag['id']}")
            ->assertStatus(403);
        $this->withToken($staffToken)->getJson('/api/v1/admin/articles')
            ->assertStatus(403);
        $this->withToken($staffToken)->getJson('/api/v1/admin/logs')
            ->assertStatus(403);

        // Role creation & admin update were logged in adminlogs
        $this->assertGreaterThanOrEqual(
            1,
            DB::table('adminlogs')->where('module', 'roles')->where('action', 'create')->count()
        );
        $this->assertGreaterThanOrEqual(
            1,
            DB::table('adminlogs')->where('module', 'admins')->where('action', 'update')->count()
        );
    }

    public function test_admin_can_change_password_for_members_and_other_staff_users(): void
    {
        $adminToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'avent.team@newsup.local',
            'password' => 'Newsup@2026',
        ])->assertOk()->json('token');

        $memberToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertOk()->json('token');

        $authorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk()->json('token');

        // Reject too-short password
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)->putJson('/api/v1/admin/members/1', [
            'password' => '12345',
        ])->assertStatus(422);

        // Admin changes reader password -> old token revoked, new password works, old fails
        $this->withToken($adminToken)->putJson('/api/v1/admin/members/1', [
            'password' => 'ReaderNew@2026',
        ])->assertOk()
            ->assertJsonPath('message', 'Đổi mật khẩu độc giả thành công.');

        $this->app['auth']->forgetGuards();
        $this->withToken($memberToken)->getJson('/api/v1/auth/me')->assertStatus(401);
        $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertStatus(422);
        $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'ReaderNew@2026',
        ])->assertOk();

        // Admin changes another staff user's password -> old token revoked, new password works
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)->putJson('/api/v1/admin/admins/3', [
            'password' => 'AuthorNew@2026',
        ])->assertOk()
            ->assertJsonPath('message', 'Đổi mật khẩu tài khoản thành công.');

        $this->app['auth']->forgetGuards();
        $this->withToken($authorToken)->getJson('/api/v1/auth/me')->assertStatus(401);
        $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertStatus(422);
        $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'AuthorNew@2026',
        ])->assertOk();

        // Audit logs recorded password_changed without storing plaintext password
        $memberLog = DB::table('adminlogs')->where('module', 'members')->where('action', 'update')->latest('id')->first();
        $this->assertNotNull($memberLog);
        $this->assertStringContainsString('"password_changed":true', (string) $memberLog->new_values);
        $this->assertStringNotContainsString('ReaderNew@2026', (string) $memberLog->new_values);

        $staffLog = DB::table('adminlogs')->where('module', 'admins')->where('action', 'update')->latest('id')->first();
        $this->assertNotNull($staffLog);
        $this->assertStringContainsString('"password_changed":true', (string) $staffLog->new_values);
        $this->assertStringNotContainsString('AuthorNew@2026', (string) $staffLog->new_values);
    }

    public function test_cookie_auth_stores_httponly_cookies_and_expires_after_one_day(): void
    {
        $memberRes = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertOk();

        $userCookie = collect($memberRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_user_token');
        $userHintCookie = collect($memberRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_user_logged_in');
        $this->assertNotNull($userCookie);
        $this->assertTrue($userCookie->isHttpOnly());
        $this->assertSame('lax', strtolower((string) $userCookie->getSameSite()));
        $this->assertGreaterThanOrEqual(86390, $userCookie->getMaxAge());
        $this->assertLessThanOrEqual(86405, $userCookie->getMaxAge());
        $this->assertNotNull($userHintCookie);
        $this->assertFalse($userHintCookie->isHttpOnly());
        $this->assertSame('1', (string) $userHintCookie->getValue());

        $adminRes = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'avent.team@newsup.local',
            'password' => 'Newsup@2026',
        ])->assertOk();

        $adminCookie = collect($adminRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_cms_token');
        $adminHintCookie = collect($adminRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_cms_logged_in');
        $this->assertNotNull($adminCookie);
        $this->assertTrue($adminCookie->isHttpOnly());
        $this->assertGreaterThanOrEqual(86390, $adminCookie->getMaxAge());
        $this->assertLessThanOrEqual(86405, $adminCookie->getMaxAge());
        $this->assertNotNull($adminHintCookie);
        $this->assertFalse($adminHintCookie->isHttpOnly());
        $this->assertSame('1', (string) $adminHintCookie->getValue());

        // Sending both cookies in the same browser keeps User Portal & Admin CMS isolated
        $this->withCredentials();
        $this->app['auth']->forgetGuards();
        $this->withUnencryptedCookies([
            'newsup_user_token' => (string) $userCookie->getValue(),
            'newsup_cms_token' => (string) $adminCookie->getValue(),
        ])->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'reader@newsup.local')
            ->assertJsonPath('user.account_type', 'member');

        $this->app['auth']->forgetGuards();
        $this->withUnencryptedCookies([
            'newsup_user_token' => (string) $userCookie->getValue(),
            'newsup_cms_token' => (string) $adminCookie->getValue(),
        ])->getJson('/api/v1/admin/auth/me')
            ->assertOk()
            ->assertJsonPath('user.email', 'avent.team@newsup.local')
            ->assertJsonPath('user.account_type', 'admin');

        // Logout clears only the admin cookie and revokes that token
        $this->app['auth']->forgetGuards();
        $logoutRes = $this->withUnencryptedCookie('newsup_cms_token', (string) $adminCookie->getValue())
            ->postJson('/api/v1/admin/auth/logout')
            ->assertOk();
        $clearedAdminCookie = collect($logoutRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_cms_token');
        $clearedAdminHintCookie = collect($logoutRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_cms_logged_in');
        $this->assertNotNull($clearedAdminCookie);
        $this->assertSame('', (string) $clearedAdminCookie->getValue());
        $this->assertNotNull($clearedAdminHintCookie);
        $this->assertSame('', (string) $clearedAdminHintCookie->getValue());

        $this->app['auth']->forgetGuards();
        $this->withUnencryptedCookie('newsup_cms_token', (string) $adminCookie->getValue())
            ->getJson('/api/v1/admin/auth/me')
            ->assertStatus(401);

        // After 1 day (> 24h), the user token & cookie automatically expire and return 401 + clear cookie
        $this->travel(25)->hours();
        $this->app['auth']->forgetGuards();
        $expiredRes = $this->withUnencryptedCookie('newsup_user_token', (string) $userCookie->getValue())
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);
        $clearedUserCookie = collect($expiredRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_user_token');
        $clearedUserHintCookie = collect($expiredRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_user_logged_in');
        $this->assertNotNull($clearedUserCookie);
        $this->assertSame('', (string) $clearedUserCookie->getValue());
        $this->assertNotNull($clearedUserHintCookie);
        $this->assertSame('', (string) $clearedUserHintCookie->getValue());
    }

    public function test_social_oauth_google_and_facebook_callbacks_create_members_and_set_one_day_cookie(): void
    {
        config([
            'services.frontend_url' => 'http://localhost:3000',
            'services.google.client_id' => 'test-google-client-id',
            'services.google.client_secret' => 'test-google-secret',
            'services.facebook.client_id' => 'test-fb-app-id',
            'services.facebook.client_secret' => 'test-fb-secret',
        ]);

        $googleUser = Mockery::mock(SocialiteUserContract::class);
        $googleUser->shouldReceive('getId')->andReturn('google-123456');
        $googleUser->shouldReceive('getEmail')->andReturn('social.google@example.com');
        $googleUser->shouldReceive('getName')->andReturn('Nguyễn Văn Google');
        $googleUser->shouldReceive('getNickname')->andReturn(null);
        $googleUser->shouldReceive('getAvatar')->andReturn('https://example.com/google-avatar.png');

        $googleProvider = Mockery::mock();
        $googleProvider->shouldReceive('stateless')->andReturnSelf();
        $googleProvider->shouldReceive('user')->andReturn($googleUser);

        Socialite::shouldReceive('driver')->with('google')->andReturn($googleProvider);

        $googleRes = $this->get('/api/v1/auth/social/google/callback');
        $googleRes->assertRedirect('http://localhost:3000/account');

        $googleCookie = collect($googleRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_user_token');
        $this->assertNotNull($googleCookie);
        $this->assertTrue($googleCookie->isHttpOnly());
        $this->assertGreaterThanOrEqual(86390, $googleCookie->getMaxAge());

        $this->withCredentials();
        $this->app['auth']->forgetGuards();
        $this->withUnencryptedCookie('newsup_user_token', (string) $googleCookie->getValue())
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.full_name', 'Nguyễn Văn Google')
            ->assertJsonPath('user.email', 'social.google@example.com')
            ->assertJsonPath('user.oauth_provider', 'google')
            ->assertJsonPath('user.avatar', 'https://example.com/google-avatar.png');

        // Facebook user without email still authenticates with name & avatar
        $fbUser = Mockery::mock(SocialiteUserContract::class);
        $fbUser->shouldReceive('getId')->andReturn('fb-987654');
        $fbUser->shouldReceive('getEmail')->andReturn(null);
        $fbUser->shouldReceive('getName')->andReturn('Trần Thị Facebook');
        $fbUser->shouldReceive('getNickname')->andReturn(null);
        $fbUser->shouldReceive('getAvatar')->andReturn('https://example.com/fb-avatar.png');

        $fbProvider = Mockery::mock();
        $fbProvider->shouldReceive('stateless')->andReturnSelf();
        $fbProvider->shouldReceive('user')->andReturn($fbUser);

        Socialite::shouldReceive('driver')->with('facebook')->andReturn($fbProvider);

        $fbRes = $this->get('/api/v1/auth/social/facebook/callback');
        $fbRes->assertRedirect('http://localhost:3000/account');

        $fbCookie = collect($fbRes->headers->getCookies())
            ->first(fn ($c) => $c->getName() === 'newsup_user_token');
        $this->assertNotNull($fbCookie);

        $this->app['auth']->forgetGuards();
        $this->withUnencryptedCookie('newsup_user_token', (string) $fbCookie->getValue())
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.full_name', 'Trần Thị Facebook')
            ->assertJsonPath('user.oauth_provider', 'facebook');
    }

    public function test_google_recaptcha_protects_auth_and_guest_comments_when_enabled(): void
    {
        config([
            'services.recaptcha.enabled' => true,
            'services.recaptcha.site_key' => 'test-site-key',
            'services.recaptcha.secret_key' => 'test-secret-key',
        ]);

        // Public settings expose site key & flag, never the secret key
        $settingsRes = $this->getJson('/api/v1/settings')
            ->assertOk()
            ->assertJsonPath('settings.recaptcha_enabled', '1')
            ->assertJsonPath('settings.recaptcha_site_key', 'test-site-key');
        $this->assertArrayNotHasKey('recaptcha_secret_key', $settingsRes->json('settings'));

        // Missing token is rejected with 422 on user login, admin login, recover & guest comment
        $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertStatus(422);

        $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'avent.team@newsup.local',
            'password' => 'Newsup@2026',
        ])->assertStatus(422);

        $this->postJson('/api/v1/auth/recover', [
            'email' => 'reader@newsup.local',
        ])->assertStatus(422);

        $this->postJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do/comments', [
            'guest_name' => 'Khách Bình Luận',
            'guest_email' => 'guest-comment@example.com',
            'content' => 'Nội dung bình luận thử nghiệm.',
        ])->assertStatus(422);

        // Google siteverify failure also rejects login with 422
        Http::fake([
            'https://www.google.com/recaptcha/api/siteverify' => Http::sequence()
                ->push(['success' => false, 'error-codes' => ['invalid-input-response']], 200)
                ->push(['success' => true], 200)
                ->push(['success' => true], 200),
        ]);

        $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
            'recaptcha_token' => 'bad-token',
        ])->assertStatus(422);

        // Valid verification succeeds for both reader login and guest comment
        $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
            'recaptcha_token' => 'valid-token-1',
        ])->assertOk();

        $this->postJson('/api/v1/articles/general-motors-dua-colorado-toi-trien-lam-xe-do/comments', [
            'guest_name' => 'Khách Hợp Lệ',
            'guest_email' => 'valid-guest@example.com',
            'content' => 'Bình luận đã xác nhận reCAPTCHA thành công.',
            'recaptcha_token' => 'valid-token-2',
        ])->assertCreated();
    }

    public function test_account_profile_validation_and_commercial_password_rules(): void
    {
        $token = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        $meRes = $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
        $this->assertNotEmpty($meRes->json('user.created_at'));

        // Rejects invalid phone formats (not 10 digits or not starting with 0)
        foreach (['123', '098765432', '09876543210', '1234567890'] as $badPhone) {
            $this->withToken($token)->patchJson('/api/v1/auth/me', [
                'phone' => $badPhone,
            ])->assertStatus(422);
        }

        // Rejects invalid 9-digit / 11-digit phone on registration
        $this->postJson('/api/v1/auth/register', [
            'full_name' => 'Độc giả Test Phone',
            'email' => 'badphone@newsup.local',
            'password' => 'Reader@2026',
            'phone' => '098765432',
        ])->assertStatus(422);

        // Saves valid phone, gender, and bio
        $this->withToken($token)->patchJson('/api/v1/auth/me', [
            'full_name' => 'Độc giả Thương mại',
            'phone' => '0987654321',
            'gender' => 'female',
            'bio' => 'Yêu thích công nghệ và tin tức.',
        ])->assertOk()
            ->assertJsonPath('user.full_name', 'Độc giả Thương mại')
            ->assertJsonPath('user.phone', '0987654321')
            ->assertJsonPath('user.gender', 'female')
            ->assertJsonPath('user.bio', 'Yêu thích công nghệ và tin tức.');

        // Clears optional phone & bio to null when emptied
        $this->withToken($token)->patchJson('/api/v1/auth/me', [
            'phone' => '',
            'bio' => '',
        ])->assertOk()
            ->assertJsonPath('user.phone', null)
            ->assertJsonPath('user.bio', null);

        // Rejects reusing the current password or mismatched confirmation
        $this->withToken($token)->patchJson('/api/v1/auth/me', [
            'current_password' => 'Reader@2026',
            'new_password' => 'Reader@2026',
            'new_password_confirmation' => 'Reader@2026',
        ])->assertStatus(422);

        $this->withToken($token)->patchJson('/api/v1/auth/me', [
            'current_password' => 'Reader@2026',
            'new_password' => 'ReaderNew@2026',
            'new_password_confirmation' => 'Different@2026',
        ])->assertStatus(422);

        $this->withToken($token)->patchJson('/api/v1/auth/me', [
            'current_password' => 'Reader@2026',
            'new_password' => 'ReaderNew@2026',
            'new_password_confirmation' => 'ReaderNew@2026',
        ])->assertOk();

        // Normal account keeps its verified email locked even if email is sent
        $this->withToken($token)->patchJson('/api/v1/auth/me', [
            'email' => 'hijack@example.com',
        ])->assertOk()
            ->assertJsonPath('user.email', 'reader@newsup.local');

        // Social account without real email (@social.newsup.local) can fill in its missing email
        $fbMember = \App\Models\Member::query()->create([
            'username' => 'fb_nomail_user',
            'mem_code' => 'MEM99999',
            'email' => 'facebook_999@social.newsup.local',
            'password_hash' => \Illuminate\Support\Facades\Hash::make('TempSecret@123'),
            'oauth_provider' => 'facebook',
            'oauth_provider_id' => '999',
            'full_name' => 'Facebook User',
            'status' => 'active',
        ]);
        $fbToken = $fbMember->createToken('test-fb')->plainTextToken;
        $this->app['auth']->forgetGuards();
        $this->withToken($fbToken)->patchJson('/api/v1/auth/me', [
            'email' => 'fb.updated@example.com',
        ])->assertOk()
            ->assertJsonPath('user.email', 'fb.updated@example.com');
    }
}
