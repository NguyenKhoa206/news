<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Middleware\AttachCookieBearerToken;
use App\Models\Admin;
use App\Models\AdminLog;
use App\Models\Member;
use App\Support\ContentHelper;
use App\Support\RecaptchaVerifier;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;


class AuthController extends Controller
{
    public function register(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'first_name' => ['nullable', 'string', 'max:60'],
            'last_name' => ['nullable', 'string', 'max:60'],
            'full_name' => ['nullable', 'string', 'min:2', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:members,email'],
            'password' => ['required', 'string', 'min:6', 'max:100'],
            'phone' => ['nullable', 'string', 'max:20', 'regex:'.ContentHelper::PHONE_REGEX],
            'gender' => ['nullable', 'in:male,female,other'],
        ], [
            'email.required' => 'Vui lòng nhập email.',
            'email.email' => 'Email không đúng định dạng.',
            'email.unique' => 'Email này đã được đăng ký.',
            'password.required' => 'Vui lòng nhập mật khẩu.',
            'password.min' => 'Mật khẩu tối thiểu 6 ký tự.',
            'phone.regex' => ContentHelper::PHONE_ERROR,
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($captchaErr = RecaptchaVerifier::verifyOrFail($request->input('recaptcha_token'), $request->ip())) {
            return $captchaErr;
        }

        $data = $validator->validated();
        $fullName = trim((string) ($data['full_name'] ?? trim(($data['first_name'] ?? '').' '.($data['last_name'] ?? ''))));
        if (mb_strlen($fullName) < 2) {
            return response()->json([
                'message' => 'Vui lòng nhập họ và tên hợp lệ.',
            ], 422);
        }

        $email = mb_strtolower(trim($data['email']));
        if (Admin::query()->where('email', $email)->exists()) {
            return response()->json([
                'message' => 'Email này đã được đăng ký trong hệ thống.',
            ], 422);
        }

        $username = $this->generateUniqueUsername(Str::before($email, '@'));
        $memCode = $this->generateUniqueMemCode();

        $phone = trim((string) ($data['phone'] ?? ''));

        $member = Member::query()->create([
            'username' => $username,
            'mem_code' => $memCode,
            'email' => $email,
            'password_hash' => Hash::make($data['password']),
            'full_name' => $fullName,
            'phone' => $phone !== '' ? $phone : null,
            'gender' => $data['gender'] ?? null,
            'status' => 'active',
            'last_login_at' => now(),
        ]);

        $expiresAt = now()->addMinutes(AttachCookieBearerToken::TOKEN_TTL_MINUTES);
        $token = $member->createToken('newsup-member-token', ['*'], $expiresAt)->plainTextToken;

        AdminLog::record(
            $member,
            'members',
            'create',
            Member::class,
            $member->id,
            null,
            [
                'username' => $member->username,
                'full_name' => $member->full_name,
                'email' => $member->email,
                'mem_code' => $member->mem_code,
            ],
            $request,
            "Đăng ký tài khoản độc giả {$member->full_name}"
        );

        $response = response()->json([
            'message' => 'Đăng ký tài khoản thành công.',
            'user' => $member->toAuthPayload(),
            'token' => $token,
            'expires_at' => $expiresAt->toIso8601String(),
        ], 201);

        AttachCookieBearerToken::attachAuthCookies(
            $response,
            $request,
            AttachCookieBearerToken::USER_COOKIE,
            $token
        );

        return $response;
    }

    public function login(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'string', 'max:150'],
            'password' => ['required', 'string', 'max:100'],
        ], [
            'email.required' => 'Vui lòng nhập email hoặc tên đăng nhập.',
            'password.required' => 'Vui lòng nhập mật khẩu.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($captchaErr = RecaptchaVerifier::verifyOrFail($request->input('recaptcha_token'), $request->ip())) {
            return $captchaErr;
        }

        $login = trim((string) $request->input('email'));
        $password = (string) $request->input('password');
        $normalizedEmail = mb_strtolower($login);

        // Authenticate Member first; fall back to Admin if staff signs in via portal
        $member = Member::query()
            ->where('email', $normalizedEmail)
            ->orWhere('username', $login)
            ->first();

