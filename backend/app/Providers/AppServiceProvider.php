<?php

namespace App\Providers;

use App\Models\Article;
use App\Models\Banner;
use App\Models\Category;
use App\Models\Comment;
use App\Models\SiteSetting;
use App\Models\Tag;
use App\Support\PortalCache;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $invalidate = static fn () => PortalCache::invalidate();

        foreach ([Article::class, Category::class, Tag::class, Banner::class, Comment::class, SiteSetting::class] as $model) {
            $model::saved($invalidate);
            $model::deleted($invalidate);
        }
        Article::restored($invalidate);
        Category::restored($invalidate);
    }
}
