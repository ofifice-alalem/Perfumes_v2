<?php

namespace App\Services\Subscription;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use stdClass;
use Throwable;

class CloudSubscriptionClient
{
    public function baseUrl(): string
    {
        return rtrim((string) config('services.subscription.url', 'http://localhost:5173'), '/');
    }

    public function timeoutSeconds(): int
    {
        return max(2, (int) config('services.subscription.timeout', 10));
    }

    /**
     * POST /api/local/activation-requests
     *
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, data: ?array}
     */
    public function submitActivationRequest(string $deviceId, string $phone, ?string $clientName = null): array
    {
        $payload = [
            'deviceId' => trim($deviceId),
            'phone' => trim($phone),
        ];
        if ($clientName !== null && trim($clientName) !== '') {
            $payload['clientName'] = trim($clientName);
        }

        return $this->sendPublic('POST', '/api/local/activation-requests', $payload);
    }

    /**
     * GET /api/local/activation-requests/:id?deviceId=...
     *
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, data: ?array}
     */
    public function getActivationRequestStatus(int $requestId, string $deviceId): array
    {
        return $this->sendPublic(
            'GET',
            "/api/local/activation-requests/{$requestId}",
            ['deviceId' => trim($deviceId)]
        );
    }

    /**
     * POST /api/local/activation-requests/:id/confirm
     *
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, data: ?array}
     */
    public function confirmActivationRequest(int $requestId, string $deviceId, string $pairingCode): array
    {
        return $this->sendPublic(
            'POST',
            "/api/local/activation-requests/{$requestId}/confirm",
            [
                'deviceId' => trim($deviceId),
                'pairingCode' => trim($pairingCode),
            ]
        );
    }

    /**
     * POST /api/local/subscription/sync
     *
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, envelope: ?stdClass, raw_body: ?string}
     */
    public function syncSubscription(string $domain, string $activationCode, string $deviceId): array
    {
        return $this->sendAuthenticated('POST', '/api/local/subscription/sync', $domain, $activationCode, $deviceId, new stdClass());
    }

    /**
     * POST /api/local/wan-check
     *
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, envelope: ?stdClass, raw_body: ?string}
     */
    public function wanCheck(string $domain, string $activationCode, string $deviceId): array
    {
        return $this->sendAuthenticated('POST', '/api/local/wan-check', $domain, $activationCode, $deviceId, new stdClass());
    }

    /**
     * GET /api/local/commands/pending
     *
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, envelope: ?stdClass, raw_body: ?string}
     */
    public function getPendingCommands(string $domain, string $activationCode, string $deviceId): array
    {
        return $this->sendAuthenticated('GET', '/api/local/commands/pending', $domain, $activationCode, $deviceId);
    }

    /**
     * POST /api/local/commands/:commandId/delivered
     *
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, envelope: ?stdClass, raw_body: ?string}
     */
    public function acknowledgeDelivered(
        string $domain,
        string $activationCode,
        string $deviceId,
        int $commandId,
        string $receivedAt,
    ): array {
        return $this->sendAuthenticated(
            'POST',
            "/api/local/commands/{$commandId}/delivered",
            $domain,
            $activationCode,
            $deviceId,
            ['receivedAt' => $receivedAt]
        );
    }

    /**
     * POST /api/local/commands/:commandId/executed
     *
     * @param  array<string, mixed>  $result
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, envelope: ?stdClass, raw_body: ?string}
     */
    public function reportExecuted(
        string $domain,
        string $activationCode,
        string $deviceId,
        int $commandId,
        string $status,
        string $executedAt,
        array $result,
    ): array {
        return $this->sendAuthenticated(
            'POST',
            "/api/local/commands/{$commandId}/executed",
            $domain,
            $activationCode,
            $deviceId,
            [
                'status' => $status,
                'executedAt' => $executedAt,
                'result' => $result,
            ]
        );
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, data: ?array}
     */
    private function sendPublic(string $method, string $path, array $data = []): array
    {
        $url = $this->baseUrl() . $path;
        $timeout = $this->timeoutSeconds();

        try {
            $request = Http::acceptJson()
                ->connectTimeout(min(5, $timeout))
                ->timeout($timeout);

            /** @var Response $response */
            $response = $method === 'GET'
                ? $request->get($url, $data)
                : $request->asJson()->post($url, $data);
        } catch (ConnectionException $e) {
            Log::warning("CloudSubscriptionClient network error on {$method} {$path}: {$e->getMessage()}");

            return [
                'ok' => false,
                'http_status' => null,
                'error_code' => 'NETWORK_UNAVAILABLE',
                'message' => 'تعذر الاتصال بخادم الاشتراكات السحابي.',
                'data' => null,
            ];
        } catch (Throwable $e) {
            Log::warning("CloudSubscriptionClient error on {$method} {$path}: {$e->getMessage()}");

            return [
                'ok' => false,
                'http_status' => null,
                'error_code' => 'NETWORK_ERROR',
                'message' => 'حدث خطأ أثناء الاتصال بخادم الاشتراكات.',
                'data' => null,
            ];
        }

        $decoded = $response->json();
        if (!$response->successful()) {
            return [
                'ok' => false,
                'http_status' => $response->status(),
                'error_code' => is_array($decoded) && is_string($decoded['errorCode'] ?? null)
                    ? $decoded['errorCode']
                    : "HTTP_{$response->status()}",
                'message' => is_array($decoded) && is_string($decoded['message'] ?? null)
                    ? $decoded['message']
                    : "استجابة خطأ من خادم الاشتراكات ({$response->status()}).",
                'data' => null,
            ];
        }

        return [
            'ok' => true,
            'http_status' => $response->status(),
            'error_code' => null,
            'message' => null,
            'data' => is_array($decoded['data'] ?? null) ? $decoded['data'] : null,
        ];
    }

