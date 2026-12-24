<?php

namespace App\Services\Subscription;

use App\Models\LanDevice;
use App\Models\RemoteSubscription;
use App\Services\LicenseService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use stdClass;

class SubscriptionStateService
{
    public const WAN_CACHE_KEY = 'cloud_subscription_wan_state';

    public function __construct(
        private CloudSubscriptionClient $client,
        private SubscriptionSignatureVerifier $verifier,
        private LicenseService $licenseService,
    ) {}

    public function getDeviceId(): string
    {
        return $this->licenseService->getHardwareId();
    }

    public function current(): ?RemoteSubscription
    {
        return RemoteSubscription::current();
    }

    public function forgetWanCache(): void
    {
        Cache::forget(self::WAN_CACHE_KEY);
    }

    /**
     * Step 1 of Onboarding: submit activation request from local POS device.
     *
     * @return array{ok: bool, error_code?: ?string, message: string, request?: array}
     */
    public function submitOnboardingRequest(string $phone, ?string $clientName = null): array
    {
        $deviceId = $this->getDeviceId();
        $res = $this->client->submitActivationRequest($deviceId, $phone, $clientName);

        if (!$res['ok'] || !is_array($res['data'])) {
            return [
                'ok' => false,
                'error_code' => $res['error_code'],
                'message' => $this->translateErrorCode($res['error_code'], $res['message']),
            ];
        }

        $record = $this->firstOrNewRecord();
        $record->pending_activation_request_id = (int) $res['data']['id'];
        $record->pending_activation_phone = trim($phone);
        $record->pending_activation_client_name = $clientName !== null && trim($clientName) !== ''
            ? trim($clientName)
            : null;
        $record->save();

        return [
            'ok' => true,
            'message' => 'تم إرسال طلب الربط إلى منظومة الاشتراكات بنجاح.',
            'request' => $res['data'],
        ];
    }

    /**
     * Step 2 of Onboarding: check status of pending activation request.
     *
     * @return array{ok: bool, error_code?: ?string, message: string, data?: array}
     */
    public function checkOnboardingStatus(): array
    {
        $record = $this->current();
        if (!$record || !$record->pending_activation_request_id) {
            return [
                'ok' => false,
                'error_code' => 'NO_PENDING_REQUEST',
                'message' => 'لا يوجد طلب تفعيل قيد الانتظار حالياً.',
            ];
        }

        $res = $this->client->getActivationRequestStatus(
            $record->pending_activation_request_id,
            $this->getDeviceId()
        );

        if (!$res['ok'] || !is_array($res['data'])) {
            if ($res['error_code'] === 'NOT_FOUND') {
                $record->pending_activation_request_id = null;
                $record->save();
            }

            return [
                'ok' => false,
                'error_code' => $res['error_code'],
                'message' => $this->translateErrorCode($res['error_code'], $res['message']),
            ];
        }

        $status = (string) ($res['data']['status'] ?? '');
        if (in_array($status, ['expired', 'rejected'], true) || ($status === 'completed' && $record->hasCredentials())) {
            $record->pending_activation_request_id = null;
            $record->save();
        }

        return [
            'ok' => true,
            'message' => 'تم تحديث حالة طلب التفعيل.',
            'data' => $res['data'],
        ];
    }

    /**
     * Clears a local pending activation request so the customer can safely retry or start over
     * without affecting any existing credentials or local POS state.
     *
     * @return array{ok: bool, message: string}
     */
    public function resetPendingOnboarding(): array
    {
        $record = $this->current();
        if ($record && $record->pending_activation_request_id !== null) {
            $record->pending_activation_request_id = null;
            $record->save();
        }

        return [
            'ok' => true,
            'message' => 'يمكنك الآن إرسال طلب تفعيل جديد.',
        ];
    }

