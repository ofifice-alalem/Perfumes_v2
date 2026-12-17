<?php

namespace App\Services\Subscription;

use Illuminate\Http\Request;

class NetworkAccessClassifier
{
    public const CHANNEL_LOCALHOST = 'localhost';

    public const CHANNEL_LAN = 'lan';

    public const CHANNEL_WAN = 'wan';

    /**
     * Classifies an incoming request as localhost, LAN, or WAN.
     * Cloudflare Tunnel requests are always classified as WAN regardless of socket IP.
     */
    public function classify(Request $request): string
    {
        if ($this->hasCloudflareTunnelHeaders($request)) {
            return self::CHANNEL_WAN;
        }

        $host = strtolower(trim($request->getHost()));
        $localHosts = ['localhost', '127.0.0.1', '::1'];

        if (in_array($host, $localHosts, true)) {
            return self::CHANNEL_LOCALHOST;
        }

        if ($this->isPrivateLanIp($host)) {
            return self::CHANNEL_LAN;
        }

        return self::CHANNEL_WAN;
    }

    public function resolveLanClientIp(Request $request): string
    {
        $remoteAddr = (string) ($request->server('REMOTE_ADDR') ?? '');
        if ($this->isPrivateLanIp($remoteAddr)) {
            return $remoteAddr;
        }

        $ip = (string) ($request->ip() ?? '');

        return $ip !== '' ? $ip : $remoteAddr;
    }

    private function hasCloudflareTunnelHeaders(Request $request): bool
    {
        return $request->headers->has('CF-Connecting-IP')
            || $request->headers->has('CF-Ray')
            || $request->headers->has('CF-Visitor');
    }

    private function isPrivateLanIp(string $ip): bool
    {
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4) === false) {
            return false;
        }

        // RFC 1918 private IPv4 ranges: 10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16
        return filter_var(
            $ip,
            FILTER_VALIDATE_IP,
            FILTER_FLAG_IPV4 | FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE
        ) === false && !str_starts_with($ip, '127.');
    }
}
