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
     * - LAN: fail-closed offline enforcement using local lan_devices + lan_device_role tables.
     * - WAN: fail-closed cloud-authorized enforcement using signed wan-check + cached valid_until.
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Allow rate-limited wake-up ping to reach CloudSubscriptionController::wake
        // even while WAN is suspended (e.g. to immediately pull a reactivation sync_package).
        if ($request->isMethod('POST') && $request->is('cloud/wake')) {
            return $next($request);
        }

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
        $clientIp = $this->classifier->resolveLanClientIp($request);

        if ($clientIp === '') {
            return $this->denyLan(
                $request,
                'غير معروف',
                'تعذر التحقق من عنوان IP الحقيقي لجهاز الشبكة المحلية.',
                403,
                'LAN_CLIENT_IP_UNRESOLVED'
            );
        }

        // Fail-closed: if lan_devices table is missing or DB is unreachable, deny LAN (localhost remains unaffected).
        try {
            if (!Schema::hasTable('lan_devices')) {
                Log::error('LAN access blocked (fail-closed): lan_devices table does not exist.');

                return $this->denyLan(
                    $request,
                    $clientIp,
                    'تعذر التحقق من صلاحية جهاز الشبكة المحلية حالياً (جدول الأجهزة غير مهيأ). يستمر العمل على الجهاز الرئيسي localhost.',
                    503,
                    'LAN_POLICY_UNAVAILABLE'
                );
            }

            $subscription = Schema::hasTable('remote_subscriptions')
                ? RemoteSubscription::current()
                : null;

            if ($subscription && (!$subscription->lan_enabled || $subscription->lan_max_devices <= 0)) {
                return $this->denyLan(
                    $request,
                    $clientIp,
                    'خدمة أجهزة الشبكة المحلية (LAN) غير مفعّلة في باقتك الحالية.'
                );
            }

            $device = LanDevice::with('roles')
                ->where('ip_address', $clientIp)
                ->where('is_active', true)
                ->first();

            $allowedIds = ($device && $subscription)
                ? LanDevice::allowedActiveIds($subscription->lan_max_devices)
                : null;
        } catch (Throwable $e) {
            Log::error("LAN access blocked (fail-closed) due to database error: {$e->getMessage()}");

            return $this->denyLan(
                $request,
                $clientIp,
                'تعذر التحقق من صلاحية جهاز الشبكة المحلية حالياً بسبب خطأ في قاعدة البيانات. يستمر العمل على الجهاز الرئيسي localhost.',
                503,
                'LAN_POLICY_UNAVAILABLE'
            );
        }

        if (!$device) {
            return $this->denyLan(
                $request,
                $clientIp,
                'هذا الجهاز غير مسجّل أو غير مفعّل ضمن أجهزة الشبكة المحلية المصرح بها.'
            );
        }

        if ($allowedIds !== null && !in_array((int) $device->id, $allowedIds, true)) {
            return $this->denyLan(
                $request,
                $clientIp,
                "تم تجاوز الحد الأقصى لأجهزة الشبكة المحلية المسموح بها في باقتك الحالية ({$subscription->lan_max_devices} جهاز/أجهزة)."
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
        $host = $this->classifier->resolveHost($request);

        try {
            $decision = $this->subscriptionState->evaluateWanAccess($host);
        } catch (Throwable $e) {
            Log::error("WAN access blocked (fail-closed) due to error: {$e->getMessage()}");

            return $this->denyWan(
                $request,
                $host,
                'WAN_POLICY_UNAVAILABLE',
                'تعذر التحقق من حالة الاشتراك الخارجي حالياً. يستمر العمل محلياً داخل المحل بشكل طبيعي.',
                503
            );
        }

        if (($decision['pending_commands_count'] ?? 0) > 0) {
            try {
                $this->commandProcessor->recoverAndPoll();
                $fresh = $this->subscriptionState->current();
                if ($decision['allowed'] && $fresh && ($fresh->status !== 'active' || !$fresh->wan_enabled || $fresh->valid_until === null)) {
                    $reason = $fresh->last_wan_denial_reason ?: 'SUBSCRIPTION_SUSPENDED';

                    return $this->denyWan(
                        $request,
                        $host,
                        $reason,
                        $this->subscriptionState->translateWanReason($reason)
                    );
                }
            } catch (Throwable $e) {
                Log::warning("Failed to poll pending commands during WAN check: {$e->getMessage()}");
            }
        }

        if (!$decision['allowed']) {
            return $this->denyWan($request, $host, $decision['reason'], $decision['message']);
        }

        // Block creating and editing invoices over external WAN links.
        if (
            $request->is('invoices/create')
            || $request->is('invoices/*/edit')
            || ($request->isMethod('POST') && $request->is('invoices'))
            || ($request->isMethod('PUT', 'PATCH') && $request->is('invoices/*'))
        ) {
            return $this->denyWan(
                $request,
                $host,
                'WAN_INVOICE_MUTATION_DISABLED',
                'إنشاء وتعديل الفواتير غير متاح عبر الرابط الخارجي (WAN). يرجى استخدام النظام من داخل المحل.',
                403
            );
        }

        return $next($request);
    }

    private function denyWan(
        Request $request,
        string $host,
        string $reason,
        string $message,
        ?int $statusCode = null,
    ): Response {
        $httpStatus = $statusCode ?? ($reason === 'CLOUD_UNAVAILABLE' ? 503 : 403);

        if ($request->expectsJson()) {
            return response()->json([
                'status' => 'error',
                'reason' => $reason,
                'message' => $message,
            ], $httpStatus);
        }

        return response()->view('wan-blocked', [
            'host' => $host,
            'reason' => $reason,
            'message' => $message,
        ], $httpStatus);
    }

    private function denyLan(
        Request $request,
        string $clientIp,
        string $message,
        int $statusCode = 403,
        string $reason = 'LAN_ACCESS_DENIED',
    ): Response {
        if ($request->expectsJson()) {
            return response()->json([
                'status' => 'error',
                'reason' => $reason,
                'ip' => $clientIp,
                'message' => $message,
            ], $statusCode);
        }

        return response()->view('lan-blocked', [
            'clientIp' => $clientIp,
            'message' => $message,
        ], $statusCode);
    }
}
