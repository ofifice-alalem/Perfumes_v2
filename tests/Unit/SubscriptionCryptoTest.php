<?php

namespace Tests\Unit;

use App\Services\Subscription\Rfc8785Canonicalizer;
use App\Services\Subscription\SubscriptionSignatureVerifier;
use Carbon\CarbonImmutable;
use stdClass;
use Tests\TestCase;

class SubscriptionCryptoTest extends TestCase
{
    private const ED25519_SPKI_PREFIX = "\x30\x2a\x30\x05\x06\x03\x2b\x65\x70\x03\x21\x00";

    private function makeEd25519SpkiPem(string $rawPublicKey): string
    {
        $der = self::ED25519_SPKI_PREFIX . $rawPublicKey;
        $b64 = chunk_split(base64_encode($der), 64, "\n");

        return "-----BEGIN PUBLIC KEY-----\n{$b64}-----END PUBLIC KEY-----";
    }

    public function test_canonicalizer_sorts_nested_keys_and_preserves_arrays_and_nulls(): void
    {
        $canonicalizer = new Rfc8785Canonicalizer();

        $input = json_decode('{"z":1,"a":{"d":null,"b":[3,2,1],"a":"https://example.com/path"},"emptyObj":{},"emptyArr":[]}', false);
        $canonical = $canonicalizer->canonicalize($input);

        $this->assertSame(
            '{"a":{"a":"https://example.com/path","b":[3,2,1],"d":null},"emptyArr":[],"emptyObj":{},"z":1}',
            $canonical
        );
    }

    public function test_verifies_valid_endpoint_response_signed_with_spki_pem_and_rejects_tampering(): void
    {
        $canonicalizer = new Rfc8785Canonicalizer();
        $verifier = new SubscriptionSignatureVerifier($canonicalizer);

        $keypair = sodium_crypto_sign_keypair();
        $secretKey = sodium_crypto_sign_secretkey($keypair);
        $publicKey = sodium_crypto_sign_publickey($keypair);
        $pem = $this->makeEd25519SpkiPem($publicKey);

        $data = json_decode(json_encode([
            'allowed' => true,
            'reason' => 'ACTIVE',
            'validUntil' => '2026-12-16T14:00:00.000Z',
            'subscription' => [
                'id' => 10,
                'status' => 'active',
                'expiresAt' => '2027-12-31T23:59:59.000Z',
                'wanEnabled' => true,
                'checkIntervalMinutes' => 60,
            ],
            'pendingCommandsCount' => 0,
        ]), false);

        $canonicalTarget = (object) [
            'algorithm' => 'Ed25519',
            'data' => $data,
            'endpoint' => '/api/local/wan-check',
            'keyId' => 'k1',
            'nextCheckAt' => '2026-12-16T14:00:00.000Z',
            'serverTime' => '2026-12-16T13:00:00.000Z',
        ];
        $sig = base64_encode(sodium_crypto_sign_detached($canonicalizer->canonicalize($canonicalTarget), $secretKey));

        $envelope = (object) [
            'status' => 'ok',
            'serverTime' => '2026-12-16T13:00:00.000Z',
            'nextCheckAt' => '2026-12-16T14:00:00.000Z',
            'algorithm' => 'Ed25519',
            'keyId' => 'k1',
            'signature' => $sig,
            'data' => $data,
        ];

        $result = $verifier->verifyEndpointResponse('/api/local/wan-check', $envelope, null, ['k1' => $pem]);
        $this->assertTrue($result->verified);
        $this->assertSame('2026-12-16T13:00:00+00:00', $result->serverTime?->toIso8601String());

        // Tamper with payload
        $envelope->data->allowed = false;
        $tampered = $verifier->verifyEndpointResponse('/api/local/wan-check', $envelope, null, ['k1' => $pem]);
        $this->assertFalse($tampered->verified);
        $this->assertSame('INVALID_SIGNATURE', $tampered->reason);
    }

