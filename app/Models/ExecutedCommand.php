<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ExecutedCommand extends Model
{
    protected $table = 'executed_commands';

    protected $primaryKey = 'command_id';

    public $incrementing = false;

    protected $keyType = 'int';

    protected $fillable = [
        'command_id',
        'subscription_id',
        'type',
        'payload',
        'command_created_at',
        'command_server_time',
        'key_id',
        'signature',
        'local_status',
        'result',
        'delivered_ack_sent',
        'synced_to_cloud',
        'received_at',
        'executed_at',
    ];

    protected $hidden = [
        'signature',
    ];

    protected function casts(): array
    {
        return [
            'command_id' => 'integer',
            'subscription_id' => 'integer',
            'payload' => 'array',
            'result' => 'array',
            'delivered_ack_sent' => 'boolean',
            'synced_to_cloud' => 'boolean',
            'command_created_at' => 'datetime',
            'command_server_time' => 'datetime',
            'received_at' => 'datetime',
            'executed_at' => 'datetime',
        ];
    }

    public function isFinalizedLocally(): bool
    {
        return in_array($this->local_status, ['executed', 'failed'], true);
    }
}