    /**
     * @return array{ok: bool, http_status: ?int, error_code: ?string, message: ?string, envelope: ?stdClass, raw_body: ?string}
     */
    private function sendAuthenticated(
        string $method,
        string $path,
        string $domain,
        string $activationCode,
        string $deviceId,
        mixed $body = null,
    ): array {
        $url = $this->baseUrl() . $path;
        $timeout = $this->timeoutSeconds();

        $headers = [
            'X-Domain' => trim($domain),
            'X-Activation-Code' => trim($activationCode),
            'X-Device-Id' => trim($deviceId),
            'Accept' => 'application/json',
        ];

        try {
            $request = Http::withHeaders($headers)
                ->connectTimeout(min(5, $timeout))
                ->timeout($timeout);

            if ($method === 'GET') {
                $response = $request->get($url);
            } else {
                $jsonBody = json_encode($body ?? new stdClass(), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR);
                $response = $request->withBody($jsonBody, 'application/json')->post($url);
            }
        } catch (ConnectionException $e) {
            Log::warning("CloudSubscriptionClient network error on {$method} {$path} [domain={$domain}]: {$e->getMessage()}");

            return [
                'ok' => false,
                'http_status' => null,
                'error_code' => 'NETWORK_UNAVAILABLE',
                'message' => 'تعذر الاتصال بخادم الاشتراكات السحابي.',
                'envelope' => null,
                'raw_body' => null,
            ];
        } catch (Throwable $e) {
            Log::warning("CloudSubscriptionClient error on {$method} {$path} [domain={$domain}]: {$e->getMessage()}");

            return [
                'ok' => false,
                'http_status' => null,
                'error_code' => 'NETWORK_ERROR',
                'message' => 'حدث خطأ أثناء الاتصال بخادم الاشتراكات.',
                'envelope' => null,
                'raw_body' => null,
            ];
        }

        $rawBody = $response->body();
        $decoded = null;
        try {
            $decoded = json_decode($rawBody, false, 512, JSON_THROW_ON_ERROR);
        } catch (Throwable) {
            $decoded = null;
        }

        if (!$response->successful()) {
            $errorCode = ($decoded instanceof stdClass && is_string($decoded->errorCode ?? null))
                ? $decoded->errorCode
                : "HTTP_{$response->status()}";
            $message = ($decoded instanceof stdClass && is_string($decoded->message ?? null))
                ? $decoded->message
                : "استجابة خطأ من خادم الاشتراكات ({$response->status()}).";

            return [
                'ok' => false,
                'http_status' => $response->status(),
                'error_code' => $errorCode,
                'message' => $message,
                'envelope' => null,
                'raw_body' => $rawBody,
            ];
        }

        if (!$decoded instanceof stdClass) {
            return [
                'ok' => false,
                'http_status' => $response->status(),
                'error_code' => 'INVALID_RESPONSE',
                'message' => 'صيغة استجابة JSON غير صالحة من خادم الاشتراكات.',
                'envelope' => null,
                'raw_body' => $rawBody,
            ];
        }

        return [
            'ok' => true,
            'http_status' => $response->status(),
            'error_code' => null,
            'message' => null,
            'envelope' => $decoded,
            'raw_body' => $rawBody,
        ];
    }
}
