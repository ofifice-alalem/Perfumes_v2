<?php

namespace App\Services\Subscription;

use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\IpUtils;

class NetworkAccessClassifier
{
    public const CHANNEL_LOCALHOST = 'localhost';

    public const CHANNEL_LAN = 'lan';

    public const CHANNEL_WAN = 'wan';

    /** @var list<string> */
    private array $cachedDockerGatewayIps = [];

    private bool $dockerGatewayResolved = false;

    /**
     * Classifies an incoming request as localhost, LAN, or WAN without trusting
     * the HTTP Host header alone.
     *
     * Security guarantees:
     * - Cloudflare Tunnel headers always force WAN classification.
     * - Forwarded client/host headers are trusted ONLY when REMOTE_ADDR belongs to an explicitly configured proxy.
     * - Localhost requires BOTH a loopback hostname AND a verified local TCP peer (loopback or explicit Docker host gateway)
     *   with no forwarding headers indicating a remote origin.
     * - Any public client IP or public domain hostname is classified as WAN.
     */
    public function classify(Request $request): string
    {
        // 1. Any Cloudflare Tunnel request is strictly WAN
        if ($this->hasCloudflareTunnelHeaders($request)) {
            return self::CHANNEL_WAN;
        }

        $rawRemoteAddr = $this->rawRemoteAddr($request);
        $fromTrustedProxy = $this->isTrustedProxy($rawRemoteAddr);
        $realClientIp = $this->resolveRealClientIp($request);
        $host = $this->resolveHost($request, $fromTrustedProxy);

        // 2. If the real client IP is a public (non-loopback, non-RFC1918) address, ALWAYS classify as WAN
        //    even if the attacker spoofed Host: localhost or Host: 192.168.1.10.
        if ($realClientIp !== '' && !$this->isLoopbackIp($realClientIp) && !$this->isPrivateLanIp($realClientIp) && !$this->isDockerHostGatewayIp($realClientIp)) {
            return self::CHANNEL_WAN;
        }

        // 3. Genuine localhost check:
        //    - Host must be localhost / 127.0.0.1 / ::1
        //    - Real client IP must be loopback (or an explicitly enabled Docker host gateway)
        //    - Must NOT carry forwarded remote-origin headers from a proxy
        $hasRemoteForwarding = $fromTrustedProxy && $this->hasForwardedClientHeader($request) && !$this->isLoopbackIp($realClientIp);
        if (
            $this->isLoopbackHost($host) &&
            !$hasRemoteForwarding &&
            ($this->isLoopbackIp($realClientIp) || $this->isDockerHostGatewayIp($realClientIp))
        ) {
            return self::CHANNEL_LOCALHOST;
        }

        // 4. Domain names (anything other than loopback or private LAN IP) are WAN
        //    (e.g. external Cloudflare Tunnel domain or custom WAN domain).
        if (!$this->isPrivateLanIp($host) && !$this->isLoopbackHost($host)) {
            return self::CHANNEL_WAN;
        }

        // 5. Private LAN IP host (or a LAN client spoofing Host: localhost from a LAN IP):
        //    classify as LAN so CheckExternalHost enforces lan_devices + role restrictions.
        if ($this->isPrivateLanIp($realClientIp)) {
            return self::CHANNEL_LAN;
        }

        // 6. Fallback: fail toward the stricter WAN policy rather than localhost
        return self::CHANNEL_WAN;
    }

    /**
     * Resolves the real client IP for LAN device matching.
     * - When REMOTE_ADDR is NOT an explicitly trusted proxy, returns REMOTE_ADDR directly
     *   and completely ignores spoofable X-Forwarded-For / X-Real-IP headers.
     * - When REMOTE_ADDR IS an explicitly trusted proxy, extracts the client IP from
     *   X-Forwarded-For (right-to-left, skipping trusted proxies) or X-Real-IP.
     */
    public function resolveLanClientIp(Request $request): string
    {
        $realIp = $this->resolveRealClientIp($request);

        // Never allow an internal proxy/loopback address to be matched as a registered LAN device
        if ($realIp === '' || $this->isLoopbackIp($realIp) || $this->isDockerHostGatewayIp($realIp)) {
            return '';
        }

        return $realIp;
    }

