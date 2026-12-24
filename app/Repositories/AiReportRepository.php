<?php

namespace App\Repositories;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Dedicated, lightweight repository for AI Sales Assistant reports.
 * Intentionally kept separate from ReportRepository to avoid modifying or
 * bloating the 3,000+ line core reporting class.
 */
class AiReportRepository
{
    public function latestSalesYear(): ?int
    {
        $maxDate = DB::table('invoices')
            ->whereNull('deleted_at')
            ->max('created_at');

        if (!$maxDate) {
            return null;
        }

        return (int) substr((string) $maxDate, 0, 4);
    }

    private function applyBaseInvoiceFilters(Builder $query, array $filters): Builder
    {
        $dateFrom = $filters['date_from'] ?? null;
        $dateTo = $filters['date_to'] ?? null;
        $salesperson = $filters['salesperson_name'] ?? null;
        $customer = $filters['customer_name'] ?? null;
        $paymentMethod = $filters['payment_method_name'] ?? null;
        $category = $filters['category_name'] ?? null;
        $productNames = $filters['product_names'] ?? null;

        $query->whereNull('i.deleted_at');

        if ($dateFrom) {
            $query->where('i.created_at', '>=', $dateFrom . ' 00:00:00');
        }
        if ($dateTo) {
            $query->where('i.created_at', '<=', $dateTo . ' 23:59:59');
        }
        if ($salesperson) {
            $query->whereExists(function (Builder $sub) use ($salesperson) {
                $sub->select(DB::raw(1))
                    ->from('users as u')
                    ->whereColumn('u.id', 'i.user_id')
                    ->where('u.name', $salesperson);
            });
        }
        if ($customer) {
            $query->whereExists(function (Builder $sub) use ($customer) {
                $sub->select(DB::raw(1))
                    ->from('customers as c')
                    ->whereColumn('c.id', 'i.customer_id')
                    ->where('c.name', $customer);
            });
        }
        if ($paymentMethod) {
            $query->whereExists(function (Builder $sub) use ($paymentMethod) {
                $sub->select(DB::raw(1))
                    ->from('payments as pm')
                    ->join('payment_methods as pmt', 'pmt.id', '=', 'pm.payment_method_id')
                    ->whereColumn('pm.invoice_id', 'i.id')
                    ->whereNull('pm.deleted_at')
                    ->where('pmt.name', $paymentMethod);
            });
        }
        if ($category) {
            $query->whereExists(function (Builder $sub) use ($category) {
                $sub->select(DB::raw(1))
                    ->from('invoice_items as ci')
                    ->join('products as cp', 'cp.id', '=', 'ci.product_id')
                    ->join('categories as cc', 'cc.id', '=', 'cp.category_id')
                    ->whereColumn('ci.invoice_id', 'i.id')
                    ->where('cc.name', $category);
            });
        }
        if ($productNames) {
            $terms = array_values(array_filter(array_map('trim', explode(',', (string) $productNames))));
            if (!empty($terms)) {
                $query->whereExists(function (Builder $sub) use ($terms) {
                    $sub->select(DB::raw(1))
                        ->from('invoice_items as fi')
                        ->join('products as fp', 'fp.id', '=', 'fi.product_id')
                        ->whereColumn('fi.invoice_id', 'i.id')
                        ->where(function (Builder $or) use ($terms) {
                            foreach ($terms as $term) {
                                $or->orWhere('fp.name', 'like', '%' . $term . '%');
                            }
                        });
                });
            }
        }

        return $query;
    }

    /**
     * Sales summary report.
     * When filtering by a single payment_method_name, sums the actual payment
     * share (`payments.amount`) for that method rather than full invoice totals.
     */
    public function salesSummary(array $filters): array
    {
        $base = $this->applyBaseInvoiceFilters(DB::table('invoices as i'), $filters);
        $paymentMethod = $filters['payment_method_name'] ?? null;

        if ($paymentMethod) {
            $invoiceIds = (clone $base)->pluck('i.id');
            $count = $invoiceIds->count();
            if ($count === 0) {
                return [
                    'total_sales' => 0.0,
                    'invoices_count' => 0,
                    'total_paid' => 0.0,
                    'total_due' => 0.0,
                    'average_invoice' => 0.0,
                ];
            }

            $methodTotal = (float) DB::table('payments as pm')
                ->join('payment_methods as pmt', 'pmt.id', '=', 'pm.payment_method_id')
                ->whereIn('pm.invoice_id', $invoiceIds)
                ->whereNull('pm.deleted_at')
                ->where('pmt.name', $paymentMethod)
                ->sum('pm.amount');

            return [
                'total_sales' => round($methodTotal, 2),
                'invoices_count' => $count,
                'total_paid' => round($methodTotal, 2),
                'total_due' => 0.0,
                'average_invoice' => round($methodTotal / $count, 2),
            ];
        }

        $row = (clone $base)
            ->selectRaw('COALESCE(SUM(i.total), 0) AS total_sales, COUNT(*) AS invoices_count, COALESCE(SUM(i.paid_amount), 0) AS total_paid, COALESCE(SUM(i.due_amount), 0) AS total_due')
            ->first();

        $totalSales = (float) ($row->total_sales ?? 0);
        $count = (int) ($row->invoices_count ?? 0);

        return [
            'total_sales' => round($totalSales, 2),
            'invoices_count' => $count,
            'total_paid' => round((float) ($row->total_paid ?? 0), 2),
            'total_due' => round((float) ($row->total_due ?? 0), 2),
            'average_invoice' => $count > 0 ? round($totalSales / $count, 2) : 0.0,
        ];
    }

    /**
     * Breakdown of sales across all payment methods plus unpaid debt (ديون (آجل)).
     *
     * @return array<int, array{payment_method: string, amount: float}>
     */
    public function salesByPaymentMethod(array $filters): array
    {
        $filtered = $this->applyBaseInvoiceFilters(DB::table('invoices as i'), [
            'date_from' => $filters['date_from'] ?? null,
            'date_to' => $filters['date_to'] ?? null,
            'salesperson_name' => $filters['salesperson_name'] ?? null,
        ]);

        $invoiceIds = (clone $filtered)->pluck('i.id');

        $methods = DB::table('payment_methods')
            ->orderBy('id')
            ->get(['id', 'name']);

        $totalsByMethod = [];
        if ($invoiceIds->isNotEmpty()) {
            $totalsByMethod = DB::table('payments')
                ->whereIn('invoice_id', $invoiceIds)
                ->whereNull('deleted_at')
                ->groupBy('payment_method_id')
                ->selectRaw('payment_method_id, SUM(amount) AS amount')
                ->pluck('amount', 'payment_method_id')
                ->all();
        }

        $rows = [];
        foreach ($methods as $method) {
            $rows[] = [
                'payment_method' => $method->name,
                'amount' => round((float) ($totalsByMethod[$method->id] ?? 0), 2),
            ];
        }

        $dueTotal = $invoiceIds->isNotEmpty()
            ? (float) DB::table('invoices')->whereIn('id', $invoiceIds)->sum('due_amount')
            : 0.0;

        $rows[] = [
            'payment_method' => 'ديون (آجل)',
            'amount' => round($dueTotal, 2),
        ];

        return $rows;
    }

