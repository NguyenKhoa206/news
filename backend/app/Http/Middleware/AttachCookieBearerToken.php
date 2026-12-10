<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Cookie;
use Symfony\Component\HttpFoundation\Response;

class AttachCookieBearerToken
{
    public const USER_COOKIE = 'newsup_user_token';
    public const ADMIN_COOKIE = 'newsup_cms_token';
    public const USER_HINT_COOKIE = 'newsup_user_logged_in';
    public const ADMIN_HINT_COOKIE = 'newsup_cms_logged_in';
    public const TOKEN_TTL_MINUTES = 1440;

    public static function isAdminContext(Request $request): bool
    {
        return $request->is('api/v1/admin', 'api/v1/admin/*')
            || strtolower((string) $request->header('X-Newsup-Client')) === 'admin';
    }

    public static function cookieNameForRequest(Request $request): string
    {
        return self::isAdminContext($request) ? self::ADMIN_COOKIE : self::USER_COOKIE;
    }

    public static function hintCookieNameFor(string $cookieName): string
    {
        return $cookieName === self::ADMIN_COOKIE ? self::ADMIN_HINT_COOKIE : self::USER_HINT_COOKIE;
    }

    public static function makeAuthCookie(Request $request, string $name, string $token, int $minutes = self::TOKEN_TTL_MINUTES): Cookie
    {
        return Cookie::create(
            name: $name,
            value: $token,
            expire: now()->addMinutes($minutes),
            path: '/',
            domain: null,
            secure: $request->isSecure(),
            httpOnly: true,
            raw: false,
            sameSite: Cookie::SAMESITE_LAX,
        );
    }

    public static function makeHintCookie(Request $request, string $name, int $minutes = self::TOKEN_TTL_MINUTES): Cookie
    {
        return Cookie::create(
            name: $name,
            value: '1',
            expire: now()->addMinutes($minutes),
            path: '/',
            domain: null,
            secure: $request->isSecure(),
            httpOnly: false,
            raw: false,
            sameSite: Cookie::SAMESITE_LAX,
        );
    }

    public static function expireCookie(Request $request, string $name, bool $httpOnly = true): Cookie
    {
        return Cookie::create(
            name: $name,
            value: '',
            expire: 1,
            path: '/',
            domain: null,
            secure: $request->isSecure(),
            httpOnly: $httpOnly,
            raw: false,
            sameSite: Cookie::SAMESITE_LAX,
        );
    }

    public static function attachAuthCookies(Response $response, Request $request, string $cookieName, string $token): Response
    {
        $response->headers->setCookie(self::makeAuthCookie($request, $cookieName, $token));
        $response->headers->setCookie(self::makeHintCookie($request, self::hintCookieNameFor($cookieName)));

        return $response;
    }

    public static function clearAuthCookies(Response $response, Request $request, string $cookieName): Response
    {
        $response->headers->setCookie(self::expireCookie($request, $cookieName, true));
        $response->headers->setCookie(self::expireCookie($request, self::hintCookieNameFor($cookieName), false));

        return $response;
    }

    public function handle(Request $request, Closure $next): Response
    {
        $cookieName = self::cookieNameForRequest($request);
        $usedCookie = false;

        if (! $request->bearerToken()) {
            $token = $request->cookie($cookieName);
            if (is_string($token) && $token !== '') {
                $request->headers->set('Authorization', 'Bearer '.$token);
                $usedCookie = true;
            }
        }

        $response = $next($request);

        if ($usedCookie && $response->getStatusCode() === 401) {
            self::clearAuthCookies($response, $request, $cookieName);
        } elseif ($usedCookie && $response->getStatusCode() < 400) {
            $hintCookie = self::hintCookieNameFor($cookieName);
            $alreadySet = false;
            foreach ($response->headers->getCookies() as $cookie) {
                if ($cookie->getName() === $hintCookie) {
                    $alreadySet = true;
                    break;
                }
            }
            if (! $alreadySet && $request->cookie($hintCookie) !== '1') {
                $response->headers->setCookie(self::makeHintCookie($request, $hintCookie));
            }
        }

        return $response;
    }
}
