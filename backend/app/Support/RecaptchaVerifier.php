<?php

namespace App\Support;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;

class RecaptchaVerifier
{
    public static function isEnabled(): bool
    {
        return (bool) config('services.recaptcha.enabled', false)
            && filled(config('services.recaptcha.site_key'))
            && filled(config('services.recaptcha.secret_key'));
    }

    public static function publicConfig(): array
    {
        $enabled = self::isEnabled();

        return [
            'recaptcha_enabled' => $enabled ? '1' : '0',
            'recaptcha_site_key' => $enabled ? (string) config('services.recaptcha.site_key') : '',
        ];
    }

    public static function verifyOrFail(?string $token, ?string $ip = null): ?JsonResponse
    {
        if (! self::isEnabled()) {
            return null;
        }

        $trimmed = is_string($token) ? trim($token) : '';
        if ($trimmed === '') {
            return response()->json([
                'message' => 'Vui lòng tích chọn xác nhận "Tôi không phải là người máy" (reCAPTCHA).',
            ], 422);
        }

        try {
            $payload = [
                'secret' => (string) config('services.recaptcha.secret_key'),
                'response' => $trimmed,
            ];
            if ($ip && ! in_array($ip, ['127.0.0.1', '::1'], true)) {
                $payload['remoteip'] = $ip;
            }

            $response = Http::asForm()
                ->timeout(5)
                ->post('https://www.google.com/recaptcha/api/siteverify', $payload);

            if ($response->ok() && $response->json('success') === true) {
                return null;
            }

            logger()->warning('Google reCAPTCHA verification rejected.', [
                'status' => $response->status(),
                'error_codes' => $response->json('error-codes'),
                'hostname' => $response->json('hostname'),
                'token_len' => strlen($trimmed),
                'token_head' => substr($trimmed, 0, 16),
                'site_key' => config('services.recaptcha.site_key'),
            ]);
        } catch (\Throwable $e) {
            logger()->warning('Google reCAPTCHA verification error.', ['error' => $e->getMessage()]);
        }

        return response()->json([
            'message' => 'Xác minh Google reCAPTCHA không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.',
        ], 422);
    }
}
