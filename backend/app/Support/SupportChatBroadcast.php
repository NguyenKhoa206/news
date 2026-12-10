<?php

namespace App\Support;

use App\Events\SupportChatUpdated;
use App\Models\SupportConversation;

class SupportChatBroadcast
{
    public static function threadChannelName(?string $visitorToken): ?string
    {
        if (! is_string($visitorToken) || trim($visitorToken) === '') {
            return null;
        }

        return SupportChatUpdated::threadChannelName(trim($visitorToken));
    }

    /**
     * @return array<string, string>
     */
    public static function publicConfig(): array
    {
        $driver = (string) config('broadcasting.default', 'null');
        $key = (string) config('broadcasting.connections.reverb.key', '');
        $enabled = $driver === 'reverb' && $key !== '';

        return [
            'reverb_enabled' => $enabled ? '1' : '0',
            'reverb_key' => $enabled ? $key : '',
            'reverb_host' => (string) (config('broadcasting.connections.reverb.options.host') ?: '127.0.0.1'),
            'reverb_port' => (string) (config('broadcasting.connections.reverb.options.port') ?: '8080'),
            'reverb_scheme' => (string) (config('broadcasting.connections.reverb.options.scheme') ?: 'http'),
        ];
    }

    public static function dispatch(
        SupportConversation $conversation,
        string $action = 'message',
        ?string $senderType = null,
    ): void {
        try {
            broadcast(new SupportChatUpdated(
                conversationId: (int) $conversation->id,
                visitorToken: (string) $conversation->visitor_token,
                action: $action,
                senderType: $senderType,
            ));
        } catch (\Throwable) {
            // Do not fail HTTP requests when the WebSocket server is offline.
        }
    }
}
