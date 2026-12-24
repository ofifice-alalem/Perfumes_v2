<?php

namespace App\Services\AiAssistant;

class SalesReportFormatter
{
    public function formatAmount(float|int|string|null $value): string
    {
        $num = (float) ($value ?? 0);
        $formatted = rtrim(rtrim(number_format($num, 2, '.', ','), '0'), '.');

        return "{$formatted} دينار";
    }

    public function getReportSubject(array $filters): string
    {
        if (!empty($filters['customer_name'])) {
            return "العميل {$filters['customer_name']}";
        }
        if (!empty($filters['salesperson_name'])) {
            return "البائع {$filters['salesperson_name']}";
        }
        if (!empty($filters['product_names'])) {
            return "المنتج {$filters['product_names']}";
        }
        if (!empty($filters['product_name'])) {
            return "المنتج {$filters['product_name']}";
        }
        if (!empty($filters['category_name'])) {
            return "فئة {$filters['category_name']}";
        }

        return 'المبيعات';
    }

    public function getReportPeriod(array $filters): string
    {
        if (!empty($filters['date_from']) && !empty($filters['date_to'])) {
            return " خلال الفترة من {$filters['date_from']} إلى {$filters['date_to']}";
        }

        return ' (كل الفترات - بدون فلتر تاريخ)';
    }

    private function paymentPhrase(?string $method): string
    {
        if (!$method) {
            return '';
        }
        $m = trim($method);
        if ($m === 'نقدي') {
            return ' للتحصيل النقدي';
        }
        if ($m === 'بطاقة') {
            return ' للتحصيل بالبطاقة';
        }
        if ($m === 'تحويل بنكي') {
            return ' للتحصيل بالتحويل البنكي';
        }

        return " لوسيلة الدفع {$m}";
    }

    public function formatSalesSummary(array $report, array $filters): string
    {
        $count = (int) ($report['invoices_count'] ?? 0);
        if ($count === 0) {
            return 'لم يتم العثور على فواتير مطابقة لمعايير البحث.';
        }

        $total = $report['total_sales'] ?? 0;
        $paid = $report['total_paid'] ?? 0;
        $due = $report['total_due'] ?? 0;
        $average = $report['average_invoice'] ?? 0;

        $subject = $this->getReportSubject($filters);
        $period = $this->getReportPeriod($filters);
        $payPhrase = $this->paymentPhrase($filters['payment_method_name'] ?? null);

        $lines = [
            "إليك ملخص {$subject}{$payPhrase}{$period}:",
            '',
            'إجمالي المبيعات: ' . $this->formatAmount($total),
            'عدد الفواتير: ' . number_format($count),
            'إجمالي المدفوع: ' . $this->formatAmount($paid),
            'إجمالي المتبقي: ' . $this->formatAmount($due),
            'متوسط الفاتورة: ' . $this->formatAmount($average),
            '',
        ];

        if ((float) $due > 0) {
            $lines[] = 'يوجد مبلغ مستحق قدره ' . $this->formatAmount($due) . " على {$subject}.";
            if ((float) $paid == 0.0) {
                $lines[] = 'لم يتم تسجيل أي مبلغ مدفوع في هذه الفواتير.';
            }
            if (!empty($filters['customer_name'])) {
                $lines[] = "هل تريد معرفة تفاصيل دين العميل {$filters['customer_name']}؟";
            } else {
                $lines[] = 'هل تريد معرفة تفاصيل المبالغ المتبقية؟';
            }
        } else {
            $lines[] = 'تم سداد كامل قيمة الفواتير، ولا يوجد مبلغ متبقٍ.';
        }

        return implode("\n", $lines);
    }

