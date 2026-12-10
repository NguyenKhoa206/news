<?php

namespace Tests\Concerns;

use App\Support\PortalCache;
use Illuminate\Support\Facades\DB;
use RuntimeException;

trait SeedsNewsupTestDatabase
{
    protected function resetNewsupTestDatabase(): void
    {
        if (DB::getDatabaseName() !== 'newsup_test') {
            throw new RuntimeException('Refusing to reset non-test database: '.DB::getDatabaseName());
        }

        DB::statement('SET FOREIGN_KEY_CHECKS = 0');
        PortalCache::invalidate();
        foreach ([
            'support_messages',
            'support_conversations',
            'password_reset_tokens',
            'personal_access_tokens',
            'adminlogs',
            'media',
            'newsletter_subscribers',
            'banners',
            'comments',
            'article_tags',
            'tags',
            'articles',
            'rss_sources',
            'categories',
            'admin_role',
            'role_permission',
            'roles',
            'admin',
            'members',
        ] as $table) {
            DB::table($table)->truncate();
        }
        DB::statement('SET FOREIGN_KEY_CHECKS = 1');

        DB::table('roles')->insert([
            ['id' => 1, 'title' => 'Quản trị viên', 'name' => 'admin', 'slug' => 'admin', 'description' => 'Toàn quyền hệ thống'],
            ['id' => 2, 'title' => 'Biên tập viên', 'name' => 'editor', 'slug' => 'editor', 'description' => 'Quản lý bài viết, chuyên mục, thẻ, bình luận'],
            ['id' => 3, 'title' => 'Tác giả', 'name' => 'author', 'slug' => 'author', 'description' => 'Soạn thảo bài nháp của chính mình'],
        ]);

        // Seed role_permission mappings using seeded permissions catalog
        $allPermIds = DB::table('permissions')->pluck('id', 'slug');
        $adminMappings = [];
        foreach ($allPermIds as $permId) {
            $adminMappings[] = ['role_id' => 1, 'permission_id' => $permId];
        }
        DB::table('role_permission')->insert($adminMappings);

        $editorSlugs = [
            'articles.manage', 'articles.add', 'articles.edit', 'articles.del', 'articles.update',
            'categories.manage', 'categories.add', 'categories.edit', 'categories.del', 'categories.update',
            'tags.manage', 'tags.add', 'tags.edit', 'tags.del', 'tags.update',
            'comments.manage', 'comments.add', 'comments.edit', 'comments.del', 'comments.update',
        ];
        DB::table('role_permission')->insert(
            collect($editorSlugs)
                ->map(fn ($slug) => ['role_id' => 2, 'permission_id' => $allPermIds[$slug]])
                ->all()
        );

        $authorSlugs = [
            'articles.manage', 'articles.add', 'articles.edit', 'articles.del',
            'categories.manage', 'tags.manage',
        ];
        DB::table('role_permission')->insert(
            collect($authorSlugs)
                ->map(fn ($slug) => ['role_id' => 3, 'permission_id' => $allPermIds[$slug]])
                ->all()
        );

        DB::table('admin')->insert([
            [
                'id' => 1,
                'username' => 'avent_team',
                'email' => 'avent.team@newsup.local',
                'password_hash' => bcrypt('Newsup@2026'),
                'display_name' => 'Avent Team',
                'status' => 'active',
                'is_default' => 1,
            ],
            [
                'id' => 2,
                'username' => 'nguyen_dinh',
                'email' => 'nguyen.dinh@newsup.local',
                'password_hash' => bcrypt('Editor@2026'),
                'display_name' => 'Nguyễn Định',
                'status' => 'active',
                'is_default' => 0,
            ],
            [
                'id' => 3,
                'username' => 'nguyen_tung',
                'email' => 'nguyen.tung@newsup.local',
                'password_hash' => bcrypt('Author@2026'),
                'display_name' => 'Nguyễn Tùng',
                'status' => 'active',
                'is_default' => 0,
            ],
        ]);

        DB::table('admin_role')->insert([
            ['admin_id' => 1, 'role_id' => 1],
            ['admin_id' => 2, 'role_id' => 2],
            ['admin_id' => 3, 'role_id' => 3],
        ]);

        DB::table('members')->insert([
            [
                'id' => 1,
                'username' => 'docgia_1',
                'mem_code' => 'MEM00001',
                'email' => 'reader@newsup.local',
                'password_hash' => bcrypt('Reader@2026'),
                'full_name' => 'Độc Giả',
                'status' => 'active',
            ],
        ]);

        DB::table('categories')->insert([
            ['id' => 1, 'parent_id' => null, 'name' => 'Tin tức', 'slug' => 'tin-tuc', 'display_order' => 1, 'show_on_menu' => 1, 'show_on_home' => 0, 'is_active' => 1],
            ['id' => 2, 'parent_id' => null, 'name' => 'Chuyện lạ', 'slug' => 'chuyen-la', 'display_order' => 2, 'show_on_menu' => 1, 'show_on_home' => 1, 'is_active' => 1],
            ['id' => 3, 'parent_id' => null, 'name' => 'Sức mạnh số', 'slug' => 'suc-manh-so', 'display_order' => 3, 'show_on_menu' => 1, 'show_on_home' => 1, 'is_active' => 1],
            ['id' => 4, 'parent_id' => null, 'name' => 'Du lịch', 'slug' => 'du-lich', 'display_order' => 4, 'show_on_menu' => 1, 'show_on_home' => 1, 'is_active' => 1],
            ['id' => 5, 'parent_id' => null, 'name' => 'Thể thao', 'slug' => 'tin-the-thao', 'display_order' => 5, 'show_on_menu' => 1, 'show_on_home' => 1, 'is_active' => 1],
            ['id' => 6, 'parent_id' => 5, 'name' => 'Bóng đá Việt Nam', 'slug' => 'bong-da-viet-nam', 'display_order' => 6, 'show_on_menu' => 1, 'show_on_home' => 0, 'is_active' => 1],
        ]);

        DB::table('articles')->insert([
            [
                'id' => 1,
                'category_id' => 1,
                'author_id' => 1,
                'title' => 'General Motors đưa Colorado tới triển lãm xe độ',
                'slug' => 'general-motors-dua-colorado-toi-trien-lam-xe-do',
                'summary' => 'Chevrolet Colorado Z71 tại triển lãm xe độ SEMA.',
                'content' => '<p>Nội dung bài viết về Chevrolet Colorado Z71.</p>',
                'thumbnail_url' => 'https://bizweb.dktcdn.net/100/020/302/articles/colorado1.jpg',
                'video_url' => 'https://www.youtube.com/embed/rsCD_XoMLQE',
                'status' => 'published',
                'is_featured' => 1,
                'featured_order' => 1,
                'is_hot' => 1,
                'view_count' => 600,
                'comment_count' => 0,
                'published_at' => '2015-11-03 10:58:00',
            ],
            [
                'id' => 2,
                'category_id' => 6,
                'author_id' => 2,
                'title' => 'Nhân tố mới cho U23 Việt Nam trước giải châu Á',
                'slug' => 'nhan-to-moi-cho-u23-viet-nam-truoc-giai-chau-a',
                'summary' => 'Bóng đá U23 Việt Nam trước thềm giải châu Á.',
                'content' => '<p>Bài viết bóng đá U23.</p>',
                'thumbnail_url' => 'https://bizweb.dktcdn.net/100/020/302/articles/u23vn.jpg',
                'video_url' => null,
                'status' => 'published',
                'is_featured' => 0,
                'featured_order' => 9999,
                'is_hot' => 1,
                'view_count' => 150,
                'comment_count' => 0,
                'published_at' => '2015-11-02 10:33:00',
            ],
            [
                'id' => 3,
                'category_id' => 2,
                'author_id' => 3,
                'title' => 'Bài viết nháp đang soạn',
                'slug' => 'bai-viet-nhap-dang-soan',
                'summary' => 'Chưa xuất bản.',
                'content' => '<p>Draft only</p>',
                'thumbnail_url' => null,
                'video_url' => null,
                'status' => 'draft',
                'is_featured' => 0,
                'featured_order' => 9999,
                'is_hot' => 0,
                'view_count' => 0,
                'comment_count' => 0,
                'published_at' => null,
            ],
        ]);

        DB::table('banners')->insert([
            ['id' => 1, 'title' => 'Banner', 'image_url' => 'https://example.com/mid.jpg', 'target_url' => '#', 'position' => 'home_middle', 'display_order' => 1, 'is_active' => 1, 'start_at' => null, 'end_at' => null],
            ['id' => 2, 'title' => 'Banner 1', 'image_url' => 'https://example.com/s1.jpg', 'target_url' => '#', 'position' => 'sidebar_top', 'display_order' => 1, 'is_active' => 1, 'start_at' => null, 'end_at' => null],
            ['id' => 3, 'title' => 'Banner Expired', 'image_url' => 'https://example.com/old.jpg', 'target_url' => '#', 'position' => 'sidebar_top', 'display_order' => 2, 'is_active' => 1, 'start_at' => '2020-01-01 00:00:00', 'end_at' => '2020-02-01 00:00:00'],
        ]);
    }
}
