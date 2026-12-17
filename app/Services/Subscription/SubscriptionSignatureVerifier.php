<?php

namespace App\Services\Subscription;

use Carbon\CarbonImmutable;
use stdClass;
use Throwable;

class SubscriptionSignatureVerifier
{
    private const ED25519_SPKI_PREFIX = "\x30\x2a\x30\x05\x06\x03\x2b\x65\x70\x03\x21\x00";

    public function __construct(
        private Rfc8785Canonicalizer $canonicalizer
    ) {}

    /**
     * @return array<string, string>
     */
    public function getConfiguredPublicKeys(): array
    {
        $map = [];

        $jsonMap = config('services.subscription.public_keys', '');
        if (is_array($jsonMap)) {
            foreach ($jsonMap as $keyId => $pem) {
                if (is_string($keyId) && is_string($pem) && trim($pem) !== '') {
                    $map[trim($keyId)] = $this->normalizePem($pem);
                }
            }
        } elseif (is_string($jsonMap) && trim($jsonMap) !== '') {
            $decoded = json_decode($jsonMap, true);
            if (is_array($decoded)) {
                foreach ($decoded as $keyId => $pem) {
                    if (is_string($keyId) && is_string($pem) && trim($pem) !== '') {
                        $map[trim($keyId)] = $this->normalizePem($pem);
                    }
                }
            }
        }

        $singleKey = (string) config('services.subscription.public_key', '');
        if (trim($singleKey) !== '') {
            $singleKeyId = trim((string) config('services.subscription.public_key_id', 'k1')) ?: 'k1';
            $map[$singleKeyId] = $this->normalizePem($singleKey);
        }

        return $map;
    }

    public function verifyEndpointResponse(
        string $endpoint,
        stdClass $envelope,
        ?CarbonImmutable $lastTrustedServerAt = null,
        ?array $keyMapOverride = null,
    ): SignatureVerificationResult {
        $canonicalTarget = new stdClass();
        $canonicalTarget->algorithm = $envelope->algorithm ?? null;
        $canonicalTarget->data = $envelope->data ?? null;
        $canonicalTarget->endpoint = $endpoint;
        $canonicalTarget->keyId = $envelope->keyId ?? null;
        if (property_exists($envelope, 'nextCheckAt') && $envelope->nextCheckAt !== null) {
            $canonicalTarget->nextCheckAt = $envelope->nextCheckAt;
        }
        $canonicalTarget->serverTime = $envelope->serverTime ?? null;

        return $this->verifyEnvelope(
            canonicalTarget: $canonicalTarget,
            signatureBase64: is_string($envelope->signature ?? null) ? $envelope->signature : null,
            algorithm: is_string($envelope->algorithm ?? null) ? $envelope->algorithm : null,
            keyId: is_string($envelope->keyId ?? null) ? $envelope->keyId : null,
            serverTimeRaw: is_string($envelope->serverTime ?? null) ? $envelope->serverTime : null,
            lastTrustedServerAt: $lastTrustedServerAt,
            keyMapOverride: $keyMapOverride,
        );
    }

    public function verifyCommandEnvelope(
        stdClass $command,
        ?CarbonImmutable $lastTrustedServerAt = null,
        ?array $keyMapOverride = null,
    ): SignatureVerificationResult {
        $subscriptionId = $command->subscriptionId
            ?? (is_object($command->payload ?? null) ? ($command->payload->subscriptionId ?? null) : null);

        $canonicalTarget = new stdClass();
        $canonicalTarget->algorithm = $command->algorithm ?? null;
        $canonicalTarget->commandId = $command->commandId ?? null;
        $canonicalTarget->createdAt = $command->createdAt ?? null;
        $canonicalTarget->keyId = $command->keyId ?? null;
        $canonicalTarget->payload = $command->payload ?? null;
        $canonicalTarget->serverTime = $command->serverTime ?? null;
        $canonicalTarget->subscriptionId = $subscriptionId;
        $canonicalTarget->type = $command->type ?? null;

        return $this->verifyEnvelope(
            canonicalTarget: $canonicalTarget,
            signatureBase64: is_string($command->signature ?? null) ? $command->signature : null,
            algorithm: is_string($command->algorithm ?? null) ? $command->algorithm : null,
            keyId: is_string($command->keyId ?? null) ? $command->keyId : null,
            serverTimeRaw: is_string($command->serverTime ?? null) ? $command->serverTime : null,
            lastTrustedServerAt: $lastTrustedServerAt,
            keyMapOverride: $keyMapOverride,
        );
    }

    public function isClockRolledBack(?CarbonImmutable $lastTrustedServerAt, ?CarbonImmutable $localNow = null): bool
    {
        if ($lastTrustedServerAt === null) {
            return false;
        }

        $now = $localNow ?? CarbonImmutable::now('UTC');

        return $now->lt($lastTrustedServerAt);
    }

