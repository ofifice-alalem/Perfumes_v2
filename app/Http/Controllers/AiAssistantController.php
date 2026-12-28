<?php

namespace App\Http\Controllers;

use App\Services\AiAssistant\SalesAssistantService;
use App\Services\Subscription\SubscriptionStateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AiAssistantController extends Controller
{
    private const SESSION_PENDING_KEY = 'ai_assistant_pending_confirmation';

    private const ALLOWED_AUDIO = [
        'ack_general.mp3',
        'ack_seller.mp3',
        'ack_sellers.mp3',
        'ack_customer.mp3',
        'ack_product.mp3',
        'ack_stock.mp3',
        'ack_stock_details.mp3',
        'ack_debts.mp3',
        'ack_supplier.mp3',
        'ack_customer_debt.mp3',
        'ack_purchases.mp3',
        'ack_profit.mp3',
        'ack_payment.mp3',
        'ack_today.mp3',
        'ack_yesterday.mp3',
        'ack_month.mp3',
    ];

    public function __construct(
        private SalesAssistantService $assistant,
        private SubscriptionStateService $subscriptionState,
    ) {}

    public function index(): Response
    {
        return Inertia::render('AiAssistant/Index', [
            'assistantConfigured' => !empty(config('services.ai_assistant.url')),
            'aiAccess' => $this->subscriptionState->evaluateAiAssistantAccess(),
        ]);
    }

    public function ask(Request $request): JsonResponse
    {
        $access = $this->subscriptionState->evaluateAiAssistantAccess();
        if (!$access['allowed']) {
            return response()->json([
                'status' => 'error',
                'reason' => $access['reason'],
                'answer' => $access['message'],
                'message' => $access['message'],
                'ai_access' => $access,
            ], 403);
        }

        $validated = $request->validate([
            'message' => ['required', 'string', 'min:1', 'max:2000'],
        ]);

        $pending = $request->session()->get(self::SESSION_PENDING_KEY);
        $result = $this->assistant->handleMessage($validated['message'], is_array($pending) ? $pending : null);

        if (!empty($result['pending'])) {
            $request->session()->put(self::SESSION_PENDING_KEY, $result['pending']);
        } elseif (!empty($result['clear_pending'])) {
            $request->session()->forget(self::SESSION_PENDING_KEY);
        }

        $pendingEntity = null;
        if (!empty($result['pending']['tool'])) {
            $targetParam = $result['pending']['target_param'] ?? null;
            if ($targetParam === 'supplier_name') {
                $pendingEntity = 'supplier';
            } elseif ($targetParam === 'customer_name') {
                $pendingEntity = 'customer';
            } else {
                $pendingEntity = match ($result['pending']['tool']) {
                    'get_supplier_debts', 'get_purchases_report' => 'supplier',
                    'get_customer_debts' => 'customer',
                    'get_product_stock' => 'stock',
                    default => 'product',
                };
            }
        }

        return response()->json([
            'answer' => $result['answer'],
            'data' => $result['data'] ?? null,
            'needs_confirmation' => !empty($result['pending']),
            'confirmation_entity' => $pendingEntity,
            'suggestions' => $result['suggestions'] ?? [],
        ]);
    }

    public function audio(string $filename): BinaryFileResponse
    {
        abort_unless(in_array($filename, self::ALLOWED_AUDIO, true), 404);

        $path = public_path('audio/ai-assistant/' . $filename);
        abort_unless(is_file($path), 404);

        return response()->file($path, [
            'Content-Type' => 'audio/mpeg',
        ]);
    }

    public function transcribe(Request $request): JsonResponse
    {
        $access = $this->subscriptionState->evaluateAiAssistantAccess();
        if (!$access['allowed']) {
            return response()->json([
                'status' => 'error',
                'reason' => $access['reason'],
                'message' => $access['message'],
            ], 403);
        }

        $request->validate([
            'audio' => ['required', 'file', 'max:15360'],
        ]);

        $baseUrl = rtrim((string) config('services.ai_assistant.url', ''), '/');
        if ($baseUrl === '') {
            return response()->json([
                'message' => 'محرك المساعد الذكي غير مضبوط.',
            ], 503);
        }

        $file = $request->file('audio');
        try {
            $resp = Http::timeout(90)
                ->attach(
                    'audio',
                    file_get_contents($file->getRealPath()),
                    $file->getClientOriginalName() ?: 'recording.webm'
                )
                ->post("{$baseUrl}/transcribe");

            if (!$resp->successful()) {
                return response()->json([
                    'message' => 'تعذّر تحويل الصوت إلى نص حالياً.',
                ], 502);
            }

            return response()->json([
                'text' => (string) ($resp->json('text') ?? ''),
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'تعذّر الاتصال بمحرك الصوت المحلي.',
            ], 503);
        }
    }
}
