<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** @var array<int, array{table: string, name: string, definition: string}> */
    private array $indexes = [
        [
            'table' => 'articles',
            'name' => 'idx_articles_status_del_pub',
            'definition' => '(`status`, `deleted_at`, `published_at`)',
        ],
        [
            'table' => 'articles',
            'name' => 'idx_articles_cat_del_order',
            'definition' => '(`category_id`, `status`, `deleted_at`, `category_order`, `view_count`)',
        ],
        [
            'table' => 'articles',
            'name' => 'idx_articles_video_pub',
            'definition' => '(`status`, `deleted_at`, `published_at`, `video_url`(64))',
        ],
        [
            'table' => 'categories',
            'name' => 'idx_categories_active_del_parent',
            'definition' => '(`is_active`, `deleted_at`, `parent_id`, `display_order`)',
        ],
        [
            'table' => 'banners',
            'name' => 'idx_banners_active_order',
            'definition' => '(`is_active`, `display_order`, `id`, `start_at`, `end_at`)',
        ],
        [
            'table' => 'comments',
            'name' => 'idx_comments_member_created',
            'definition' => '(`member_id`, `created_at`)',
        ],
        [
            'table' => 'support_conversations',
            'name' => 'idx_support_member_last',
            'definition' => '(`member_id`, `last_message_at`, `id`)',
        ],
        [
            'table' => 'support_messages',
            'name' => 'idx_support_msg_unread',
            'definition' => '(`conversation_id`, `sender_type`, `is_read_by_admin`, `is_read_by_user`)',
        ],
        [
            'table' => 'adminlogs',
            'name' => 'idx_adminlogs_created',
            'definition' => '(`created_at`, `id`)',
        ],
    ];

    public function up(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        $schema = DB::getDatabaseName();
        foreach ($this->indexes as $index) {
            $exists = DB::table('information_schema.STATISTICS')
                ->where('TABLE_SCHEMA', $schema)
                ->where('TABLE_NAME', $index['table'])
                ->where('INDEX_NAME', $index['name'])
                ->exists();

            if (! $exists) {
                DB::statement("ALTER TABLE `{$index['table']}` ADD INDEX `{$index['name']}` {$index['definition']}");
            }
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            return;
        }

        $schema = DB::getDatabaseName();
        foreach ($this->indexes as $index) {
            $exists = DB::table('information_schema.STATISTICS')
                ->where('TABLE_SCHEMA', $schema)
                ->where('TABLE_NAME', $index['table'])
                ->where('INDEX_NAME', $index['name'])
                ->exists();

            if ($exists) {
                DB::statement("ALTER TABLE `{$index['table']}` DROP INDEX `{$index['name']}`");
            }
        }
    }
};
