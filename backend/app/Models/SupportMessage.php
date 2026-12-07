<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SupportMessage extends Model
{
    public const SENDER_USER = 'user';
    public const SENDER_ADMIN = 'admin';

    public $timestamps = false;

    protected $table = 'support_messages';

    protected $fillable = [
        'conversation_id',
        'sender_type',
        'member_id',
        'admin_id',
        'sender_name',
        'content',
        'image_url',
        'is_read_by_admin',
        'is_read_by_user',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'conversation_id' => 'integer',
            'member_id' => 'integer',
            'admin_id' => 'integer',
            'is_read_by_admin' => 'boolean',
            'is_read_by_user' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    public function conversation(): BelongsTo
    {
        return $this->belongsTo(SupportConversation::class, 'conversation_id');
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'member_id');
    }

    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'admin_id');
    }
}