    /**
     * Sales summary for a single product (item line total + matching invoice summary + payment split).
     */
    public function productSales(int $productId, ?string $dateFrom = null, ?string $dateTo = null): array
    {
        $invoiceQuery = DB::table('invoices as i')
            ->whereNull('i.deleted_at')
            ->whereExists(function (Builder $sub) use ($productId) {
                $sub->select(DB::raw(1))
                    ->from('invoice_items as ii')
                    ->whereColumn('ii.invoice_id', 'i.id')
                    ->where('ii.product_id', $productId);
            });

        if ($dateFrom) {
            $invoiceQuery->where('i.created_at', '>=', $dateFrom . ' 00:00:00');
        }
        if ($dateTo) {
            $invoiceQuery->where('i.created_at', '<=', $dateTo . ' 23:59:59');
        }

        $invoiceIds = (clone $invoiceQuery)->pluck('i.id');
        if ($invoiceIds->isEmpty()) {
            return [
                'summary' => [
                    'invoices_count' => 0,
                    'total_sales' => 0.0,
                    'total_paid' => 0.0,
                    'total_due' => 0.0,
                    'average_invoice' => 0.0,
                    'product_total' => 0.0,
                ],
                'payments' => [],
            ];
        }

        $invSummary = DB::table('invoices')
            ->whereIn('id', $invoiceIds)
            ->selectRaw('COUNT(*) AS invoices_count, COALESCE(SUM(total), 0) AS total_sales, COALESCE(SUM(paid_amount), 0) AS total_paid, COALESCE(SUM(due_amount), 0) AS total_due, COALESCE(AVG(total), 0) AS average_invoice')
            ->first();

        $productTotal = (float) DB::table('invoice_items')
            ->whereIn('invoice_id', $invoiceIds)
            ->where('product_id', $productId)
            ->sum('line_total');

        $payments = DB::table('payments as p')
            ->join('payment_methods as pm', 'pm.id', '=', 'p.payment_method_id')
            ->whereIn('p.invoice_id', $invoiceIds)
            ->whereNull('p.deleted_at')
            ->groupBy('pm.id', 'pm.name')
            ->selectRaw('pm.name AS payment_method, COUNT(p.id) AS operations_count, SUM(p.amount) AS payment_total')
            ->orderBy('pm.name')
            ->get()
            ->map(fn ($r) => [
                'payment_method' => $r->payment_method,
                'operations_count' => (int) $r->operations_count,
                'payment_total' => round((float) $r->payment_total, 2),
            ])
            ->all();

        return [
            'summary' => [
                'invoices_count' => (int) ($invSummary->invoices_count ?? 0),
                'total_sales' => round((float) ($invSummary->total_sales ?? 0), 2),
                'total_paid' => round((float) ($invSummary->total_paid ?? 0), 2),
                'total_due' => round((float) ($invSummary->total_due ?? 0), 2),
                'average_invoice' => round((float) ($invSummary->average_invoice ?? 0), 2),
                'product_total' => round($productTotal, 2),
            ],
            'payments' => $payments,
        ];
    }

    /**
     * Breakdown of sales by payment method for ALL active sellers/cashiers.
     *
     * @return array<int, array{seller: string, invoices_count: int, total: float, methods: array<int, array{payment_method: string, amount: float}>}>
     */
    public function sellersPaymentBreakdown(?string $dateFrom = null, ?string $dateTo = null): array
    {
        $invoiceQuery = DB::table('invoices as i')
            ->join('users as u', 'u.id', '=', 'i.user_id')
            ->whereNull('i.deleted_at');

        if ($dateFrom) {
            $invoiceQuery->where('i.created_at', '>=', $dateFrom . ' 00:00:00');
        }
        if ($dateTo) {
            $invoiceQuery->where('i.created_at', '<=', $dateTo . ' 23:59:59');
        }

        $invoices = $invoiceQuery
            ->select('i.id', 'i.user_id', 'u.name as seller_name', 'i.due_amount')
            ->get();

        if ($invoices->isEmpty()) {
            return [];
        }

        $methods = DB::table('payment_methods')->orderBy('id')->get(['id', 'name']);

        $sellersMap = [];
        $invoiceToUser = [];
        $allInvoiceIds = [];

        foreach ($invoices as $inv) {
            $uid = (int) $inv->user_id;
            $invoiceToUser[(int) $inv->id] = $uid;
            $allInvoiceIds[] = (int) $inv->id;

            if (!isset($sellersMap[$uid])) {
                $sellersMap[$uid] = [
                    'seller' => $inv->seller_name,
                    'invoices_count' => 0,
                    'due' => 0.0,
                    'by_method' => [],
                ];
            }
            $sellersMap[$uid]['invoices_count']++;
            $sellersMap[$uid]['due'] += (float) $inv->due_amount;
        }

        $payments = DB::table('payments')
            ->whereIn('invoice_id', $allInvoiceIds)
            ->whereNull('deleted_at')
            ->get(['invoice_id', 'payment_method_id', 'amount']);

        foreach ($payments as $p) {
            $uid = $invoiceToUser[(int) $p->invoice_id] ?? null;
            if ($uid === null) {
                continue;
            }
            $mid = (int) $p->payment_method_id;
            $sellersMap[$uid]['by_method'][$mid] = ($sellersMap[$uid]['by_method'][$mid] ?? 0.0) + (float) $p->amount;
        }

        $result = [];
        foreach ($sellersMap as $entry) {
            $sellerMethods = [];
            $total = 0.0;

            foreach ($methods as $m) {
                $amount = round((float) ($entry['by_method'][$m->id] ?? 0.0), 2);
                $total += $amount;
                $sellerMethods[] = [
                    'payment_method' => $m->name,
                    'amount' => $amount,
                ];
            }

            $dueAmount = round($entry['due'], 2);
            $total += $dueAmount;
            $sellerMethods[] = [
                'payment_method' => 'ديون (آجل)',
                'amount' => $dueAmount,
            ];

            $result[] = [
                'seller' => $entry['seller'],
                'invoices_count' => $entry['invoices_count'],
                'total' => round($total, 2),
                'methods' => $sellerMethods,
            ];
        }

        usort($result, fn (array $a, array $b) => $b['total'] <=> $a['total']);

        return $result;
    }

