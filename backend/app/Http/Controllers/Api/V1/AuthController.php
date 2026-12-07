<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\AdminLog;
use App\Models\Member;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;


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
            'phone' => ['nullable', 'string', 'max:30'],
            'gender' => ['nullable', 'in:male,female,other'],
        ], [
            'email.required' => 'Vui lòng nhập email.',
            'email.email' => 'Email không đúng định dạng.',
            'email.unique' => 'Email này đã được đăng ký.',
            'password.required' => 'Vui lòng nhập mật khẩu.',
            'password.min' => 'Mật khẩu tối thiểu 6 ký tự.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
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

        $baseUsername = Str::slug(Str::before($email, '@'), '_');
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

        $memCode = 'MEM'.strtoupper(Str::random(6));
        while (Member::query()->where('mem_code', $memCode)->exists()) {
            $memCode = 'MEM'.strtoupper(Str::random(6));
        }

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

        $token = $member->createToken('newsup-member-token')->plainTextToken;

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

        return response()->json([
            'message' => 'Đăng ký tài khoản thành công.',
            'user' => $member->toAuthPayload(),
            'token' => $token,
        ], 201);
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
            $token = $member->createToken('newsup-member-token')->plainTextToken;

            return response()->json([
                'message' => 'Đăng nhập thành công.',
                'user' => $member->toAuthPayload(),
                'token' => $token,
            ]);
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
            $token = $admin->createToken('newsup-admin-token')->plainTextToken;

            return response()->json([
                'message' => 'Đăng nhập thành công.',
                'user' => $admin->toAuthPayload(),
                'token' => $token,
            ]);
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
        $token = $admin->createToken('newsup-admin-token')->plainTextToken;

        return response()->json([
            'message' => 'Đăng nhập hệ thống quản trị thành công.',
            'user' => $admin->toAuthPayload(),
            'token' => $token,
        ]);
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
            'message' => 'Đã tạo mã xác thực 6 số gửi tới email của bạn. Nhập mã xác thực và mật khẩu mới bên dưới (môi trường local XAMPP xem mã tại backend/storage/logs/laravel.log).',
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

        return response()->json([
            'message' => 'Đăng xuất thành công.',
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $actor = $request->user();
        if (! $actor || ($blocked = $this->rejectInactiveActor($actor))) {
            return $blocked ?? response()->json(['message' => 'Chưa đăng nhập.'], 401);
        }

        return response()->json([
            'user' => $actor->toAuthPayload(),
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
            'avatar_url' => ['nullable', 'string', 'max:500'],
            'avatar' => ['nullable', 'string', 'max:500'],
            'phone' => ['nullable', 'string', 'max:30'],
            'gender' => ['nullable', 'in:male,female,other'],
            'bio' => ['nullable', 'string', 'max:500'],
            'current_password' => ['nullable', 'string'],
            'new_password' => ['nullable', 'string', 'min:6', 'max:100'],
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
                $actor->gender = $data['gender'];
            }
        }

        if (array_key_exists('avatar', $data)) {
            $actor->avatar = $data['avatar'];
        } elseif (array_key_exists('avatar_url', $data)) {
            $actor->avatar = $data['avatar_url'];
        }

        if (array_key_exists('phone', $data)) {
            $actor->phone = $data['phone'];
        }
        if (array_key_exists('bio', $data)) {
            $actor->bio = $data['bio'];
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