    /**
     * Resolves the verified client IP taking explicit trusted proxies into account.
     */
    public function resolveRealClientIp(Request $request): string
    {
        $rawRemoteAddr = $this->rawRemoteAddr($request);

        if ($rawRemoteAddr === '' || !$this->isTrustedProxy($rawRemoteAddr)) {
            return $rawRemoteAddr;
        }

        // 1. Cloudflare header (only when from a trusted proxy)
        $cfIp = trim((string) $request->headers->get('CF-Connecting-IP', ''));
        if ($cfIp !== '' && filter_var($cfIp, FILTER_VALIDATE_IP) !== false) {
            return $cfIp;
        }

        // 2. X-Forwarded-For: walk right-to-left skipping explicitly trusted proxies
        //    to defeat client-prepended spoofed IPs (e.g. "192.168.1.11, 41.208.10.10").
        $xff = trim((string) $request->headers->get('X-Forwarded-For', ''));
        if ($xff !== '') {
            $hops = array_reverse(array_map('trim', explode(',', $xff)));
            foreach ($hops as $hop) {
                if ($hop === '' || filter_var($hop, FILTER_VALIDATE_IP) === false) {
                    continue;
                }
                if (!$this->isTrustedProxy($hop)) {
                    return $hop;
                }
            }
        }

        // 3. X-Real-IP (only when from a trusted proxy)
        $xRealIp = trim((string) $request->headers->get('X-Real-IP', ''));
        if ($xRealIp !== '' && filter_var($xRealIp, FILTER_VALIDATE_IP) !== false) {
            return $xRealIp;
        }

        return $rawRemoteAddr;
    }

    /**
     * Resolves the effective hostname, honoring X-Forwarded-Host ONLY from trusted proxies.
     */
    public function resolveHost(Request $request, ?bool $fromTrustedProxy = null): string
    {
        $trusted = $fromTrustedProxy ?? $this->isTrustedProxy($this->rawRemoteAddr($request));

        if ($trusted) {
            $forwardedHost = trim((string) $request->headers->get('X-Forwarded-Host', ''));
            if ($forwardedHost !== '') {
                $first = trim(explode(',', $forwardedHost)[0]);

                return $this->normalizeHost($first);
            }
        }

        $rawHost = trim((string) $request->headers->get('Host', ''));
        if ($rawHost !== '') {
            return $this->normalizeHost($rawHost);
        }

        return $this->normalizeHost($request->getHost());
    }

    public function isTrustedProxy(string $ip): bool
    {
        if ($ip === '' || filter_var($ip, FILTER_VALIDATE_IP) === false) {
            return false;
        }

        $proxies = $this->configuredTrustedProxies();
        if (count($proxies) > 0 && IpUtils::checkIp($ip, $proxies)) {
            return true;
        }

        return $this->isDockerHostGatewayIp($ip);
    }

    /**
     * @return list<string>
     */
    public function configuredTrustedProxies(): array
    {
        $raw = config('trustedproxy.proxies', []);
        if (is_string($raw)) {
            $raw = explode(',', $raw);
        }
        if (!is_array($raw)) {
            return [];
        }

        return array_values(array_filter(
            array_map(static fn (mixed $item): string => is_string($item) ? trim($item) : '', $raw),
            static fn (string $entry): bool => $entry !== '' && $entry !== '*' && $entry !== '**'
        ));
    }

    private function rawRemoteAddr(Request $request): string
    {
        return trim((string) ($request->server('REMOTE_ADDR') ?? ''));
    }

    private function hasCloudflareTunnelHeaders(Request $request): bool
    {
        return $request->headers->has('CF-Connecting-IP')
            || $request->headers->has('CF-Ray')
            || $request->headers->has('CF-Visitor');
    }

    private function hasForwardedClientHeader(Request $request): bool
    {
        return trim((string) $request->headers->get('X-Forwarded-For', '')) !== ''
            || trim((string) $request->headers->get('X-Real-IP', '')) !== ''
            || trim((string) $request->headers->get('CF-Connecting-IP', '')) !== '';
    }

    private function isLoopbackHost(string $host): bool
    {
        return in_array($host, ['localhost', '127.0.0.1', '::1'], true);
    }

    private function isLoopbackIp(string $ip): bool
    {
        if ($ip === '::1') {
            return true;
        }

        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false) {
            return false;
        }

