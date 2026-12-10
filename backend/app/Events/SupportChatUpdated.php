<?php

namespace App\Events;

use Illuminate\Broadcasting\Channel;
use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcastNow;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class SupportChatUpdated implements ShouldBroadcastNow
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public int $conversationId,
        public string $visitorToken,
        public string $action = 'message',
        public ?string $senderType = null,
        public string $sentAt = '',
    ) {
        if ($this->sentAt === '') {
            $this->sentAt = now()->toIso8601String();
        }
    }

    public static function threadChannelName(string $visitorToken): string
    {
        $hmac = hash_hmac('sha256', $visitorToken, (string) config('app.key'));

        return 'support-chat.thread.'.substr($hmac, 0, 32);
    }

    /**
     * @return array<int, Channel>
     */
    public function broadcastOn(): array
    {
        $channels = [
            new PrivateChannel('support-chat.admin'),
        ];

        if ($this->visitorToken !== '') {
            $channels[] = new Channel(self::threadChannelName($this->visitorToken));
        }

        return $channels;
    }

    public function broadcastAs(): string
    {
        return 'support.updated';
    }

    /**
     * @return array<string, mixed>
     */
    public function broadcastWith(): array
    {
        return [
            'conversation_id' => $this->conversationId,
            'action' => $this->action,
            'sender_type' => $this->senderType,
            'sent_at' => $this->sentAt,
        ];
    }
}