    /**
     * @param  array<string, string>|null  $keyMapOverride
     */
    private function verifyEnvelope(
        stdClass $canonicalTarget,
        ?string $signatureBase64,
        ?string $algorithm,
        ?string $keyId,
        ?string $serverTimeRaw,
        ?CarbonImmutable $lastTrustedServerAt,
        ?array $keyMapOverride = null,
    ): SignatureVerificationResult {
        if (!function_exists('sodium_crypto_sign_verify_detached')) {
            return SignatureVerificationResult::fail(
                'CRYPTO_UNAVAILABLE',
                'إضافة التشفير libsodium غير متوفرة في بيئة PHP.'
            );
        }

        if ($algorithm !== 'Ed25519') {
            return SignatureVerificationResult::fail(
                'UNSUPPORTED_ALGORITHM',
                'خوارزمية التوقيع غير مدعومة أو مفقودة.'
            );
        }

        if ($keyId === null || trim($keyId) === '') {
            return SignatureVerificationResult::fail(
                'MISSING_KEY_ID',
                'معرّف مفتاح التوقيع (keyId) مفقود.'
            );
        }

        if ($signatureBase64 === null || trim($signatureBase64) === '') {
            return SignatureVerificationResult::fail(
                'MISSING_SIGNATURE',
                'التوقيع الرقمي (signature) مفقود.'
            );
        }

        if ($serverTimeRaw === null || trim($serverTimeRaw) === '') {
            return SignatureVerificationResult::fail(
                'MISSING_SERVER_TIME',
                'توقيت الخادم (serverTime) مفقود.'
            );
        }

        try {
            $serverTime = CarbonImmutable::parse($serverTimeRaw)->utc();
        } catch (Throwable) {
            return SignatureVerificationResult::fail(
                'INVALID_SERVER_TIME',
                'صيغة توقيت الخادم (serverTime) غير صالحة.'
            );
        }

        $keys = $keyMapOverride ?? $this->getConfiguredPublicKeys();
        $configuredKey = $keys[$keyId] ?? null;
        if (!is_string($configuredKey) || trim($configuredKey) === '') {
            return SignatureVerificationResult::fail(
                'PUBLIC_KEY_NOT_CONFIGURED',
                "المفتاح العام السحابي للمعرّف ({$keyId}) غير مهيأ."
            );
        }

        $rawPublicKey = $this->extractRawEd25519PublicKey($configuredKey);
        if ($rawPublicKey === null) {
            return SignatureVerificationResult::fail(
                'INVALID_PUBLIC_KEY',
                'صيغة المفتاح العام السحابي Ed25519 غير صالحة.'
            );
        }

        $signatureBytes = $this->decodeBase64Strict($signatureBase64);
        if ($signatureBytes === null || strlen($signatureBytes) !== SODIUM_CRYPTO_SIGN_BYTES) {
            return SignatureVerificationResult::fail(
                'INVALID_SIGNATURE',
                'طول أو صيغة التوقيع الرقمي غير صالحة.'
            );
        }

        try {
            $canonicalJson = $this->canonicalizer->canonicalize($canonicalTarget);
            $valid = sodium_crypto_sign_verify_detached($signatureBytes, $canonicalJson, $rawPublicKey);
        } catch (Throwable) {
            return SignatureVerificationResult::fail(
                'INVALID_SIGNATURE',
                'تعذر التحقق من التوقيع الرقمي Ed25519.'
            );
        }

        if (!$valid) {
            return SignatureVerificationResult::fail(
                'INVALID_SIGNATURE',
                'فشل التحقق من التوقيع الرقمي Ed25519 — الاستجابة غير موثوقة.'
            );
        }

        // Anti-replay check (protocol section 5.4): reject serverTime < lastTrustedServerTime - 60s
        $skewSeconds = max(0, (int) config('services.subscription.clock_skew_seconds', 60));
        if ($lastTrustedServerAt !== null && $serverTime->lt($lastTrustedServerAt->subSeconds($skewSeconds))) {
            return SignatureVerificationResult::fail(
                'STALE_SERVER_TIME',
                'توقيت الاستجابة أقدم من آخر وقت خادم موثوق (احتمال إعادة إرسال استجابة قديمة).'
            );
        }

        return SignatureVerificationResult::ok($serverTime);
    }

    private function extractRawEd25519PublicKey(string $key): ?string
    {
        $trimmed = $this->normalizePem($key);

        if (str_contains($trimmed, 'BEGIN PUBLIC KEY')) {
            $body = preg_replace('/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s+/', '', $trimmed);
            $der = $this->decodeBase64Strict((string) $body);
            if ($der === null) {
                return null;
            }

            if (strlen($der) === 44 && str_starts_with($der, self::ED25519_SPKI_PREFIX)) {
                return substr($der, 12, 32);
            }

            return null;
        }

        $bytes = $this->decodeBase64Strict($trimmed);
        if ($bytes === null) {
            return null;
        }

        if (strlen($bytes) === SODIUM_CRYPTO_SIGN_PUBLICKEYBYTES) {
            return $bytes;
        }

        if (strlen($bytes) === 44 && str_starts_with($bytes, self::ED25519_SPKI_PREFIX)) {
            return substr($bytes, 12, 32);
        }

        return null;
    }

    private function decodeBase64Strict(string $value): ?string
    {
        $normalized = strtr(trim($value), '-_', '+/');
        $decoded = base64_decode($normalized, true);

        return $decoded === false ? null : $decoded;
    }

    private function normalizePem(string $value): string
    {
        return trim(str_replace('\n', "\n", $value));
    }
}
