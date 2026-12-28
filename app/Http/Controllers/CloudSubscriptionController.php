<?php

namespace App\Http\Controllers;

use App\Models\ExecutedCommand;
use App\Models\LanDevice;
use App\Services\Subscription\CloudSubscriptionClient;
use App\Services\Subscription\RemoteCommandProcessor;
use App\Services\Subscription\SubscriptionSignatureVerifier;
use App\Services\Subscription\SubscriptionStateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class CloudSubscriptionController extends Controller
{
    public function __construct(
        private SubscriptionStateService $stateService,
        private RemoteCommandProcessor $commandProcessor,
        private CloudSubscriptionClient $client,
        private SubscriptionSignatureVerifier $verifier,
    ) {}

    public function index(): Response
    {
        $sub = $this->stateService->current();
        $deviceId = $this->stateService->getDeviceId();

        $recentCommands = ExecutedCommand::query()
            ->orderByDesc('command_id')
            ->limit(15)
            ->get()
            ->map(fn (ExecutedCommand $cmd) => [
                'command_id' => $cmd->command_id,
                'type' => $cmd->type,
                'local_status' => $cmd->local_status,
                'delivered_ack_sent' => $cmd->delivered_ack_sent,
                'synced_to_cloud' => $cmd->synced_to_cloud,
                'result' => $cmd->result,
                'received_at' => $cmd->received_at?->toIso8601String(),
                'executed_at' => $cmd->executed_at?->toIso8601String(),
            ])
            ->values();

        $envelopeData = is_array($sub?->signed_envelope_json) ? ($sub->signed_envelope_json['data'] ?? []) : [];
        $envelopeClient = is_array($envelopeData['client'] ?? null) ? $envelopeData['client'] : [];
        $envelopeSub = is_array($envelopeData['subscription'] ?? null) ? $envelopeData['subscription'] : [];

        $clientProfile = [
            'id' => $envelopeClient['id'] ?? $sub?->cloud_client_id,
            'name' => $envelopeClient['name'] ?? $sub?->pending_activation_client_name,
            'phone' => $envelopeClient['phone'] ?? $sub?->pending_activation_phone,
            'email' => $envelopeClient['email'] ?? null,
            'status' => $envelopeClient['status'] ?? null,
        ];

        $activeLanDevicesCount = LanDevice::where('is_active', true)->count();
        $totalLanDevicesCount = LanDevice::count();

        return Inertia::render('Settings/Subscription', [
            'deviceId' => $deviceId,
            'deviceLast4' => substr($deviceId, -4),
            'hasPublicKey' => count($this->verifier->getConfiguredPublicKeys()) > 0,
            'justActivated' => (bool) session('subscription_just_activated', false),
            'clientProfile' => $clientProfile,
            'lanStats' => [
                'active' => $activeLanDevicesCount,
                'total' => $totalLanDevicesCount,
            ],
            'subscription' => $sub ? [
                'id' => $sub->id,
                'cloud_subscription_id' => $sub->cloud_subscription_id,
                'package_name' => is_string($envelopeSub['packageName'] ?? null) ? $envelopeSub['packageName'] : null,
                'domain' => $sub->domain,
                'masked_activation_code' => $sub->maskedActivationCode(),
                'activation_code' => $sub->activation_code ?: null,
                'has_credentials' => $sub->hasCredentials(),
                'binding_status' => $sub->binding_status,
                'status' => $sub->status,
                'lan_enabled' => $sub->lan_enabled,
                'lan_max_devices' => $sub->lan_max_devices,
                'wan_enabled' => $sub->wan_enabled,
                'check_interval_minutes' => $sub->check_interval_minutes,
                'ai_assistant_enabled' => (bool) $sub->ai_assistant_enabled,
                'ai_assistant_expires_at' => $sub->ai_assistant_expires_at?->toIso8601String(),
                'starts_at' => $sub->starts_at?->toIso8601String(),
                'expires_at' => $sub->expires_at?->toIso8601String(),
                'valid_until' => $sub->valid_until?->toIso8601String(),
                'next_check_at' => $sub->next_check_at?->toIso8601String(),
                'last_checked_at' => $sub->last_checked_at?->toIso8601String(),
                'last_wan_denial_reason' => $sub->last_wan_denial_reason,
                'last_kill_switch_reason' => $sub->last_kill_switch_reason,
                'pending_activation_request_id' => $sub->pending_activation_request_id,
                'pending_activation_phone' => $sub->pending_activation_phone,
                'pending_activation_client_name' => $sub->pending_activation_client_name,
            ] : null,
            'recentCommands' => $recentCommands,
        ]);
    }

    public function submitOnboarding(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'phone' => ['required', 'string', 'max:50'],
            'client_name' => ['nullable', 'string', 'max:191'],
        ]);

        $res = $this->stateService->submitOnboardingRequest(
            $validated['phone'],
            $validated['client_name'] ?? null
        );

        return back()->with($res['ok'] ? 'success' : 'error', $res['message']);
    }

    public function checkOnboardingStatus(): JsonResponse
    {
        $res = $this->stateService->checkOnboardingStatus();

        return response()->json($res, $res['ok'] ? 200 : 422);
    }

    public function confirmOnboarding(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'pairing_code' => ['required', 'string', 'max:64'],
        ]);

        $res = $this->stateService->confirmOnboarding($validated['pairing_code']);

        if ($res['ok'] && ($res['pending_commands_count'] ?? 0) > 0) {
            $this->commandProcessor->recoverAndPoll();
        }

        if ($res['ok']) {
            return back()
                ->with('success', $res['message'])
                ->with('subscription_just_activated', true);
        }

        return back()->with('error', $res['message']);
    }

    public function resetOnboarding(): RedirectResponse
    {
        $res = $this->stateService->resetPendingOnboarding();

        return back()->with('success', $res['message']);
    }

    public function saveCredentials(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'domain' => ['required', 'string', 'max:255'],
            'activation_code' => ['required', 'string', 'max:128'],
        ]);

        $res = $this->stateService->saveCredentialsAndSync(
            $validated['domain'],
            $validated['activation_code']
        );

        if ($res['ok'] && ($res['pending_commands_count'] ?? 0) > 0) {
            $this->commandProcessor->recoverAndPoll();
        }

        return back()->with($res['ok'] ? 'success' : 'error', $res['message']);
    }

    public function sync(): RedirectResponse
    {
        $res = $this->stateService->syncSubscription();

        if ($res['ok'] && ($res['pending_commands_count'] ?? 0) > 0) {
            $this->commandProcessor->recoverAndPoll();
        }

        return back()->with($res['ok'] ? 'success' : 'error', $res['message']);
    }

    public function wanCheck(): RedirectResponse
    {
        $res = $this->stateService->performRemoteWanCheck();

        if (($res['pending_commands_count'] ?? 0) > 0) {
            $this->commandProcessor->recoverAndPoll();
        }

        return back()->with($res['allowed'] ? 'success' : 'error', $res['message']);
    }

    public function pollCommands(): RedirectResponse
    {
        $res = $this->commandProcessor->recoverAndPoll();

        if ($res['ok']) {
            $summary = sprintf(
                'تم فحص الأوامر بنجاح (مُنفّذة: %d، تأكيدات متزامنة: %d، مرفوضة التوقيع: %d).',
                $res['processed'],
                $res['synced_acks'],
                $res['rejected_signatures']
            );

            return back()->with('success', $summary);
        }

        return back()->with('error', $res['message']);
    }

    /**
     * Lightweight, untrusted wake-up endpoint called by Cloud-Subscription when a new remote command
     * is enqueued. Never trusts the request payload — only triggers an immediate Ed25519-verified
     * pull of pending commands from the configured SUBSCRIPTION_API_URL.
     */
    public function wake(Request $request): JsonResponse
    {
        $sub = $this->stateService->current();
        if (!$sub || !$sub->hasCredentials()) {
            return response()->json(['status' => 'ignored'], 202);
        }

        $requestHost = strtolower(trim($request->getHost()));
        $boundDomain = strtolower(trim((string) $sub->domain));
        if ($boundDomain === '' || $requestHost !== $boundDomain) {
            return response()->json(['status' => 'ignored'], 202);
        }

        $lock = Cache::lock('cloud_subscription_wake_lock', 5);
        if (!$lock->get()) {
            return response()->json(['status' => 'busy'], 202);
        }

        try {
            $res = $this->commandProcessor->recoverAndPoll();

            return response()->json([
                'status' => $res['ok'] ? 'ok' : 'deferred',
                'processed' => $res['processed'],
                'synced_acks' => $res['synced_acks'],
            ], 200);
        } finally {
            $lock->release();
        }
    }
}
