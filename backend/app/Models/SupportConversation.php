<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SupportConversation extends Model
{
    public const STATUS_OPEN = 'open';
    public const STATUS_CLOSED = 'closed';

    protected $table = 'support_conversations';

    protected $fillable = [
        'member_id',
        'visitor_token',
        'sender_name',
        'sender_email',
        'status',
        'unread_admin_count',
        'unread_user_count',
        'last_message_preview',
        'last_message_at',
    ];

    protected function casts(): array
    {
        return [
            'member_id' => 'integer',
            'unread_admin_count' => 'integer',
            'unread_user_count' => 'integer',
            'last_message_at' => 'datetime',
            'created_at' => 'datetime',
            'updated_at' => 'datetime',
        ];
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'member_id');
    }

    public function messages(): HasMany
    {
        return $this->hasMany(SupportMessage::class, 'conversation_id')->orderBy('id');
    }
}
