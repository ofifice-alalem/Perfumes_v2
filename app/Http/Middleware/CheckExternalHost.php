<?php

namespace App\Http\Middleware;

use App\Models\LanDevice;
use App\Models\RemoteSubscription;
use App\Services\Subscription\NetworkAccessClassifier;
use App\Services\Subscription\RemoteCommandProcessor;
use App\Services\Subscription\SubscriptionStateService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class CheckExternalHost
{
    public function __construct(
        private NetworkAccessClassifier $classifier,
        private SubscriptionStateService $subscriptionState,
        private RemoteCommandProcessor $commandProcessor,
    ) {}

    /**
     * Enforces network access policies across three channels:
     * - localhost: always allowed (offline-first POS core).
     * - LAN: offline enforcement using local lan_devices + lan_device_role tables.
     * - WAN: cloud-authorized enforcement using signed wan-check + cached valid_until.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $channel = $this->classifier->classify($request);

        if ($channel === NetworkAccessClassifier::CHANNEL_LOCALHOST) {
            return $next($request);
        }

        if ($channel === NetworkAccessClassifier::CHANNEL_LAN) {
            return $this->handleLanRequest($request, $next);
        }

        return $this->handleWanRequest($request, $next);
    }

    private function handleLanRequest(Request $request, Closure $next): Response
    {
        try {
            if (!Schema::hasTable('lan_devices')) {
                return $next($request);
            }
        } catch (Throwable) {
            return $next($request);
        }

        $subscription = RemoteSubscription::current();
        if ($subscription && !$subscription->lan_enabled) {
            return $this->denyLan(
                $request,
                $this->classifier->resolveLanClientIp($request),
                'خدمة الشبكة المحلية (LAN) غير مفعّلة في باقتك الحالية.'
            );
        }

        $clientIp = $this->classifier->resolveLanClientIp($request);
        $device = LanDevice::with('roles')
            ->where('ip_address', $clientIp)
            ->where('is_active', true)
            ->first();

        if (!$device) {
            return $this->denyLan(
                $request,
                $clientIp,
                'هذا الجهاز غير مسجّل أو غير مفعّل ضمن أجهزة الشبكة المحلية المصرح بها.'
            );
        }

        // Enforce role restrictions for authenticated users on this LAN device
        $user = $request->user();
        if ($user && $device->roles->isNotEmpty() && !$request->is('logout')) {
            $allowedRoleNames = $device->roles->pluck('name')->all();
            if (!$user->hasAnyRole($allowedRoleNames)) {
                return $this->denyLan(
                    $request,
                    $clientIp,
                    'دور حسابك غير مصرح له بالعمل على هذا الجهاز (' . $device->device_name . ').'
                );
            }
        }

        return $next($request);
    }

    private function handleWanRequest(Request $request, Closure $next): Response
    {
        $decision = $this->subscriptionState->evaluateWanAccess($request->getHost());

        if ($decision['allowed'] && ($decision['pending_commands_count'] ?? 0) > 0) {
            try {
                $this->commandProcessor->recoverAndPoll();
                $fresh = $this->subscriptionState->current();
                if ($fresh && ($fresh->status !== 'active' || !$fresh->wan_enabled || $fresh->valid_until === null)) {
                    $reason = $fresh->last_wan_denial_reason ?: 'SUBSCRIPTION_SUSPENDED';

                    return $this->denyWan(
                        $request,
                        $reason,
                        $this->subscriptionState->translateWanReason($reason)
                    );
                }
            } catch (Throwable $e) {
                Log::warning("Failed to poll pending commands during WAN check: {$e->getMessage()}");
            }
        }

        if (!$decision['allowed']) {
            return $this->denyWan($request, $decision['reason'], $decision['message']);
        }

        return $next($request);
    }

    private function denyWan(Request $request, string $reason, string $message): Response
    {
        $statusCode = $reason === 'CLOUD_UNAVAILABLE' ? 503 : 403;

        if ($request->expectsJson()) {
            return response()->json([
                'status' => 'error',
                'reason' => $reason,
                'message' => $message,
            ], $statusCode);
        }

        return response()->view('wan-blocked', [
            'host' => $request->getHost(),
            'reason' => $reason,
            'message' => $message,
        ], $statusCode);
    }

    private function denyLan(Request $request, string $clientIp, string $message): Response
    {
        if ($request->expectsJson()) {
            return response()->json([
                'status' => 'error',
                'reason' => 'LAN_ACCESS_DENIED',
                'ip' => $clientIp,
                'message' => $message,
            ], 403);
        }

        return response()->view('lan-blocked', [
            'clientIp' => $clientIp,
            'message' => $message,
        ], 403);
    }
}