    public function formatSalesByPayment(array $rows, array $filters): string
    {
        if (empty($rows)) {
            return 'لم يتم العثور على بيانات مطابقة لمعايير البحث.';
        }

        $subject = $this->getReportSubject($filters);
        $period = $this->getReportPeriod($filters);
        $heading = $subject === 'المبيعات'
            ? "إليك تفصيل المبيعات حسب وسيلة الدفع{$period}:"
            : "إليك تفصيل مبيعات {$subject} حسب وسيلة الدفع{$period}:";

        $lines = [$heading, ''];
        $total = 0.0;

        foreach ($rows as $row) {
            $amount = (float) ($row['amount'] ?? 0);
            $total += $amount;
            $lines[] = "{$row['payment_method']}: " . $this->formatAmount($amount);
        }

        $lines[] = '';
        $lines[] = 'الإجمالي الكلي: ' . $this->formatAmount($total);

        return implode("\n", $lines);
    }

    public function formatProductSales(array $summary, array $filters): string
    {
        $count = (int) ($summary['invoices_count'] ?? 0);
        if ($count === 0) {
            return 'لم يتم العثور على فواتير تحتوي على هذا المنتج خلال الفترة المحددة.';
        }

        $productName = $filters['product_name'] ?? '';
        $period = $this->getReportPeriod($filters);

        $lines = [
            "ملخص مبيعات المنتج «{$productName}»{$period}:",
            '• إجمالي مبيعات الصنف: ' . $this->formatAmount($summary['product_total'] ?? 0),
            '• ورد في: ' . number_format($count) . ' فاتورة',
            '• إجمالي هذه الفواتير: ' . $this->formatAmount($summary['total_sales'] ?? 0),
        ];

        if ((float) ($summary['total_due'] ?? 0) > 0) {
            $lines[] = '• المتبقي الآجل: ' . $this->formatAmount($summary['total_due']);
        }

        return implode("\n", $lines);
    }

    public function formatSellersPaymentBreakdown(array $sellers, array $filters): string
    {
        if (empty($sellers)) {
            return 'لم يتم العثور على مبيعات للبائعين خلال الفترة المحددة.';
        }

        $period = $this->getReportPeriod($filters);
        $lines = ["تفصيل مبيعات البائعين حسب وسيلة الدفع{$period}:", ''];
        $grandTotal = 0.0;

        foreach ($sellers as $entry) {
            $grandTotal += (float) ($entry['total'] ?? 0);
            $lines[] = "• {$entry['seller']} ({$entry['invoices_count']} فاتورة) — الإجمالي: " . $this->formatAmount($entry['total'] ?? 0);
            foreach ($entry['methods'] ?? [] as $m) {
                if ((float) ($m['amount'] ?? 0) > 0) {
                    $lines[] = "   - {$m['payment_method']}: " . $this->formatAmount($m['amount']);
                }
            }
            $lines[] = '';
        }

        $lines[] = 'الإجمالي الكلي لكل البائعين: ' . $this->formatAmount($grandTotal);

        return implode("\n", $lines);
    }

    public function formatProductStock(array $stock): string
    {
        $unit = $stock['unit'] ? " {$stock['unit']}" : '';
        $qty = rtrim(rtrim(number_format((float) ($stock['stock'] ?? 0), 2, '.', ','), '0'), '.');
        $minQty = rtrim(rtrim(number_format((float) ($stock['min_stock'] ?? 0), 2, '.', ','), '0'), '.');
        $statusLabel = match ($stock['status'] ?? 'ok') {
            'critical' => 'نافد',
            'warning' => 'منخفض (وصل للحد الأدنى)',
            default => 'متوفر',
        };

        $lines = [
            "حالة مخزون المنتج «{$stock['name']}» ({$stock['category']}):",
            "• الرصيد الحالي: {$qty}{$unit} ({$statusLabel})",
            "• الحد الأدنى: {$minQty}{$unit}",
        ];

        if (!empty($stock['detailed'])) {
            if (($stock['cost_price'] ?? null) !== null) {
                $lines[] = '• سعر التكلفة: ' . $this->formatAmount($stock['cost_price']);
            }
            if (empty($stock['is_operational']) && ($stock['sale_price'] ?? null) !== null) {
                $lines[] = '• سعر البيع: ' . $this->formatAmount($stock['sale_price']);
            }
            if (($stock['stock_value'] ?? null) !== null) {
                $lines[] = '• قيمة الرصيد: ' . $this->formatAmount($stock['stock_value']);
            }
            $lines[] = '• صافي الأرباح: ' . $this->formatAmount($stock['profit'] ?? 0);
        }

        return implode("\n", $lines);
    }

