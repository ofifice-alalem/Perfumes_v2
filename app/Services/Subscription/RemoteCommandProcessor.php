<?php

namespace App\Services\Subscription;

use App\Models\ExecutedCommand;
use App\Models\LanDevice;
use App\Models\RemoteSubscription;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use stdClass;
use Throwable;

class RemoteCommandProcessor
{
    private const MAX_POLL_BATCHES = 10;

    public function __construct(
        private CloudSubscriptionClient $client,
        private SubscriptionSignatureVerifier $verifier,
        private SubscriptionStateService $stateService,
    ) {}

    /**
     * Full crash-safe recovery + polling cycle:
     * 1. Flush unsynced POST /executed acknowledgments.
     * 2. Resume locally queued/processing commands from prior interrupted runs.
     * 3. Poll GET /api/local/commands/pending and process each signed command in ascending order.
     *
     * @return array{ok: bool, processed: int, synced_acks: int, rejected_signatures: int, error_code: ?string, message: string}
     */
    public function recoverAndPoll(): array
    {
        $record = $this->stateService->current();
        if (!$record || !$record->hasCredentials()) {
            return [
                'ok' => false,
                'processed' => 0,
                'synced_acks' => 0,
                'rejected_signatures' => 0,
                'error_code' => 'NOT_CONFIGURED',
                'message' => 'الاشتراك السحابي غير مهيأ بعد.',
            ];
        }

        $syncedAcks = $this->flushUnsyncedAcknowledgments($record);
        $processed = $this->resumeQueuedLocalCommands($record);
        $rejectedSignatures = 0;

        for ($batch = 0; $batch < self::MAX_POLL_BATCHES; $batch++) {
            $record->refresh();
            $res = $this->client->getPendingCommands(
                (string) $record->domain,
                (string) $record->activation_code,
                $this->stateService->getDeviceId()
            );

            if (!$res['ok'] || !$res['envelope'] instanceof stdClass) {
                return [
                    'ok' => false,
                    'processed' => $processed,
                    'synced_acks' => $syncedAcks,
                    'rejected_signatures' => $rejectedSignatures,
                    'error_code' => $res['error_code'],
                    'message' => $this->stateService->translateErrorCode($res['error_code'], $res['message']),
                ];
            }

            $commands = $res['envelope']->data->commands ?? [];
            if (!is_array($commands) || count($commands) === 0) {
                break;
            }

            // Enforce strict ascending commandId order
            usort($commands, static fn (stdClass $a, stdClass $b): int => ((int) ($a->commandId ?? 0)) <=> ((int) ($b->commandId ?? 0)));

            foreach ($commands as $cmd) {
                if (!$cmd instanceof stdClass) {
                    continue;
                }

                $outcome = $this->processIncomingCommand($record, $cmd);
                if ($outcome === 'rejected_signature') {
                    $rejectedSignatures++;
                } elseif ($outcome === 'processed') {
                    $processed++;
                } elseif ($outcome === 'resynced_ack') {
                    $syncedAcks++;
                }
            }

            if (count($commands) < 20) {
                break;
            }
        }

        return [
            'ok' => true,
            'processed' => $processed,
            'synced_acks' => $syncedAcks,
            'rejected_signatures' => $rejectedSignatures,
            'error_code' => null,
            'message' => 'اكتملت دورة استلام وتنفيذ الأوامر عن بُعد.',
        ];
    }

    private function flushUnsyncedAcknowledgments(RemoteSubscription $record): int
    {
        $unsynced = ExecutedCommand::query()
            ->whereIn('local_status', ['executed', 'failed'])
            ->where('synced_to_cloud', false)
            ->orderBy('command_id')
            ->get();

        $count = 0;
        foreach ($unsynced as $cmd) {
            if ($this->sendExecutionAck($record, $cmd)) {
                $count++;
            }
        }

        return $count;
    }

    private function resumeQueuedLocalCommands(RemoteSubscription $record): int
    {
        $queued = ExecutedCommand::query()
            ->whereIn('local_status', ['queued', 'processing'])
            ->orderBy('command_id')
            ->get();

        $count = 0;
        foreach ($queued as $cmd) {
            $this->acknowledgeDeliveredIfNeeded($record, $cmd);
            $this->executeAndAcknowledge($record, $cmd);
            $count++;
        }

        return $count;
    }