        if ($member && Hash::check($password, $member->password_hash)) {
            if ($blocked = $this->rejectBlockedStatus($member->status)) {
                return $blocked;
            }
            $member->forceFill(['last_login_at' => now()])->save();

            return $this->issueAuthResponse(
                $request,
                $member,
                'newsup-member-token',
                AttachCookieBearerToken::cookieNameForRequest($request),
                'Đăng nhập thành công.'
            );
        }

        $admin = Admin::query()
            ->with('roles.permissions:id,slug')
            ->where('email', $normalizedEmail)
            ->orWhere('username', $login)
            ->first();

        if ($admin && Hash::check($password, $admin->password_hash)) {
            if ($blocked = $this->rejectBlockedStatus($admin->status)) {
                return $blocked;
            }
            $admin->forceFill(['last_login_at' => now()])->save();

            return $this->issueAuthResponse(
                $request,
                $admin,
                'newsup-admin-token',
                AttachCookieBearerToken::cookieNameForRequest($request),
                'Đăng nhập thành công.'
            );
        }

        return response()->json([
            'message' => 'Email/tên đăng nhập hoặc mật khẩu không chính xác.',
        ], 422);
    }

    public function adminLogin(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'email' => ['required', 'string', 'max:150'],
            'password' => ['required', 'string', 'max:100'],
        ], [
            'email.required' => 'Vui lòng nhập email hoặc tên đăng nhập quản trị.',
            'password.required' => 'Vui lòng nhập mật khẩu.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($captchaErr = RecaptchaVerifier::verifyOrFail($request->input('recaptcha_token'), $request->ip())) {
            return $captchaErr;
        }

        $login = trim((string) $request->input('email'));
        $normalizedEmail = mb_strtolower($login);

        $admin = Admin::query()
            ->with('roles.permissions:id,slug')
            ->where('email', $normalizedEmail)
            ->orWhere('username', $login)
            ->first();

        if (! $admin || ! Hash::check((string) $request->input('password'), $admin->password_hash)) {
            return response()->json([
                'message' => 'Tài khoản quản trị hoặc mật khẩu không chính xác.',
            ], 422);
        }

        if ($blocked = $this->rejectBlockedStatus($admin->status)) {
            return $blocked;
        }

        $admin->forceFill(['last_login_at' => now()])->save();

        return $this->issueAuthResponse(
            $request,
            $admin,
            'newsup-admin-token',
            AttachCookieBearerToken::ADMIN_COOKIE,
            'Đăng nhập hệ thống quản trị thành công.'
        );
    }

    public function recover(Request $request): JsonResponse
    {
        $validator = Validator::make([
            'email' => mb_strtolower(trim((string) $request->input('email', ''))),
        ], [
            'email' => ['required', 'email', 'max:150'],
        ], [
            'email.required' => 'Vui lòng nhập địa chỉ email.',
            'email.email' => 'Địa chỉ email không đúng định dạng.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        if ($captchaErr = RecaptchaVerifier::verifyOrFail($request->input('recaptcha_token'), $request->ip())) {
            return $captchaErr;
        }

        $email = $validator->validated()['email'];
        $account = Member::query()->where('email', $email)->first()
            ?? Admin::query()->where('email', $email)->first();

        if (! $account) {
            return response()->json([
                'message' => 'Không tìm thấy tài khoản sử dụng email này.',
            ], 422);
        }

        if ($account->status !== 'active') {
            return response()->json([
                'message' => 'Tài khoản đang bị khóa hoặc chưa được kích hoạt.',
            ], 403);
        }

        $code = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $email],
            [
                'token' => Hash::make($code),
                'attempts' => 0,
                'created_at' => now(),
            ]
        );

        $recipientName = $account instanceof Admin ? $account->display_name : $account->full_name;

        try {
            Mail::raw(
                "Mã xác thực đặt lại mật khẩu tài khoản NewsUp của bạn là: {$code}\nMã có hiệu lực trong 15 phút.",
                static function ($message) use ($email, $recipientName) {
                    $message->to($email, $recipientName)
                        ->subject('[NewsUp] Mã xác thực khôi phục mật khẩu');
                }
            );
        } catch (\Throwable $e) {
            logger()->warning('Không thể gửi email khôi phục mật khẩu.', ['email' => $email, 'error' => $e->getMessage()]);
        }

        logger()->info('NewsUp password reset code generated.', [
            'email' => $email,
            'code' => $code,
        ]);

        return response()->json([
            'message' => 'Mã xác thực 6 số đã được gửi tới email của bạn. Nhập mã xác thực và mật khẩu mới bên dưới.',
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $validator = Validator::make([
            'email' => mb_strtolower(trim((string) $request->input('email', ''))),
            'code' => trim((string) $request->input('code', '')),
            'password' => (string) $request->input('password', ''),
            'password_confirmation' => (string) $request->input('password_confirmation', ''),
        ], [
            'email' => ['required', 'email', 'max:150'],
            'code' => ['required', 'digits:6'],
            'password' => ['required', 'string', 'min:6', 'max:100', 'confirmed'],
        ], [
            'email.required' => 'Vui lòng nhập email.',
            'email.email' => 'Email không đúng định dạng.',
            'code.required' => 'Vui lòng nhập mã xác thực 6 số.',
            'code.digits' => 'Mã xác thực phải gồm đúng 6 chữ số.',
            'password.required' => 'Vui lòng nhập mật khẩu mới.',
            'password.min' => 'Mật khẩu mới phải có ít nhất 6 ký tự.',
            'password.confirmed' => 'Mật khẩu xác nhận không khớp.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $email = $data['email'];
        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (! $record) {
            return response()->json([
                'message' => 'Không tìm thấy yêu cầu đặt lại mật khẩu. Vui lòng gửi lại mã xác thực.',
            ], 422);
        }

        if (Carbon::parse($record->created_at)->addMinutes(15)->isPast()) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();

            return response()->json([
                'message' => 'Mã xác thực đã hết hạn. Vui lòng yêu cầu mã mới.',
            ], 422);
        }

        if ((int) $record->attempts >= 5) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();

            return response()->json([
                'message' => 'Bạn đã nhập sai mã quá 5 lần. Vui lòng yêu cầu mã xác thực mới.',
            ], 422);
        }

        if (! Hash::check($data['code'], $record->token)) {
            DB::table('password_reset_tokens')
                ->where('email', $email)
                ->update(['attempts' => ((int) $record->attempts) + 1]);

            return response()->json([
                'message' => 'Mã xác thực không chính xác.',
            ], 422);
        }

        $account = Member::query()->where('email', $email)->first()
            ?? Admin::query()->where('email', $email)->first();

        if (! $account || $account->status !== 'active') {
            return response()->json([
                'message' => 'Tài khoản không tồn tại hoặc đang bị khóa.',
            ], 403);
        }

        DB::transaction(function () use ($account, $data, $email) {
            $account->forceFill([
                'password_hash' => Hash::make($data['password']),
            ])->save();
            $account->tokens()->delete();
            DB::table('password_reset_tokens')->where('email', $email)->delete();
        });

        AdminLog::record(
            $account,
            'profile',
            'update',
            get_class($account),
            $account->id,
            null,
            ['email' => $account->email, 'password_changed' => true],
            $request,
            'Đặt lại mật khẩu tài khoản qua mã xác thực'
        );

        return response()->json([
            'message' => 'Đặt lại mật khẩu thành công. Bạn có thể đăng nhập bằng mật khẩu mới.',
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        $request->user()?->currentAccessToken()?->delete();

        $cookieName = AttachCookieBearerToken::cookieNameForRequest($request);
        $response = response()->json([
            'message' => 'Đăng xuất thành công.',
        ]);

        AttachCookieBearerToken::clearAuthCookies($response, $request, $cookieName);

        return $response;
    }

    private function issueAuthResponse(
        Request $request,
        Member|Admin $actor,
        string $tokenName,
        string $cookieName,
        string $message
    ): JsonResponse {
        $expiresAt = now()->addMinutes(AttachCookieBearerToken::TOKEN_TTL_MINUTES);
        $token = $actor->createToken($tokenName, ['*'], $expiresAt)->plainTextToken;

        $response = response()->json([
            'message' => $message,
            'user' => $actor->toAuthPayload(),
            'token' => $token,
            'expires_at' => $expiresAt->toIso8601String(),
        ]);

        AttachCookieBearerToken::attachAuthCookies($response, $request, $cookieName, $token);

        return $response;
    }

    public function me(Request $request): JsonResponse
    {
        $actor = $request->user();
        if (! $actor || ($blocked = $this->rejectInactiveActor($actor))) {
            return $blocked ?? response()->json(['message' => 'Chưa đăng nhập.'], 401);
        }

        return response()->json([
            'user' => $actor->toAuthPayload(),
            'expires_at' => $request->user()?->currentAccessToken()?->expires_at?->toIso8601String(),
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $actor = $request->user();
        if (! $actor || ($blocked = $this->rejectInactiveActor($actor))) {
            return $blocked ?? response()->json(['message' => 'Chưa đăng nhập.'], 401);
        }

        $validator = Validator::make($request->all(), [
            'full_name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'display_name' => ['sometimes', 'required', 'string', 'min:2', 'max:120'],
            'email' => ['nullable', 'email:rfc', 'max:190'],
            'avatar_url' => ['nullable', 'string', 'max:500'],
            'avatar' => ['nullable', 'string', 'max:500'],
            'phone' => ['nullable', 'string', 'max:20', 'regex:'.ContentHelper::PHONE_REGEX],
            'gender' => ['nullable', 'in:male,female,other'],
            'bio' => ['nullable', 'string', 'max:500'],
            'current_password' => ['nullable', 'string'],
            'new_password' => ['nullable', 'string', 'min:6', 'max:100'],
            'new_password_confirmation' => ['nullable', 'string', 'same:new_password'],
        ], [
            'phone.regex' => ContentHelper::PHONE_ERROR,
            'new_password_confirmation.same' => 'Xác nhận mật khẩu mới không khớp.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $passwordChanged = false;

        if (! empty($data['new_password'])) {
            if (empty($data['current_password']) || ! Hash::check($data['current_password'], $actor->password_hash)) {
                return response()->json([
                    'message' => 'Mật khẩu hiện tại không đúng.',
                ], 422);
            }
            if (Hash::check($data['new_password'], $actor->password_hash)) {
                return response()->json([
                    'message' => 'Mật khẩu mới phải khác mật khẩu hiện tại.',
                ], 422);
            }
            $actor->password_hash = Hash::make($data['new_password']);
            $passwordChanged = true;
        }

        $oldSnapshot = $actor instanceof Admin
            ? [
                'display_name' => $actor->display_name,
                'phone' => $actor->phone,
                'bio' => $actor->bio,
                'avatar' => $actor->avatar,
            ]
            : [
                'full_name' => $actor->full_name,
                'phone' => $actor->phone,
                'gender' => $actor->gender,
                'bio' => $actor->bio,
                'avatar' => $actor->avatar,
            ];

        if ($actor instanceof Admin) {
            if (array_key_exists('display_name', $data)) {
                $actor->display_name = trim($data['display_name']);
            } elseif (array_key_exists('full_name', $data)) {
                $actor->display_name = trim($data['full_name']);
            }
        } else {
            if (array_key_exists('full_name', $data)) {
                $actor->full_name = trim($data['full_name']);
            }
            if (array_key_exists('gender', $data)) {
                $actor->gender = $data['gender'] ?: null;
            }
            if (
                array_key_exists('email', $data)
                && is_string($data['email'])
                && trim($data['email']) !== ''
                && str_ends_with((string) $actor->email, '@social.newsup.local')
            ) {
                $cleanEmail = strtolower(trim($data['email']));
                if (
                    Member::query()->where('email', $cleanEmail)->where('id', '!=', $actor->id)->exists()
                    || Admin::query()->where('email', $cleanEmail)->exists()
                ) {
                    return response()->json([
                        'message' => 'Email này đã được sử dụng bởi tài khoản khác.',
                    ], 422);
                }
                $actor->email = $cleanEmail;
            }
        }

        if (array_key_exists('avatar', $data)) {
            $actor->avatar = $data['avatar'];
        } elseif (array_key_exists('avatar_url', $data)) {
            $actor->avatar = $data['avatar_url'];
        }

        if (array_key_exists('phone', $data)) {
            $cleanPhone = is_string($data['phone']) ? trim($data['phone']) : '';
            $actor->phone = $cleanPhone === '' ? null : $cleanPhone;
        }
        if (array_key_exists('bio', $data)) {
            $cleanBio = is_string($data['bio']) ? trim($data['bio']) : '';
            $actor->bio = $cleanBio === '' ? null : $cleanBio;
        }

        $actor->save();

        if ($passwordChanged) {
            $currentTokenId = $actor->currentAccessToken()?->id;
            $actor->tokens()->when($currentTokenId, fn ($q) => $q->where('id', '!=', $currentTokenId))->delete();
        }

        $newSnapshot = $actor instanceof Admin
            ? [
                'display_name' => $actor->display_name,
                'phone' => $actor->phone,
                'bio' => $actor->bio,
                'avatar' => $actor->avatar,
                'password_changed' => $passwordChanged,
            ]
            : [
                'full_name' => $actor->full_name,
                'phone' => $actor->phone,
                'gender' => $actor->gender,
                'bio' => $actor->bio,
                'avatar' => $actor->avatar,
                'password_changed' => $passwordChanged,
            ];

        AdminLog::record(
            $actor,
            'profile',
            'update',
            get_class($actor),
            $actor->id,
            $oldSnapshot,
            $newSnapshot,
            $request,
            $passwordChanged ? 'Đổi mật khẩu và cập nhật hồ sơ cá nhân' : 'Cập nhật hồ sơ cá nhân'
        );

        return response()->json([
            'message' => 'Cập nhật hồ sơ thành công.',
            'user' => $actor->toAuthPayload(),
        ]);
    }

    public function myComments(Request $request): JsonResponse
    {
        $actor = $request->user();
        if (! $actor || ($blocked = $this->rejectInactiveActor($actor))) {
            return $blocked ?? response()->json(['message' => 'Chưa đăng nhập.'], 401);
        }

        $comments = $actor
            ->comments()
            ->with(['article:id,title,slug'])
            ->orderByDesc('created_at')
            ->limit(20)
            ->get(['id', 'article_id', 'content', 'status', 'created_at']);

        return response()->json([
            'comments' => $comments,
        ]);
    }

    public function socialRedirect(string $provider): SymfonyResponse
    {
        if (! $this->isSocialConfigured($provider)) {
            return redirect()->away($this->frontendUrl('/account/login?social_error=not_configured'));
        }

        $driver = Socialite::driver($provider)->stateless();
        if ($provider === 'facebook') {
            $driver = $driver->scopes(['email']);
        }

        return $driver->redirect();
    }

    public function socialCallback(Request $request, string $provider): RedirectResponse
    {
        if ($request->filled('error')) {
            return redirect()->away($this->frontendUrl('/account/login?social_error=cancelled'));
        }

        if (! $this->isSocialConfigured($provider)) {
            return redirect()->away($this->frontendUrl('/account/login?social_error=not_configured'));
        }

        try {
            $socialUser = Socialite::driver($provider)->stateless()->user();
        } catch (\Throwable) {
            return redirect()->away($this->frontendUrl('/account/login?social_error=failed'));
        }

        $providerId = trim((string) $socialUser->getId());
        if ($providerId === '') {
            return redirect()->away($this->frontendUrl('/account/login?social_error=failed'));
        }

        $rawEmail = mb_strtolower(trim((string) $socialUser->getEmail()));
        $fullName = trim((string) ($socialUser->getName() ?: $socialUser->getNickname() ?: 'Độc giả NewsUp'));
        if ($fullName === '') {
            $fullName = 'Độc giả NewsUp';
        }
        $fullName = Str::limit($fullName, 120, '');
        $avatar = trim((string) $socialUser->getAvatar()) ?: null;

        if ($rawEmail !== '' && Admin::query()->where('email', $rawEmail)->exists()) {
            return redirect()->away($this->frontendUrl('/account/login?social_error=email_reserved'));
        }

        $member = Member::query()
            ->where('oauth_provider', $provider)
            ->where('oauth_provider_id', $providerId)
            ->first();

        if (! $member && $rawEmail !== '') {
            $member = Member::query()->where('email', $rawEmail)->first();
        }

        if ($member) {
            if ($member->status !== 'active') {
                return redirect()->away($this->frontendUrl('/account/login?social_error=locked'));
            }

            $member->forceFill([
                'oauth_provider' => $member->oauth_provider ?: $provider,
                'oauth_provider_id' => $member->oauth_provider_id ?: $providerId,
                'full_name' => $member->full_name ?: $fullName,
                'avatar' => $avatar ?: $member->avatar,
                'last_login_at' => now(),
            ])->save();
        } else {
            $email = $rawEmail !== '' ? $rawEmail : "{$provider}_{$providerId}@social.newsup.local";
            $seed = $rawEmail !== '' ? Str::before($rawEmail, '@') : $fullName;
            $member = Member::query()->create([
                'username' => $this->generateUniqueUsername($seed),
                'mem_code' => $this->generateUniqueMemCode(),
                'email' => $email,
                'password_hash' => Hash::make(Str::random(40)),
                'oauth_provider' => $provider,
                'oauth_provider_id' => $providerId,
                'full_name' => $fullName,
                'avatar' => $avatar,
                'status' => 'active',
                'last_login_at' => now(),
            ]);

            AdminLog::record(
                $member,
                'members',
                'create',
                Member::class,
                $member->id,
                null,
                [
                    'username' => $member->username,
                    'full_name' => $member->full_name,
                    'email' => $member->email,
                    'mem_code' => $member->mem_code,
                    'oauth_provider' => $provider,
                ],
                $request,
                "Đăng ký độc giả qua {$provider}: {$member->full_name}"
            );
        }

        $expiresAt = now()->addMinutes(AttachCookieBearerToken::TOKEN_TTL_MINUTES);
        $token = $member->createToken("newsup-{$provider}-token", ['*'], $expiresAt)->plainTextToken;

        $response = redirect()->away($this->frontendUrl('/account'));

        AttachCookieBearerToken::attachAuthCookies(
            $response,
            $request,
            AttachCookieBearerToken::USER_COOKIE,
            $token
        );

        return $response;
    }

    private function isSocialConfigured(string $provider): bool
    {
        return filled(config("services.{$provider}.client_id"))
            && filled(config("services.{$provider}.client_secret"));
    }

    private function frontendUrl(string $path = '/'): string
    {
        return rtrim((string) config('services.frontend_url', 'http://localhost:3000'), '/').'/'.ltrim($path, '/');
    }

    private function generateUniqueUsername(string $seed): string
    {
        $baseUsername = Str::slug($seed, '_');
        if ($baseUsername === '') {
            $baseUsername = 'reader';
        }
        $baseUsername = Str::limit($baseUsername, 40, '');
        $username = $baseUsername;
        $suffix = 1;
        while (Member::query()->where('username', $username)->exists()) {
            $username = Str::limit($baseUsername, 36, '').'_'.$suffix;
            $suffix++;
        }

        return $username;
    }

    private function generateUniqueMemCode(): string
    {
        $memCode = 'MEM'.strtoupper(Str::random(6));
        while (Member::query()->where('mem_code', $memCode)->exists()) {
            $memCode = 'MEM'.strtoupper(Str::random(6));
        }

        return $memCode;
    }

    private function rejectBlockedStatus(string $status): ?JsonResponse
    {
        if ($status === 'locked') {
            return response()->json([
                'message' => 'Tài khoản đã bị khóa bởi quản trị viên.',
            ], 403);
        }

        if ($status === 'pending') {
            return response()->json([
                'message' => 'Tài khoản chưa được kích hoạt.',
            ], 403);
        }

        return null;
    }

    private function rejectInactiveActor(Admin|Member $actor): ?JsonResponse
    {
        if ($actor->status === 'active') {
            return null;
        }

        $actor->currentAccessToken()?->delete();

        return response()->json([
            'message' => 'Tài khoản hiện đang bị khóa hoặc chưa được kích hoạt.',
        ], 403);
    }
}
