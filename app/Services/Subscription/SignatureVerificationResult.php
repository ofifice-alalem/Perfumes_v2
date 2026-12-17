<?php

namespace App\Services\Subscription;

use Carbon\CarbonImmutable;

final readonly class SignatureVerificationResult
{
    public function __construct(
        public bool $verified,
        public ?string $reason = null,
        public ?string $message = null,
        public ?CarbonImmutable $serverTime = null,
    ) {}

    public static function ok(?CarbonImmutable $serverTime = null): self
    {
        return new self(true, null, null, $serverTime);
    }

    public static function fail(string $reason, string $message): self
    {
        return new self(false, $reason, $message, null);
    }
}