    /**
     * Lightweight single-product stock snapshot (compact mode).
     */
    public function productStockCompact(int $productId): ?array
    {
        $row = DB::table('products as p')
            ->join('categories as c', 'c.id', '=', 'p.category_id')
            ->where('p.id', $productId)
            ->select(
                'p.id',
                'p.name',
                'p.stock',
                'p.min_stock',
                'p.selling_type',
                'c.name as category',
                'c.unit',
                'c.is_operational'
            )
            ->first();

        if (!$row) {
            return null;
        }

        $stock = (float) $row->stock;
        $minStock = (float) $row->min_stock;
        $status = match (true) {
            $stock <= 0 => 'critical',
            $minStock > 0 && $stock <= $minStock => 'warning',
            default => 'ok',
        };

        return [
            'id' => (int) $row->id,
            'name' => $row->name,
            'category' => $row->category,
            'unit' => $row->unit,
            'is_operational' => (bool) $row->is_operational,
            'stock' => round($stock, 2),
            'min_stock' => round($minStock, 2),
            'status' => $status,
            'detailed' => false,
        ];
    }

    /**
     * Full single-product stock details reusing core ReportRepository::stockStatus()
     * so cost, sale price, stock value, and profit match /reports/stock-status 100%.
     */
    public function productStockDetailed(int $productId): ?array
    {
        $coreRepo = app(\App\Repositories\Contracts\ReportRepositoryInterface::class);
        $rows = $coreRepo->stockStatus(
            categoryId: null,
            sellingType: null,
            lowStockOnly: false,
            showSold: true,
            showWasted: true,
            showPurchased: true,
            dateFrom: null,
            dateTo: null,
            filterProductIds: [$productId]
        );

        if (empty($rows)) {
            return null;
        }

        $item = $rows[0];
        $cost = $item['avg_purchase_cost'] ?? $item['last_purchase_cost'] ?? null;
        $sale = !empty($item['is_operational'])
            ? null
            : ($item['avg_sale_price'] ?? $item['last_sale_price'] ?? null);
        $stockValue = $cost !== null ? round(max(0.0, (float) $item['stock']) * (float) $cost, 2) : null;

        return [
            'id' => (int) $item['id'],
            'name' => $item['name'],
            'category' => $item['category'],
            'unit' => $item['unit'],
            'is_operational' => (bool) $item['is_operational'],
            'stock' => round((float) $item['stock'], 2),
            'min_stock' => round((float) $item['min_stock'], 2),
            'status' => $item['status'],
            'cost_price' => $cost !== null ? round((float) $cost, 2) : null,
            'sale_price' => $sale !== null ? round((float) $sale, 2) : null,
            'stock_value' => $stockValue,
            'profit' => round((float) ($item['profit'] ?? 0), 2),
            'total_sold' => $item['total_sold'] !== null ? round((float) $item['total_sold'], 2) : null,
            'total_wasted' => $item['total_wasted'] !== null ? round((float) $item['total_wasted'], 2) : null,
            'detailed' => true,
        ];
    }

    /**
     * Products that are out of stock (<= 0) or at/below min_stock.
     */
    public function lowStockProducts(?string $categoryName = null, int $limit = 30): array
    {
        $query = DB::table('products as p')
            ->join('categories as c', 'c.id', '=', 'p.category_id')
            ->where(function (Builder $q) {
                $q->where('p.stock', '<=', 0)
                    ->orWhere(function (Builder $sub) {
                        $sub->where('p.min_stock', '>', 0)
                            ->whereColumn('p.stock', '<=', 'p.min_stock');
                    });
            });

        if ($categoryName) {
            $query->where('c.name', $categoryName);
        }

        $totalCount = (clone $query)->count();
        $rows = $query
            ->select('p.id', 'p.name', 'p.stock', 'p.min_stock', 'c.name as category', 'c.unit')
            ->orderByRaw('CASE WHEN p.stock <= 0 THEN 0 ELSE 1 END ASC')
            ->orderBy('p.stock', 'asc')
            ->limit($limit)
            ->get()
            ->map(function ($r) {
                $stock = round((float) $r->stock, 2);
                $minStock = round((float) $r->min_stock, 2);
                return [
                    'id' => (int) $r->id,
                    'name' => $r->name,
                    'category' => $r->category,
                    'unit' => $r->unit,
                    'stock' => $stock,
                    'min_stock' => $minStock,
                    'status' => $stock <= 0 ? 'critical' : 'warning',
                ];
            })
            ->all();

        $outCount = count(array_filter($rows, fn (array $r) => $r['status'] === 'critical'));

        return [
            'total_count' => $totalCount,
            'out_of_stock_count' => $outCount,
            'items' => $rows,
        ];
    }

    /**
     * الرصيد الافتتاحي يدخل في المعادلة فقط إذا كانت الفترة المطلوبة تبدأ عند/قبل بداية الفترة المحاسبية الحالية
     * (أو بدون تاريخ بداية)، لأنه رصيد بداية الفترة وليس حركة داخلها.
     */
    private function openingBalanceApplies(?string $dateFrom): bool
    {
        if (!$dateFrom) {
            return true;
        }
        $started = DB::table('accounting_periods')->where('status', 'open')->value('started_at');

        return !$started || $dateFrom <= substr((string) $started, 0, 10);
    }


