<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminHasPermission
{
    public function handle(Request $request, Closure $next, string ...$permissions): Response
    {
        $actor = $request->user();

        if (! $actor instanceof Admin) {
            return response()->json([
                'message' => 'Tài khoản này không có quyền truy cập hệ thống quản trị.',
            ], 403);
        }

        if ($actor->status !== 'active') {
            return response()->json([
                'message' => 'Tài khoản quản trị đã bị khóa hoặc tạm ngưng.',
            ], 403);
        }

        if ($permissions !== [] && ! $actor->hasPermission(...$permissions)) {
            return response()->json([
                'message' => 'Bạn không có quyền thực hiện thao tác này.',
            ], 403);
        }

        return $next($request);
    }
}