    public function formatLowStock(array $report, array $filters = []): string
    {
        $items = $report['items'] ?? [];
        if (empty($items)) {
            return !empty($filters['category_name'])
                ? "لا توجد منتجات ناقصة أو نافدة في فئة «{$filters['category_name']}» حالياً."
                : 'ممتاز! لا توجد منتجات ناقصة أو نافدة في المخزون حالياً.';
        }

        $heading = !empty($filters['category_name'])
            ? "المنتجات الناقصة والنافدة في فئة «{$filters['category_name']}» ({$report['total_count']} منتج):"
            : "المنتجات الناقصة والنافدة في المخزون ({$report['total_count']} منتج):";

        $lines = [$heading, ''];
        foreach ($items as $item) {
            $unit = $item['unit'] ? " {$item['unit']}" : '';
            $qty = rtrim(rtrim(number_format((float) $item['stock'], 2, '.', ','), '0'), '.');
            $badge = $item['status'] === 'critical' ? 'نافد' : 'منخفض';
            $lines[] = "• {$item['name']} — {$qty}{$unit} ({$badge})";
        }

        return implode("\n", $lines);
    }

    public function formatCustomerDebts(array $report): string
    {
        $periodNote = (!empty($report['date_from']) && !empty($report['date_to']))
            ? $this->getReportPeriod(['date_from' => $report['date_from'], 'date_to' => $report['date_to']])
            : '';

        if (($report['mode'] ?? '') === 'single') {
            if (empty($report['found'])) {
                return "لم يتم العثور على العميل «{$report['query']}» في قاعدة البيانات.";
            }
            $c = $report['customer'];
            $lines = [
                "ملخص حساب العميل «{$c['name']}»{$periodNote}:",
                '• إجمالي الدين المستحق: ' . $this->formatAmount($c['total_debt']),
                '• إجمالي المشتريات: ' . $this->formatAmount($c['total_purchases']),
                '• إجمالي المدفوع: ' . $this->formatAmount($c['total_paid']),
            ];
            if (($c['unpaid_invoices_count'] ?? 0) > 0) {
                $lines[] = "• فواتير غير مسددة بالكامل: {$c['unpaid_invoices_count']} فاتورة";
            }

            return implode("\n", $lines);
        }

        if (($report['debtors_count'] ?? 0) === 0) {
            return $periodNote !== ''
                ? "لا توجد ديون مسجلة على العملاء{$periodNote}."
                : 'ممتاز! لا توجد ديون مستحقة على العملاء حالياً.';
        }

        $lines = [
            "ملخص ديون العملاء{$periodNote} ({$report['debtors_count']} عميل) — الإجمالي: " . $this->formatAmount($report['total_debt']),
            '',
        ];
        foreach ($report['items'] ?? [] as $item) {
            $lines[] = "• {$item['name']}: " . $this->formatAmount($item['total_debt']);
        }

        return implode("\n", $lines);
    }

