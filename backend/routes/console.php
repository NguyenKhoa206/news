<?php

use App\Models\RssSource;
use App\Support\ArticleViewCounter;
use App\Support\RssImporter;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('articles:flush-views', function () {
    $result = ArticleViewCounter::flush();
    $this->info("Flushed {$result['views']} views across {$result['articles']} article(s).");
})->purpose('Flush buffered Redis article view counts to MySQL');

Artisan::command('news:fetch-rss {--source= : ID nguồn RSS cụ thể}', function () {
    $sourceId = $this->option('source');
    if ($sourceId) {
        $source = RssSource::query()->findOrFail((int) $sourceId);
        $res = RssImporter::importSource($source, true);
        if ($res['error'] !== null && $res['imported'] === 0) {
            $this->error("Lỗi nguồn {$source->name}: {$res['error']}");

            return 1;
        }
        $this->info("Nguồn {$source->name}: lấy mới {$res['imported']} bài, bỏ qua {$res['skipped']} bài trùng.");

        return 0;
    }

    $res = RssImporter::importAllActive();
    $this->info("Đã chạy {$res['sources']} nguồn RSS: lấy mới {$res['imported']} bài, bỏ qua {$res['skipped']} bài trùng.");
    foreach ($res['errors'] as $err) {
        $this->warn($err);
    }

    return 0;
})->purpose('Tự động lấy bài viết mới từ các nguồn báo RSS đang kích hoạt');

Schedule::command('articles:flush-views')->everyMinute()->withoutOverlapping();
Schedule::command('news:fetch-rss')->everyFifteenMinutes()->withoutOverlapping();