    /**
     * Step 3 of Onboarding: confirm pairing code, store encrypted permanent credentials, then run signed sync.
     *
     * @return array{ok: bool, error_code?: ?string, message: string, pending_commands_count?: int}
     */
    public function confirmOnboarding(string $pairingCode): array
    {
        $record = $this->current();
        if (!$record || !$record->pending_activation_request_id) {
            return [
                'ok' => false,
                'error_code' => 'NO_PENDING_REQUEST',
                'message' => 'لا يوجد طلب تفعيل قيد الانتظار لتأكيده.',
            ];
        }

        $res = $this->client->confirmActivationRequest(
            $record->pending_activation_request_id,
            $this->getDeviceId(),
            $pairingCode
        );

        if (!$res['ok'] || !is_array($res['data'])) {
            if (in_array($res['error_code'], ['ACTIVATION_CODE_EXPIRED', 'NOT_FOUND', 'INVALID_STATE'], true)) {
                $record->pending_activation_request_id = null;
                $record->save();
            }

            $message = $res['error_code'] === 'INVALID_CREDENTIALS'
                ? 'رمز التحقق غير صحيح، يرجى التأكد من الرمز والمحاولة مرة أخرى.'
                : $this->translateErrorCode($res['error_code'], $res['message']);

            return [
                'ok' => false,
                'error_code' => $res['error_code'],
                'message' => $message,
            ];
        }

        $data = $res['data'];
        $domain = trim((string) ($data['domain'] ?? ''));
        $activationCode = trim((string) ($data['activationCode'] ?? ''));

        if ($domain === '' || $activationCode === '') {
            return [
                'ok' => false,
                'error_code' => 'INVALID_RESPONSE',
                'message' => 'استجابة تأكيد الربط لا تحتوي على الدومين أو كود التفعيل الدائم.',
            ];
        }

        $record->cloud_client_id = isset($data['clientId']) ? (int) $data['clientId'] : $record->cloud_client_id;
        $record->cloud_subscription_id = isset($data['subscriptionId']) ? (int) $data['subscriptionId'] : $record->cloud_subscription_id;
        $record->domain = $domain;
        $record->activation_code = $activationCode;
        $record->binding_status = (string) ($data['bindingStatus'] ?? 'bound');
        $record->pending_activation_request_id = null;
        $record->save();

        $this->forgetWanCache();

        // Immediately pull signed package configuration via POST /api/local/subscription/sync
        $syncResult = $this->syncSubscription();
        if (!$syncResult['ok']) {
            return [
                'ok' => true,
                'message' => 'تم حفظ الاعتماد الدائم وربط الجهاز، لكن تعذرت المزامنة الفورية: ' . $syncResult['message'],
                'pending_commands_count' => 0,
            ];
        }

        return [
            'ok' => true,
            'message' => 'تم ربط الجهاز ومزامنة بيانات الباقة بنجاح.',
            'pending_commands_count' => $syncResult['pending_commands_count'] ?? 0,
        ];
    }

    /**
     * Save credentials manually (for admin-created subscriptions or credential rotation) and sync immediately.
     *
     * @return array{ok: bool, error_code?: ?string, message: string, pending_commands_count?: int}
     */
    public function saveCredentialsAndSync(string $domain, string $activationCode): array
    {
        $domain = strtolower(trim($domain));
        $activationCode = trim($activationCode);

        $record = $this->firstOrNewRecord();
        $previousDomain = $record->domain;
        $previousCode = $record->activation_code;

        $record->domain = $domain;
        $record->activation_code = $activationCode;
        $record->pending_activation_request_id = null;
        $record->save();

        $result = $this->syncSubscription();
        if (!$result['ok'] && $previousDomain && $previousCode) {
            // Preserve previous working credentials if the newly entered ones failed auth
            if (in_array($result['error_code'], ['INVALID_CREDENTIALS', 'DEVICE_MISMATCH', 'ACTIVATION_CODE_EXPIRED'], true)) {
                $record->domain = $previousDomain;
                $record->activation_code = $previousCode;
                $record->save();
            }
        }

        return $result;
    }

