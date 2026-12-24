<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class RemoteSubscription extends Model
{
    protected $table = 'remote_subscriptions';

    protected $fillable = [
        'cloud_subscription_id',
        'cloud_client_id',
        'domain',
        'activation_code',
        'binding_status',
        'status',
        'lan_enabled',
        'lan_max_devices',
        'wan_enabled',
        'check_interval_minutes',
        'ai_assistant_enabled',
        'ai_assistant_expires_at',
        'starts_at',
        'expires_at',
        'valid_until',
        'next_check_at',
        'last_checked_at',
        'last_trusted_server_at',
        'last_applied_config_at',
        'last_applied_config_command_id',
        'last_wan_denial_reason',
        'last_kill_switch_reason',
        'key_id',
        'signature',
        'signed_envelope_json',
        'pending_activation_request_id',
        'pending_activation_phone',
        'pending_activation_client_name',
    ];

    protected $hidden = [
        'activation_code',
        'signature',
        'signed_envelope_json',
    ];

    protected function casts(): array
    {
        return [
            'activation_code' => 'encrypted',
            'lan_enabled' => 'boolean',
            'wan_enabled' => 'boolean',
            'ai_assistant_enabled' => 'boolean',
            'lan_max_devices' => 'integer',
            'check_interval_minutes' => 'integer',
            'cloud_subscription_id' => 'integer',
            'cloud_client_id' => 'integer',
            'last_applied_config_command_id' => 'integer',
            'pending_activation_request_id' => 'integer',
            'starts_at' => 'datetime',
            'expires_at' => 'datetime',
            'ai_assistant_expires_at' => 'datetime',
            'valid_until' => 'datetime',
            'next_check_at' => 'datetime',
            'last_checked_at' => 'datetime',
            'last_trusted_server_at' => 'datetime',
            'last_applied_config_at' => 'datetime',
            'signed_envelope_json' => 'array',
        ];
    }

    public static function current(): ?self
    {
        return static::query()->orderBy('id')->first();
    }

    public function hasCredentials(): bool
    {
        return !empty($this->domain) && !empty($this->activation_code);
    }

    public function maskedActivationCode(): ?string
    {
        $code = trim((string) $this->activation_code);
        if ($code === '') {
            return null;
        }
        if (strlen($code) <= 4) {
            return '****';
        }
        $suffix = substr($code, -4);
        $dashPos = strpos($code, '-');
        if ($dashPos !== false && $dashPos > 0 && $dashPos < strlen($code) - 5) {
            return substr($code, 0, $dashPos + 1) . '****-' . $suffix;
        }

        return '****' . $suffix;
    }
}
