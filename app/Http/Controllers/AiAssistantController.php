<?php

namespace App\Http\Controllers;

use App\Services\AiAssistant\SalesAssistantService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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

    public function __construct(private SalesAssistantService $assistant) {}

    public function index(): Response
    {
        return Inertia::render('AiAssistant/Index', [
            'assistantConfigured' => !empty(config('services.ai_assistant.url')),
        ]);
    }

    public function ask(Request $request): JsonResponse
    {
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
}