    public function test_rejects_stale_server_time_beyond_60s_skew_and_detects_clock_rollback(): void
    {
        $canonicalizer = new Rfc8785Canonicalizer();
        $verifier = new SubscriptionSignatureVerifier($canonicalizer);

        $keypair = sodium_crypto_sign_keypair();
        $secretKey = sodium_crypto_sign_secretkey($keypair);
        $pem = $this->makeEd25519SpkiPem(sodium_crypto_sign_publickey($keypair));

        $cmd = (object) [
            'commandId' => 42,
            'subscriptionId' => 10,
            'type' => 'kill_switch',
            'status' => 'pending',
            'createdAt' => '2026-12-16T12:00:00.000Z',
            'serverTime' => '2026-12-16T12:58:00.000Z',
            'algorithm' => 'Ed25519',
            'keyId' => 'k1',
            'payload' => (object) [
                'subscriptionId' => 10,
                'clientId' => 3,
                'reason' => 'Manual shutdown',
                'issuedAt' => '2026-12-16T12:00:00.000Z',
            ],
        ];
        $canonicalTarget = (object) [
            'algorithm' => 'Ed25519',
            'commandId' => 42,
            'createdAt' => '2026-12-16T12:00:00.000Z',
            'keyId' => 'k1',
            'payload' => $cmd->payload,
            'serverTime' => '2026-12-16T12:58:00.000Z',
            'subscriptionId' => 10,
            'type' => 'kill_switch',
        ];
        $cmd->signature = base64_encode(sodium_crypto_sign_detached($canonicalizer->canonicalize($canonicalTarget), $secretKey));

        $lastTrusted = CarbonImmutable::parse('2026-12-16T13:00:00.000Z');
        $stale = $verifier->verifyCommandEnvelope($cmd, $lastTrusted, ['k1' => $pem]);
        $this->assertFalse($stale->verified);
        $this->assertSame('STALE_SERVER_TIME', $stale->reason);

        // Within 60s skew is accepted
        $withinSkew = $verifier->verifyCommandEnvelope(
            $cmd,
            CarbonImmutable::parse('2026-12-16T12:58:45.000Z'),
            ['k1' => $pem]
        );
        $this->assertTrue($withinSkew->verified);

        // Clock rollback detection
        $this->assertTrue($verifier->isClockRolledBack($lastTrusted, CarbonImmutable::parse('2026-12-16T12:59:59.000Z')));
        $this->assertFalse($verifier->isClockRolledBack($lastTrusted, CarbonImmutable::parse('2026-12-16T13:00:00.000Z')));
    }

    public function test_cross_runtime_compatibility_with_nodejs_canonicalize_and_ed25519(): void
    {
        $nodeScript = <<<'JS'
const crypto = require('node:crypto');
const pair = crypto.generateKeyPairSync('ed25519');
const publicPem = pair.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const payload = {
  algorithm: 'Ed25519',
  commandId: 125,
  createdAt: '2026-12-16T13:00:00.000Z',
  keyId: 'k1',
  payload: {
    clientId: 3,
    expiresAt: null,
    lan: { enabled: true, maxDevices: 5 },
    startsAt: '2026-12-01T00:00:00.000Z',
    status: 'active',
    subscriptionId: 10,
    wan: { checkIntervalMinutes: 60, enabled: false }
  },
  serverTime: '2026-12-16T13:00:02.000Z',
  subscriptionId: 10,
  type: 'sync_package'
};
const canonical = JSON.stringify(payload);
const sig = crypto.sign(null, Buffer.from(canonical, 'utf8'), pair.privateKey).toString('base64');
console.log(JSON.stringify({ publicPem, sig, payload }));
JS;

        $output = shell_exec('node -e ' . escapeshellarg($nodeScript));
        $this->assertNotEmpty($output, 'Node.js should generate Ed25519 test vector');
        $vector = json_decode((string) $output, false, 512, JSON_THROW_ON_ERROR);

        $command = new stdClass();
        $command->commandId = 125;
        $command->subscriptionId = 10;
        $command->type = 'sync_package';
        $command->status = 'pending';
        $command->createdAt = '2026-12-16T13:00:00.000Z';
        $command->serverTime = '2026-12-16T13:00:02.000Z';
        $command->algorithm = 'Ed25519';
        $command->keyId = 'k1';
        $command->payload = $vector->payload->payload;
        $command->signature = $vector->sig;

        $verifier = new SubscriptionSignatureVerifier(new Rfc8785Canonicalizer());
        $result = $verifier->verifyCommandEnvelope($command, null, ['k1' => $vector->publicPem]);

        $this->assertTrue($result->verified, 'PHP libsodium must verify Node.js Ed25519 signature over RFC 8785 JSON');
    }
}
