<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AdminLog;
use App\Models\SupportConversation;
use App\Models\SupportMessage;
use App\Support\SupportChatBroadcast;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class AdminChatController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $perPage = min(max((int) $request->integer('per_page', 20), 1), 50);

        $query = SupportConversation::query()
            ->with(['member:id,mem_code,username,full_name,email']);

        if ($request->filled('status')) {
            $query->where('status', $request->string('status'));
        }
        if ($search = trim((string) $request->query('search', ''))) {
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $search);
            $query->where(function ($q) use ($escaped) {
                $q->where('sender_name', 'LIKE', "%{$escaped}%")
                    ->orWhere('sender_email', 'LIKE', "%{$escaped}%")
                    ->orWhere('last_message_preview', 'LIKE', "%{$escaped}%");
            });
        }

        $conversations = $query
            ->orderByRaw('CASE WHEN unread_admin_count > 0 THEN 0 ELSE 1 END ASC')
            ->orderByDesc('last_message_at')
            ->orderByDesc('id')
            ->paginate($perPage);

        $totalUnread = $this->totalUnreadCount();

        return response()->json([
            'conversations' => $conversations,
            'total_unread' => $totalUnread,
        ]);
    }

    private function totalUnreadCount(): int
    {
        return (int) SupportConversation::query()->sum('unread_admin_count');
    }

    public function show(int $id): JsonResponse
    {
        $conversation = SupportConversation::query()
            ->with(['member:id,mem_code,username,full_name,email'])
            ->findOrFail($id);

        if ($conversation->unread_admin_count > 0) {
            DB::transaction(function () use ($conversation) {
                SupportMessage::query()
                    ->where('conversation_id', $conversation->id)
                    ->where('sender_type', SupportMessage::SENDER_USER)
                    ->where('is_read_by_admin', false)
                    ->update(['is_read_by_admin' => true]);

                $conversation->update(['unread_admin_count' => 0]);
            });
            $conversation->refresh();
        }

        $messages = $conversation->messages()
            ->with(['admin:id,username,display_name', 'member:id,username,full_name'])
            ->get();

        return response()->json([
            'conversation' => $conversation,
            'messages' => $messages,
            'total_unread' => $this->totalUnreadCount(),
        ]);
    }

    public function reply(int $id, Request $request): JsonResponse
    {
        $conversation = SupportConversation::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'content' => ['nullable', 'string', 'max:2000'],
            'image' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp,gif', 'max:10240'],
        ], [
            'content.max' => 'Nội dung phản hồi tối đa 2000 ký tự.',
            'image.image' => 'Tệp đính kèm phải là hình ảnh.',
            'image.mimes' => 'Chỉ hỗ trợ ảnh jpg, jpeg, png, webp hoặc gif.',
            'image.max' => 'Ảnh đính kèm tối đa 10MB.',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $cleanContent = trim(strip_tags((string) ($validator->validated()['content'] ?? '')));
        $hasImage = $request->hasFile('image');
        if ($cleanContent === '' && ! $hasImage) {
            return response()->json(['message' => 'Vui lòng nhập nội dung phản hồi hoặc chọn hình ảnh.'], 422);
        }

        $imageUrl = null;
        if ($hasImage) {
            $path = $request->file('image')->store('uploads/support-chat/'.now()->format('Y/m'), 'public');
            $imageUrl = '/storage/'.$path;
        }

        $previewText = $cleanContent !== ''
            ? Str::limit(($imageUrl ? '[Hình ảnh] ' : '').$cleanContent, 140)
            : '[Đã gửi 1 hình ảnh]';

        /** @var \App\Models\Admin $user */
        $user = $request->user();
        $adminName = $user->display_name ?: $user->username;
        $now = now();

        $reply = DB::transaction(function () use ($conversation, $user, $adminName, $cleanContent, $imageUrl, $previewText, $now) {
            SupportMessage::query()
                ->where('conversation_id', $conversation->id)
                ->where('sender_type', SupportMessage::SENDER_USER)
                ->where('is_read_by_admin', false)
                ->update(['is_read_by_admin' => true]);

            $msg = SupportMessage::query()->create([
                'conversation_id' => $conversation->id,
                'sender_type' => SupportMessage::SENDER_ADMIN,
                'member_id' => null,
                'admin_id' => $user->id,
                'sender_name' => $adminName,
                'content' => $cleanContent,
                'image_url' => $imageUrl,
                'is_read_by_admin' => true,
                'is_read_by_user' => false,
                'created_at' => $now,
            ]);

            $conversation->update([
                'status' => SupportConversation::STATUS_OPEN,
                'unread_admin_count' => 0,
                'unread_user_count' => (int) $conversation->unread_user_count + 1,
                'last_message_preview' => $previewText,
                'last_message_at' => $now,
            ]);

            return $msg;
        });

        AdminLog::record(
            $user,
            'comments',
            'reply',
            SupportConversation::class,
            $conversation->id,
            null,
            ['sender_name' => $conversation->sender_name, 'content' => Str::limit($cleanContent, 120)],
            $request,
            "Trả lời tin nhắn hỗ trợ từ {$conversation->sender_name}"
        );

        $conversation = $conversation->fresh(['member:id,mem_code,username,full_name,email']);
        $messages = $conversation->messages()
            ->with(['admin:id,username,display_name', 'member:id,username,full_name'])
            ->get();

        SupportChatBroadcast::dispatch($conversation, 'message', SupportMessage::SENDER_ADMIN);

        return response()->json([
            'message' => 'Đã gửi phản hồi.',
            'reply' => $reply,
            'conversation' => $conversation,
            'messages' => $messages,
        ], 201);
    }

    public function update(int $id, Request $request): JsonResponse
    {
        $conversation = SupportConversation::query()->findOrFail($id);

        $validator = Validator::make($request->all(), [
            'status' => ['required', 'in:open,closed'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'message' => $validator->errors()->first(),
                'errors' => $validator->errors(),
            ], 422);
        }

        $nextStatus = (string) $validator->validated()['status'];
        $oldStatus = $conversation->status;
        $conversation->update(['status' => $nextStatus]);

        AdminLog::record(
            $request->user(),
            'comments',
            'update',
            SupportConversation::class,
            $conversation->id,
            ['status' => $oldStatus],
            ['status' => $nextStatus],
            $request,
            "Cập nhật trạng thái hội thoại hỗ trợ #{$conversation->id}"
        );

        SupportChatBroadcast::dispatch($conversation, 'status');

        return response()->json([
            'message' => $nextStatus === 'closed' ? 'Đã đóng hội thoại.' : 'Đã mở lại hội thoại.',
            'conversation' => $conversation->fresh(['member:id,mem_code,username,full_name,email']),
        ]);
    }

    public function destroy(int $id, Request $request): JsonResponse
    {
        $conversation = SupportConversation::query()->findOrFail($id);
        $snapshot = ['sender_name' => $conversation->sender_name, 'sender_email' => $conversation->sender_email];
        $broadcastTarget = clone $conversation;
        $conversation->delete();

        AdminLog::record(
            $request->user(),
            'comments',
            'delete',
            SupportConversation::class,
            $id,
            $snapshot,
            null,
            $request,
            "Xóa hội thoại hỗ trợ #{$id}"
        );

        SupportChatBroadcast::dispatch($broadcastTarget, 'deleted');

        return response()->json([
            'message' => 'Đã xóa hội thoại.',
            'total_unread' => $this->totalUnreadCount(),
        ]);
    }
}
