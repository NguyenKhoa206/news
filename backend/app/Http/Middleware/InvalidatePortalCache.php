<?php

namespace App\Http\Middleware;

use App\Support\PortalCache;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class InvalidatePortalCache
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);

        if (
            ! in_array($request->method(), ['GET', 'HEAD', 'OPTIONS'], true)
            && $response->isSuccessful()
            && ! $request->is('api/v1/admin/chats*', 'api/v1/admin/auth*', 'api/v1/admin/upload')
        ) {
            PortalCache::invalidate();
        }

        return $response;
    }
}
