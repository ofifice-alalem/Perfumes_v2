<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use OwenIt\Auditing\Contracts\Auditable;
use OwenIt\Auditing\Auditable as AuditableTrait;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable implements Auditable
{
    use \Illuminate\Database\Eloquent\Factories\HasFactory, Notifiable, AuditableTrait, HasRoles;

    protected $fillable = [
        'name', 'username', 'email', 'password',
    ];

    protected $hidden = [
        'password', 'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password'          => 'hashed',
        ];
    }

    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class, 'user_id');
    }

    public function inventoryLogs(): HasMany
    {
        return $this->hasMany(InventoryLog::class, 'user_id');
    }

    public function wasteLogs(): HasMany
    {
        return $this->hasMany(WasteLog::class, 'user_id');
    }

    public function accountingPeriods(): HasMany
    {
        return $this->hasMany(AccountingPeriod::class, 'created_by');
    }

    public function periodSnapshots(): HasMany
    {
        return $this->hasMany(PeriodSnapshot::class, 'created_by');
    }

    /**
     * Check whether the user is referenced by restricted historical records.
     */
    public function hasRelatedRecords(): bool
    {
        return $this->invoices()->exists()
            || $this->inventoryLogs()->exists()
            || $this->wasteLogs()->exists()
            || $this->accountingPeriods()->exists()
            || $this->periodSnapshots()->exists();
    }
}
