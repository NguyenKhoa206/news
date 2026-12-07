<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AdPosition extends Model
{
    protected $fillable = [
        'code',
        'name',
        'width',
        'height',
        'max_items',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'width' => 'integer',
            'height' => 'integer',
            'max_items' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function banners(): HasMany
    {
        return $this->hasMany(Banner::class, 'position_id');
    }
}
