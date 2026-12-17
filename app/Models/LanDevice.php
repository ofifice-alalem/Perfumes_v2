<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\Schema;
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

    /**
     * Returns the IDs of the active devices eligible under the current quota
     * (first $maxDevices active devices ordered by registration ID).
     *
     * @return list<int>
     */
    public static function allowedActiveIds(int $maxDevices): array
    {
        $limit = max(0, $maxDevices);
        if ($limit === 0 || !Schema::hasTable('lan_devices')) {
            return [];
        }

        return static::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->limit($limit)
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();
    }

    /**
     * Automatically deactivates ONLY excess active devices when active count
     * exceeds $maxDevices (keeping the first $maxDevices active devices by ID).
     *
     * Never deletes devices and never modifies or re-enables devices when
     * active count is already within the quota (e.g. on package upgrade).
     */
    public static function enforceQuota(int $maxDevices): int
    {
        if (!Schema::hasTable('lan_devices')) {
            return 0;
        }

        $limit = max(0, $maxDevices);
        $activeIds = static::query()
            ->where('is_active', true)
            ->orderBy('id')
            ->pluck('id');

        if ($activeIds->count() <= $limit) {
            return 0;
        }

        $excessIds = $activeIds->slice($limit)->values()->all();

        return static::query()
            ->whereIn('id', $excessIds)
            ->update(['is_active' => false]);
    }
}
