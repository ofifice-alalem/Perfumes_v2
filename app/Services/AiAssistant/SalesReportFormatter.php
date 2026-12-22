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
}