    /**
     * صافي دين الفترة لكل عميل/مورد:
     * متبقي الفواتير داخل الفترة − دفعات غير مربوطة بفاتورة − مرتجعات + تسويات (كلها ضمن الفترة)،
     * أي نفس مكونات الرصيد الحي حتى لا يختلف عنه بسبب الدفعات العامة والمرتجعات والتسويات.
     */
    private function periodDebtRows(string $kind, ?string $dateFrom, ?string $dateTo, ?int $entityId = null): \Illuminate\Support\Collection
    {
        $isSupplier = $kind === 'supplier';
        $entities   = $isSupplier ? 'suppliers' : 'customers';
        $fk         = $isSupplier ? 'supplier_id' : 'customer_id';
        $docs       = $isSupplier ? 'purchases' : 'invoices';
        $payTable   = $isSupplier ? 'supplier_payments' : 'payments';
        $payLink    = $isSupplier ? 'purchase_id' : 'invoice_id';
        $retTable   = $isSupplier ? 'purchase_returns' : 'invoice_returns';
        $setTable   = $isSupplier ? 'supplier_settlements' : 'settlements';

        $bindings = [];
        $dateSql = function (string $table) use ($dateFrom, $dateTo, &$bindings): string {
            $sql = " AND $table.deleted_at IS NULL";
            if ($dateFrom) {
                $sql .= " AND $table.created_at >= ?";
                $bindings[] = $dateFrom . ' 00:00:00';
            }
            if ($dateTo) {
                $sql .= " AND $table.created_at <= ?";
                $bindings[] = $dateTo . ' 23:59:59';
            }

            return $sql;
        };
        $sub = function (string $table, string $expr, string $extra = '') use ($fk, $dateSql): string {
            return "(SELECT COALESCE($expr, 0) FROM $table WHERE $table.$fk = e.id" . $dateSql($table) . $extra . ')';
        };

        // ترتيب إضافة الـ bindings يجب أن يطابق ترتيب ظهور العلامات ? في الاستعلام
        $cols = [
            $sub($docs, "SUM($docs.total)")             . ' AS p_total',
            $sub($docs, "SUM($docs.paid_amount)")       . ' AS p_paid',
            $sub($docs, "SUM($docs.due_amount)")        . ' AS p_due',
            $sub($docs, 'COUNT(*)', " AND $docs.due_amount > 0") . ' AS p_unpaid',
            $sub($payTable, "SUM($payTable.amount)") . ' AS p_payments',
            $sub($retTable, "SUM($retTable.total)")     . ' AS p_returns',
            $sub($setTable, "SUM($setTable.amount)")    . ' AS p_settle',
            '(e.opening_balance) AS p_opening',
        ];

        $where = $entityId ? 'e.id = ?' : ($isSupplier ? '1=1' : 'e.id != 1');
        if ($entityId) {
            $bindings[] = $entityId;
        }

        $rows = DB::select(
            'SELECT e.id, e.name, e.phone, ' . implode(', ', $cols) . " FROM $entities e WHERE $where",
            $bindings
        );

        $applyOpening = $this->openingBalanceApplies($dateFrom);

        return collect($rows)->map(function ($r) use ($applyOpening) {
            $due      = (float) $r->p_due;
            $allPayments = (float) $r->p_payments;
            $returns  = (float) $r->p_returns;
            $settle   = (float) $r->p_settle;
            $opening  = $applyOpening ? (float) $r->p_opening : 0.0;

            return [
                'id'                => (int) $r->id,
                'name'              => $r->name,
                'phone'             => $r->phone,
                'total_purchases'   => round((float) $r->p_total, 2),
                'total_paid'        => round($allPayments, 2),
                'total_returns'     => round($returns, 2),
                'total_settlements' => round($settle, 2),
                'total_debt'        => round((float) $r->p_total + $opening + $settle - $allPayments - $returns, 2),
                'unpaid_count'      => (int) $r->p_unpaid,
            ];
        });
    }

