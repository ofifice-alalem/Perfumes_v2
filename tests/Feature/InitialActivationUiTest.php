<?php

namespace Tests\Feature;

use App\Models\RemoteSubscription;
use App\Models\User;
use App\Services\LicenseService;
use App\Services\Subscription\Rfc8785Canonicalizer;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class InitialActivationUiTest extends TestCase
{
    private const ED25519_SPKI_PREFIX = "\x30\x2a\x30\x05\x06\x03\x2b\x65\x70\x03\x21\x00";

    private string $secretKey;

    private string $publicPem;

    private Rfc8785Canonicalizer $canonicalizer;

    private User $superAdmin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->canonicalizer = new Rfc8785Canonicalizer();
        $keypair = sodium_crypto_sign_keypair();
        $this->secretKey = sodium_crypto_sign_secretkey($keypair);
        $rawPublic = sodium_crypto_sign_publickey($keypair);
        $b64 = chunk_split(base64_encode(self::ED25519_SPKI_PREFIX . $rawPublic), 64, "\n");
        $this->publicPem = "-----BEGIN PUBLIC KEY-----\n{$b64}-----END PUBLIC KEY-----";

        config([
            'services.subscription.url' => 'http://cloud.test',
            'services.subscription.public_key_id' => 'k1',
            'services.subscription.public_key' => $this->publicPem,
            'services.subscription.public_keys' => '',
            'services.subscription.timeout' => 5,
            'services.subscription.clock_skew_seconds' => 60,
        ]);

        Cache::put('is_system_licensed', true, 3600);

        $role = Role::firstOrCreate(['name' => 'super-admin', 'guard_name' => 'web']);
        $this->superAdmin = User::create([
            'name' => 'مدير المتجر',
            'username' => 'store_owner',
            'email' => 'owner@store.local',
            'password' => 'password123',
        ]);
        $this->superAdmin->assignRole($role);
    }

    private function signSyncResponse(array $data, string $serverTime, string $nextCheckAt): array
    {
        $dataObj = json_decode(json_encode($data, JSON_THROW_ON_ERROR), false, 512, JSON_THROW_ON_ERROR);
        $canonicalTarget = (object) [
            'algorithm' => 'Ed25519',
            'data' => $dataObj,
            'endpoint' => '/api/local/subscription/sync',
            'keyId' => 'k1',
            'nextCheckAt' => $nextCheckAt,
            'serverTime' => $serverTime,
        ];
        $sig = base64_encode(sodium_crypto_sign_detached(
            $this->canonicalizer->canonicalize($canonicalTarget),
            $this->secretKey
        ));

        return [
            'status' => 'ok',
            'serverTime' => $serverTime,
            'nextCheckAt' => $nextCheckAt,
            'algorithm' => 'Ed25519',
            'keyId' => 'k1',
            'signature' => $sig,
            'data' => $data,
        ];
    }

    public function test_initial_activation_page_hides_internal_api_url_and_raw_credentials(): void
    {
        $this->actingAs($this->superAdmin)
            ->get('/settings/subscription')
            ->assertStatus(200)
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Settings/Subscription')
                ->has('deviceLast4')
                ->where('hasPublicKey', true)
                ->where('justActivated', false)
                ->where('subscription', null)
                ->missing('apiUrl')
                ->missing('deviceId')
            );
    }

    public function test_complete_ui_activation_workflow_through_real_controller_endpoints(): void
    {
        $now = CarbonImmutable::now('UTC');
        $serverTime = $now->format('Y-m-d\TH:i:s.v\Z');
        $nextCheckAt = $now->addHour()->format('Y-m-d\TH:i:s.v\Z');
        $deviceId = app(LicenseService::class)->getHardwareId();

        $signedSync = $this->signSyncResponse([
            'subscription' => [
                'id' => 55,
                'clientId' => 9,
                'status' => 'active',
                'bindingStatus' => 'bound',
                'startsAt' => $now->subMinute()->format('Y-m-d\TH:i:s.v\Z'),
                'expiresAt' => $now->addDays(30)->format('Y-m-d\TH:i:s.v\Z'),
                'lan' => ['enabled' => true, 'maxDevices' => 3],
                'wan' => ['enabled' => true, 'checkIntervalMinutes' => 15],
            ],
            'pendingCommandsCount' => 0,
        ], $serverTime, $nextCheckAt);

        Http::fake([
            'http://cloud.test/api/local/activation-requests' => Http::response([
                'status' => 'ok',
                'data' => [
                    'id' => 91,
                    'deviceId' => $deviceId,
                    'deviceLast4' => substr($deviceId, -4),
                    'phone' => '0915555532',
                    'clientName' => 'عطور السحابة',
                    'status' => 'pending',
                ],
            ], 201),
            'http://cloud.test/api/local/activation-requests/91/confirm' => Http::sequence()
                ->push([
                    'status' => 'error',
                    'errorCode' => 'INVALID_CREDENTIALS',
                    'message' => 'Invalid pairing code',
                ], 401)
                ->push([
                    'status' => 'ok',
                    'data' => [
                        'clientId' => 9,
                        'clientName' => 'عطور السحابة',
                        'subscriptionId' => 55,
                        'domain' => 'store9.agent.com.ly',
                        'activationCode' => 'ACT-PERM-9988776655443322',
                        'deviceId' => $deviceId,
                        'bindingStatus' => 'bound',
                    ],
                ], 200),
            'http://cloud.test/api/local/activation-requests/91?*' => Http::sequence()
                ->push([
                    'status' => 'ok',
                    'data' => [
                        'id' => 91,
                        'status' => 'pending',
                        'domain' => null,
                        'expiresAt' => null,
                    ],
                ], 200)
                ->push([
                    'status' => 'ok',
                    'data' => [
                        'id' => 91,
                        'status' => 'code_issued',
                        'domain' => 'store9.agent.com.ly',
                        'expiresAt' => $now->addMinutes(15)->format('Y-m-d\TH:i:s.v\Z'),
                    ],
                ], 200),
            'http://cloud.test/api/local/subscription/sync' => Http::response($signedSync, 200),
        ]);

        // Step 1: Customer initiates activation request
        $this->actingAs($this->superAdmin)
            ->post('/settings/subscription/onboarding/submit', [
                'phone' => '0915555532',
                'client_name' => 'عطور السحابة',
            ])
            ->assertSessionHas('success');

        $sub = RemoteSubscription::current();
        $this->assertNotNull($sub);
        $this->assertSame(91, $sub->pending_activation_request_id);
        $this->assertFalse($sub->hasCredentials());

        // Step 2: Poll status -> pending, then code_issued
        $this->actingAs($this->superAdmin)
            ->postJson('/settings/subscription/onboarding/status')
            ->assertStatus(200)
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.status', 'pending');

        $this->actingAs($this->superAdmin)
            ->postJson('/settings/subscription/onboarding/status')
            ->assertStatus(200)
            ->assertJsonPath('ok', true)
            ->assertJsonPath('data.status', 'code_issued')
            ->assertJsonPath('data.domain', 'store9.agent.com.ly');

        // Step 3a: Wrong pairing code -> error message shown, pending request PRESERVED for retry
        $this->actingAs($this->superAdmin)
            ->post('/settings/subscription/onboarding/confirm', [
                'pairing_code' => 'PAIR-WRONG-0000',
            ])
            ->assertSessionHas('error');

        $sub->refresh();
        $this->assertSame(91, $sub->pending_activation_request_id);
        $this->assertFalse($sub->hasCredentials());

        // Step 3b: Valid pairing code -> completes activation, runs signed sync, transitions UI
        $this->actingAs($this->superAdmin)
            ->post('/settings/subscription/onboarding/confirm', [
                'pairing_code' => 'PAIR-GOOD-1234',
            ])
            ->assertSessionHas('success')
            ->assertSessionHas('subscription_just_activated', true);

        $sub->refresh();
        $this->assertNull($sub->pending_activation_request_id);
        $this->assertTrue($sub->hasCredentials());
        $this->assertSame('store9.agent.com.ly', $sub->domain);
        $this->assertSame('active', $sub->status);
        $this->assertSame(3, $sub->lan_max_devices);
        $this->assertTrue($sub->wan_enabled);

        // Verify post-activation Inertia props never leak raw activation_code
        $this->actingAs($this->superAdmin)
            ->get('/settings/subscription')
            ->assertStatus(200)
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Settings/Subscription')
                ->where('subscription.has_credentials', true)
                ->where('subscription.status', 'active')
                ->where('subscription.domain', 'store9.agent.com.ly')
                ->where('subscription.lan_max_devices', 3)
                ->missing('subscription.activation_code')
            );
    }

    public function test_expired_rejected_and_manual_reset_leave_clean_local_state_for_retry(): void
    {
        RemoteSubscription::create([
            'pending_activation_request_id' => 44,
            'pending_activation_phone' => '0915555532',
            'pending_activation_client_name' => 'متجر تجريبي',
        ]);

        Http::fake([
            'http://cloud.test/api/local/activation-requests/44?*' => Http::response([
                'status' => 'ok',
                'data' => [
                    'id' => 44,
                    'status' => 'expired',
                    'domain' => 'store44.agent.com.ly',
                    'expiresAt' => CarbonImmutable::now('UTC')->subMinute()->format('Y-m-d\TH:i:s.v\Z'),
                ],
            ], 200),
        ]);

        // Status poll detects expired -> clears pending_activation_request_id cleanly
        $this->actingAs($this->superAdmin)
            ->postJson('/settings/subscription/onboarding/status')
            ->assertStatus(200)
            ->assertJsonPath('data.status', 'expired');

        $sub = RemoteSubscription::current();
        $this->assertNull($sub->pending_activation_request_id);
        $this->assertFalse($sub->hasCredentials());

        // Manual reset also clears pending request safely
        $sub->update(['pending_activation_request_id' => 45]);
        $this->actingAs($this->superAdmin)
            ->post('/settings/subscription/onboarding/reset')
            ->assertSessionHas('success');

        $sub->refresh();
        $this->assertNull($sub->pending_activation_request_id);
        $this->assertFalse($sub->hasCredentials());
    }
}