    private function processIncomingCommand(RemoteSubscription $record, stdClass $cmd): string
    {
        $record->refresh();
        $lastTrusted = $record->last_trusted_server_at
            ? CarbonImmutable::instance($record->last_trusted_server_at)->utc()
            : null;

        // Step 1: Verify Ed25519 signature + serverTime BEFORE any local state mutation
        $verification = $this->verifier->verifyCommandEnvelope($cmd, $lastTrusted);
        if (!$verification->verified || !$verification->serverTime) {
            Log::warning(sprintf(
                'Rejected remote command #%s: %s (%s)',
                (string) ($cmd->commandId ?? 'unknown'),
                (string) ($verification->reason ?? 'INVALID_SIGNATURE'),
                (string) ($verification->message ?? '')
            ));

            return 'rejected_signature';
        }

        $commandId = (int) ($cmd->commandId ?? 0);
        if ($commandId <= 0) {
            return 'rejected_signature';
        }

        $serverTime = $verification->serverTime;

        // Step 2: Check durable deduplication store keyed by command_id
        $existing = ExecutedCommand::find($commandId);
        if ($existing !== null) {
            if ($existing->isFinalizedLocally()) {
                // Never re-execute! Only re-send missing acknowledgments.
                $this->acknowledgeDeliveredIfNeeded($record, $existing);
                if (!$existing->synced_to_cloud) {
                    $this->sendExecutionAck($record, $existing);
                }

                return 'resynced_ack';
            }

            // Already queued or processing: resume without inserting a duplicate
            $this->acknowledgeDeliveredIfNeeded($record, $existing);
            $this->executeAndAcknowledge($record, $existing);

            return 'processed';
        }

        // Step 3: Persist durably BEFORE execution (idempotent insertOrIgnore)
        $nowApp = $this->toStorageTime(CarbonImmutable::now('UTC'));
        $payloadArray = json_decode(json_encode($cmd->payload ?? new stdClass(), JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);
        $subscriptionId = isset($cmd->subscriptionId)
            ? (int) $cmd->subscriptionId
            : (isset($payloadArray['subscriptionId']) ? (int) $payloadArray['subscriptionId'] : $record->cloud_subscription_id);

        DB::table('executed_commands')->insertOrIgnore([
            'command_id' => $commandId,
            'subscription_id' => $subscriptionId,
            'type' => (string) ($cmd->type ?? ''),
            'payload' => json_encode($payloadArray, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            'command_created_at' => is_string($cmd->createdAt ?? null)
                ? $this->toStorageTime(CarbonImmutable::parse($cmd->createdAt))->format('Y-m-d H:i:s.v')
                : null,
            'command_server_time' => $this->toStorageTime($serverTime)->format('Y-m-d H:i:s.v'),
            'key_id' => (string) ($cmd->keyId ?? ''),
            'signature' => (string) ($cmd->signature ?? ''),
            'local_status' => 'queued',
            'result' => null,
            'delivered_ack_sent' => false,
            'synced_to_cloud' => false,
            'received_at' => $nowApp->format('Y-m-d H:i:s.v'),
            'executed_at' => null,
            'created_at' => $nowApp->format('Y-m-d H:i:s'),
            'updated_at' => $nowApp->format('Y-m-d H:i:s'),
        ]);

        $persisted = ExecutedCommand::findOrFail($commandId);

        // Step 4: Acknowledge delivery (pending -> delivered)
        $this->acknowledgeDeliveredIfNeeded($record, $persisted);

        // Step 5 & 6: Execute atomically and acknowledge execution outcome
        $this->executeAndAcknowledge($record, $persisted);

        return 'processed';
    }

    private function acknowledgeDeliveredIfNeeded(RemoteSubscription $record, ExecutedCommand $cmd): void
    {
        if ($cmd->delivered_ack_sent) {
            return;
        }

        $receivedAt = $cmd->received_at
            ? CarbonImmutable::instance($cmd->received_at)->utc()->format('Y-m-d\TH:i:s.v\Z')
            : CarbonImmutable::now('UTC')->format('Y-m-d\TH:i:s.v\Z');

        $res = $this->client->acknowledgeDelivered(
            (string) $record->domain,
            (string) $record->activation_code,
            $this->stateService->getDeviceId(),
            $cmd->command_id,
            $receivedAt
        );

        if ($res['ok']) {
            $cmd->delivered_ack_sent = true;
            $cmd->save();
        }
    }

    private function executeAndAcknowledge(RemoteSubscription $record, ExecutedCommand $cmd): void
    {
        if ($cmd->isFinalizedLocally()) {
            if (!$cmd->synced_to_cloud) {
                $this->sendExecutionAck($record, $cmd);
            }

            return;
        }

        try {
            $executedAt = CarbonImmutable::now('UTC');

            // Step 5 (Success path): single atomic local DB transaction
            DB::transaction(function () use ($record, $cmd, $executedAt): void {
                $lockedSub = RemoteSubscription::query()->whereKey($record->id)->lockForUpdate()->firstOrFail();
                $lockedCmd = ExecutedCommand::query()->whereKey($cmd->command_id)->lockForUpdate()->firstOrFail();

                if ($lockedCmd->isFinalizedLocally()) {
                    return;
                }

                $payload = is_array($lockedCmd->payload) ? $lockedCmd->payload : [];
                $serverTime = $lockedCmd->command_server_time
                    ? CarbonImmutable::instance($lockedCmd->command_server_time)->utc()
                    : $executedAt;
                $lastTrusted = $lockedSub->last_trusted_server_at
                    ? CarbonImmutable::instance($lockedSub->last_trusted_server_at)->utc()
                    : null;

                if ($lockedCmd->type === 'sync_package') {
                    $message = $this->applySyncPackage($lockedSub, $lockedCmd->command_id, $payload, $serverTime);
                } elseif ($lockedCmd->type === 'kill_switch') {
                    $message = $this->applyKillSwitch($lockedSub, $payload, $serverTime);
                } else {
                    throw new \RuntimeException("Unsupported remote command type: {$lockedCmd->type}");
                }

                $trustedTime = ($lastTrusted === null || $serverTime->gt($lastTrusted))
                    ? $serverTime
                    : $lastTrusted;
                $lockedSub->last_trusted_server_at = $this->toStorageTime($trustedTime);
                $lockedSub->save();

                $lockedCmd->local_status = 'executed';
                $lockedCmd->executed_at = $this->toStorageTime($executedAt);
                $lockedCmd->result = [
                    'success' => true,
                    'message' => $message,
                ];
                $lockedCmd->synced_to_cloud = false;
                $lockedCmd->save();
            });
        } catch (Throwable $e) {
            Log::error("Remote command #{$cmd->command_id} ({$cmd->type}) failed: {$e->getMessage()}");

            // Step 5 (Failure path): separate committed transaction after rollback
            DB::transaction(function () use ($cmd, $e): void {
                $lockedCmd = ExecutedCommand::query()->whereKey($cmd->command_id)->lockForUpdate()->first();
                if (!$lockedCmd || $lockedCmd->isFinalizedLocally()) {
                    return;
                }

                $lockedCmd->local_status = 'failed';
                $lockedCmd->executed_at = $this->toStorageTime(CarbonImmutable::now('UTC'));
                $lockedCmd->result = [
                    'success' => false,
                    'errorCode' => 'LOCAL_EXECUTION_FAILED',
                    'message' => $e->getMessage() ?: 'Failed to apply remote command locally',
                ];
                $lockedCmd->synced_to_cloud = false;
                $lockedCmd->save();
            });
        }

        $this->stateService->forgetWanCache();

        // Step 6: Report execution outcome to Cloud
        $cmd->refresh();
        if ($cmd->isFinalizedLocally() && !$cmd->synced_to_cloud) {
            $this->sendExecutionAck($record, $cmd);
        }
    }

    /**
     * Applies sync_package snapshot while respecting monotonic commandId ordering
     * and preserving local lan_devices records.
     *
     * @param  array<string, mixed>  $payload
     */
    private function applySyncPackage(
        RemoteSubscription $sub,
        int $commandId,
        array $payload,
        CarbonImmutable $serverTime,
    ): string {
        // Protocol section 4.2: Monotonic guard prevents stale sync_package from overwriting newer config
        if ($sub->last_applied_config_command_id !== null && $commandId < $sub->last_applied_config_command_id) {
            return "Ignored superseded sync_package command #{$commandId} (newer config #{$sub->last_applied_config_command_id} already applied)";
        }

        $status = (string) ($payload['status'] ?? $sub->status);
        $lan = is_array($payload['lan'] ?? null) ? $payload['lan'] : [];
        $wan = is_array($payload['wan'] ?? null) ? $payload['wan'] : [];
        $ai = is_array($payload['aiAssistant'] ?? null) ? $payload['aiAssistant'] : null;

        $lanEnabled = array_key_exists('enabled', $lan) ? (bool) $lan['enabled'] : $sub->lan_enabled;
        $maxLanDevices = array_key_exists('maxDevices', $lan) ? max(0, (int) $lan['maxDevices']) : $sub->lan_max_devices;
        $wanEnabled = array_key_exists('enabled', $wan) ? (bool) $wan['enabled'] : $sub->wan_enabled;
        $checkIntervalMinutes = array_key_exists('checkIntervalMinutes', $wan)
            ? max(1, (int) $wan['checkIntervalMinutes'])
            : $sub->check_interval_minutes;

        $aiEnabled = $ai !== null && array_key_exists('enabled', $ai)
            ? (bool) $ai['enabled']
            : $sub->ai_assistant_enabled;
        $aiExpiresAt = ($ai !== null && array_key_exists('expiresAt', $ai))
            ? (is_string($ai['expiresAt']) ? $this->toStorageTime(CarbonImmutable::parse($ai['expiresAt'])) : null)
            : $sub->ai_assistant_expires_at;

        if (isset($payload['subscriptionId'])) {
            $sub->cloud_subscription_id = (int) $payload['subscriptionId'];
        }
        if (isset($payload['clientId'])) {
            $sub->cloud_client_id = (int) $payload['clientId'];
        }

        $sub->status = $status;
        $sub->starts_at = is_string($payload['startsAt'] ?? null)
            ? $this->toStorageTime(CarbonImmutable::parse($payload['startsAt']))
            : $sub->starts_at;
        $sub->expires_at = array_key_exists('expiresAt', $payload)
            ? (is_string($payload['expiresAt']) ? $this->toStorageTime(CarbonImmutable::parse($payload['expiresAt'])) : null)
            : $sub->expires_at;
        $sub->lan_enabled = $lanEnabled;
        $sub->lan_max_devices = $maxLanDevices;
        $sub->wan_enabled = $wanEnabled;
        $sub->check_interval_minutes = $checkIntervalMinutes;
        $sub->ai_assistant_enabled = $aiEnabled;
        $sub->ai_assistant_expires_at = $aiExpiresAt;
        $sub->last_applied_config_command_id = $commandId;
        $sub->last_applied_config_at = $this->toStorageTime($serverTime);

        if ($status !== 'active' || !$wanEnabled) {
            $sub->valid_until = null;
            $sub->last_wan_denial_reason = match (true) {
                $status === 'suspended' => 'SUBSCRIPTION_SUSPENDED',
                $status === 'expired' => 'SUBSCRIPTION_EXPIRED',
                !$wanEnabled => 'WAN_DISABLED',
                default => null,
            };
        } else {
            // Reactivated or updated active package: allow next WAN request to refresh valid_until cleanly
            $sub->last_wan_denial_reason = 'ACTIVE';
            $sub->last_kill_switch_reason = null;
            $sub->valid_until = $this->toStorageTime($serverTime->addMinutes($checkIntervalMinutes));
            $sub->next_check_at = $this->toStorageTime($serverTime->addMinutes($checkIntervalMinutes));
        }

        $deactivatedExcess = $lanEnabled ? LanDevice::enforceQuota($maxLanDevices) : 0;

        $summary = "Applied sync_package #{$commandId} locally (status={$status}, wan=" . ($wanEnabled ? 'enabled' : 'disabled') . ", lan_max={$maxLanDevices}, ai=" . ($aiEnabled ? 'enabled' : 'disabled') . ')';
        if ($deactivatedExcess > 0) {
            $summary .= " [deactivated {$deactivatedExcess} excess LAN device(s)]";
        }

        return $summary;
    }

    /**
     * Applies kill_switch: blocks WAN access immediately while preserving localhost and LAN operation.
     *
     * @param  array<string, mixed>  $payload
     */
    private function applyKillSwitch(
        RemoteSubscription $sub,
        array $payload,
        CarbonImmutable $serverTime,
    ): string {
        $reason = is_string($payload['reason'] ?? null) && trim($payload['reason']) !== ''
            ? trim($payload['reason'])
            : 'Administrative kill switch';

        $sub->status = 'suspended';
        $sub->valid_until = null;
        $sub->last_wan_denial_reason = 'SUBSCRIPTION_SUSPENDED';
        $sub->last_kill_switch_reason = $reason;
        $sub->last_applied_config_at = $this->toStorageTime($serverTime);
        // Explicitly preserve lan_enabled, lan_max_devices, and all lan_devices records

        return "WAN access suspended via kill_switch ({$reason}); localhost and LAN operation preserved";
    }

    private function toStorageTime(CarbonImmutable $time): CarbonImmutable
    {
        return $time->setTimezone((string) config('app.timezone', 'UTC'));
    }

    private function sendExecutionAck(RemoteSubscription $record, ExecutedCommand $cmd): bool
    {
        $executedAt = $cmd->executed_at
            ? CarbonImmutable::instance($cmd->executed_at)->utc()->format('Y-m-d\TH:i:s.v\Z')
            : CarbonImmutable::now('UTC')->format('Y-m-d\TH:i:s.v\Z');

        $result = is_array($cmd->result)
            ? $cmd->result
            : [
                'success' => $cmd->local_status === 'executed',
                'message' => $cmd->local_status === 'executed' ? 'Command executed locally' : 'Command failed locally',
            ];

        $res = $this->client->reportExecuted(
            (string) $record->domain,
            (string) $record->activation_code,
            $this->stateService->getDeviceId(),
            $cmd->command_id,
            $cmd->local_status,
            $executedAt,
            $result
        );

        if ($res['ok'] || $res['error_code'] === 'COMMAND_ALREADY_FINALIZED') {
            $cmd->delivered_ack_sent = true;
            $cmd->synced_to_cloud = true;
            $cmd->save();

            return true;
        }

        return false;
    }
}
