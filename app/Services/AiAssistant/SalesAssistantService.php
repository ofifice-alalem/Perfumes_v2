<?php

namespace App\Services\AiAssistant;

use App\Repositories\AiReportRepository;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SalesAssistantService
{
    private const GREETING_WORDS = [
        'مرحبا',
        'اهلا',
        'هلا',
        'السلام عليكم',
        'سلام',
        'صباح الخير',
        'مساء الخير',
        'هاي',
        'hello',
        'hi',
        'hey',
    ];

    private const GREETING_REPLY = "أهلاً بك! أنا مساعد المبيعات لمنظومة Perfumes_v2.\n"
        . "يمكنك سؤالي عن:\n"
        . "- إجمالي المبيعات (مثلاً: كم إجمالي المبيعات في شهر 2 سنة 2025؟)\n"
        . "- تفصيل المبيعات حسب وسيلة الدفع أو الديون\n"
        . "- مبيعات منتج محدد (مثلاً: مبيعات المنتج عود ملكي لشهر 5)\n"
        . "- تفصيل مبيعات البائعين حسب وسائل الدفع";

    private const YES_WORDS = ['نعم', 'اي', 'ايوة', 'ايوه', 'ايه', 'صح', 'تمام', 'موافق', 'yes', 'ok'];
    private const NO_WORDS = ['لا', 'غلط', 'الغاء', 'إلغاء', 'no', 'cancel'];

    public function __construct(
        private AiReportRepository $reports,
        private EntityMatcherService $matcher,
        private SalesReportFormatter $formatter,
    ) {}

    public function handleMessage(string $message, ?array $pendingConfirmation = null): array
    {
        $trimmed = trim($message);

        if ($pendingConfirmation !== null) {
            if ($this->isAffirmative($trimmed)) {
                $tool = $pendingConfirmation['tool'];
                $args = $pendingConfirmation['args'] ?? [];
                $suggested = $pendingConfirmation['suggested_name'];
                $targetParam = $pendingConfirmation['target_param'] ?? null;
                if ($targetParam) {
                    $args[$targetParam] = $suggested;
                } elseif ($tool === 'get_product_sales_report' || $tool === 'get_product_stock') {
                    $args['product_name'] = $suggested;
                } elseif ($tool === 'get_customer_debts') {
                    $args['customer_name'] = $suggested;
                } elseif ($tool === 'get_supplier_debts') {
                    $args['supplier_name'] = $suggested;
                } else {
                    $args['product_names'] = $suggested;
                }

                $response = $this->executeTool($tool, $args);
                $response['clear_pending'] = true;

                return $response;
            }

            if ($this->isNegative($trimmed)) {
                return [
                    'answer' => 'تم الإلغاء. يرجى كتابة الاسم الصحيح.',
                    'data' => null,
                    'clear_pending' => true,
                ];
            }
        }

        if ($this->isGreeting($trimmed)) {
            return [
                'answer' => self::GREETING_REPLY,
                'data' => null,
                'clear_pending' => true,
            ];
        }

        $extractorUrl = rtrim((string) config('services.ai_assistant.url', 'http://127.0.0.1:8000'), '/') . '/extract';
        $timeout = (int) config('services.ai_assistant.timeout', 120);

        try {
            $httpResponse = Http::timeout($timeout)->post($extractorUrl, [
                'message' => $trimmed,
            ]);
        } catch (\Throwable $e) {
            Log::warning('AI assistant /extract connection failed', ['error' => $e->getMessage()]);

            return [
                'answer' => 'تعذّر الاتصال بمحرك الذكاء الاصطناعي المحلي (FastAPI / Ollama). يرجى تشغيل خدمة المساعد (ai-assistant/scripts/start-all.sh) ثم المحاولة مجدداً.',
                'data' => null,
                'clear_pending' => true,
            ];
        }

        if (!$httpResponse->successful()) {
            Log::warning('AI assistant /extract returned error', [
                'status' => $httpResponse->status(),
                'body' => $httpResponse->body(),
            ]);

            return [
                'answer' => 'حدث خطأ أثناء تحليل السؤال من محرك الذكاء الاصطناعي.',
                'data' => null,
                'clear_pending' => true,
            ];
        }

        $payload = $httpResponse->json() ?? [];

        if (!empty($payload['direct_reply'])) {
            return [
                'answer' => (string) $payload['direct_reply'],
                'data' => null,
                'clear_pending' => true,
            ];
        }

        $tool = (string) ($payload['tool'] ?? '');
        $args = is_array($payload['args'] ?? null) ? $payload['args'] : [];

        if ($tool === '') {
            return [
                'answer' => 'لم أفهم طلب التقرير المطلوب. يمكنك السؤال عن إجمالي المبيعات، تفصيل وسائل الدفع، أو مبيعات منتج محدد.',
                'data' => null,
                'clear_pending' => true,
            ];
        }

        $response = $this->executeTool($tool, $args);
        if (!isset($response['pending'])) {
            $response['clear_pending'] = true;
        }

        return $response;
    }

    public function executeTool(string $tool, array $rawArgs): array
    {
        $filters = $this->normalizeDateYear($rawArgs);

        return match ($tool) {
            'get_sales_report' => $this->runSalesSummary($filters),
            'get_sales_by_payment_method' => $this->runSalesByPayment($filters),
            'get_product_sales_report' => $this->runProductSales($filters),
            'get_sellers_payment_breakdown' => $this->runSellersPaymentBreakdown($filters),
            'get_customers_sales_breakdown' => $this->runCustomersSalesBreakdown($filters),
            'get_sold_products_report' => $this->runSoldProducts($filters),
            'get_product_stock' => $this->runProductStock($filters),
            'get_low_stock_products' => $this->runLowStock($filters),
            'get_customer_debts' => $this->runCustomerDebts($filters),
            'get_supplier_debts' => $this->runSupplierDebts($filters),
            'get_purchases_report' => $this->runPurchasesSummary($filters),
            'get_suppliers_purchases_breakdown' => $this->runSuppliersPurchasesBreakdown($filters),
            'get_product_purchases_report' => $this->runProductPurchases($filters),
            'get_profit_summary' => $this->runProfitSummary($filters),
            default => [
                'answer' => "الأداة المطلوبة غير مدعومة: {$tool}",
                'data' => null,
            ],
        };
    }

    private function normalizeDateYear(array $args): array
    {
        $filters = $args;

        // If month range (m1/m2) was sent without resolved dates, expand using latest DB year.
        $m1 = $args['m1'] ?? null;
        $m2 = $args['m2'] ?? null;
        $y = $args['y'] ?? null;

        if (($m1 !== null || $m2 !== null) && empty($filters['date_from']) && empty($filters['date_to'])) {
            $startM = (int) ($m1 ?? $m2);
            $endM = (int) ($m2 ?? $startM);
            if ($startM >= 1 && $startM <= 12 && $endM >= 1 && $endM <= 12 && $startM <= $endM) {
                $year = ($y !== null && (int) $y >= 2000 && (int) $y <= 2100)
                    ? (int) $y
                    : $this->reports->latestSalesYear();
                if ($year !== null) {
                    $lastDay = cal_days_in_month(CAL_GREGORIAN, $endM, $year);
                    $filters['date_from'] = sprintf('%04d-%02d-01', $year, $startM);
                    $filters['date_to'] = sprintf('%04d-%02d-%02d', $year, $endM, $lastDay);
                }
            }
        }

        // If explicit year missing and dates came with placeholder year 0000 or empty y, align to latest year.
        if (!empty($args['needs_latest_year'])) {
            $latestYear = $this->reports->latestSalesYear();
            if ($latestYear !== null) {
                foreach (['date_from', 'date_to'] as $k) {
                    if (!empty($filters[$k]) && preg_match('/^\d{4}-(\d{2}-\d{2})$/', $filters[$k], $m)) {
                        $filters[$k] = sprintf('%04d-%s', $latestYear, $m[1]);
                    }
                }
            }
        }

        unset($filters['m1'], $filters['m2'], $filters['y'], $filters['needs_latest_year']);

        return $filters;
    }

    private function runSalesSummary(array $filters): array
    {
        if (!empty($filters['salesperson_name'])) {
            $filters['salesperson_name'] = $this->matcher->resolveSalesperson($filters['salesperson_name']);
        }
        if (!empty($filters['customer_name'])) {
            $filters['customer_name'] = $this->matcher->resolveCustomer($filters['customer_name']);
        }
        if (!empty($filters['payment_method_name'])) {
            $filters['payment_method_name'] = $this->matcher->resolvePaymentMethod($filters['payment_method_name']);
        }
        if (!empty($filters['category_name'])) {
            $filters['category_name'] = $this->matcher->resolveCategory($filters['category_name']);
        }
        if (!empty($filters['product_names'])) {
            $match = $this->matcher->matchProduct($filters['product_names']);
            if ($match['status'] !== 'matched') {
                return $this->clarificationResponse('get_sales_report', $filters, $filters['product_names'], $match);
            }
            $filters['product_names'] = $match['name'];
        }

        $result = $this->reports->salesSummary($filters);

        return [
            'answer' => $this->formatter->formatSalesSummary($result, $filters),
            'data' => [
                'tool' => 'get_sales_report',
                'domain' => 'sales',
                'filters' => $filters,
                'result' => $result,
            ],
        ];
    }

    private function runSalesByPayment(array $filters): array
    {
        if (!empty($filters['salesperson_name'])) {
            $filters['salesperson_name'] = $this->matcher->resolveSalesperson($filters['salesperson_name']);
        }

        $rows = $this->reports->salesByPaymentMethod($filters);

        return [
            'answer' => $this->formatter->formatSalesByPayment($rows, $filters),
            'data' => [
                'tool' => 'get_sales_by_payment_method',
                'domain' => 'sales',
                'filters' => $filters,
                'result' => $rows,
            ],
        ];
    }

    private function runProductSales(array $filters): array
    {
        $rawProduct = $filters['product_name'] ?? '';
        if ($rawProduct === '') {
            return [
                'answer' => 'يرجى تحديد اسم المنتج.',
                'data' => null,
            ];
        }

        $match = $this->matcher->matchProduct($rawProduct);
        if ($match['status'] !== 'matched') {
            return $this->clarificationResponse('get_product_sales_report', $filters, $rawProduct, $match);
        }

        $filters['product_name'] = $match['name'];
        $result = $this->reports->productSales(
            (int) $match['id'],
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
        );

        return [
            'answer' => $this->formatter->formatProductSales($result['summary'], $filters),
            'data' => [
                'tool' => 'get_product_sales_report',
                'domain' => 'sales',
                'filters' => $filters,
                'result' => $result['summary'],
                'payments' => $result['payments'],
            ],
        ];
    }

    private function runSellersPaymentBreakdown(array $filters): array
    {
        $sellers = $this->reports->sellersPaymentBreakdown(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
        );

        return [
            'answer' => $this->formatter->formatSellersPaymentBreakdown($sellers, $filters),
            'data' => [
                'tool' => 'get_sellers_payment_breakdown',
                'domain' => 'sales',
                'filters' => $filters,
                'result' => $sellers,
            ],
        ];
    }

    private function runProductStock(array $filters): array
    {
        $rawProduct = $filters['product_name'] ?? '';
        if ($rawProduct === '') {
            return [
                'answer' => 'يرجى تحديد اسم المنتج لمعرفة مخزونه.',
                'data' => null,
            ];
        }

        $match = $this->matcher->matchProduct($rawProduct);
        if ($match['status'] !== 'matched') {
            return $this->clarificationResponse('get_product_stock', $filters, $rawProduct, $match);
        }

        $detailed = !empty($filters['detailed']);
        $filters['product_name'] = $match['name'];
        $filters['detailed'] = $detailed;

        $stock = $detailed
            ? $this->reports->productStockDetailed((int) $match['id'])
            : $this->reports->productStockCompact((int) $match['id']);

        if (!$stock) {
            return [
                'answer' => "لم يتم العثور على بيانات المخزون للمنتج «{$match['name']}».",
                'data' => null,
            ];
        }

        return [
            'answer' => $this->formatter->formatProductStock($stock),
            'data' => [
                'tool' => 'get_product_stock',
                'domain' => 'inventory',
                'filters' => $filters,
                'result' => $stock,
            ],
        ];
    }

    private function runLowStock(array $filters): array
    {
        if (!empty($filters['category_name'])) {
            $filters['category_name'] = $this->matcher->resolveCategory($filters['category_name']);
        }

        $report = $this->reports->lowStockProducts($filters['category_name'] ?? null);

        return [
            'answer' => $this->formatter->formatLowStock($report, $filters),
            'data' => [
                'tool' => 'get_low_stock_products',
                'domain' => 'inventory',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function runCustomerDebts(array $filters): array
    {
        $rawName = $filters['customer_name'] ?? null;
        if ($rawName) {
            $match = $this->matcher->matchCustomer($rawName);
            if ($match['status'] !== 'matched') {
                return $this->clarificationResponse(
                    'get_customer_debts',
                    $filters,
                    $rawName,
                    $match,
                    'العميل',
                    'العملاء',
                    'customer_name'
                );
            }
            $filters['customer_name'] = $match['name'];
        }

        $report = $this->reports->customerDebts(
            $filters['customer_name'] ?? null,
            20,
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null
        );

        return [
            'answer' => $this->formatter->formatCustomerDebts($report),
            'data' => [
                'tool' => 'get_customer_debts',
                'domain' => 'debts',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function runSupplierDebts(array $filters): array
    {
        $rawName = $filters['supplier_name'] ?? null;
        if ($rawName) {
            $match = $this->matcher->matchSupplier($rawName);
            if ($match['status'] !== 'matched') {
                return $this->clarificationResponse(
                    'get_supplier_debts',
                    $filters,
                    $rawName,
                    $match,
                    'المورد',
                    'الموردين',
                    'supplier_name'
                );
            }
            $filters['supplier_name'] = $match['name'];
        }

        $report = $this->reports->supplierDebts(
            $filters['supplier_name'] ?? null,
            20,
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null
        );

        return [
            'answer' => $this->formatter->formatSupplierDebts($report),
            'data' => [
                'tool' => 'get_supplier_debts',
                'domain' => 'debts',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function runPurchasesSummary(array $filters): array
    {
        if (!empty($filters['supplier_name'])) {
            $match = $this->matcher->matchSupplier($filters['supplier_name']);
            if ($match['status'] !== 'matched') {
                return $this->clarificationResponse(
                    'get_purchases_report',
                    $filters,
                    $filters['supplier_name'],
                    $match,
                    'المورد',
                    'الموردين',
                    'supplier_name'
                );
            }
            $filters['supplier_name'] = $match['name'];
        }

        $report = $this->reports->purchasesSummary($filters);

        return [
            'answer' => $this->formatter->formatPurchasesSummary($report, $filters),
            'data' => [
                'tool' => 'get_purchases_report',
                'domain' => 'purchases',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function runProductPurchases(array $filters): array
    {
        $rawProduct = $filters['product_name'] ?? '';
        if ($rawProduct === '') {
            return [
                'answer' => 'يرجى تحديد اسم المنتج لمعرفة مشترياته.',
                'data' => null,
            ];
        }

        $prodMatch = $this->matcher->matchProduct($rawProduct);
        if ($prodMatch['status'] !== 'matched') {
            return $this->clarificationResponse(
                'get_product_purchases_report',
                $filters,
                $rawProduct,
                $prodMatch,
                'المنتج',
                'المنتجات',
                'product_name'
            );
        }
        $filters['product_name'] = $prodMatch['name'];

        if (!empty($filters['supplier_name'])) {
            $supMatch = $this->matcher->matchSupplier($filters['supplier_name']);
            if ($supMatch['status'] !== 'matched') {
                return $this->clarificationResponse(
                    'get_product_purchases_report',
                    $filters,
                    $filters['supplier_name'],
                    $supMatch,
                    'المورد',
                    'الموردين',
                    'supplier_name'
                );
            }
            $filters['supplier_name'] = $supMatch['name'];
        }

        $report = $this->reports->productPurchases(
            (int) $prodMatch['id'],
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
            $filters['supplier_name'] ?? null
        );

        return [
            'answer' => $this->formatter->formatProductPurchases($report, $filters),
            'data' => [
                'tool' => 'get_product_purchases_report',
                'domain' => 'purchases',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function runProfitSummary(array $filters): array
    {
        $productId = null;
        if (!empty($filters['product_name'])) {
            $prodMatch = $this->matcher->matchProduct($filters['product_name']);
            if ($prodMatch['status'] !== 'matched') {
                return $this->clarificationResponse(
                    'get_profit_summary',
                    $filters,
                    $filters['product_name'],
                    $prodMatch,
                    'المنتج',
                    'المنتجات',
                    'product_name'
                );
            }
            $filters['product_name'] = $prodMatch['name'];
            $productId = (int) $prodMatch['id'];
        }

        $report = $this->reports->profitSummary(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
            $productId
        );

        $filters['date_from'] = $report['date_from'];
        $filters['date_to'] = $report['date_to'];

        return [
            'answer' => $this->formatter->formatProfitSummary($report, $filters),
            'data' => [
                'tool' => 'get_profit_summary',
                'domain' => 'purchases',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function runSuppliersPurchasesBreakdown(array $filters): array
    {
        $report = $this->reports->suppliersPurchasesBreakdown(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null
        );

        return [
            'answer' => $this->formatter->formatSuppliersPurchasesBreakdown($report, $filters),
            'data' => [
                'tool' => 'get_suppliers_purchases_breakdown',
                'domain' => 'purchases',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function runCustomersSalesBreakdown(array $filters): array
    {
        $report = $this->reports->customersSalesBreakdown(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null
        );

        return [
            'answer' => $this->formatter->formatCustomersSalesBreakdown($report, $filters),
            'data' => [
                'tool' => 'get_customers_sales_breakdown',
                'domain' => 'sales',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function runSoldProducts(array $filters): array
    {
        if (!empty($filters['salesperson_name'])) {
            $filters['salesperson_name'] = $this->matcher->resolveSalesperson($filters['salesperson_name']);
        }
        if (!empty($filters['category_name'])) {
            $filters['category_name'] = $this->matcher->resolveCategory($filters['category_name']);
        }

        $report = $this->reports->soldProductsReport($filters);

        return [
            'answer' => $this->formatter->formatSoldProducts($report, $filters),
            'data' => [
                'tool' => 'get_sold_products_report',
                'domain' => 'sales',
                'filters' => $filters,
                'result' => $report,
            ],
        ];
    }

    private function clarificationResponse(
        string $tool,
        array $filters,
        string $originalName,
        array $match,
        string $entityLabel = 'المنتج',
        string $pluralLabel = 'المنتجات',
        ?string $targetParam = null,
    ): array {
        $response = [
            'answer' => $this->matcher->buildClarificationMessage($originalName, $match, $entityLabel, $pluralLabel),
            'data' => null,
        ];

        if (($match['status'] ?? '') === 'confirmation' && !empty($match['name'])) {
            $response['pending'] = [
                'tool' => $tool,
                'args' => $filters,
                'suggested_name' => $match['name'],
                'target_param' => $targetParam,
            ];
        } elseif (!empty($match['suggestions'])) {
            $response['suggestions'] = array_map(function (array $item) use ($tool, $filters): array {
                $name = $item['name'];
                $query = match ($tool) {
                    'get_customer_debts' => "حساب العميل {$name}",
                    'get_supplier_debts' => "حساب المورد {$name}",
                    'get_purchases_report' => "مشتريات المورد {$name}",
                    'get_product_purchases_report' => "مشتريات المنتج {$name}",
                    'get_profit_summary' => "أرباح المنتج {$name}",
                    'get_product_stock' => !empty($filters['detailed'])
                        ? "ما مخزون {$name} بتفاصيله"
                        : "كم مخزون المنتج {$name}",
                    default => "مبيعات المنتج {$name}",
                };

                return [
                    'label' => $name,
                    'query' => $query,
                ];
            }, $match['suggestions']);
        }

        return $response;
    }

    private function isGreeting(string $message): bool
    {
        $cleaned = $this->matcher->trimPunctuation($this->matcher->normalizeName($message));
        foreach (self::GREETING_WORDS as $word) {
            if ($cleaned === $this->matcher->normalizeName($word)) {
                return true;
            }
        }

        return false;
    }

    private function isAffirmative(string $message): bool
    {
        $cleaned = $this->matcher->trimPunctuation($this->matcher->normalizeName($message));
        foreach (self::YES_WORDS as $word) {
            if ($cleaned === $this->matcher->normalizeName($word)) {
                return true;
            }
        }

        return false;
    }

    private function isNegative(string $message): bool
    {
        $cleaned = $this->matcher->trimPunctuation($this->matcher->normalizeName($message));
        foreach (self::NO_WORDS as $word) {
            if ($cleaned === $this->matcher->normalizeName($word)) {
                return true;
            }
        }

        return false;
    }
}