    public function formatSupplierDebts(array $report): string
    {
        $periodNote = (!empty($report['date_from']) && !empty($report['date_to']))
            ? $this->getReportPeriod(['date_from' => $report['date_from'], 'date_to' => $report['date_to']])
            : '';

        if (($report['mode'] ?? '') === 'single') {
            if (empty($report['found'])) {
                return "لم يتم العثور على المورد «{$report['query']}» في قاعدة البيانات.";
            }
            $s = $report['supplier'];
            $lines = [
                "ملخص حساب المورد «{$s['name']}»{$periodNote}:",
                '• إجمالي المستحقات المتبقية: ' . $this->formatAmount($s['total_debt']),
                '• إجمالي المشتريات: ' . $this->formatAmount($s['total_purchases']),
                '• إجمالي المدفوع: ' . $this->formatAmount($s['total_paid']),
            ];
            if (($s['unpaid_purchases_count'] ?? 0) > 0) {
                $lines[] = "• فواتير شراء غير مسددة بالكامل: {$s['unpaid_purchases_count']} فاتورة";
            }

            return implode("\n", $lines);
        }

        if (($report['creditors_count'] ?? 0) === 0) {
            return $periodNote !== ''
                ? "لا توجد مستحقات متبقية للموردين{$periodNote}."
                : 'ممتاز! لا توجد مستحقات متبقية للموردين حالياً.';
        }

        $lines = [
            "ملخص مستحقات الموردين{$periodNote} ({$report['creditors_count']} مورد) — الإجمالي: " . $this->formatAmount($report['total_debt']),
            '',
        ];
        foreach ($report['items'] ?? [] as $item) {
            $lines[] = "• {$item['name']}: " . $this->formatAmount($item['total_debt']);
        }

        return implode("\n", $lines);
    }

    public function formatPurchasesSummary(array $report, array $filters): string
    {
        $count = (int) ($report['purchases_count'] ?? 0);
        if ($count === 0) {
            return 'لم يتم العثور على فواتير مشتريات مطابقة لمعايير البحث.';
        }

        $subject = !empty($filters['supplier_name'])
            ? "مشتريات المورد {$filters['supplier_name']}"
            : 'المشتريات';
        $period = $this->getReportPeriod($filters);

        $lines = [
            "ملخص {$subject}{$period}:",
            '',
            'إجمالي المشتريات: ' . $this->formatAmount($report['total_purchases'] ?? 0),
            'عدد فواتير الشراء: ' . number_format($count),
            'إجمالي المدفوع: ' . $this->formatAmount($report['total_paid'] ?? 0),
            'إجمالي المتبقي: ' . $this->formatAmount($report['total_due'] ?? 0),
            'متوسط الفاتورة: ' . $this->formatAmount($report['average_purchase'] ?? 0),
        ];

        return implode("\n", $lines);
    }

    public function formatSuppliersPurchasesBreakdown(array $report, array $filters): string
    {
        $suppliers = $report['suppliers'] ?? [];
        if (empty($suppliers)) {
            return 'لم يتم العثور على فواتير مشتريات خلال الفترة المحددة.';
        }

        $period = $this->getReportPeriod($filters);
        $lines = [
            "تفصيل مشتريات الموردين{$period}:",
            '',
        ];

        foreach ($suppliers as $s) {
            $lines[] = "• {$s['supplier_name']} ({$s['purchases_count']} فاتورة) — الإجمالي: "
                . $this->formatAmount($s['total_purchases'])
                . ' | المدفوع: ' . $this->formatAmount($s['total_paid'])
                . ' | المتبقي: ' . $this->formatAmount($s['total_due']);
        }

        $lines[] = '';
        $lines[] = 'الإجمالي الكلي لكل الموردين: ' . $this->formatAmount($report['grand_total'] ?? 0);

        return implode("\n", $lines);
    }

    public function formatCustomersSalesBreakdown(array $report, array $filters): string
    {
        $customers = $report['customers'] ?? [];
        if (empty($customers)) {
            return 'لم يتم العثور على فواتير مبيعات خلال الفترة المحددة.';
        }

        $period = $this->getReportPeriod($filters);
        $lines = [
            "تفصيل مبيعات العملاء{$period}:",
            '',
        ];

        foreach ($customers as $c) {
            $lines[] = "• {$c['customer_name']} ({$c['invoices_count']} فاتورة) — الإجمالي: "
                . $this->formatAmount($c['total_sales'])
                . ' | المدفوع: ' . $this->formatAmount($c['total_paid'])
                . ' | المتبقي: ' . $this->formatAmount($c['total_due']);
        }

        $lines[] = '';
        $lines[] = 'الإجمالي الكلي لكل العملاء: ' . $this->formatAmount($report['grand_total'] ?? 0);

        return implode("\n", $lines);
    }

