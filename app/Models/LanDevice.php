<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Spatie\Permission\Models\Role;

class LanDevice extends Model
{
    protected $table = 'lan_devices';

    protected $fillable = [
        'device_name',
        'ip_address',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'lan_device_role', 'lan_device_id', 'role_id');
    }
}
