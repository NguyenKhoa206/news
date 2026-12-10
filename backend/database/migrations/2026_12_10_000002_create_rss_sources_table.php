<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('rss_sources')) {
            Schema::create('rss_sources', function (Blueprint $table): void {
                $table->id();
                $table->string('name', 120);
                $table->string('feed_url', 500)->unique();
                $table->unsignedBigInteger('category_id');
                $table->unsignedBigInteger('author_id')->nullable();
                $table->enum('default_status', ['draft', 'published'])->default('published');
                $table->boolean('fetch_full_content')->default(true);
                $table->unsignedSmallInteger('max_items_per_run')->default(5);
                $table->boolean('is_active')->default(true);
                $table->timestamp('last_fetched_at')->nullable();
                $table->string('last_status', 30)->nullable();
                $table->string('last_message', 500)->nullable();
                $table->unsignedInteger('imported_count')->default(0);
                $table->timestamps();

                $table->index(['is_active', 'last_fetched_at'], 'idx_rss_sources_active_fetched');
                $table->foreign('category_id')->references('id')->on('categories')->cascadeOnDelete();
                $table->foreign('author_id')->references('id')->on('admin')->nullOnDelete();
            });
        }

        Schema::table('articles', function (Blueprint $table): void {
            if (! Schema::hasColumn('articles', 'source_url')) {
                $table->string('source_url', 700)->nullable()->after('video_url');
            }
            if (! Schema::hasColumn('articles', 'source_hash')) {
                $table->char('source_hash', 64)->nullable()->unique('uq_articles_source_hash')->after('source_url');
            }
            if (! Schema::hasColumn('articles', 'source_name')) {
                $table->string('source_name', 120)->nullable()->after('source_hash');
            }
        });

        // Seed starter Vietnamese RSS feeds matching existing categories when present
        $categoriesBySlug = DB::table('categories')->pluck('id', 'slug');
        $defaultAdminId = DB::table('admin')->orderBy('id')->value('id');
        if ($categoriesBySlug->isNotEmpty()) {
            $starterFeeds = [
                [
                    'name' => 'VnExpress — Thời sự',
                    'feed_url' => 'https://vnexpress.net/rss/thoi-su.rss',
                    'slug' => 'tin-tuc',
                ],
                [
                    'name' => 'VnExpress — Thể thao',
                    'feed_url' => 'https://vnexpress.net/rss/the-thao.rss',
                    'slug' => 'tin-the-thao',
                ],
                [
                    'name' => 'VnExpress — Số hóa',
                    'feed_url' => 'https://vnexpress.net/rss/so-hoa.rss',
                    'slug' => 'suc-manh-so',
                ],
                [
                    'name' => 'VnExpress — Du lịch',
                    'feed_url' => 'https://vnexpress.net/rss/du-lich.rss',
                    'slug' => 'du-lich',
                ],
            ];

            $now = now();
            foreach ($starterFeeds as $feed) {
                $catId = $categoriesBySlug[$feed['slug']] ?? null;
                if (! $catId) {
                    continue;
                }
                DB::table('rss_sources')->updateOrInsert(
                    ['feed_url' => $feed['feed_url']],
                    [
                        'name' => $feed['name'],
                        'category_id' => $catId,
                        'author_id' => $defaultAdminId,
                        'default_status' => 'published',
                        'fetch_full_content' => true,
                        'max_items_per_run' => 5,
                        'is_active' => true,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]
                );
            }
        }
    }

    public function down(): void
    {
        Schema::table('articles', function (Blueprint $table): void {
            if (Schema::hasColumn('articles', 'source_hash')) {
                $table->dropUnique('uq_articles_source_hash');
                $table->dropColumn('source_hash');
            }
            if (Schema::hasColumn('articles', 'source_url')) {
                $table->dropColumn('source_url');
            }
            if (Schema::hasColumn('articles', 'source_name')) {
                $table->dropColumn('source_name');
            }
        });

        Schema::dropIfExists('rss_sources');
    }
};