    public function formatSoldProducts(array $report, array $filters): string
    {
        $items = $report['items'] ?? [];
        if (empty($items)) {
            return 'لم يتم العثور على منتجات مباعة خلال الفترة المحددة.';
        }

        $period = $this->getReportPeriod($filters);
        $sellerNote = !empty($filters['salesperson_name']) ? " للبائع «{$filters['salesperson_name']}»" : '';
        $includeQty = !empty($report['include_quantities']);

        $heading = $includeQty
            ? "الكميات والمنتجات المباعة{$sellerNote}{$period} ({$report['products_count']} منتج):"
            : "المنتجات المباعة{$sellerNote}{$period} ({$report['products_count']} منتج):";

        $lines = [$heading, ''];
        foreach ($items as $item) {
            $unit = !empty($item['unit']) ? " {$item['unit']}" : '';
            $qty = rtrim(rtrim(number_format((float) $item['total_quantity'], 2, '.', ','), '0'), '.');
            if ($includeQty) {
                $lines[] = "• {$item['product_name']} — الكمية: {$qty}{$unit} | المبيعات: " . $this->formatAmount($item['total_sales']);
            } else {
                $lines[] = "• {$item['product_name']} ({$item['invoices_count']} فاتورة) — " . $this->formatAmount($item['total_sales']);
            }
        }

        $lines[] = '';
        $lines[] = 'إجمالي المبيعات: ' . $this->formatAmount($report['grand_total_sales'] ?? 0);

        return implode("\n", $lines);
    }

    public function formatProductPurchases(array $report, array $filters): string
    {
        $count = (int) ($report['purchases_count'] ?? 0);
        if ($count === 0) {
            return 'لم يتم العثور على فواتير شراء تحتوي على هذا المنتج خلال الفترة المحددة.';
        }

        $unit = !empty($report['unit']) ? " {$report['unit']}" : '';
        $qty = rtrim(rtrim(number_format((float) ($report['total_quantity'] ?? 0), 2, '.', ','), '0'), '.');
        $period = $this->getReportPeriod($filters);
        $supplierNote = !empty($filters['supplier_name']) ? " من المورد «{$filters['supplier_name']}»" : '';

        $lines = [
            "مشتريات المنتج «{$report['product_name']}»{$supplierNote}{$period}:",
            "• إجمالي الكمية المشتراة: {$qty}{$unit}",
            '• إجمالي التكلفة: ' . $this->formatAmount($report['total_cost'] ?? 0),
            '• عدد فواتير الشراء: ' . number_format($count),
            '• متوسط تكلفة الوحدة: ' . $this->formatAmount($report['avg_unit_cost'] ?? 0),
        ];

        if (!empty($report['suppliers'])) {
            $lines[] = '';
            $lines[] = 'التفصيل حسب المورد:';
            foreach ($report['suppliers'] as $s) {
                $sq = rtrim(rtrim(number_format((float) $s['total_quantity'], 2, '.', ','), '0'), '.');
                $lines[] = "• {$s['supplier_name']} ({$s['purchases_count']} فاتورة): {$sq}{$unit} — " . $this->formatAmount($s['total_cost']);
            }
        }

        return implode("\n", $lines);
    }

    public function formatProfitSummary(array $report, array $filters): string
    {
        $subject = !empty($filters['product_name'])
            ? "صافي أرباح المنتج «{$filters['product_name']}»"
            : 'صافي الأرباح';
        $period = " خلال الفترة من {$report['date_from']} إلى {$report['date_to']}";

        $lines = [
            "{$subject}{$period}:",
            '• صافي البيع: ' . $this->formatAmount($report['net_sales'] ?? 0),
            '• صافي الربح الإجمالي: ' . $this->formatAmount($report['total_profit'] ?? 0),
            '• عدد أيام التداول: ' . number_format((int) ($report['days_count'] ?? 0)) . ' يوم',
            '• متوسط الربح اليومي: ' . $this->formatAmount($report['avg_daily_profit'] ?? 0),
        ];

        return implode("\n", $lines);
    }
}