    /**
     * Calls POST /api/local/subscription/sync, verifies Ed25519 signature + serverTime + freshness,
     * and persists the authoritative subscription & package snapshot locally.
     *
     * @return array{ok: bool, error_code?: ?string, message: string, pending_commands_count?: int}
     */
    public function syncSubscription(): array
    {
        $record = $this->current();
        if (!$record || !$record->hasCredentials()) {
            return [
                'ok' => false,
                'error_code' => 'NOT_CONFIGURED',
                'message' => 'بيانات الاشتراك السحابي غير مهيأة بعد.',
            ];
        }

        $res = $this->client->syncSubscription(
            (string) $record->domain,
            (string) $record->activation_code,
            $this->getDeviceId()
        );

        if (!$res['ok'] || !$res['envelope'] instanceof stdClass) {
            return [
                'ok' => false,
                'error_code' => $res['error_code'],
                'message' => $this->translateErrorCode($res['error_code'], $res['message']),
            ];
        }

        $envelope = $res['envelope'];
        $lastTrusted = $record->last_trusted_server_at ? CarbonImmutable::instance($record->last_trusted_server_at)->utc() : null;

        $verification = $this->verifier->verifyEndpointResponse(
            '/api/local/subscription/sync',
            $envelope,
            $lastTrusted
        );

        if (!$verification->verified || !$verification->serverTime) {
            Log::warning("Cloud sync signature verification failed: {$verification->reason} — {$verification->message}");

            return [
                'ok' => false,
                'error_code' => $verification->reason ?? 'INVALID_SIGNATURE',
                'message' => $verification->message ?? 'فشل التحقق من التوقيع الرقمي.',
            ];
        }

        $serverTime = $verification->serverTime;
        $lastAppliedAt = $record->last_applied_config_at
            ? CarbonImmutable::instance($record->last_applied_config_at)->utc()
            : null;

        // Protocol section 5.4: Freshness rule for /subscription/sync
        if ($lastAppliedAt !== null && $serverTime->lt($lastAppliedAt)) {
            Log::warning('Ignoring stale /api/local/subscription/sync response older than lastAppliedConfigTimestamp.');

            return [
                'ok' => false,
                'error_code' => 'STALE_SYNC_RESPONSE',
                'message' => 'تم تجاهل استجابة مزامنة أقدم من آخر إعدادات مطبّقة محلياً.',
            ];
        }

        $sub = $envelope->data->subscription ?? null;
        if (!$sub instanceof stdClass) {
            return [
                'ok' => false,
                'error_code' => 'INVALID_RESPONSE',
                'message' => 'بيانات الاشتراك مفقودة في استجابة السحابة.',
            ];
        }

        $nextCheckAt = is_string($envelope->nextCheckAt ?? null)
            ? CarbonImmutable::parse($envelope->nextCheckAt)->utc()
            : null;

        $pendingCommandsCount = (int) ($envelope->data->pendingCommandsCount ?? 0);

        DB::transaction(function () use ($record, $envelope, $sub, $serverTime, $nextCheckAt, $lastTrusted): void {
            $status = (string) ($sub->status ?? 'suspended');
            $wanEnabled = (bool) ($sub->wan->enabled ?? false);

            $record->cloud_subscription_id = isset($sub->id) ? (int) $sub->id : $record->cloud_subscription_id;
            $record->cloud_client_id = isset($sub->clientId) ? (int) $sub->clientId : $record->cloud_client_id;
            $record->status = $status;
            $record->binding_status = (string) ($sub->bindingStatus ?? 'bound');
            $record->starts_at = is_string($sub->startsAt ?? null) ? $this->toStorageTime(CarbonImmutable::parse($sub->startsAt)) : null;
            $record->expires_at = is_string($sub->expiresAt ?? null) ? $this->toStorageTime(CarbonImmutable::parse($sub->expiresAt)) : null;
            $record->lan_enabled = (bool) ($sub->lan->enabled ?? true);
            $record->lan_max_devices = max(0, (int) ($sub->lan->maxDevices ?? 0));
            $record->wan_enabled = $wanEnabled;
            $record->check_interval_minutes = max(1, (int) ($sub->wan->checkIntervalMinutes ?? 60));
            $record->ai_assistant_enabled = (bool) ($sub->aiAssistant->enabled ?? false);
            $record->ai_assistant_expires_at = is_string($sub->aiAssistant->expiresAt ?? null)
                ? $this->toStorageTime(CarbonImmutable::parse($sub->aiAssistant->expiresAt))
                : null;
            $record->next_check_at = $nextCheckAt ? $this->toStorageTime($nextCheckAt) : null;
            $record->last_checked_at = $this->toStorageTime($serverTime);
            $trustedTime = ($lastTrusted === null || $serverTime->gt($lastTrusted)) ? $serverTime : $lastTrusted;
            $record->last_trusted_server_at = $this->toStorageTime($trustedTime);
            $record->last_applied_config_at = $this->toStorageTime($serverTime);
            $record->key_id = is_string($envelope->keyId ?? null) ? $envelope->keyId : null;
            $record->signature = is_string($envelope->signature ?? null) ? $envelope->signature : null;
            $record->signed_envelope_json = json_decode(json_encode($envelope, JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);

            if ($status !== 'active' || !$wanEnabled) {
                $record->valid_until = null;
                $record->last_wan_denial_reason = match (true) {
                    $status === 'suspended' => 'SUBSCRIPTION_SUSPENDED',
                    $status === 'expired' => 'SUBSCRIPTION_EXPIRED',
                    !$wanEnabled => 'WAN_DISABLED',
                    default => null,
                };
            } else {
                $record->last_wan_denial_reason = 'ACTIVE';
                $record->last_kill_switch_reason = null;
            }

            $record->save();

            if ($record->lan_enabled) {
                LanDevice::enforceQuota($record->lan_max_devices);
            }
        });

        $this->forgetWanCache();

        return [
            'ok' => true,
            'message' => 'تمت مزامنة بيانات الاشتراك والباقة بنجاح.',
            'pending_commands_count' => $pendingCommandsCount,
        ];
    }

    /**
     * Evaluates whether external WAN access is currently authorized.
     * Uses cached valid_until when valid (and clock not rolled back); otherwise calls POST /api/local/wan-check.
     *
     * @return array{allowed: bool, reason: string, message: string, pending_commands_count: int}
     */
    public function evaluateWanAccess(string $requestHost): array
    {
        $record = $this->current();

        if (!$record || !$record->hasCredentials()) {
            return [
                'allowed' => false,
                'reason' => 'SUBSCRIPTION_NOT_CONFIGURED',
                'message' => 'لم يتم ربط المنظومة بنظام الاشتراكات السحابي بعد. يرجى إتمام التفعيل من الجهاز الرئيسي (localhost).',
                'pending_commands_count' => 0,
            ];
        }

        // Reject mismatched domain immediately (prevents unauthorized domain aliasing)
        if (strtolower((string) $record->domain) !== strtolower(trim($requestHost))) {
            return [
                'allowed' => false,
                'reason' => 'DOMAIN_MISMATCH',
                'message' => 'الدومين المستخدم لا يطابق الدومين المعتمد في الاشتراك.',
                'pending_commands_count' => 0,
            ];
        }

        $now = CarbonImmutable::now('UTC');
        $lastTrusted = $record->last_trusted_server_at
            ? CarbonImmutable::instance($record->last_trusted_server_at)->utc()
            : null;
        $clockRolledBack = $this->verifier->isClockRolledBack($lastTrusted, $now);

        $validUntil = $record->valid_until ? CarbonImmutable::instance($record->valid_until)->utc() : null;
        $expiresAt = $record->expires_at ? CarbonImmutable::instance($record->expires_at)->utc() : null;

        // Fast path: cached signed authorization is still valid and local clock has not been rolled back
        if (
            !$clockRolledBack &&
            $record->status === 'active' &&
            $record->wan_enabled &&
            $validUntil !== null &&
            $now->lt($validUntil) &&
            ($expiresAt === null || $now->lt($expiresAt))
        ) {
            return [
                'allowed' => true,
                'reason' => 'ACTIVE',
                'message' => 'الاشتراك سارٍ.',
                'pending_commands_count' => 0,
            ];
        }

        // Prevent thundering herd on concurrent WAN requests when cache expires
        $lock = Cache::lock('cloud_subscription_wan_check_lock', 15);
        $gotLock = $lock->get();

        try {
            if (!$gotLock) {
                $record->refresh();
                $freshValidUntil = $record->valid_until ? CarbonImmutable::instance($record->valid_until)->utc() : null;
                if (!$clockRolledBack && $record->status === 'active' && $record->wan_enabled && $freshValidUntil !== null && $now->lt($freshValidUntil)) {
                    return [
                        'allowed' => true,
                        'reason' => 'ACTIVE',
                        'message' => 'الاشتراك سارٍ.',
                        'pending_commands_count' => 0,
                    ];
                }
            }

            return $this->performRemoteWanCheck($record, $clockRolledBack);
        } finally {
            if ($gotLock) {
                $lock->release();
            }
        }
    }

    /**
     * Calls POST /api/local/wan-check directly and persists the verified response.
     *
     * @return array{allowed: bool, reason: string, message: string, pending_commands_count: int}
     */
    public function performRemoteWanCheck(?RemoteSubscription $record = null, bool $clockRolledBack = false): array
    {
        $record ??= $this->current();
        if (!$record || !$record->hasCredentials()) {
            return [
                'allowed' => false,
                'reason' => 'SUBSCRIPTION_NOT_CONFIGURED',
                'message' => 'لم يتم ربط المنظومة بنظام الاشتراكات السحابي بعد.',
                'pending_commands_count' => 0,
            ];
        }

        $res = $this->client->wanCheck(
            (string) $record->domain,
            (string) $record->activation_code,
            $this->getDeviceId()
        );

        if (!$res['ok'] || !$res['envelope'] instanceof stdClass) {
            // Network outage or 5xx: fall back to cached validUntil ONLY if still valid and clock not rolled back
            if (in_array($res['error_code'], ['NETWORK_UNAVAILABLE', 'NETWORK_ERROR'], true) || (($res['http_status'] ?? 0) >= 500)) {
                $now = CarbonImmutable::now('UTC');
                $validUntil = $record->valid_until ? CarbonImmutable::instance($record->valid_until)->utc() : null;
                $expiresAt = $record->expires_at ? CarbonImmutable::instance($record->expires_at)->utc() : null;

                if (
                    !$clockRolledBack &&
                    $record->status === 'active' &&
                    $record->wan_enabled &&
                    $validUntil !== null &&
                    $now->lt($validUntil) &&
                    ($expiresAt === null || $now->lt($expiresAt))
                ) {
                    return [
                        'allowed' => true,
                        'reason' => 'ACTIVE_CACHED',
                        'message' => 'تم السماح بالوصول اعتماداً على نافذة التحقق المخزنة مؤقتاً.',
                        'pending_commands_count' => 0,
                    ];
                }

                return [
                    'allowed' => false,
                    'reason' => $clockRolledBack ? 'CLOCK_ROLLBACK_DETECTED' : 'CLOUD_UNAVAILABLE',
                    'message' => $clockRolledBack
                        ? 'تم اكتشاف تعديل في ساعة الجهاز وتعذر التحقق من السحابة. يرجى ضبط الوقت والاتصال بالإنترنت.'
                        : 'تعذر التحقق من صلاحية الاشتراك الخارجي حالياً. يستمر العمل محلياً داخل المحل بشكل طبيعي.',
                    'pending_commands_count' => 0,
                ];
            }

            // Auth rejection (401 / 403): deny WAN without altering LAN settings
            $record->valid_until = null;
            $record->last_wan_denial_reason = (string) ($res['error_code'] ?? 'AUTH_REJECTED');
            $record->save();
            $this->forgetWanCache();

            return [
                'allowed' => false,
                'reason' => (string) ($res['error_code'] ?? 'AUTH_REJECTED'),
                'message' => $this->translateErrorCode($res['error_code'], $res['message']),
                'pending_commands_count' => 0,
            ];
        }

        $envelope = $res['envelope'];
        $lastTrusted = $record->last_trusted_server_at
            ? CarbonImmutable::instance($record->last_trusted_server_at)->utc()
            : null;

        $verification = $this->verifier->verifyEndpointResponse(
            '/api/local/wan-check',
            $envelope,
            $lastTrusted
        );

        if (!$verification->verified || !$verification->serverTime) {
            Log::warning("Cloud wan-check signature verification failed: {$verification->reason} — {$verification->message}");

            return [
                'allowed' => false,
                'reason' => $verification->reason ?? 'INVALID_SIGNATURE',
                'message' => $verification->message ?? 'استجابة غير موثوقة من خادم الاشتراكات.',
                'pending_commands_count' => 0,
            ];
        }

        $serverTime = $verification->serverTime;
        $data = $envelope->data ?? new stdClass();
        $allowed = (bool) ($data->allowed ?? false);
        $reason = (string) ($data->reason ?? ($allowed ? 'ACTIVE' : 'WAN_DISABLED'));
        $validUntil = ($allowed && is_string($data->validUntil ?? null))
            ? CarbonImmutable::parse($data->validUntil)->utc()
            : null;
        $nextCheckAt = is_string($envelope->nextCheckAt ?? null)
            ? CarbonImmutable::parse($envelope->nextCheckAt)->utc()
            : null;
        $pendingCommandsCount = (int) ($data->pendingCommandsCount ?? 0);

        DB::transaction(function () use ($record, $envelope, $data, $allowed, $reason, $validUntil, $nextCheckAt, $serverTime, $lastTrusted): void {
            $sub = $data->subscription ?? null;
            if ($sub instanceof stdClass) {
                $record->cloud_subscription_id = isset($sub->id) ? (int) $sub->id : $record->cloud_subscription_id;
                $record->status = (string) ($sub->status ?? $record->status);
                $record->expires_at = is_string($sub->expiresAt ?? null)
                    ? $this->toStorageTime(CarbonImmutable::parse($sub->expiresAt))
                    : null;
                $record->wan_enabled = (bool) ($sub->wanEnabled ?? $record->wan_enabled);
                $record->check_interval_minutes = max(1, (int) ($sub->checkIntervalMinutes ?? $record->check_interval_minutes));
            }

            // Preserve LAN configuration untouched on WAN check
            $record->valid_until = ($allowed && $validUntil) ? $this->toStorageTime($validUntil) : null;
            $record->next_check_at = $nextCheckAt ? $this->toStorageTime($nextCheckAt) : null;
            $record->last_checked_at = $this->toStorageTime($serverTime);
            $trustedTime = ($lastTrusted === null || $serverTime->gt($lastTrusted)) ? $serverTime : $lastTrusted;
            $record->last_trusted_server_at = $this->toStorageTime($trustedTime);
            $record->last_wan_denial_reason = $reason;
            $record->key_id = is_string($envelope->keyId ?? null) ? $envelope->keyId : $record->key_id;
            $record->signature = is_string($envelope->signature ?? null) ? $envelope->signature : $record->signature;
            $record->save();

            if ($record->lan_enabled) {
                LanDevice::enforceQuota($record->lan_max_devices);
            }
        });

        $this->forgetWanCache();

        return [
            'allowed' => $allowed,
            'reason' => $reason,
            'message' => $this->translateWanReason($reason),
            'pending_commands_count' => $pendingCommandsCount,
        ];
    }

    /**
     * Evaluates local (offline-first) AI Assistant subscription access using the
     * last verified Cloud-Subscription payload and trusted server clock.
     *
     * @return array{allowed: bool, reason: string, message: string, expires_at: ?string}
     */
    public function evaluateAiAssistantAccess(): array
    {
        $record = $this->current();

        if (!$record || !$record->hasCredentials()) {
            return [
                'allowed' => false,
                'reason' => 'SUBSCRIPTION_NOT_CONFIGURED',
                'message' => 'لا يوجد اشتراك مفعّل للمساعد الذكي. يرجى تفعيل الاشتراك السحابي من إعدادات الاشتراكات.',
                'expires_at' => null,
            ];
        }

        if ($record->status === 'suspended') {
            return [
                'allowed' => false,
                'reason' => 'SUBSCRIPTION_SUSPENDED',
                'message' => 'الاشتراك موقوف حالياً من قِبل الإدارة، لذلك تم إيقاف المساعد الذكي.',
                'expires_at' => $record->ai_assistant_expires_at?->toIso8601String(),
            ];
        }

        if ($record->status === 'expired') {
            return [
                'allowed' => false,
                'reason' => 'SUBSCRIPTION_EXPIRED',
                'message' => 'انتهت صلاحية الاشتراك الأساسي. يرجى التواصل مع الشركة للتجديد لاستخدام المساعد الذكي.',
                'expires_at' => $record->ai_assistant_expires_at?->toIso8601String(),
            ];
        }

        if (!$record->ai_assistant_enabled) {
            return [
                'allowed' => false,
                'reason' => 'AI_ASSISTANT_DISABLED',
                'message' => 'ميزة المساعد الذكي غير مفعّلة في باقتك الحالية. يرجى التواصل مع الإدارة لتفعيلها.',
                'expires_at' => $record->ai_assistant_expires_at?->toIso8601String(),
            ];
        }

        $expiresAt = $record->ai_assistant_expires_at
            ? CarbonImmutable::instance($record->ai_assistant_expires_at)->utc()
            : null;

        if ($expiresAt === null) {
            return [
                'allowed' => false,
                'reason' => 'AI_ASSISTANT_EXPIRED',
                'message' => 'لم يتم تحديد تاريخ صلاحية لاشتراك المساعد الذكي. يرجى مزامنة الاشتراك.',
                'expires_at' => null,
            ];
        }

        // Anti-clock-rollback: compare against max(now, last_trusted_server_at)
        $now = CarbonImmutable::now('UTC');
        $lastTrusted = $record->last_trusted_server_at
            ? CarbonImmutable::instance($record->last_trusted_server_at)->utc()
            : null;
        $effectiveNow = ($lastTrusted !== null && $lastTrusted->gt($now)) ? $lastTrusted : $now;

        if ($effectiveNow->gte($expiresAt)) {
            return [
                'allowed' => false,
                'reason' => 'AI_ASSISTANT_EXPIRED',
                'message' => 'انتهت صلاحية اشتراك المساعد الذكي بتاريخ ' . $expiresAt->format('Y-m-d') . '. يرجى التجديد للمتابعة.',
                'expires_at' => $expiresAt->toIso8601String(),
            ];
        }

        return [
            'allowed' => true,
            'reason' => 'ACTIVE',
            'message' => 'اشتراك المساعد الذكي فعّال.',
            'expires_at' => $expiresAt->toIso8601String(),
        ];
    }

    public function translateWanReason(?string $reason): string
    {
        return match ($reason) {
            'ACTIVE' => 'الاشتراك نشط وخدمة الوصول الخارجي (WAN) مفعّلة.',
            'WAN_DISABLED' => 'خدمة الوصول الخارجي عبر الإنترنت (WAN) معطّلة في باقتك الحالية.',
            'SUBSCRIPTION_EXPIRED' => 'انتهت صلاحية اشتراك الوصول الخارجي. يرجى التواصل مع الشركة للتجديد.',
            'SUBSCRIPTION_SUSPENDED' => 'تم إيقاف خدمة الوصول الخارجي مؤقتاً من قِبل الإدارة.',
            'CLIENT_SUSPENDED' => 'حساب العميل موقوف حالياً من قِبل الإدارة.',
            'DOMAIN_MISMATCH' => 'الدومين المستخدم لا يطابق الدومين المسجّل في الاشتراك.',
            'SUBSCRIPTION_NOT_CONFIGURED' => 'لم يتم تفعيل وربط الاشتراك السحابي بعد.',
            'CLOCK_ROLLBACK_DETECTED' => 'تم رصد تراجع في ساعة الجهاز؛ يرجى ضبط الوقت وإعادة المحاولة.',
            'CLOUD_UNAVAILABLE' => 'تعذر الاتصال بخادم الاشتراكات للتحقق من صلاحية الوصول الخارجي.',
            default => 'الوصول الخارجي غير متاح حالياً. يستمر العمل محلياً داخل المحل بشكل طبيعي.',
        };
    }

    public function translateErrorCode(?string $errorCode, ?string $fallbackMessage): string
    {
        return match ($errorCode) {
            'INVALID_CREDENTIALS' => 'بيانات الدومين أو كود التفعيل غير صحيحة.',
            'DEVICE_MISMATCH' => 'هذا الجهاز لا يطابق معرّف الجهاز المربوط بالاشتراك في السحابة.',
            'ACTIVATION_CODE_EXPIRED' => 'انتهت صلاحية رمز التفعيل المؤقت — يرجى طلب رمز جديد من الإدارة.',
            'DEVICE_ALREADY_BOUND' => 'هذا الجهاز مربوط مسبقاً باشتراك نشط في السحابة.',
            'TOO_MANY_REQUESTS' => 'محاولات تأكيد كثيرة خاطئة — يرجى الانتظار 5 دقائق أو طلب رمز جديد.',
            'VALIDATION_ERROR' => 'بيانات الطلب غير مكتملة أو غير صالحة.',
            'NETWORK_UNAVAILABLE' => 'تعذر الاتصال بخادم الاشتراكات السحابي. تأكد من الاتصال بالإنترنت وعنوان الخادم.',
            default => $fallbackMessage ?: 'حدث خطأ أثناء التواصل مع خادم الاشتراكات.',
        };
    }

    private function toStorageTime(CarbonImmutable $time): CarbonImmutable
    {
        return $time->setTimezone((string) config('app.timezone', 'UTC'));
    }

    private function firstOrNewRecord(): RemoteSubscription
    {
        return RemoteSubscription::current() ?? new RemoteSubscription([
            'binding_status' => 'unbound',
            'status' => 'suspended',
            'lan_enabled' => true,
            'lan_max_devices' => 0,
            'wan_enabled' => false,
            'check_interval_minutes' => 60,
            'ai_assistant_enabled' => false,
            'ai_assistant_expires_at' => null,
        ]);
    }
}
