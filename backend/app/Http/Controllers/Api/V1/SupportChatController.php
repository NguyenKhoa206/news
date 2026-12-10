<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Member;
use App\Models\SupportConversation;
use App\Models\SupportMessage;
use App\Support\SupportChatBroadcast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class SupportChatController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $member = $this->resolveActiveMember($request);
        if ($member instanceof JsonResponse) {
            return $member;
        }

        $visitorToken = $this->normalizeVisitorToken($request->query('visitor_token'));
        $conversation = $this->findConversation($member, $visitorToken);

        if (! $conversation) {
            return response()->json([
                'conversation' => null,
                'messages' => [],
                'unread_user_count' => 0,
            ]);
        }

        if ($request->boolean('mark_read') && $conversation->unread_user_count > 0) {
            DB::transaction(function () use ($conversation) {
                SupportMessage::query()
                    ->where('conversation_id', $conversation->id)
                    ->where('sender_type', SupportMessage::SENDER_ADMIN)
                    ->where('is_read_by_user', false)
                    ->update(['is_read_by_user' => true]);

                $conversation->update(['unread_user_count' => 0]);
            });
            $conversation->refresh();
        }

        $messages = $conversation->messages()
            ->get(['id', 'conversation_id', 'sender_type', 'sender_name', 'content', 'image_url', 'is_read_by_user', 'created_at']);

        return response()->json([
            'conversation' => $this->serializeConversation($conversation),
            'messages' => $messages,
            'unread_user_count' => (int) $conversation->unread_user_count,
        ]);
    }

    public function storeMessage(Request $request): JsonResponse
    {
        $member = $this->resolveActiveMember($request);
        if ($member instanceof JsonResponse) {
            return $member;
        }

        $validator = Validator::make($request->all(), [
            'visitor_token' => ['nullable', 'string', 'min:16', 'max:64', 'regex:/^[A-Za-z0-9_-]+$/'],
            'sender_name' => ['nullable', 'string', 'min:2', 'max:120'],
            'sender_email' => ['nullable', 'email', 'max:150'],
            'content' => ['nullable', 'string', 'max:2000'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp,gif', 'max:5120'],
        ], [
            'content.max' => 'Tin nhắn tối đa 2000 ký tự.',
            'sender_name.min' => 'Tên hiển thị tối thiểu 2 ký tự.',
            'sender_email.email' => 'Email không đúng định dạng.',
            'image.image' => 'Tệp đính kèm phải là hình ảnh.',
            'image.mimes' => 'Chỉ hỗ trợ ảnh jpg, jpeg, png, webp hoặc gif.',
            'image.max' => 'Ảnh đính kèm tối đa 5MB.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();
        $cleanContent = trim(strip_tags((string) ($data['content'] ?? '')));
        $hasImage = $request->hasFile('image');
        if ($cleanContent === '' && ! $hasImage) {
            return response()->json(['message' => 'Vui lòng nhập tin nhắn hoặc chọn hình ảnh để gửi.'], 422);
        }

        $visitorToken = $this->normalizeVisitorToken($data['visitor_token'] ?? null);
        $conversation = $this->findConversation($member, $visitorToken);

        if ($conversation && $conversation->status === SupportConversation::STATUS_CLOSED) {
            return response()->json([
                'message' => 'Hội thoại hỗ trợ này đã được quản trị viên đóng. Bạn không thể gửi thêm tin nhắn.',
                'conversation' => $this->serializeConversation($conversation),
            ], 403);
        }

        $senderName = $member
            ? ($member->full_name ?: $member->username)
            : trim((string) ($data['sender_name'] ?? ''));
        $senderEmail = $member
            ? $member->email
            : (isset($data['sender_email']) ? mb_strtolower(trim((string) $data['sender_email'])) : null);

        if (! $conversation && mb_strlen($senderName) < 2) {
            return response()->json([
                'message' => 'Vui lòng nhập tên của bạn để bắt đầu trò chuyện.',
            ], 422);
        }

        $imageUrl = null;
        if ($hasImage) {
            $path = $request->file('image')->store('uploads/support-chat/'.now()->format('Y/m'), 'public');
            $imageUrl = '/storage/'.$path;
        }

        $previewText = $cleanContent !== ''
            ? Str::limit(($imageUrl ? '[Hình ảnh] ' : '').$cleanContent, 140)
            : '[Đã gửi 1 hình ảnh]';

        $now = now();
        [$savedConversation, $savedMessage] = DB::transaction(function () use (
            $conversation,
            $member,
            $visitorToken,
            $senderName,
            $senderEmail,
            $cleanContent,
            $imageUrl,
            $previewText,
            $now
        ) {
            if (! $conversation) {
                $token = $visitorToken ?: Str::random(40);
                // Ensure token uniqueness for guest creation
                while (SupportConversation::query()->where('visitor_token', $token)->exists()) {
                    $token = Str::random(40);
                }

                $conversation = SupportConversation::query()->create([
                    'member_id' => $member?->id,
                    'visitor_token' => $token,
                    'sender_name' => $senderName,
                    'sender_email' => $senderEmail ?: null,
                    'status' => SupportConversation::STATUS_OPEN,
                    'unread_admin_count' => 1,
                    'unread_user_count' => 0,
                    'last_message_preview' => $previewText,
                    'last_message_at' => $now,
                ]);
            } else {
                $updates = [
                    'status' => SupportConversation::STATUS_OPEN,
                    'unread_admin_count' => (int) $conversation->unread_admin_count + 1,
                    'last_message_preview' => $previewText,
                    'last_message_at' => $now,
                ];
                if ($member && ! $conversation->member_id) {
                    $updates['member_id'] = $member->id;
                    $updates['sender_name'] = $senderName;
                    $updates['sender_email'] = $senderEmail ?: $conversation->sender_email;
                }
                $conversation->update($updates);
            }

            $message = SupportMessage::query()->create([
                'conversation_id' => $conversation->id,
                'sender_type' => SupportMessage::SENDER_USER,
                'member_id' => $member?->id,
                'admin_id' => null,
                'sender_name' => $conversation->sender_name,
                'content' => $cleanContent,
                'image_url' => $imageUrl,
                'is_read_by_admin' => false,
                'is_read_by_user' => true,
                'created_at' => $now,
            ]);

            return [$conversation->fresh(), $message];
        });

        $messages = $savedConversation->messages()
            ->get(['id', 'conversation_id', 'sender_type', 'sender_name', 'content', 'image_url', 'is_read_by_user', 'created_at']);

        SupportChatBroadcast::dispatch($savedConversation, 'message', SupportMessage::SENDER_USER);

        return response()->json([
            'message' => 'Đã gửi tin nhắn tới quản trị viên.',
            'conversation' => $this->serializeConversation($savedConversation),
            'sent_message' => $savedMessage,
            'messages' => $messages,
        ], 201);
    }

    private function resolveActiveMember(Request $request): Member|JsonResponse|null
    {
        $user = auth('sanctum')->user();
        if (! $user instanceof Member) {
            return null;
        }
        if ($user->status !== 'active') {
            return response()->json(['message' => 'Tài khoản độc giả đang bị khóa.'], 403);
        }

        return $user;
    }

    private function normalizeVisitorToken(mixed $raw): ?string
    {
        if (! is_string($raw)) {
            return null;
        }
        $trimmed = trim($raw);
        if ($trimmed === '' || strlen($trimmed) < 16 || strlen($trimmed) > 64) {
            return null;
        }
        if (! preg_match('/^[A-Za-z0-9_-]+$/', $trimmed)) {
            return null;
        }

        return $trimmed;
    }

    private function findConversation(?Member $member, ?string $visitorToken): ?SupportConversation
    {
        if ($member) {
            $memberConv = SupportConversation::query()
                ->where('member_id', $member->id)
                ->orderByDesc('last_message_at')
                ->orderByDesc('id')
                ->first();
            if ($memberConv) {
                return $memberConv;
            }
            if ($visitorToken !== null) {
                return SupportConversation::query()
                    ->where('visitor_token', $visitorToken)
                    ->whereNull('member_id')
                    ->first();
            }

            return null;
        }

        if ($visitorToken === null) {
            return null;
        }

        return SupportConversation::query()
            ->where('visitor_token', $visitorToken)
            ->whereNull('member_id')
            ->first();
    }

    private function serializeConversation(SupportConversation $conversation): array
    {
        return [
            'id' => (int) $conversation->id,
            'visitor_token' => $conversation->visitor_token,
            'socket_channel' => SupportChatBroadcast::threadChannelName($conversation->visitor_token),
            'sender_name' => $conversation->sender_name,
            'sender_email' => $conversation->sender_email,
            'status' => $conversation->status,
            'unread_user_count' => (int) $conversation->unread_user_count,
            'last_message_at' => $conversation->last_message_at?->toIso8601String(),
        ];
    }
}
