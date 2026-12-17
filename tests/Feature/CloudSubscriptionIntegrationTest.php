<?php

namespace Tests\Feature;

use App\Models\ExecutedCommand;
use App\Models\LanDevice;
use App\Models\RemoteSubscription;
use App\Models\User;
use App\Services\LicenseService;
use App\Services\Subscription\RemoteCommandProcessor;
use App\Services\Subscription\Rfc8785Canonicalizer;
use App\Services\Subscription\SubscriptionStateService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class CloudSubscriptionIntegrationTest extends TestCase
{
    private const ED25519_SPKI_PREFIX = "\x30\x2a\x30\x05\x06\x03\x2b\x65\x70\x03\x21\x00";

    private string $secretKey;

    private string $publicPem;

    private Rfc8785Canonicalizer $canonicalizer;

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

        // Ensure offline POS license check passes during HTTP feature tests
        Cache::put('is_system_licensed', true, 3600);
    }

    private function signEndpoint(string $endpoint, array $data, string $serverTime, string $nextCheckAt): array
    {
        $dataObj = json_decode(json_encode($data, JSON_THROW_ON_ERROR), false, 512, JSON_THROW_ON_ERROR);
        $canonicalTarget = (object) [
            'algorithm' => 'Ed25519',
            'data' => $dataObj,
            'endpoint' => $endpoint,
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

    private function signCommand(int $commandId, int $subscriptionId, string $type, array $payload, string $createdAt, string $serverTime, string $status = 'pending'): array
    {
        $payloadObj = json_decode(json_encode($payload, JSON_THROW_ON_ERROR), false, 512, JSON_THROW_ON_ERROR);
        $canonicalTarget = (object) [
            'algorithm' => 'Ed25519',
            'commandId' => $commandId,
            'createdAt' => $createdAt,
            'keyId' => 'k1',
            'payload' => $payloadObj,
            'serverTime' => $serverTime,
            'subscriptionId' => $subscriptionId,
            'type' => $type,
        ];
        $sig = base64_encode(sodium_crypto_sign_detached(
            $this->canonicalizer->canonicalize($canonicalTarget),
            $this->secretKey
        ));

        return [
            'commandId' => $commandId,
            'subscriptionId' => $subscriptionId,
            'type' => $type,
            'status' => $status,
            'createdAt' => $createdAt,
            'serverTime' => $serverTime,
            'algorithm' => 'Ed25519',
            'keyId' => 'k1',
            'payload' => $payload,
            'signature' => $sig,
        ];
    }

    public function test_hardcoded_developer_backdoor_is_removed(): void
    {
        $response = $this->post('/login', [
            'username' => 'boraq',
            'password' => '12255@Rc',
        ]);

        $response->assertSessionHasErrors('username');
        $this->assertFalse((bool) session('developer_backdoor'));
    }

    public function test_onboarding_flow_encrypts_credentials_and_syncs_signed_package(): void
    {
        $now = CarbonImmutable::now('UTC');
        $serverTime = $now->format('Y-m-d\TH:i:s.v\Z');
        $nextCheckAt = $now->addHour()->format('Y-m-d\TH:i:s.v\Z');

        $signedSync = $this->signEndpoint('/api/local/subscription/sync', [
            'subscription' => [
                'id' => 10,
                'clientId' => 3,
                'status' => 'active',
                'bindingStatus' => 'bound',
                'startsAt' => $now->subDay()->format('Y-m-d\TH:i:s.v\Z'),
                'expiresAt' => $now->addDays(30)->format('Y-m-d\TH:i:s.v\Z'),
                'lan' => ['enabled' => true, 'maxDevices' => 2],
                'wan' => ['enabled' => true, 'checkIntervalMinutes' => 60],
            ],
            'pendingCommandsCount' => 0,
        ], $serverTime, $nextCheckAt);

        Http::fake([
            'http://cloud.test/api/local/activation-requests' => Http::response([
                'status' => 'ok',
                'data' => ['id' => 77, 'deviceId' => app(LicenseService::class)->getHardwareId(), 'status' => 'pending'],
            ], 201),
            'http://cloud.test/api/local/activation-requests/77/confirm' => Http::response([
                'status' => 'ok',
                'data' => [
                    'clientId' => 3,
                    'clientName' => 'متجر العطور',
                    'subscriptionId' => 10,
                    'domain' => 'shop1.example.com',
                    'activationCode' => 'ACT-SECRET-AABBCCDD11223344',
                    'deviceId' => app(LicenseService::class)->getHardwareId(),
                    'bindingStatus' => 'bound',
                ],
            ], 200),
            'http://cloud.test/api/local/activation-requests/77?*' => Http::response([
                'status' => 'ok',
                'data' => ['id' => 77, 'status' => 'code_issued', 'domain' => 'shop1.example.com', 'expiresAt' => $nextCheckAt],
            ], 200),
            'http://cloud.test/api/local/subscription/sync' => Http::response($signedSync, 200),
        ]);

        /** @var SubscriptionStateService $stateService */
        $stateService = app(SubscriptionStateService::class);

        $submit = $stateService->submitOnboardingRequest('0915555532', 'متجر العطور');
        $this->assertTrue($submit['ok']);

        $status = $stateService->checkOnboardingStatus();
        $this->assertTrue($status['ok']);
        $this->assertSame('code_issued', $status['data']['status']);

        $confirm = $stateService->confirmOnboarding('PAIR-ABCD-EFGH');
        $this->assertTrue($confirm['ok']);

        $sub = RemoteSubscription::current();
        $this->assertNotNull($sub);
        $this->assertSame('shop1.example.com', $sub->domain);
        $this->assertSame('ACT-SECRET-AABBCCDD11223344', $sub->activation_code);
        $this->assertSame('active', $sub->status);
        $this->assertSame(2, $sub->lan_max_devices);
        $this->assertTrue($sub->wan_enabled);

        // Verify activation_code is encrypted at rest in DB (not plaintext!)
        $rawCodeInDb = DB::table('remote_subscriptions')->where('id', $sub->id)->value('activation_code');
        $this->assertNotSame('ACT-SECRET-AABBCCDD11223344', $rawCodeInDb);
        $this->assertStringNotContainsString('AABBCCDD11223344', (string) $rawCodeInDb);
    }

    public function test_kill_switch_and_reactivation_sync_package_preserve_lan_and_enforce_idempotency(): void
    {
        $now = CarbonImmutable::now('UTC');

        RemoteSubscription::create([
            'cloud_subscription_id' => 10,
            'cloud_client_id' => 3,
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234567890',
            'binding_status' => 'bound',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 3,
            'wan_enabled' => true,
            'check_interval_minutes' => 15,
            'valid_until' => $now->addMinutes(15),
        ]);

        LanDevice::create([
            'device_name' => 'كاشير 1',
            'ip_address' => '192.168.1.11',
            'is_active' => true,
        ]);

        $killCmd = $this->signCommand(
            101,
            10,
            'kill_switch',
            ['subscriptionId' => 10, 'clientId' => 3, 'reason' => 'Manual shutdown', 'issuedAt' => $now->format('Y-m-d\TH:i:s.v\Z')],
            $now->format('Y-m-d\TH:i:s.v\Z'),
            $now->format('Y-m-d\TH:i:s.v\Z')
        );

        $later = $now->addSeconds(10);
        $reactivateCmd = $this->signCommand(
            102,
            10,
            'sync_package',
            [
                'subscriptionId' => 10,
                'clientId' => 3,
                'status' => 'active',
                'startsAt' => $now->subDay()->format('Y-m-d\TH:i:s.v\Z'),
                'expiresAt' => $now->addDays(30)->format('Y-m-d\TH:i:s.v\Z'),
                'lan' => ['enabled' => true, 'maxDevices' => 4],
                'wan' => ['enabled' => true, 'checkIntervalMinutes' => 30],
            ],
            $later->format('Y-m-d\TH:i:s.v\Z'),
            $later->format('Y-m-d\TH:i:s.v\Z')
        );

        Http::fake([
            'http://cloud.test/api/local/commands/pending' => Http::sequence()
                ->push([
                    'status' => 'ok',
                    'serverTime' => $now->format('Y-m-d\TH:i:s.v\Z'),
                    'nextCheckAt' => $now->addMinutes(15)->format('Y-m-d\TH:i:s.v\Z'),
                    'data' => ['commands' => [$killCmd]],
                ], 200)
                ->push([
                    'status' => 'ok',
                    'serverTime' => $later->format('Y-m-d\TH:i:s.v\Z'),
                    'nextCheckAt' => $later->addMinutes(30)->format('Y-m-d\TH:i:s.v\Z'),
                    'data' => ['commands' => [$killCmd, $reactivateCmd]],
                ], 200),
            'http://cloud.test/api/local/commands/101/delivered' => Http::response(['status' => 'ok', 'data' => ['commandId' => 101, 'status' => 'delivered']], 200),
            'http://cloud.test/api/local/commands/101/executed' => Http::response(['status' => 'ok', 'data' => ['commandId' => 101, 'status' => 'executed']], 200),
            'http://cloud.test/api/local/commands/102/delivered' => Http::response(['status' => 'ok', 'data' => ['commandId' => 102, 'status' => 'delivered']], 200),
            'http://cloud.test/api/local/commands/102/executed' => Http::response(['status' => 'ok', 'data' => ['commandId' => 102, 'status' => 'executed']], 200),
        ]);

        /** @var RemoteCommandProcessor $processor */
        $processor = app(RemoteCommandProcessor::class);
        $res = $processor->recoverAndPoll();

        $this->assertTrue($res['ok']);
        $this->assertSame(1, $res['processed']);

        $sub = RemoteSubscription::current();
        $this->assertSame('suspended', $sub->status);
        $this->assertNull($sub->valid_until);
        $this->assertSame('Manual shutdown', $sub->last_kill_switch_reason);
        // LAN settings and registered devices MUST be preserved!
        $this->assertTrue($sub->lan_enabled);
        $this->assertSame(3, $sub->lan_max_devices);
        $this->assertSame(1, LanDevice::where('is_active', true)->count());

        $executed = ExecutedCommand::find(101);
        $this->assertNotNull($executed);
        $this->assertSame('executed', $executed->local_status);
        $this->assertTrue($executed->delivered_ack_sent);
        $this->assertTrue($executed->synced_to_cloud);

        // Second poll returns duplicate #101 + new reactivation sync_package #102
        $res2 = $processor->recoverAndPoll();
        $this->assertTrue($res2['ok']);
        $this->assertSame(1, $res2['processed']); // #101 was deduplicated, only #102 executed!

        $sub->refresh();
        $this->assertSame('active', $sub->status);
        $this->assertTrue($sub->wan_enabled);
        $this->assertSame(4, $sub->lan_max_devices);
        $this->assertNull($sub->last_kill_switch_reason);
        $this->assertNotNull($sub->valid_until);
    }

    public function test_lan_and_localhost_stay_operational_while_wan_is_blocked_on_suspension(): void
    {
        $now = CarbonImmutable::now('UTC');

        RemoteSubscription::create([
            'cloud_subscription_id' => 10,
            'cloud_client_id' => 3,
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234567890',
            'binding_status' => 'bound',
            'status' => 'suspended',
            'lan_enabled' => true,
            'lan_max_devices' => 2,
            'wan_enabled' => true,
            'check_interval_minutes' => 15,
            'valid_until' => null,
        ]);

        $cashierRole = Role::firstOrCreate(['name' => 'cashier', 'guard_name' => 'web']);
        $device = LanDevice::create([
            'device_name' => 'كاشير 1',
            'ip_address' => '192.168.1.11',
            'is_active' => true,
        ]);
        $device->roles()->sync([$cashierRole->id]);

        $deniedWan = $this->signEndpoint('/api/local/wan-check', [
            'allowed' => false,
            'reason' => 'SUBSCRIPTION_SUSPENDED',
            'validUntil' => null,
            'subscription' => [
                'id' => 10,
                'status' => 'suspended',
                'expiresAt' => $now->addDays(10)->format('Y-m-d\TH:i:s.v\Z'),
                'wanEnabled' => true,
                'checkIntervalMinutes' => 15,
            ],
            'pendingCommandsCount' => 0,
        ], $now->format('Y-m-d\TH:i:s.v\Z'), $now->addMinutes(15)->format('Y-m-d\TH:i:s.v\Z'));

        Http::fake([
            'http://cloud.test/api/local/wan-check' => Http::response($deniedWan, 200),
        ]);

        // 1. Localhost works even when subscription is suspended
        $this->get('http://localhost/login')->assertStatus(200);

        // 2. Registered LAN device works 100% offline even when WAN is suspended
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.11'])
            ->get('http://192.168.1.10/login')
            ->assertStatus(200);

        // 3. Unregistered LAN device is blocked (403)
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.99'])
            ->get('http://192.168.1.10/login')
            ->assertStatus(403);

        // 4. WAN request via Cloudflare Tunnel is blocked (403)
        $this->withHeaders(['CF-Connecting-IP' => '41.208.10.10'])
            ->get('https://shop1.example.com/login')
            ->assertStatus(403)
            ->assertSee('SUBSCRIPTION_SUSPENDED');
    }

    public function test_denied_wan_check_with_pending_kill_switch_still_polls_and_acknowledges_command(): void
    {
        $now = CarbonImmutable::now('UTC');

        $sub = RemoteSubscription::create([
            'cloud_subscription_id' => 10,
            'cloud_client_id' => 3,
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234567890',
            'binding_status' => 'bound',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 2,
            'wan_enabled' => true,
            'check_interval_minutes' => 15,
            'valid_until' => null,
        ]);

        $deniedWithPending = $this->signEndpoint('/api/local/wan-check', [
            'allowed' => false,
            'reason' => 'SUBSCRIPTION_SUSPENDED',
            'validUntil' => null,
            'subscription' => [
                'id' => 10,
                'status' => 'suspended',
                'expiresAt' => $now->addDays(10)->format('Y-m-d\TH:i:s.v\Z'),
                'wanEnabled' => true,
                'checkIntervalMinutes' => 15,
            ],
            'pendingCommandsCount' => 1,
        ], $now->format('Y-m-d\TH:i:s.v\Z'), $now->addMinutes(15)->format('Y-m-d\TH:i:s.v\Z'));

        $killCmd = $this->signCommand(
            305,
            10,
            'kill_switch',
            ['subscriptionId' => 10, 'clientId' => 3, 'reason' => 'Manual kill switch', 'issuedAt' => $now->format('Y-m-d\TH:i:s.v\Z')],
            $now->format('Y-m-d\TH:i:s.v\Z'),
            $now->format('Y-m-d\TH:i:s.v\Z')
        );

        Http::fake([
            'http://cloud.test/api/local/wan-check' => Http::response($deniedWithPending, 200),
            'http://cloud.test/api/local/commands/pending' => Http::response([
                'status' => 'ok',
                'serverTime' => $now->format('Y-m-d\TH:i:s.v\Z'),
                'nextCheckAt' => $now->addMinutes(15)->format('Y-m-d\TH:i:s.v\Z'),
                'data' => ['commands' => [$killCmd]],
            ], 200),
            'http://cloud.test/api/local/commands/305/delivered' => Http::response(['status' => 'ok', 'data' => ['commandId' => 305, 'status' => 'delivered']], 200),
            'http://cloud.test/api/local/commands/305/executed' => Http::response(['status' => 'ok', 'data' => ['commandId' => 305, 'status' => 'executed']], 200),
        ]);

        $this->withHeaders(['CF-Connecting-IP' => '41.208.10.10'])
            ->get('https://shop1.example.com/login')
            ->assertStatus(403)
            ->assertSee('SUBSCRIPTION_SUSPENDED');

        $sub->refresh();
        $this->assertSame('Manual kill switch', $sub->last_kill_switch_reason);

        $cmd = ExecutedCommand::find(305);
        $this->assertNotNull($cmd);
        $this->assertSame('executed', $cmd->local_status);
        $this->assertTrue($cmd->delivered_ack_sent);
        $this->assertTrue($cmd->synced_to_cloud);
    }

    public function test_lan_device_quota_enforced_by_controller(): void
    {
        $superAdminRole = Role::firstOrCreate(['name' => 'super-admin', 'guard_name' => 'web']);
        $user = User::create([
            'name' => 'Admin Test',
            'username' => 'admin_test',
            'email' => 'admin_test@local.test',
            'password' => 'password123',
        ]);
        $user->assignRole($superAdminRole);

        RemoteSubscription::create([
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 1,
            'wan_enabled' => false,
        ]);

        // First active device succeeds
        $this->actingAs($user)
            ->post('/settings/lan-devices', [
                'device_name' => 'كاشير 1',
                'ip_address' => '192.168.1.11',
                'is_active' => true,
                'role_ids' => [],
            ])
            ->assertSessionHas('success');

        // Second active device rejected due to lan_max_devices = 1
        $this->actingAs($user)
            ->post('/settings/lan-devices', [
                'device_name' => 'كاشير 2',
                'ip_address' => '192.168.1.12',
                'is_active' => true,
                'role_ids' => [],
            ])
            ->assertSessionHas('error');

        $this->assertSame(1, LanDevice::count());
    }

    public function test_poll_commands_artisan_command_runs_successfully(): void
    {
        $this->artisan('subscription:poll-commands')
            ->assertSuccessful();
    }

    public function test_wan_denied_when_expired_or_wan_disabled_while_localhost_and_lan_work_offline(): void
    {
        $now = CarbonImmutable::now('UTC');

        $sub = RemoteSubscription::create([
            'cloud_subscription_id' => 10,
            'cloud_client_id' => 3,
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234567890',
            'binding_status' => 'bound',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 2,
            'wan_enabled' => true,
            'check_interval_minutes' => 15,
            'valid_until' => null,
        ]);

        LanDevice::create([
            'device_name' => 'كاشير 1',
            'ip_address' => '192.168.1.11',
            'is_active' => true,
        ]);

        $expiredResp = $this->signEndpoint('/api/local/wan-check', [
            'allowed' => false,
            'reason' => 'SUBSCRIPTION_EXPIRED',
            'validUntil' => null,
            'subscription' => [
                'id' => 10,
                'status' => 'expired',
                'expiresAt' => $now->subHour()->format('Y-m-d\TH:i:s.v\Z'),
                'wanEnabled' => true,
                'checkIntervalMinutes' => 15,
            ],
            'pendingCommandsCount' => 0,
        ], $now->format('Y-m-d\TH:i:s.v\Z'), $now->addMinutes(15)->format('Y-m-d\TH:i:s.v\Z'));

        $wanDisabledResp = $this->signEndpoint('/api/local/wan-check', [
            'allowed' => false,
            'reason' => 'WAN_DISABLED',
            'validUntil' => null,
            'subscription' => [
                'id' => 10,
                'status' => 'active',
                'expiresAt' => $now->addDays(30)->format('Y-m-d\TH:i:s.v\Z'),
                'wanEnabled' => false,
                'checkIntervalMinutes' => 15,
            ],
            'pendingCommandsCount' => 0,
        ], $now->addSeconds(5)->format('Y-m-d\TH:i:s.v\Z'), $now->addMinutes(15)->format('Y-m-d\TH:i:s.v\Z'));

        Http::fake([
            'http://cloud.test/api/local/wan-check' => Http::sequence()
                ->push($expiredResp, 200)
                ->push($wanDisabledResp, 200),
        ]);

        // 1. Expired subscription -> WAN blocked (403)
        $this->withHeaders(['CF-Connecting-IP' => '41.208.10.10'])
            ->get('https://shop1.example.com/login')
            ->assertStatus(403)
            ->assertSee('SUBSCRIPTION_EXPIRED');

        $sub->refresh();
        $this->assertSame('expired', $sub->status);
        $this->assertTrue($sub->lan_enabled);
        $this->assertSame(2, $sub->lan_max_devices);

        // 2. WAN disabled -> WAN blocked (403)
        $this->withHeaders(['CF-Connecting-IP' => '41.208.10.10'])
            ->get('https://shop1.example.com/login')
            ->assertStatus(403)
            ->assertSee('WAN_DISABLED');

        // 3. Localhost & LAN continue working offline
        $this->flushHeaders()
            ->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->get('http://localhost/login')
            ->assertStatus(200);

        $this->flushHeaders()
            ->withServerVariables(['REMOTE_ADDR' => '192.168.1.11'])
            ->get('http://192.168.1.10/login')
            ->assertStatus(200);
    }

    public function test_recovery_after_temporary_cloud_outage_and_app_restart(): void
    {
        $nowApp = CarbonImmutable::now((string) config('app.timezone', 'UTC'));
        $now = $nowApp->utc();

        $sub = RemoteSubscription::create([
            'cloud_subscription_id' => 10,
            'cloud_client_id' => 3,
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234567890',
            'binding_status' => 'bound',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 2,
            'wan_enabled' => true,
            'check_interval_minutes' => 15,
            'valid_until' => $nowApp->subMinute(), // Expired cache window
            'last_trusted_server_at' => $nowApp->subMinutes(10),
        ]);

        // Simulate crash/restart artifacts:
        // (a) Command #201 executed locally before crash, but POST /executed never reached Cloud (synced_to_cloud=false)
        ExecutedCommand::create([
            'command_id' => 201,
            'subscription_id' => 10,
            'type' => 'kill_switch',
            'payload' => ['subscriptionId' => 10, 'clientId' => 3, 'reason' => 'Prior crash test'],
            'command_created_at' => $nowApp->subMinutes(5),
            'command_server_time' => $nowApp->subMinutes(5),
            'key_id' => 'k1',
            'signature' => 'stored-sig',
            'local_status' => 'executed',
            'result' => ['success' => true, 'message' => 'Executed before restart'],
            'delivered_ack_sent' => true,
            'synced_to_cloud' => false,
            'received_at' => $nowApp->subMinutes(5),
            'executed_at' => $nowApp->subMinutes(5),
        ]);

        // (b) Command #202 persisted as queued before crash, never executed yet
        ExecutedCommand::create([
            'command_id' => 202,
            'subscription_id' => 10,
            'type' => 'sync_package',
            'payload' => [
                'subscriptionId' => 10,
                'clientId' => 3,
                'status' => 'active',
                'startsAt' => $now->subDay()->format('Y-m-d\TH:i:s.v\Z'),
                'expiresAt' => $now->addDays(60)->format('Y-m-d\TH:i:s.v\Z'),
                'lan' => ['enabled' => true, 'maxDevices' => 5],
                'wan' => ['enabled' => true, 'checkIntervalMinutes' => 20],
            ],
            'command_created_at' => $nowApp->subMinutes(2),
            'command_server_time' => $nowApp->subMinutes(2),
            'key_id' => 'k1',
            'signature' => 'stored-sig-2',
            'local_status' => 'queued',
            'result' => null,
            'delivered_ack_sent' => false,
            'synced_to_cloud' => false,
            'received_at' => $nowApp->subMinutes(2),
            'executed_at' => null,
        ]);

        $executedCalls = [];
        $cloudOnline = false;

        Http::fake(function ($request) use (&$cloudOnline, &$executedCalls, $now) {
            if (!$cloudOnline) {
                return Http::response(['status' => 'error', 'message' => 'Service unavailable'], 503);
            }

            $url = $request->url();
            if (str_ends_with($url, '/commands/201/executed')) {
                $executedCalls[] = 201;

                return Http::response(['status' => 'ok', 'data' => ['commandId' => 201, 'status' => 'executed']], 200);
            }
            if (str_ends_with($url, '/commands/202/delivered')) {
                return Http::response(['status' => 'ok', 'data' => ['commandId' => 202, 'status' => 'delivered']], 200);
            }
            if (str_ends_with($url, '/commands/202/executed')) {
                $executedCalls[] = 202;

                return Http::response(['status' => 'ok', 'data' => ['commandId' => 202, 'status' => 'executed']], 200);
            }
            if (str_ends_with($url, '/commands/pending')) {
                return Http::response([
                    'status' => 'ok',
                    'serverTime' => $now->format('Y-m-d\TH:i:s.v\Z'),
                    'nextCheckAt' => $now->addMinutes(20)->format('Y-m-d\TH:i:s.v\Z'),
                    'data' => ['commands' => []],
                ], 200);
            }

            return Http::response(['status' => 'error'], 404);
        });

        // Phase 1: Cloud temporarily unavailable -> WAN fails closed (503), queued #202 still executes locally cleanly
        $this->withHeaders(['CF-Connecting-IP' => '41.208.10.10'])
            ->get('https://shop1.example.com/login')
            ->assertStatus(503);

        /** @var RemoteCommandProcessor $processor */
        $processor = app(RemoteCommandProcessor::class);
        $offlineRun = $processor->recoverAndPoll();
        $this->assertFalse($offlineRun['ok']); // Cloud still offline
        $this->assertSame(1, $offlineRun['processed']); // #202 resumed and executed locally!
        $this->assertFalse(ExecutedCommand::find(201)->synced_to_cloud);
        $this->assertSame('executed', ExecutedCommand::find(202)->local_status);
        $this->assertFalse(ExecutedCommand::find(202)->synced_to_cloud);

        // Phase 2: Cloud comes back online -> recovery flushes BOTH unsynced acks (#201 and #202) WITHOUT re-executing!
        $cloudOnline = true;
        $onlineRun = $processor->recoverAndPoll();
        $this->assertTrue($onlineRun['ok']);
        $this->assertSame(0, $onlineRun['processed']); // Neither #201 nor #202 re-executed!
        $this->assertSame(2, $onlineRun['synced_acks']); // Both acks flushed!
        $this->assertSame([201, 202], $executedCalls);
        $this->assertTrue(ExecutedCommand::find(201)->synced_to_cloud);
        $this->assertTrue(ExecutedCommand::find(202)->synced_to_cloud);

        $sub->refresh();
        $this->assertSame(5, $sub->lan_max_devices);
        $this->assertSame('active', $sub->status);

        // Now WAN access is restored using the valid_until granted by #202!
        $this->withHeaders(['CF-Connecting-IP' => '41.208.10.10'])
            ->get('https://shop1.example.com/login')
            ->assertStatus(200);
    }

    public function test_cloud_wake_endpoint_pulls_reactivation_command_even_when_wan_is_suspended(): void
    {
        $now = CarbonImmutable::now('UTC');

        $sub = RemoteSubscription::create([
            'cloud_subscription_id' => 10,
            'cloud_client_id' => 3,
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234567890',
            'binding_status' => 'bound',
            'status' => 'suspended',
            'lan_enabled' => true,
            'lan_max_devices' => 3,
            'wan_enabled' => true,
            'check_interval_minutes' => 15,
            'valid_until' => null,
            'last_kill_switch_reason' => 'Manual shutdown',
        ]);

        $reactivateCmd = $this->signCommand(
            401,
            10,
            'sync_package',
            [
                'subscriptionId' => 10,
                'clientId' => 3,
                'status' => 'active',
                'startsAt' => $now->subDays(1)->format('Y-m-d\TH:i:s.v\Z'),
                'expiresAt' => $now->addDays(30)->format('Y-m-d\TH:i:s.v\Z'),
                'lan' => ['enabled' => true, 'maxDevices' => 5],
                'wan' => ['enabled' => true, 'checkIntervalMinutes' => 15],
            ],
            $now->format('Y-m-d\TH:i:s.v\Z'),
            $now->format('Y-m-d\TH:i:s.v\Z')
        );

        Http::fake([
            'http://cloud.test/api/local/commands/pending' => Http::response([
                'status' => 'ok',
                'serverTime' => $now->format('Y-m-d\TH:i:s.v\Z'),
                'nextCheckAt' => $now->addMinutes(15)->format('Y-m-d\TH:i:s.v\Z'),
                'data' => ['commands' => [$reactivateCmd]],
            ], 200),
            'http://cloud.test/api/local/commands/401/delivered' => Http::response(['status' => 'ok', 'data' => ['commandId' => 401, 'status' => 'delivered']], 200),
            'http://cloud.test/api/local/commands/401/executed' => Http::response(['status' => 'ok', 'data' => ['commandId' => 401, 'status' => 'executed']], 200),
        ]);

        // Mismatched host MUST be ignored without calling Cloud
        $this->withHeaders(['CF-Connecting-IP' => '41.208.10.10'])
            ->postJson('https://other-domain.example.com/cloud/wake', [])
            ->assertStatus(202)
            ->assertJson(['status' => 'ignored']);

        Http::assertNothingSent();

        // Matching domain wakes up even while suspended (bypasses WAN 403 block), pulls & executes signed command
        $this->withHeaders(['CF-Connecting-IP' => '41.208.10.10'])
            ->postJson('https://shop1.example.com/cloud/wake', [])
            ->assertStatus(200)
            ->assertJson([
                'status' => 'ok',
                'processed' => 1,
                'synced_acks' => 0,
            ]);

        $sub->refresh();
        $this->assertSame('active', $sub->status);
        $this->assertSame(5, $sub->lan_max_devices);
        $this->assertNull($sub->last_kill_switch_reason);
        $this->assertNotNull($sub->valid_until);

        $executed = ExecutedCommand::find(401);
        $this->assertNotNull($executed);
        $this->assertSame('executed', $executed->local_status);
        $this->assertTrue($executed->delivered_ack_sent);
        $this->assertTrue($executed->synced_to_cloud);
    }

    public function test_lan_quota_downgrade_swap_and_upgrade_preserves_user_selection_without_reordering(): void
    {
        $now = CarbonImmutable::now('UTC');

        $sub = RemoteSubscription::create([
            'cloud_subscription_id' => 10,
            'cloud_client_id' => 3,
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234567890',
            'binding_status' => 'bound',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 6,
            'wan_enabled' => true,
            'check_interval_minutes' => 15,
            'valid_until' => $now->addMinutes(15),
        ]);

        $devices = [];
        for ($i = 1; $i <= 6; $i++) {
            $devices[$i] = LanDevice::create([
                'device_name' => "كاشير {$i}",
                'ip_address' => "192.168.1." . (10 + $i),
                'is_active' => true,
            ]);
        }

        // 1. Downgrade 6 -> 3 via sync_package: only first 3 active stay active, #4..#6 auto-deactivated (not deleted)
        $downgradeTo3 = $this->signCommand(
            501,
            10,
            'sync_package',
            [
                'subscriptionId' => 10,
                'clientId' => 3,
                'status' => 'active',
                'startsAt' => $now->subDay()->format('Y-m-d\TH:i:s.v\Z'),
                'expiresAt' => $now->addDays(30)->format('Y-m-d\TH:i:s.v\Z'),
                'lan' => ['enabled' => true, 'maxDevices' => 3],
                'wan' => ['enabled' => true, 'checkIntervalMinutes' => 15],
            ],
            $now->format('Y-m-d\TH:i:s.v\Z'),
            $now->format('Y-m-d\TH:i:s.v\Z')
        );

        // 2. Upgrade 3 -> 5 via sync_package (after user swapped #3 off and #6 on)
        $later1 = $now->addSeconds(5);
        $upgradeTo5 = $this->signCommand(
            502,
            10,
            'sync_package',
            [
                'subscriptionId' => 10,
                'clientId' => 3,
                'status' => 'active',
                'startsAt' => $now->subDay()->format('Y-m-d\TH:i:s.v\Z'),
                'expiresAt' => $now->addDays(30)->format('Y-m-d\TH:i:s.v\Z'),
                'lan' => ['enabled' => true, 'maxDevices' => 5],
                'wan' => ['enabled' => true, 'checkIntervalMinutes' => 15],
            ],
            $later1->format('Y-m-d\TH:i:s.v\Z'),
            $later1->format('Y-m-d\TH:i:s.v\Z')
        );

        // 3. Downgrade 5 -> 2 via sync_package: from active [#1, #2, #6], only #1 and #2 stay active; #6 deactivated
        $later2 = $now->addSeconds(10);
        $downgradeTo2 = $this->signCommand(
            503,
            10,
            'sync_package',
            [
                'subscriptionId' => 10,
                'clientId' => 3,
                'status' => 'active',
                'startsAt' => $now->subDay()->format('Y-m-d\TH:i:s.v\Z'),
                'expiresAt' => $now->addDays(30)->format('Y-m-d\TH:i:s.v\Z'),
                'lan' => ['enabled' => true, 'maxDevices' => 2],
                'wan' => ['enabled' => true, 'checkIntervalMinutes' => 15],
            ],
            $later2->format('Y-m-d\TH:i:s.v\Z'),
            $later2->format('Y-m-d\TH:i:s.v\Z')
        );

        Http::fake([
            'http://cloud.test/api/local/commands/pending' => Http::sequence()
                ->push(['status' => 'ok', 'serverTime' => $now->format('Y-m-d\TH:i:s.v\Z'), 'data' => ['commands' => [$downgradeTo3]]], 200)
                ->push(['status' => 'ok', 'serverTime' => $later1->format('Y-m-d\TH:i:s.v\Z'), 'data' => ['commands' => [$upgradeTo5]]], 200)
                ->push(['status' => 'ok', 'serverTime' => $later2->format('Y-m-d\TH:i:s.v\Z'), 'data' => ['commands' => [$downgradeTo2]]], 200),
            'http://cloud.test/api/local/commands/*/delivered' => Http::response(['status' => 'ok'], 200),
            'http://cloud.test/api/local/commands/*/executed' => Http::response(['status' => 'ok'], 200),
        ]);

        /** @var RemoteCommandProcessor $processor */
        $processor = app(RemoteCommandProcessor::class);

        // Step 1: Downgrade 6 -> 3
        $processor->recoverAndPoll();
        $this->assertSame(6, LanDevice::count()); // Nothing deleted
        $this->assertSame(
            [$devices[1]->id, $devices[2]->id, $devices[3]->id],
            LanDevice::where('is_active', true)->orderBy('id')->pluck('id')->all()
        );

        // Device #3 allowed, device #6 blocked
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.13'])->get('http://192.168.1.10/login')->assertStatus(200);
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.16'])->get('http://192.168.1.10/login')->assertStatus(403);

        // Step 2: Owner disables #3 and enables #6 -> active are now [#1, #2, #6]
        $devices[3]->refresh()->update(['is_active' => false]);
        $devices[6]->refresh()->update(['is_active' => true]);
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.16'])->get('http://192.168.1.10/login')->assertStatus(200);
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.13'])->get('http://192.168.1.10/login')->assertStatus(403);

        // Step 3: Upgrade 3 -> 5 -> MUST NOT re-order or deactivate #6, and MUST NOT auto-enable #3/#4/#5!
        $processor->recoverAndPoll();
        $sub->refresh();
        $this->assertSame(5, $sub->lan_max_devices);
        $this->assertSame(
            [$devices[1]->id, $devices[2]->id, $devices[6]->id],
            LanDevice::where('is_active', true)->orderBy('id')->pluck('id')->all()
        );
        // Device #6 STILL works immediately with zero interruption!
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.16'])->get('http://192.168.1.10/login')->assertStatus(200);

        // Step 4: Downgrade 5 -> 2 -> keeps first 2 active (#1, #2) and deactivates #6
        $processor->recoverAndPoll();
        $this->assertSame(
            [$devices[1]->id, $devices[2]->id],
            LanDevice::where('is_active', true)->orderBy('id')->pluck('id')->all()
        );
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.16'])->get('http://192.168.1.10/login')->assertStatus(403);

        // Step 5: Defense-in-depth — even if DB is manually forced to have 3 active rows while max=2,
        // CheckExternalHost STILL blocks the 3rd active device at runtime!
        $devices[6]->refresh()->update(['is_active' => true]);
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.11'])->get('http://192.168.1.10/login')->assertStatus(200);
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.12'])->get('http://192.168.1.10/login')->assertStatus(200);
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.16'])->get('http://192.168.1.10/login')->assertStatus(403);
    }
}
