<?php

namespace Tests\Feature;

use App\Models\LanDevice;
use App\Models\RemoteSubscription;
use App\Services\Subscription\NetworkAccessClassifier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class NetworkAccessSecurityTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'trustedproxy.proxies' => ['127.0.0.1', '::1'],
            'services.subscription.allow_docker_host_gateway' => false,
            'services.subscription.docker_host_gateway_ips' => '',
            'services.subscription.url' => 'http://cloud.test',
        ]);

        Cache::put('is_system_licensed', true, 3600);
    }

    public function test_external_client_cannot_bypass_wan_by_spoofing_localhost_host_or_forwarded_headers(): void
    {
        $classifier = app(NetworkAccessClassifier::class);

        // 1. Public IP sending Host: localhost
        $req1 = Request::create('http://localhost/login', 'GET', [], [], [], [
            'REMOTE_ADDR' => '41.208.10.10',
            'HTTP_HOST' => 'localhost',
        ]);
        $this->assertSame(NetworkAccessClassifier::CHANNEL_WAN, $classifier->classify($req1));

        // 2. Public IP spoofing X-Forwarded-For: 127.0.0.1 and X-Forwarded-Host: localhost (NOT a trusted proxy)
        $req2 = Request::create('http://localhost/login', 'GET', [], [], [], [
            'REMOTE_ADDR' => '41.208.10.10',
            'HTTP_HOST' => '127.0.0.1',
            'HTTP_X_FORWARDED_FOR' => '127.0.0.1',
            'HTTP_X_FORWARDED_HOST' => 'localhost',
        ]);
        $this->assertSame(NetworkAccessClassifier::CHANNEL_WAN, $classifier->classify($req2));
        $this->assertSame('41.208.10.10', $classifier->resolveRealClientIp($req2));

        // 3. External client behind a trusted proxy sending Host: localhost with public XFF
        $req3 = Request::create('http://localhost/login', 'GET', [], [], [], [
            'REMOTE_ADDR' => '127.0.0.1',
            'HTTP_HOST' => 'localhost',
            'HTTP_X_FORWARDED_FOR' => '41.208.10.10',
        ]);
        $this->assertSame(NetworkAccessClassifier::CHANNEL_WAN, $classifier->classify($req3));

        // 4. External client spoofing leftmost XFF behind trusted proxy ("192.168.1.11, 41.208.10.10")
        $req4 = Request::create('http://192.168.1.10/login', 'GET', [], [], [], [
            'REMOTE_ADDR' => '127.0.0.1',
            'HTTP_HOST' => '192.168.1.10',
            'HTTP_X_FORWARDED_FOR' => '192.168.1.11, 41.208.10.10',
        ]);
        $this->assertSame(NetworkAccessClassifier::CHANNEL_WAN, $classifier->classify($req4));
        $this->assertSame('41.208.10.10', $classifier->resolveRealClientIp($req4));

        // 5. End-to-end HTTP middleware blocks public IP spoofing Host: localhost with 403
        RemoteSubscription::create([
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 2,
            'wan_enabled' => true,
        ]);

        $this->withServerVariables(['REMOTE_ADDR' => '41.208.10.10'])
            ->get('http://localhost/login')
            ->assertStatus(403)
            ->assertSee('DOMAIN_MISMATCH');
    }

    public function test_unregistered_lan_client_cannot_spoof_localhost_or_registered_lan_ip(): void
    {
        RemoteSubscription::create([
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 2,
            'wan_enabled' => false,
        ]);

        LanDevice::create([
            'device_name' => 'كاشير 1',
            'ip_address' => '192.168.1.11',
            'is_active' => true,
        ]);

        // Unregistered LAN IP spoofing Host: localhost -> classified as LAN and blocked
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.99'])
            ->get('http://localhost/login')
            ->assertStatus(403);

        // Unregistered LAN IP spoofing X-Forwarded-For of registered cashier (not a trusted proxy) -> blocked
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.99'])
            ->withHeaders(['X-Forwarded-For' => '192.168.1.11'])
            ->get('http://192.168.1.10/login')
            ->assertStatus(403);
    }

    public function test_docker_host_gateway_and_explicit_trusted_proxy_ip_resolution(): void
    {
        config([
            'trustedproxy.proxies' => ['127.0.0.1', '::1', '172.18.0.1'],
            'services.subscription.docker_host_gateway_ips' => '172.18.0.1',
        ]);

        RemoteSubscription::create([
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234',
            'status' => 'suspended',
            'lan_enabled' => true,
            'lan_max_devices' => 2,
            'wan_enabled' => false,
        ]);

        LanDevice::create([
            'device_name' => 'كاشير 1',
            'ip_address' => '192.168.1.11',
            'is_active' => true,
        ]);

        // 1. Genuine Docker host localhost access (Host: localhost, REMOTE_ADDR = Docker gateway, no XFF) -> allowed
        $this->withServerVariables(['REMOTE_ADDR' => '172.18.0.1'])
            ->get('http://localhost/login')
            ->assertStatus(200);

        // 2. Registered LAN device behind explicitly trusted proxy (X-Forwarded-For: 192.168.1.11) -> allowed
        $this->withServerVariables(['REMOTE_ADDR' => '172.18.0.1'])
            ->withHeaders(['X-Forwarded-For' => '192.168.1.11'])
            ->get('http://192.168.1.10/login')
            ->assertStatus(200);

        // 3. Proxy IP itself (172.18.0.1) without forwarded client IP must NEVER match as a LAN device -> blocked
        LanDevice::create([
            'device_name' => 'gateway_misconfig',
            'ip_address' => '172.18.0.1',
            'is_active' => true,
        ]);

        $this->flushHeaders()
            ->withServerVariables(['REMOTE_ADDR' => '172.18.0.1'])
            ->get('http://192.168.1.10/login')
            ->assertStatus(403);

        // 4. Verify Linux /proc/net/route parser decodes custom Docker Compose bridge gateway (010012AC -> 172.18.0.1)
        $tmpRoute = tempnam(sys_get_temp_dir(), 'route_');
        file_put_contents($tmpRoute, "Iface\tDestination\tGateway\tFlags\tRefCnt\tUse\tMetric\tMask\tMTU\tWindow\tIRTT\n"
            . "eth0\t00000000\t010012AC\t0003\t0\t0\t0\t00000000\t0\t0\t0\n"
            . "eth0\t000012AC\t00000000\t0001\t0\t0\t0\t0000FFFF\t0\t0\t0\n");
        try {
            $classifier = app(\App\Services\Subscription\NetworkAccessClassifier::class);
            $this->assertSame('172.18.0.1', $classifier->parseLinuxDefaultRouteGateway($tmpRoute));
        } finally {
            @unlink($tmpRoute);
        }
    }

    public function test_lan_fails_closed_when_lan_devices_table_is_missing_while_localhost_still_works(): void
    {
        Schema::dropIfExists('lan_device_role');
        Schema::dropIfExists('lan_devices');

        // LAN request MUST fail closed (503) when lan_devices table is missing
        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.11'])
            ->get('http://192.168.1.10/login')
            ->assertStatus(503);

        // Genuine localhost MUST remain operational even when lan_devices table is missing
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->get('http://localhost/login')
            ->assertStatus(200);
    }

    public function test_lan_denied_when_package_max_devices_is_zero(): void
    {
        RemoteSubscription::create([
            'domain' => 'shop1.example.com',
            'activation_code' => 'ACT-1234',
            'status' => 'active',
            'lan_enabled' => true,
            'lan_max_devices' => 0,
            'wan_enabled' => false,
        ]);

        LanDevice::create([
            'device_name' => 'كاشير 1',
            'ip_address' => '192.168.1.11',
            'is_active' => true,
        ]);

        $this->withServerVariables(['REMOTE_ADDR' => '192.168.1.11'])
            ->get('http://192.168.1.10/login')
            ->assertStatus(403);

        // Localhost still works
        $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1'])
            ->get('http://localhost/login')
            ->assertStatus(200);
    }
}
