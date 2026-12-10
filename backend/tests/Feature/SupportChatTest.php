<?php

namespace Tests\Feature;

use App\Events\SupportChatUpdated;
use App\Models\SupportMessage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Broadcast;
use Illuminate\Support\Facades\Event;
use Tests\Concerns\SeedsNewsupTestDatabase;
use Tests\TestCase;

class SupportChatTest extends TestCase
{
    use SeedsNewsupTestDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->resetNewsupTestDatabase();
    }

    public function test_guest_and_member_can_chat_with_admin_and_enforce_rbac(): void
    {
        // 1. Guest starts a support conversation
        $guestRes = $this->postJson('/api/v1/support-chat/messages', [
            'sender_name' => 'Minh Anh',
            'sender_email' => 'minhanh@example.com',
            'content' => 'Xin hỏi cách gửi bài cộng tác?',
        ])->assertCreated()
            ->assertJsonPath('conversation.sender_name', 'Minh Anh')
            ->assertJsonPath('conversation.status', 'open')
            ->assertJsonCount(1, 'messages');

        $visitorToken = (string) $guestRes->json('conversation.visitor_token');
        $guestConvId = (int) $guestRes->json('conversation.id');
        $this->assertGreaterThanOrEqual(16, strlen($visitorToken));

        // 2. Member logs in and starts their own chat (protected from guest lookup)
        $memberToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertOk()->json('token');

        $memberRes = $this->withToken($memberToken)->postJson('/api/v1/support-chat/messages', [
            'content' => 'Tài khoản độc giả cần hỗ trợ đổi email.',
        ])->assertCreated()
            ->assertJsonPath('conversation.sender_name', 'Độc Giả');

        $memberVisitorToken = (string) $memberRes->json('conversation.visitor_token');
        $memberConvId = (int) $memberRes->json('conversation.id');

        // Guest cannot hijack member's conversation using its visitor_token
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/support-chat?visitor_token={$memberVisitorToken}")
            ->assertOk()
            ->assertJsonPath('conversation', null)
            ->assertJsonCount(0, 'messages');

        // Member cannot access admin chat inbox (403)
        $this->withToken($memberToken)->getJson('/api/v1/admin/chats')->assertStatus(403);

        // Author without comments.manage is blocked (403)
        $authorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.tung@newsup.local',
            'password' => 'Author@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($authorToken)->getJson('/api/v1/admin/chats')->assertStatus(403);

        // 3. Editor opens inbox, reads conversation (marks admin read), and replies
        $editorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        $inbox = $this->withToken($editorToken)->getJson('/api/v1/admin/chats')
            ->assertOk()
            ->assertJsonPath('total_unread', 2);
        $this->assertCount(2, $inbox->json('conversations.data'));

        $this->withToken($editorToken)->getJson("/api/v1/admin/chats/{$guestConvId}")
            ->assertOk()
            ->assertJsonPath('conversation.unread_admin_count', 0)
            ->assertJsonCount(1, 'messages');

        $this->withToken($editorToken)->postJson("/api/v1/admin/chats/{$guestConvId}/reply", [
            'content' => 'Chào Minh Anh, bạn có thể gửi bài qua email tòa soạn nhé.',
        ])->assertCreated()
            ->assertJsonPath('conversation.unread_user_count', 1)
            ->assertJsonCount(2, 'messages');

        // 4. Guest polls with mark_read=1 -> receives reply and resets unread_user_count
        $this->flushHeaders();
        $this->app['auth']->forgetGuards();
        $this->getJson("/api/v1/support-chat?visitor_token={$visitorToken}&mark_read=1")
            ->assertOk()
            ->assertJsonCount(2, 'messages')
            ->assertJsonPath('unread_user_count', 0)
            ->assertJsonPath('messages.1.sender_type', 'admin');

        // 5. Editor closes conversation -> user/member is blocked (403) from sending further messages or images until reopened
        $this->withToken($editorToken)->patchJson("/api/v1/admin/chats/{$memberConvId}", [
            'status' => 'closed',
        ])->assertOk()
            ->assertJsonPath('conversation.status', 'closed');

        $this->app['auth']->forgetGuards();
        $this->withToken($memberToken)->postJson('/api/v1/support-chat/messages', [
            'content' => 'Tin nhắn sau khi đã đóng',
        ])->assertStatus(403)
            ->assertJsonPath('conversation.status', 'closed');

        // Reopen conversation -> member & admin can exchange image messages
        $this->app['auth']->forgetGuards();
        $this->withToken($editorToken)->patchJson("/api/v1/admin/chats/{$memberConvId}", [
            'status' => 'open',
        ])->assertOk()
            ->assertJsonPath('conversation.status', 'open');

        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2ZkAAAAASUVORK5CYII=');
        $this->app['auth']->forgetGuards();
        $imgMsgRes = $this->withToken($memberToken)->post('/api/v1/support-chat/messages', [
            'image' => UploadedFile::fake()->createWithContent('chat-photo.png', $pngBytes),
        ], ['Accept' => 'application/json'])->assertCreated();
        $this->assertStringStartsWith('/storage/uploads/support-chat/', (string) $imgMsgRes->json('sent_message.image_url'));

        $this->app['auth']->forgetGuards();
        $adminImgRes = $this->withToken($editorToken)->post("/api/v1/admin/chats/{$memberConvId}/reply", [
            'content' => 'Ảnh hướng dẫn',
            'image' => UploadedFile::fake()->createWithContent('admin-guide.png', $pngBytes),
        ], ['Accept' => 'application/json'])->assertCreated();
        $this->assertStringStartsWith('/storage/uploads/support-chat/', (string) $adminImgRes->json('reply.image_url'));

        $this->withToken($editorToken)->deleteJson("/api/v1/admin/chats/{$memberConvId}")
            ->assertOk();
    }

    public function test_support_chat_broadcasts_socket_events_and_authorizes_admin_channel(): void
    {
        Event::fake([SupportChatUpdated::class]);

        $guestRes = $this->postJson('/api/v1/support-chat/messages', [
            'sender_name' => 'Khách Socket',
            'sender_email' => 'socket@example.com',
            'content' => 'Kiểm tra đẩy tin nhắn qua WebSocket.',
        ])->assertCreated();

        $convId = (int) $guestRes->json('conversation.id');
        $visitorToken = (string) $guestRes->json('conversation.visitor_token');
        $socketChannel = (string) $guestRes->json('conversation.socket_channel');
        $this->assertStringStartsWith('support-chat.thread.', $socketChannel);
        $this->assertNotSame('support-chat.thread.'.$visitorToken, $socketChannel);

        Event::assertDispatched(SupportChatUpdated::class, function (SupportChatUpdated $event) use ($convId, $socketChannel) {
            $channelNames = array_map(fn ($ch) => $ch->name, $event->broadcastOn());

            return $event->conversationId === $convId
                && $event->action === 'message'
                && $event->senderType === SupportMessage::SENDER_USER
                && in_array('private-support-chat.admin', $channelNames, true)
                && in_array($socketChannel, $channelNames, true);
        });

        // Configure Reverb driver before testing broadcasting auth
        config([
            'broadcasting.default' => 'reverb',
            'broadcasting.connections.reverb.key' => 'test_reverb_key',
            'broadcasting.connections.reverb.secret' => 'test_reverb_secret',
            'broadcasting.connections.reverb.app_id' => '999999',
        ]);
        Broadcast::forgetDrivers();
        require base_path('routes/channels.php');

        $this->app['auth']->forgetGuards();
        $this->postJson('/api/v1/broadcasting/auth', [
            'socket_id' => '1234.5678',
            'channel_name' => 'private-support-chat.admin',
        ])->assertStatus(401);

        $editorToken = $this->postJson('/api/v1/admin/auth/login', [
            'email' => 'nguyen.dinh@newsup.local',
            'password' => 'Editor@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($editorToken)->postJson("/api/v1/admin/chats/{$convId}/reply", [
            'content' => 'Phản hồi realtime từ ban biên tập.',
        ])->assertCreated();

        Event::assertDispatched(SupportChatUpdated::class, function (SupportChatUpdated $event) use ($convId) {
            return $event->conversationId === $convId
                && $event->action === 'message'
                && $event->senderType === SupportMessage::SENDER_ADMIN;
        });

        $memberToken = $this->postJson('/api/v1/auth/login', [
            'email' => 'reader@newsup.local',
            'password' => 'Reader@2026',
        ])->assertOk()->json('token');

        $this->app['auth']->forgetGuards();
        $this->withToken($memberToken)->postJson('/api/v1/broadcasting/auth', [
            'socket_id' => '1234.5678',
            'channel_name' => 'private-support-chat.admin',
        ])->assertStatus(403);

        $this->app['auth']->forgetGuards();
        $authRes = $this->withToken($editorToken)
            ->withHeader('X-Newsup-Client', 'admin')
            ->postJson('/api/v1/broadcasting/auth', [
                'socket_id' => '1234.5678',
                'channel_name' => 'private-support-chat.admin',
            ])->assertOk();
        $this->assertNotEmpty($authRes->json('auth'));
    }
}