        return IpUtils::checkIp($ip, '127.0.0.0/8');
    }

    private function isPrivateLanIp(string $ip): bool
    {
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false) {
            return false;
        }

        if ($this->isLoopbackIp($ip)) {
            return false;
        }

        // Strict RFC 1918 private IPv4 ranges only: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16
        return IpUtils::checkIp($ip, ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16']);
    }

    private function isDockerHostGatewayIp(string $ip): bool
    {
        if ($ip === '' || filter_var($ip, FILTER_VALIDATE_IP) === false) {
            return false;
        }

        // 1. Explicit gateway IPs configured via LOCALHOST_GATEWAY_IPS
        $explicit = config('services.subscription.docker_host_gateway_ips', '');
        if (is_string($explicit) && trim($explicit) !== '') {
            $list = array_values(array_filter(array_map('trim', explode(',', $explicit))));
            if (count($list) > 0 && IpUtils::checkIp($ip, $list)) {
                return true;
            }
        } elseif (is_array($explicit) && count($explicit) > 0 && IpUtils::checkIp($ip, $explicit)) {
            return true;
        }

        // 2. Host-gateway IPs resolved from host.docker.internal and (inside Docker) the container's bridge default gateway
        if (!config('services.subscription.allow_docker_host_gateway', false)) {
            return false;
        }

        return in_array($ip, $this->resolveDockerHostGatewayIps(), true);
    }

    /**
     * Resolves the exact Docker host-gateway IP(s) for the current container:
     * - host.docker.internal (covers Docker Desktop Windows/Mac and default docker0 bridge)
     * - Container's own Linux bridge default route gateway from /proc/net/route (covers custom
     *   Docker Compose bridge networks such as 172.18.0.1 where host.docker.internal is 172.17.0.1).
     *
     * Only reads /proc/net/route when running inside a Docker container (/.dockerenv present)
     * so bare-metal LAN routers are NEVER treated as localhost gateways.
     *
     * @return list<string>
     */
    private function resolveDockerHostGatewayIps(): array
    {
        if ($this->dockerGatewayResolved) {
            return $this->cachedDockerGatewayIps;
        }

        $this->dockerGatewayResolved = true;
        $gateways = [];

        $resolved = @gethostbyname('host.docker.internal');
        if (is_string($resolved) && $resolved !== 'host.docker.internal' && filter_var($resolved, FILTER_VALIDATE_IP) !== false) {
            $gateways[] = $resolved;
        }

        if (@file_exists('/.dockerenv')) {
            $routeGateway = $this->parseLinuxDefaultRouteGateway('/proc/net/route');
            if ($routeGateway !== null && $this->isPrivateLanIp($routeGateway)) {
                $gateways[] = $routeGateway;
            }
        }

        $this->cachedDockerGatewayIps = array_values(array_unique($gateways));

        return $this->cachedDockerGatewayIps;
    }

    /**
     * Parses the IPv4 default route gateway (destination 00000000) from Linux /proc/net/route.
     */
    public function parseLinuxDefaultRouteGateway(string $routeFilePath): ?string
    {
        if (!@is_readable($routeFilePath)) {
            return null;
        }

        $lines = @file($routeFilePath, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        if (!is_array($lines)) {
            return null;
        }

        foreach ($lines as $index => $line) {
            if ($index === 0) {
                continue; // Header row
            }
            $fields = preg_split('/\s+/', trim($line));
            if (!is_array($fields) || count($fields) < 3) {
                continue;
            }
            if ($fields[1] !== '00000000') {
                continue;
            }
            $hex = strtoupper($fields[2]);
            if (strlen($hex) !== 8 || !ctype_xdigit($hex)) {
                continue;
            }
            // /proc/net/route stores IPv4 addresses in host byte order (little-endian on x86_64/arm64)
            $bytes = [
                hexdec(substr($hex, 6, 2)),
                hexdec(substr($hex, 4, 2)),
                hexdec(substr($hex, 2, 2)),
                hexdec(substr($hex, 0, 2)),
            ];
            $ip = implode('.', $bytes);
            if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) !== false && $ip !== '0.0.0.0') {
                return $ip;
            }
        }

        return null;
    }

    private function normalizeHost(string $host): string
    {
        $host = strtolower(trim($host));
        // Handle IPv6 bracket notation [::1]:8000
        if (str_starts_with($host, '[')) {
            $end = strpos($host, ']');
            if ($end !== false) {
                return substr($host, 1, $end - 1);
            }
        }

        // Strip :port from host:port
        $colon = strpos($host, ':');
        if ($colon !== false && substr_count($host, ':') === 1) {
            return substr($host, 0, $colon);
        }

        return $host;
    }
}
