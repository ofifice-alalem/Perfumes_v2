<?php

$rawProxies = (string) env('TRUSTED_PROXIES', '127.0.0.1,::1');

$proxies = array_values(array_filter(
    array_map('trim', explode(',', $rawProxies)),
    static fn (string $entry): bool => $entry !== '' && $entry !== '*' && $entry !== '**'
));

return [
    /*
    |--------------------------------------------------------------------------
    | Explicitly Trusted Proxies
    |--------------------------------------------------------------------------
    |
    | Forwarded headers (X-Forwarded-For, X-Forwarded-Host, X-Forwarded-Proto)
    | are ONLY trusted when the direct TCP peer (REMOTE_ADDR) matches an entry
    | here (IP or CIDR). Wildcards ("*") are intentionally rejected.
    |
    */
    'proxies' => $proxies,
];