    /**
     * Customer debts: live balance when no dates given, or period-filtered unpaid invoice dues.
     */
    public function customerDebts(?string $customerName = null, int $limit = 20, ?string $dateFrom = null, ?string $dateTo = null): array
    {
        $hasDates = !empty($dateFrom) || !empty($dateTo);

        if ($customerName) {
            $customer = DB::table('customers')
                ->where('name', $customerName)
                ->first(['id', 'name', 'phone', 'total_purchases', 'total_paid', 'total_returns', 'total_settlements', 'total_debt']);

            if (!$customer) {
                return ['mode' => 'single', 'found' => false, 'query' => $customerName];
            }

            if ($hasDates) {
                if ((int) $customer->id === 1) {
                    $agg = DB::table('invoices')
                        ->where('customer_id', 1)
                        ->whereNull('deleted_at')
                        ->when($dateFrom, fn ($q) => $q->where('created_at', '>=', $dateFrom . ' 00:00:00'))
                        ->when($dateTo, fn ($q) => $q->where('created_at', '<=', $dateTo . ' 23:59:59'))
                        ->selectRaw('COALESCE(SUM(total), 0) AS total_purchases, COALESCE(SUM(paid_amount), 0) AS total_paid')
                        ->first();
                    $r = [
                        'total_purchases' => round((float) ($agg->total_purchases ?? 0), 2),
                        'total_paid' => round((float) ($agg->total_paid ?? 0), 2),
                        'total_returns' => 0.0,
                        'total_settlements' => 0.0,
                        'total_debt' => 0.0,
                        'unpaid_count' => 0,
                    ];
                } else {
                    $r = $this->periodDebtRows('customer', $dateFrom, $dateTo, (int) $customer->id)->first();
                }

                return [
                    'mode' => 'single',
                    'found' => true,
                    'date_from' => $dateFrom,
                    'date_to' => $dateTo,
                    'customer' => [
                        'id' => (int) $customer->id,
                        'name' => $customer->name,
                        'phone' => $customer->phone,
                        'total_purchases' => $r['total_purchases'] ?? 0.0,
                        'total_paid' => $r['total_paid'] ?? 0.0,
                        'total_returns' => $r['total_returns'] ?? 0.0,
                        'total_settlements' => $r['total_settlements'] ?? 0.0,
                        'total_debt' => $r['total_debt'] ?? 0.0,
                        'unpaid_invoices_count' => $r['unpaid_count'] ?? 0,
                    ],
                ];
            }

            // Walk-in/cash customer (id=1) is excluded from observer balance caching, so aggregate live from invoices.
            if ((int) $customer->id === 1) {
                $agg = DB::table('invoices')
                    ->where('customer_id', 1)
                    ->whereNull('deleted_at')
                    ->selectRaw('COALESCE(SUM(total), 0) AS total_purchases, COALESCE(SUM(paid_amount), 0) AS total_paid')
                    ->first();

                return [
                    'mode' => 'single',
                    'found' => true,
                    'customer' => [
                        'id' => 1,
                        'name' => $customer->name,
                        'phone' => $customer->phone,
                        'total_purchases' => round((float) ($agg->total_purchases ?? 0), 2),
                        'total_paid' => round((float) ($agg->total_paid ?? 0), 2),
                        'total_returns' => 0.0,
                        'total_settlements' => 0.0,
                        'total_debt' => 0.0,
                        'unpaid_invoices_count' => 0,
                    ],
                ];
            }

            $unpaidInvoices = (int) DB::table('invoices')
                ->where('customer_id', $customer->id)
                ->whereNull('deleted_at')
                ->where('due_amount', '>', 0)
                ->count();

            return [
                'mode' => 'single',
                'found' => true,
                'customer' => [
                    'id' => (int) $customer->id,
                    'name' => $customer->name,
                    'phone' => $customer->phone,
                    'total_purchases' => round((float) $customer->total_purchases, 2),
                    'total_paid' => round((float) $customer->total_paid, 2),
                    'total_returns' => round((float) $customer->total_returns, 2),
                    'total_settlements' => round((float) $customer->total_settlements, 2),
                    'total_debt' => round((float) $customer->total_debt, 2),
                    'unpaid_invoices_count' => $unpaidInvoices,
                ],
            ];
        }

        if ($hasDates) {
            $allRows = $this->periodDebtRows('customer', $dateFrom, $dateTo)
                ->filter(fn ($r) => $r['total_debt'] > 0)
                ->sortByDesc('total_debt')
                ->values();

            return [
                'mode' => 'summary',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'total_debt' => round((float) $allRows->sum('total_debt'), 2),
                'debtors_count' => $allRows->count(),
                'items' => $allRows->take($limit)->map(fn ($r) => [
                    'id' => $r['id'], 'name' => $r['name'], 'phone' => $r['phone'],
                    'total_debt' => $r['total_debt'], 'total_purchases' => $r['total_purchases'], 'total_paid' => $r['total_paid'],
                ])->values()->all(),
            ];
        }

        $base = DB::table('customers')
            ->where('id', '!=', 1)
            ->where('total_debt', '>', 0);

        $totalDebt = round((float) (clone $base)->sum('total_debt'), 2);
        $debtorsCount = (int) (clone $base)->count();

        $items = (clone $base)
            ->orderByDesc('total_debt')
            ->limit($limit)
            ->get(['id', 'name', 'phone', 'total_debt', 'total_purchases', 'total_paid'])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'name' => $r->name,
                'phone' => $r->phone,
                'total_debt' => round((float) $r->total_debt, 2),
                'total_purchases' => round((float) $r->total_purchases, 2),
                'total_paid' => round((float) $r->total_paid, 2),
            ])
            ->all();

        return [
            'mode' => 'summary',
            'total_debt' => $totalDebt,
            'debtors_count' => $debtorsCount,
            'items' => $items,
        ];
    }

    /**
     * Supplier debts (payables): live balance when no dates given, or period-filtered unpaid purchase dues.
     */
    public function supplierDebts(?string $supplierName = null, int $limit = 20, ?string $dateFrom = null, ?string $dateTo = null): array
    {
        $hasDates = !empty($dateFrom) || !empty($dateTo);

        if ($supplierName) {
            $supplier = DB::table('suppliers')
                ->where('name', $supplierName)
                ->first(['id', 'name', 'phone', 'total_purchases', 'total_paid', 'total_returns', 'total_settlements', 'total_debt']);

            if (!$supplier) {
                return ['mode' => 'single', 'found' => false, 'query' => $supplierName];
            }

            if ($hasDates) {
                if ((int) $supplier->id === 1) {
                    $agg = DB::table('purchases')
                        ->where('supplier_id', 1)
                        ->whereNull('deleted_at')
                        ->when($dateFrom, fn ($q) => $q->where('created_at', '>=', $dateFrom . ' 00:00:00'))
                        ->when($dateTo, fn ($q) => $q->where('created_at', '<=', $dateTo . ' 23:59:59'))
                        ->selectRaw('COALESCE(SUM(total), 0) AS total_purchases, COALESCE(SUM(paid_amount), 0) AS total_paid')
                        ->first();
                    $r = [
                        'total_purchases' => round((float) ($agg->total_purchases ?? 0), 2),
                        'total_paid' => round((float) ($agg->total_paid ?? 0), 2),
                        'total_returns' => 0.0,
                        'total_settlements' => 0.0,
                        'total_debt' => 0.0,
                        'unpaid_count' => 0,
                    ];
                } else {
                    $r = $this->periodDebtRows('supplier', $dateFrom, $dateTo, (int) $supplier->id)->first();
                }

                return [
                    'mode' => 'single',
                    'found' => true,
                    'date_from' => $dateFrom,
                    'date_to' => $dateTo,
                    'supplier' => [
                        'id' => (int) $supplier->id,
                        'name' => $supplier->name,
                        'phone' => $supplier->phone,
                        'total_purchases' => $r['total_purchases'] ?? 0.0,
                        'total_paid' => $r['total_paid'] ?? 0.0,
                        'total_returns' => $r['total_returns'] ?? 0.0,
                        'total_settlements' => $r['total_settlements'] ?? 0.0,
                        'total_debt' => $r['total_debt'] ?? 0.0,
                        'unpaid_purchases_count' => $r['unpaid_count'] ?? 0,
                    ],
                ];
            }

            // Cash supplier (id=1) is excluded from observer balance caching, so aggregate live from purchases.
            if ((int) $supplier->id === 1) {
                $agg = DB::table('purchases')
                    ->where('supplier_id', 1)
                    ->whereNull('deleted_at')
                    ->selectRaw('COALESCE(SUM(total), 0) AS total_purchases, COALESCE(SUM(paid_amount), 0) AS total_paid')
                    ->first();

                return [
                    'mode' => 'single',
                    'found' => true,
                    'supplier' => [
                        'id' => 1,
                        'name' => $supplier->name,
                        'phone' => $supplier->phone,
                        'total_purchases' => round((float) ($agg->total_purchases ?? 0), 2),
                        'total_paid' => round((float) ($agg->total_paid ?? 0), 2),
                        'total_returns' => 0.0,
                        'total_settlements' => 0.0,
                        'total_debt' => 0.0,
                        'unpaid_purchases_count' => 0,
                    ],
                ];
            }

            $unpaidPurchases = (int) DB::table('purchases')
                ->where('supplier_id', $supplier->id)
                ->whereNull('deleted_at')
                ->where('due_amount', '>', 0)
                ->count();

            return [
                'mode' => 'single',
                'found' => true,
                'supplier' => [
                    'id' => (int) $supplier->id,
                    'name' => $supplier->name,
                    'phone' => $supplier->phone,
                    'total_purchases' => round((float) $supplier->total_purchases, 2),
                    'total_paid' => round((float) $supplier->total_paid, 2),
                    'total_returns' => round((float) $supplier->total_returns, 2),
                    'total_settlements' => round((float) $supplier->total_settlements, 2),
                    'total_debt' => round((float) $supplier->total_debt, 2),
                    'unpaid_purchases_count' => $unpaidPurchases,
                ],
            ];
        }

        if ($hasDates) {
            $allRows = $this->periodDebtRows('supplier', $dateFrom, $dateTo)
                ->filter(fn ($r) => $r['total_debt'] > 0)
                ->sortByDesc('total_debt')
                ->values();

            return [
                'mode' => 'summary',
                'date_from' => $dateFrom,
                'date_to' => $dateTo,
                'total_debt' => round((float) $allRows->sum('total_debt'), 2),
                'creditors_count' => $allRows->count(),
                'items' => $allRows->take($limit)->map(fn ($r) => [
                    'id' => $r['id'], 'name' => $r['name'], 'phone' => $r['phone'],
                    'total_debt' => $r['total_debt'], 'total_purchases' => $r['total_purchases'], 'total_paid' => $r['total_paid'],
                ])->values()->all(),
            ];
        }

        $base = DB::table('suppliers')->where('total_debt', '>', 0);

        $totalDebt = round((float) (clone $base)->sum('total_debt'), 2);
        $creditorsCount = (int) (clone $base)->count();

        $items = (clone $base)
            ->orderByDesc('total_debt')
            ->limit($limit)
            ->get(['id', 'name', 'phone', 'total_debt', 'total_purchases', 'total_paid'])
            ->map(fn ($r) => [
                'id' => (int) $r->id,
                'name' => $r->name,
                'phone' => $r->phone,
                'total_debt' => round((float) $r->total_debt, 2),
                'total_purchases' => round((float) $r->total_purchases, 2),
                'total_paid' => round((float) $r->total_paid, 2),
            ])
            ->all();

        return [
            'mode' => 'summary',
            'total_debt' => $totalDebt,
            'creditors_count' => $creditorsCount,
            'items' => $items,
        ];
    }

    /**
     * Purchases summary (general or filtered by period / supplier).
     */
    public function purchasesSummary(array $filters): array
    {
        $dateFrom = $filters['date_from'] ?? null;
        $dateTo = $filters['date_to'] ?? null;
        $supplierName = $filters['supplier_name'] ?? null;

        $query = DB::table('purchases as p')
            ->whereNull('p.deleted_at');

        if ($dateFrom) {
            $query->where('p.created_at', '>=', $dateFrom . ' 00:00:00');
        }
        if ($dateTo) {
            $query->where('p.created_at', '<=', $dateTo . ' 23:59:59');
        }
        if ($supplierName) {
            $query->whereExists(function (Builder $sub) use ($supplierName) {
                $sub->select(DB::raw(1))
                    ->from('suppliers as s')
                    ->whereColumn('s.id', 'p.supplier_id')
                    ->where('s.name', $supplierName);
            });
        }

        $row = (clone $query)
            ->selectRaw('COALESCE(SUM(p.total), 0) AS total_purchases, COUNT(*) AS purchases_count, COALESCE(SUM(p.paid_amount), 0) AS total_paid, COALESCE(SUM(p.due_amount), 0) AS total_due')
            ->first();

        $total = round((float) ($row->total_purchases ?? 0), 2);
        $count = (int) ($row->purchases_count ?? 0);
        $paid  = round((float) ($row->total_paid ?? 0), 2);
        $due   = round((float) ($row->total_due ?? 0), 2);

        // مورد محدد (باستثناء المورد النقدي id=1 لأنه مسدَّد فوراً ولا تُحدَّث حقوله المخزنة):
        if ($supplierName) {
            $supplier = DB::table('suppliers')->where('name', $supplierName)->first();
            if ($supplier && (int) $supplier->id !== 1) {
                if (!$dateFrom && !$dateTo) {
                    $paid = round((float) $supplier->total_paid, 2);
                    $due  = round((float) $supplier->total_debt, 2);
                } elseif ($r = $this->periodDebtRows('supplier', $dateFrom, $dateTo, (int) $supplier->id)->first()) {
                    $paid = $r['total_paid'];
                    $due  = $r['total_debt'];
                }
            }
        } elseif (!empty($filters['__unused'])) {
            // placeholder
        } else {
            // كل الموردين: نفس تسوية التقرير الرئيسي
            $scope = fn ($q, string $t) => $q->whereNull("$t.deleted_at")
                ->where("$t.supplier_id", '!=', 1)
                ->when($dateFrom, fn ($qq) => $qq->where("$t.created_at", '>=', $dateFrom . ' 00:00:00'))
                ->when($dateTo, fn ($qq) => $qq->where("$t.created_at", '<=', $dateTo . ' 23:59:59'));
            $payments = (float) $scope(DB::table('supplier_payments'), 'supplier_payments')->sum('amount');
            $returns = (float) $scope(DB::table('purchase_returns'), 'purchase_returns')->sum('total');
            $settle = (float) $scope(DB::table('supplier_settlements'), 'supplier_settlements')->sum('amount');
            $opening = $this->openingBalanceApplies($dateFrom) ? (float) DB::table('suppliers')->where('id', '!=', 1)->sum('opening_balance') : 0.0;
            // المتبقي = (فواتير الشراء + التسويات) − (الدفعات + المرتجعات)
            $cash = (clone $query)->where('p.supplier_id', 1)
                ->selectRaw('COALESCE(SUM(p.total), 0) AS t, COALESCE(SUM(p.paid_amount), 0) AS pd')->first();
            $paid = round($payments + (float) ($cash->pd ?? 0), 2);
            $due = round(($total - (float) ($cash->t ?? 0)) + $settle - $payments - $returns + $opening, 2);
        }

        return [
            'total_purchases' => $total,
            'purchases_count' => $count,
            'total_paid' => $paid,
            'total_due' => $due,
            'average_purchase' => $count > 0 ? round($total / $count, 2) : 0.0,
        ];
    }

    /**
     * Breakdown of purchases per supplier (invoice count, total purchases, paid, remaining due).
     * Uses the unified ledger formula: opening_balance + purchases + settlements - payments - returns.
     */
    public function suppliersPurchasesBreakdown(?string $dateFrom = null, ?string $dateTo = null): array
    {
        $purchasesQuery = DB::table('purchases as p')
            ->join('suppliers as s', 's.id', '=', 'p.supplier_id')
            ->whereNull('p.deleted_at');

        if ($dateFrom) {
            $purchasesQuery->where('p.created_at', '>=', $dateFrom . ' 00:00:00');
        }
        if ($dateTo) {
            $purchasesQuery->where('p.created_at', '<=', $dateTo . ' 23:59:59');
        }

        $grouped = $purchasesQuery
            ->groupBy('s.id', 's.name', 's.phone')
            ->selectRaw('s.id, s.name, s.phone, COUNT(*) AS purchases_count, COALESCE(SUM(p.total), 0) AS total_purchases, COALESCE(SUM(p.paid_amount), 0) AS inv_paid')
            ->orderByDesc('total_purchases')
            ->get();

        $applyOpening = $this->openingBalanceApplies($dateFrom);
        $hasDates = !empty($dateFrom) || !empty($dateTo);

        $periodById = [];
        if ($hasDates) {
            foreach ($this->periodDebtRows('supplier', $dateFrom, $dateTo) as $row) {
                $periodById[(int) $row['id']] = $row;
            }
        }

        $suppliersById = DB::table('suppliers')
            ->get(['id', 'name', 'phone', 'total_paid', 'total_debt', 'opening_balance'])
            ->keyBy('id');

        $items = [];
        $grandTotal = 0.0;
        $grandPaid = 0.0;
        $grandDue = 0.0;
        $totalInvoices = 0;

        foreach ($grouped as $g) {
            $sid = (int) $g->id;
            $count = (int) $g->purchases_count;
            $total = round((float) $g->total_purchases, 2);

            if ($sid === 1) {
                // Cash supplier settles immediately on invoice
                $paid = round((float) $g->inv_paid, 2);
                $due = 0.0;
            } elseif ($hasDates && isset($periodById[$sid])) {
                $paid = round((float) $periodById[$sid]['total_paid'], 2);
                $due = round((float) $periodById[$sid]['total_debt'], 2);
            } elseif (!$hasDates && isset($suppliersById[$sid])) {
                $paid = round((float) $suppliersById[$sid]->total_paid, 2);
                $due = round((float) $suppliersById[$sid]->total_debt, 2);
            } else {
                $paid = round((float) $g->inv_paid, 2);
                $due = round($total - $paid + ($applyOpening && isset($suppliersById[$sid]) ? (float) $suppliersById[$sid]->opening_balance : 0.0), 2);
            }

            $grandTotal += $total;
            $grandPaid += $paid;
            $grandDue += $due;
            $totalInvoices += $count;

            $items[] = [
                'supplier_id' => $sid,
                'supplier_name' => $g->name,
                'phone' => $g->phone,
                'purchases_count' => $count,
                'total_purchases' => $total,
                'total_paid' => $paid,
                'total_due' => $due,
            ];
        }

        return [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'suppliers_count' => count($items),
            'total_invoices' => $totalInvoices,
            'grand_total' => round($grandTotal, 2),
            'grand_paid' => round($grandPaid, 2),
            'grand_due' => round($grandDue, 2),
            'suppliers' => $items,
        ];
    }

    /**
     * Breakdown of sales per customer (invoice count, total sales, paid, remaining due).
     * Uses the unified ledger formula for non-walk-in customers; walk-in customer (id=1) settles on invoice.
     */
    public function customersSalesBreakdown(?string $dateFrom = null, ?string $dateTo = null): array
    {
        $invoicesQuery = DB::table('invoices as i')
            ->join('customers as c', 'c.id', '=', 'i.customer_id')
            ->whereNull('i.deleted_at');

        if ($dateFrom) {
            $invoicesQuery->where('i.created_at', '>=', $dateFrom . ' 00:00:00');
        }
        if ($dateTo) {
            $invoicesQuery->where('i.created_at', '<=', $dateTo . ' 23:59:59');
        }

        $grouped = $invoicesQuery
            ->groupBy('c.id', 'c.name', 'c.phone')
            ->selectRaw('c.id, c.name, c.phone, COUNT(*) AS invoices_count, COALESCE(SUM(i.total), 0) AS total_sales, COALESCE(SUM(i.paid_amount), 0) AS inv_paid')
            ->orderByDesc('total_sales')
            ->get();

        $applyOpening = $this->openingBalanceApplies($dateFrom);
        $hasDates = !empty($dateFrom) || !empty($dateTo);

        $periodById = [];
        if ($hasDates) {
            foreach ($this->periodDebtRows('customer', $dateFrom, $dateTo) as $row) {
                $periodById[(int) $row['id']] = $row;
            }
        }

        $customersById = DB::table('customers')
            ->get(['id', 'name', 'phone', 'total_paid', 'total_debt', 'opening_balance'])
            ->keyBy('id');

        $items = [];
        $grandTotal = 0.0;
        $grandPaid = 0.0;
        $grandDue = 0.0;
        $totalInvoices = 0;

        foreach ($grouped as $g) {
            $cid = (int) $g->id;
            $count = (int) $g->invoices_count;
            $total = round((float) $g->total_sales, 2);

            if ($cid === 1) {
                $paid = round((float) $g->inv_paid, 2);
                $due = 0.0;
            } elseif ($hasDates && isset($periodById[$cid])) {
                $paid = round((float) $periodById[$cid]['total_paid'], 2);
                $due = round((float) $periodById[$cid]['total_debt'], 2);
            } elseif (!$hasDates && isset($customersById[$cid])) {
                $paid = round((float) $customersById[$cid]->total_paid, 2);
                $due = round((float) $customersById[$cid]->total_debt, 2);
            } else {
                $paid = round((float) $g->inv_paid, 2);
                $due = round($total - $paid + ($applyOpening && isset($customersById[$cid]) ? (float) $customersById[$cid]->opening_balance : 0.0), 2);
            }

            $grandTotal += $total;
            $grandPaid += $paid;
            $grandDue += $due;
            $totalInvoices += $count;

            $items[] = [
                'customer_id' => $cid,
                'customer_name' => $g->name,
                'phone' => $g->phone,
                'invoices_count' => $count,
                'total_sales' => $total,
                'total_paid' => $paid,
                'total_due' => $due,
            ];
        }

        return [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'customers_count' => count($items),
            'total_invoices' => $totalInvoices,
            'grand_total' => round($grandTotal, 2),
            'grand_paid' => round($grandPaid, 2),
            'grand_due' => round($grandDue, 2),
            'customers' => $items,
        ];
    }

    /**
     * Breakdown of products sold in a period (optional seller/category filter).
     * When include_quantities is true, sorts by total_quantity descending.
     */
    public function soldProductsReport(array $filters): array
    {
        $dateFrom = $filters['date_from'] ?? null;
        $dateTo = $filters['date_to'] ?? null;
        $sellerName = $filters['salesperson_name'] ?? null;
        $categoryName = $filters['category_name'] ?? null;
        $includeQty = (bool) ($filters['include_quantities'] ?? false);
        $limit = max(1, min(100, (int) ($filters['limit'] ?? 50)));

        $query = DB::table('invoice_items as ii')
            ->join('invoices as i', 'i.id', '=', 'ii.invoice_id')
            ->join('products as p', 'p.id', '=', 'ii.product_id')
            ->join('categories as c', 'c.id', '=', 'p.category_id')
            ->whereNull('i.deleted_at');

        if ($dateFrom) {
            $query->where('i.created_at', '>=', $dateFrom . ' 00:00:00');
        }
        if ($dateTo) {
            $query->where('i.created_at', '<=', $dateTo . ' 23:59:59');
        }
        if ($sellerName) {
            $query->join('users as u', 'u.id', '=', 'i.user_id')
                ->where('u.name', $sellerName);
        }
        if ($categoryName) {
            $query->where('c.name', $categoryName);
        }

        $allRows = $query
            ->groupBy('p.id', 'p.name', 'c.name', 'c.unit')
            ->selectRaw(
                'p.id, p.name, c.name AS category, c.unit, ' .
                'COALESCE(SUM(ii.quantity), 0) AS total_quantity, ' .
                'COALESCE(SUM(ii.line_total), 0) AS total_sales, ' .
                'COUNT(DISTINCT i.id) AS invoices_count'
            )
            ->orderByDesc($includeQty ? 'total_quantity' : 'total_sales')
            ->get();

        $totalProductsCount = $allRows->count();
        $grandSales = round((float) $allRows->sum('total_sales'), 2);
        $grandQty = round((float) $allRows->sum('total_quantity'), 2);

        $items = $allRows->take($limit)->map(function ($r) {
            $qty = round((float) $r->total_quantity, 2);
            $sales = round((float) $r->total_sales, 2);

            return [
                'product_id' => (int) $r->id,
                'product_name' => $r->name,
                'category' => $r->category,
                'unit' => $r->unit,
                'total_quantity' => $qty,
                'total_sales' => $sales,
                'invoices_count' => (int) $r->invoices_count,
                'avg_unit_price' => $qty > 0 ? round($sales / $qty, 2) : 0.0,
            ];
        })->values()->all();

        return [
            'date_from' => $dateFrom,
            'date_to' => $dateTo,
            'include_quantities' => $includeQty,
            'products_count' => $totalProductsCount,
            'shown_count' => count($items),
            'grand_total_sales' => $grandSales,
            'grand_total_quantity' => $grandQty,
            'items' => $items,
        ];
    }

    /**
     * Product purchases report with per-supplier quantity & total cost breakdown.
     */
    public function productPurchases(int $productId, ?string $dateFrom = null, ?string $dateTo = null, ?string $supplierName = null): array
    {
        $product = DB::table('products as pr')
            ->join('categories as c', 'c.id', '=', 'pr.category_id')
            ->where('pr.id', $productId)
            ->first(['pr.id', 'pr.name', 'c.unit', 'c.name as category']);

        $query = DB::table('purchase_items as pi')
            ->join('purchases as p', 'p.id', '=', 'pi.purchase_id')
            ->join('suppliers as s', 's.id', '=', 'p.supplier_id')
            ->whereNull('p.deleted_at')
            ->where('pi.product_id', $productId);

        if ($dateFrom) {
            $query->where('p.created_at', '>=', $dateFrom . ' 00:00:00');
        }
        if ($dateTo) {
            $query->where('p.created_at', '<=', $dateTo . ' 23:59:59');
        }
        if ($supplierName) {
            $query->where('s.name', $supplierName);
        }

        $rows = $query
            ->groupBy('s.id', 's.name')
            ->selectRaw('s.id AS supplier_id, s.name AS supplier_name, COUNT(DISTINCT p.id) AS purchases_count, COALESCE(SUM(pi.quantity), 0) AS total_quantity, COALESCE(SUM(pi.line_total), 0) AS total_cost')
            ->orderByDesc('total_cost')
            ->get();

        $suppliers = [];
        $grandQty = 0.0;
        $grandCost = 0.0;
        $grandCount = 0;

        foreach ($rows as $r) {
            $qty = round((float) $r->total_quantity, 2);
            $cost = round((float) $r->total_cost, 2);
            $cnt = (int) $r->purchases_count;
            $grandQty += $qty;
            $grandCost += $cost;
            $grandCount += $cnt;

            $suppliers[] = [
                'supplier_id' => (int) $r->supplier_id,
                'supplier_name' => $r->supplier_name,
                'purchases_count' => $cnt,
                'total_quantity' => $qty,
                'total_cost' => $cost,
                'avg_unit_cost' => $qty > 0 ? round($cost / $qty, 2) : 0.0,
            ];
        }

        return [
            'product_name' => $product->name ?? '',
            'category' => $product->category ?? '',
            'unit' => $product->unit ?? '',
            'purchases_count' => $grandCount,
            'total_quantity' => round($grandQty, 2),
            'total_cost' => round($grandCost, 2),
            'avg_unit_cost' => $grandQty > 0 ? round($grandCost / $grandQty, 2) : 0.0,
            'suppliers' => $suppliers,
        ];
    }

    /**
     * Net profit summary reusing ReportRepository::dailyProfitSummary()
     * for 100% parity with /reports/profit-analysis.
     */
    public function profitSummary(?string $dateFrom = null, ?string $dateTo = null, ?int $productId = null): array
    {
        $coreRepo = app(\App\Repositories\Contracts\ReportRepositoryInterface::class);
        $dFrom = $dateFrom ?: now()->startOfMonth()->toDateString();
        $dTo = $dateTo ?: now()->endOfMonth()->toDateString();

        $raw = $coreRepo->dailyProfitSummary(
            dateFrom: $dFrom,
            dateTo: $dTo,
            filterProductIds: $productId ? [$productId] : null
        );

        $monthly = [];
        $totalNetSales = 0.0;
        $totalSales = 0.0;
        $totalReturns = 0.0;

        foreach ($raw['monthly'] ?? [] as $m) {
            $mNetSales = round((float) ($m['net_sales'] ?? 0), 2);
            $mSales = round((float) ($m['sales'] ?? 0), 2);
            $mReturns = round((float) ($m['returns'] ?? 0), 2);
            $totalNetSales += $mNetSales;
            $totalSales += $mSales;
            $totalReturns += $mReturns;

            $monthly[] = [
                'month' => $m['month'] ?? '',
                'sales' => $mSales,
                'returns' => $mReturns,
                'net_sales' => $mNetSales,
                'profit' => round((float) ($m['profit'] ?? $m['total'] ?? 0), 2),
                'days_count' => count($m['days'] ?? []),
            ];
        }

        $daysCount = count($raw['daily'] ?? []);
        $totalProfit = round((float) ($raw['total_profit'] ?? 0), 2);

        return [
            'date_from' => $dFrom,
            'date_to' => $dTo,
            'net_sales' => round($totalNetSales, 2),
            'total_sales' => round($totalSales, 2),
            'total_returns' => round($totalReturns, 2),
            'total_profit' => $totalProfit,
            'days_count' => $daysCount,
            'avg_daily_profit' => $daysCount > 0 ? round($totalProfit / $daysCount, 2) : 0.0,
            'monthly' => $monthly,
        ];
    }
}
