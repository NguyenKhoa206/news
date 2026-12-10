<?php

use App\Models\Admin;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('support-chat.admin', function ($user): bool {
    return $user instanceof Admin && $user->status === 'active';
});
