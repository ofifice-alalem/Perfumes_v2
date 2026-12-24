<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Repositories\AiReportRepository;
use App\Services\AiAssistant\EntityMatcherService;
use App\Services\AiAssistant\SalesReportFormatter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AiReportApiController extends Controller
{
    public function __construct(
        private AiReportRepository $reports,
        private EntityMatcherService $matcher,
        private SalesReportFormatter $formatter,
    ) {}

    public function latestYear(): JsonResponse
    {
        return response()->json([
            'latest_year' => $this->reports->latestSalesYear(),
        ]);
    }

    public function salesSummary(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'salesperson_name' => ['nullable', 'string', 'max:255'],
            'customer_name' => ['nullable', 'string', 'max:255'],
            'payment_method_name' => ['nullable', 'string', 'max:255'],
            'category_name' => ['nullable', 'string', 'max:255'],
            'product_names' => ['nullable', 'string', 'max:500'],
        ]);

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
                return response()->json([
                    'status' => 'clarification',
                    'message' => $this->matcher->buildClarificationMessage($filters['product_names'], $match),
                    'suggested_name' => $match['status'] === 'confirmation' ? ($match['name'] ?? null) : null,
                    'suggestions' => $match['suggestions'] ?? [],
                ]);
            }
            $filters['product_names'] = $match['name'];
        }

        $result = $this->reports->salesSummary($filters);

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_sales_report',
            'filters' => $filters,
            'result' => $result,
            'answer' => $this->formatter->formatSalesSummary($result, $filters),
        ]);
    }

    public function salesByPayment(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'salesperson_name' => ['nullable', 'string', 'max:255'],
        ]);

        if (!empty($filters['salesperson_name'])) {
            $filters['salesperson_name'] = $this->matcher->resolveSalesperson($filters['salesperson_name']);
        }

        $rows = $this->reports->salesByPaymentMethod($filters);

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_sales_by_payment_method',
            'filters' => $filters,
            'result' => $rows,
            'answer' => $this->formatter->formatSalesByPayment($rows, $filters),
        ]);
    }

    public function productSales(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'product_name' => ['required', 'string', 'max:255'],
        ]);

        $match = $this->matcher->matchProduct($filters['product_name']);
        if ($match['status'] !== 'matched') {
            return response()->json([
                'status' => 'clarification',
                'message' => $this->matcher->buildClarificationMessage($filters['product_name'], $match),
                'suggested_name' => $match['status'] === 'confirmation' ? ($match['name'] ?? null) : null,
                'suggestions' => $match['suggestions'] ?? [],
            ]);
        }

        $filters['product_name'] = $match['name'];
        $result = $this->reports->productSales(
            (int) $match['id'],
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_product_sales_report',
            'filters' => $filters,
            'result' => $result['summary'],
            'payments' => $result['payments'],
            'answer' => $this->formatter->formatProductSales($result['summary'], $filters),
        ]);
    }

    public function sellersPaymentBreakdown(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $sellers = $this->reports->sellersPaymentBreakdown(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_sellers_payment_breakdown',
            'filters' => $filters,
            'result' => $sellers,
            'answer' => $this->formatter->formatSellersPaymentBreakdown($sellers, $filters),
        ]);
    }

    public function productStock(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'product_name' => ['required', 'string', 'max:255'],
            'detailed' => ['nullable', 'boolean'],
        ]);

        $match = $this->matcher->matchProduct($filters['product_name']);
        if ($match['status'] !== 'matched') {
            return response()->json([
                'status' => 'clarification',
                'message' => $this->matcher->buildClarificationMessage($filters['product_name'], $match),
                'suggested_name' => $match['status'] === 'confirmation' ? ($match['name'] ?? null) : null,
                'suggestions' => $match['suggestions'] ?? [],
            ]);
        }

        $detailed = (bool) ($filters['detailed'] ?? false);
        $filters['product_name'] = $match['name'];
        $filters['detailed'] = $detailed;

        $stock = $detailed
            ? $this->reports->productStockDetailed((int) $match['id'])
            : $this->reports->productStockCompact((int) $match['id']);

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_product_stock',
            'filters' => $filters,
            'result' => $stock,
            'answer' => $stock ? $this->formatter->formatProductStock($stock) : 'لم يتم العثور على بيانات المنتج.',
        ]);
    }

    public function lowStock(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'category_name' => ['nullable', 'string', 'max:255'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        if (!empty($filters['category_name'])) {
            $filters['category_name'] = $this->matcher->resolveCategory($filters['category_name']);
        }

        $report = $this->reports->lowStockProducts(
            $filters['category_name'] ?? null,
            (int) ($filters['limit'] ?? 30)
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_low_stock_products',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatLowStock($report, $filters),
        ]);
    }

    public function customerDebts(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'customer_name' => ['nullable', 'string', 'max:255'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        if (!empty($filters['customer_name'])) {
            $match = $this->matcher->matchCustomer($filters['customer_name']);
            if ($match['status'] !== 'matched') {
                return response()->json([
                    'status' => 'clarification',
                    'message' => $this->matcher->buildClarificationMessage($filters['customer_name'], $match, 'العميل', 'العملاء'),
                    'suggested_name' => $match['status'] === 'confirmation' ? ($match['name'] ?? null) : null,
                    'suggestions' => $match['suggestions'] ?? [],
                ]);
            }
            $filters['customer_name'] = $match['name'];
        }

        $report = $this->reports->customerDebts(
            $filters['customer_name'] ?? null,
            (int) ($filters['limit'] ?? 20),
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_customer_debts',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatCustomerDebts($report),
        ]);
    }

    public function supplierDebts(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'supplier_name' => ['nullable', 'string', 'max:255'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        if (!empty($filters['supplier_name'])) {
            $match = $this->matcher->matchSupplier($filters['supplier_name']);
            if ($match['status'] !== 'matched') {
                return response()->json([
                    'status' => 'clarification',
                    'message' => $this->matcher->buildClarificationMessage($filters['supplier_name'], $match, 'المورد', 'الموردين'),
                    'suggested_name' => $match['status'] === 'confirmation' ? ($match['name'] ?? null) : null,
                    'suggestions' => $match['suggestions'] ?? [],
                ]);
            }
            $filters['supplier_name'] = $match['name'];
        }

        $report = $this->reports->supplierDebts(
            $filters['supplier_name'] ?? null,
            (int) ($filters['limit'] ?? 20),
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_supplier_debts',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatSupplierDebts($report),
        ]);
    }

    public function purchasesSummary(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'supplier_name' => ['nullable', 'string', 'max:255'],
        ]);

        if (!empty($filters['supplier_name'])) {
            $match = $this->matcher->matchSupplier($filters['supplier_name']);
            if ($match['status'] !== 'matched') {
                return response()->json([
                    'status' => 'clarification',
                    'message' => $this->matcher->buildClarificationMessage($filters['supplier_name'], $match, 'المورد', 'الموردين'),
                    'suggested_name' => $match['status'] === 'confirmation' ? ($match['name'] ?? null) : null,
                    'suggestions' => $match['suggestions'] ?? [],
                ]);
            }
            $filters['supplier_name'] = $match['name'];
        }

        $report = $this->reports->purchasesSummary($filters);

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_purchases_report',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatPurchasesSummary($report, $filters),
        ]);
    }

    public function suppliersPurchasesBreakdown(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $report = $this->reports->suppliersPurchasesBreakdown(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_suppliers_purchases_breakdown',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatSuppliersPurchasesBreakdown($report, $filters),
        ]);
    }

    public function customersSalesBreakdown(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
        ]);

        $report = $this->reports->customersSalesBreakdown(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_customers_sales_breakdown',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatCustomersSalesBreakdown($report, $filters),
        ]);
    }

    public function soldProducts(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'salesperson_name' => ['nullable', 'string', 'max:255'],
            'category_name' => ['nullable', 'string', 'max:255'],
            'include_quantities' => ['nullable', 'boolean'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        if (!empty($filters['salesperson_name'])) {
            $filters['salesperson_name'] = $this->matcher->resolveSalesperson($filters['salesperson_name']);
        }
        if (!empty($filters['category_name'])) {
            $filters['category_name'] = $this->matcher->resolveCategory($filters['category_name']);
        }

        $report = $this->reports->soldProductsReport($filters);

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_sold_products_report',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatSoldProducts($report, $filters),
        ]);
    }

    public function productPurchases(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'product_name' => ['required', 'string', 'max:255'],
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'supplier_name' => ['nullable', 'string', 'max:255'],
        ]);

        $prodMatch = $this->matcher->matchProduct($filters['product_name']);
        if ($prodMatch['status'] !== 'matched') {
            return response()->json([
                'status' => 'clarification',
                'message' => $this->matcher->buildClarificationMessage($filters['product_name'], $prodMatch, 'المنتج', 'المنتجات'),
                'suggested_name' => $prodMatch['status'] === 'confirmation' ? ($prodMatch['name'] ?? null) : null,
                'suggestions' => $prodMatch['suggestions'] ?? [],
            ]);
        }
        $filters['product_name'] = $prodMatch['name'];

        if (!empty($filters['supplier_name'])) {
            $supMatch = $this->matcher->matchSupplier($filters['supplier_name']);
            if ($supMatch['status'] !== 'matched') {
                return response()->json([
                    'status' => 'clarification',
                    'message' => $this->matcher->buildClarificationMessage($filters['supplier_name'], $supMatch, 'المورد', 'الموردين'),
                    'suggested_name' => $supMatch['status'] === 'confirmation' ? ($supMatch['name'] ?? null) : null,
                    'suggestions' => $supMatch['suggestions'] ?? [],
                ]);
            }
            $filters['supplier_name'] = $supMatch['name'];
        }

        $report = $this->reports->productPurchases(
            (int) $prodMatch['id'],
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
            $filters['supplier_name'] ?? null
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_product_purchases_report',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatProductPurchases($report, $filters),
        ]);
    }

    public function profitSummary(Request $request): JsonResponse
    {
        $filters = $request->validate([
            'date_from' => ['nullable', 'date_format:Y-m-d'],
            'date_to' => ['nullable', 'date_format:Y-m-d'],
            'product_name' => ['nullable', 'string', 'max:255'],
        ]);

        $productId = null;
        if (!empty($filters['product_name'])) {
            $prodMatch = $this->matcher->matchProduct($filters['product_name']);
            if ($prodMatch['status'] !== 'matched') {
                return response()->json([
                    'status' => 'clarification',
                    'message' => $this->matcher->buildClarificationMessage($filters['product_name'], $prodMatch, 'المنتج', 'المنتجات'),
                    'suggested_name' => $prodMatch['status'] === 'confirmation' ? ($prodMatch['name'] ?? null) : null,
                    'suggestions' => $prodMatch['suggestions'] ?? [],
                ]);
            }
            $filters['product_name'] = $prodMatch['name'];
            $productId = (int) $prodMatch['id'];
        }

        $report = $this->reports->profitSummary(
            $filters['date_from'] ?? null,
            $filters['date_to'] ?? null,
            $productId
        );

        return response()->json([
            'status' => 'ok',
            'tool' => 'get_profit_summary',
            'filters' => $filters,
            'result' => $report,
            'answer' => $this->formatter->formatProfitSummary($report, $filters),
        ]);
    }
}
