<?php

namespace App\Support;

use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Redis;

class PortalCache
{
    private const VERSION_KEY = 'portal:cache_version';
    private static bool $pendingFrontendRevalidate = false;

    public static function version(): int
    {
        return (int) self::withFallback(function ($store) {
            $ver = $store->get(self::VERSION_KEY);
            if (! is_numeric($ver) || (int) $ver < 1) {
                $store->forever(self::VERSION_KEY, 1);

                return 1;
            }

            return (int) $ver;
        }, 1);
    }

    public static function remember(string $key, int $ttlSeconds, Closure $resolver): mixed
    {
        $ver = self::version();
        $fullKey = "portal:v{$ver}:{$key}";

        try {
            $store = Cache::store();
            $cached = $store->get($fullKey);
            if ($cached !== null) {
                return $cached;
            }

            $fresh = self::normalizePayload($resolver());
            $store->put($fullKey, $fresh, $ttlSeconds);

            return $fresh;
        } catch (\Throwable) {
            $fallback = Cache::store('file');
            $cached = $fallback->get($fullKey);
            if ($cached !== null) {
                return $cached;
            }

            $fresh = self::normalizePayload($resolver());
            $fallback->put($fullKey, $fresh, $ttlSeconds);

            return $fresh;
        }
    }

    public static function invalidate(): void
    {
        try {
            $store = Cache::store();
            $next = (int) ($store->get(self::VERSION_KEY) ?? 1) + 1;
            $store->forever(self::VERSION_KEY, $next);
        } catch (\Throwable) {
            // Fall back to file store below if Redis is unavailable.
        }

        if (config('cache.default') !== 'file' && config('cache.default') !== 'array') {
            try {
                $fileStore = Cache::store('file');
                $nextFile = (int) ($fileStore->get(self::VERSION_KEY) ?? 1) + 1;
                $fileStore->forever(self::VERSION_KEY, $nextFile);
            } catch (\Throwable) {
                // Ignore secondary fallback errors.
            }
        }

        self::scheduleFrontendRevalidation();
    }

    private static function scheduleFrontendRevalidation(): void
    {
        $url = trim((string) config('services.frontend_revalidate_url', ''));
        if ($url === '' || app()->runningUnitTests() || self::$pendingFrontendRevalidate) {
            return;
        }

        self::$pendingFrontendRevalidate = true;
        $secret = (string) config('services.frontend_revalidate_secret', '');

        app()->terminating(function () use ($url, $secret) {
            self::$pendingFrontendRevalidate = false;
            try {
                Http::timeout(2)
                    ->withHeaders([
                        'Accept' => 'application/json',
                        'X-Revalidate-Secret' => $secret,
                    ])
                    ->post($url, [
                        'tags' => ['portal'],
                        'paths' => ['/'],
                    ]);
            } catch (\Throwable) {
                // Do not fail CMS writes if the Next.js server is temporarily offline.
            }
        });
    }

    /**
     * @return array{store: string, redis_client: string, redis_ok: bool, version: int}
     */
    public static function status(): array
    {
        $redisOk = false;
        if (config('cache.default') === 'redis') {
            try {
                $pong = Redis::connection('cache')->ping();
                $redisOk = strtoupper((string) $pong) === 'PONG' || $pong === true || $pong === 1;
            } catch (\Throwable) {
                $redisOk = false;
            }
        }

        return [
            'store' => (string) config('cache.default'),
            'redis_client' => (string) config('database.redis.client'),
            'redis_ok' => $redisOk,
            'version' => self::version(),
        ];
    }

    private static function withFallback(Closure $callback, mixed $default): mixed
    {
        try {
            return $callback(Cache::store());
        } catch (\Throwable) {
            try {
                return $callback(Cache::store('file'));
            } catch (\Throwable) {
                return $default;
            }
        }
    }

    private static function normalizePayload(mixed $value): mixed
    {
        $encoded = json_encode($value);
        if ($encoded === false) {
            return $value;
        }

        return json_decode($encoded, true);
    }
}
