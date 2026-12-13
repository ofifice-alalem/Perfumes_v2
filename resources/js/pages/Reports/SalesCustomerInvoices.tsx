import React, { useState, useEffect } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { PdfExportButton } from '@/components/ui/PdfExportButton';
import { ExportButton } from '@/components/ui/ExportButton';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    Users,
    SlidersHorizontal,
    ChevronDown,
    ChevronUp,
    ArrowRight,
    Package,
    Star,
    RotateCcw,
    Download,
    Receipt,
    FileText,
    CreditCard,
    Calendar,
} from 'lucide-react';
import {
    SalesCustomerInvoicesFilterDrawer,
    type FilterOption,
} from './components/SalesCustomerInvoicesFilterDrawer';

interface InvoiceItem {
    product_name: string;
    quantity: number;
    unit_price: number;
    count: number;
    line_total: number;
    is_matched?: boolean;
}

interface Invoice {
    id: number;
    invoice_number?: string;
    total: number;
    paid_amount?: number;
    due_amount?: number;
    date: string;
    items: InvoiceItem[];
}

interface CustomerEntry {
    customer_id: number;
    customer_name: string;
    invoice_count: number;
    total_amount: number;
    total_paid?: number;
    total_due?: number;
    matched_total?: number;
    has_matched?: boolean;
    invoices: Invoice[];
}

interface PaymentMethodBreakdown {
    id: number;
    name: string;
    total_amount: number;
    count: number;
    percentage: number;
}

interface Props {
    users: FilterOption[];
    customers: FilterOption[];
    paymentMethods: FilterOption[];
    categories: FilterOption[];
    products: FilterOption[];
    filters: {
        dateFrom: string | null;
        dateTo: string | null;
        userId: number | null;
        customerId: number | null;
        paymentMethodId: number | null;
        categoryId: number | null;
        productIds?: number[];
        searchName?: string | null;
    };
    data: CustomerEntry[];
    paymentMethodsBreakdown?: PaymentMethodBreakdown[];
    includedProducts?: FilterOption[];
}

export default function SalesCustomerInvoices({
    users,
    customers,
    paymentMethods,
    categories,
    products,
    filters,
    data,
    paymentMethodsBreakdown = [],
    includedProducts = [],
}: Props) {
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');
    const [userId, setUserId] = useState(filters.userId ? String(filters.userId) : '');
    const [customerId, setCustomerId] = useState(filters.customerId ? String(filters.customerId) : '');
    const [paymentMethodId, setPaymentMethodId] = useState(filters.paymentMethodId ? String(filters.paymentMethodId) : '');
    const [categoryId, setCategoryId] = useState(filters.categoryId ? String(filters.categoryId) : '');
    const [multiSearch, setMultiSearch] = useState<string[]>([
        ...(filters.productIds?.map(String) ?? []),
        ...(filters.searchName ? filters.searchName.split(',').map((s) => s.trim()).filter(Boolean) : []),
    ]);
    const [expandedCustomers, setExpandedCustomers] = useState<Set<number>>(new Set());
    const [expandedInvoices, setExpandedInvoices] = useState<Set<number>>(new Set());

    // Dynamic Pagination State per Customer
    const [customerInvoicesMap, setCustomerInvoicesMap] = useState<Record<number, Invoice[]>>(() => {
        const map: Record<number, Invoice[]> = {};
        data.forEach((c) => {
            map[c.customer_id] = c.invoices ?? [];
        });
        return map;
    });

    const [customerHasMoreMap, setCustomerHasMoreMap] = useState<Record<number, boolean>>(() => {
        const map: Record<number, boolean> = {};
        data.forEach((c) => {
            map[c.customer_id] = (c.invoices?.length ?? 0) < c.invoice_count;
        });
        return map;
    });

    const [loadingCustomerMap, setLoadingCustomerMap] = useState<Record<number, boolean>>({});

    useEffect(() => {
        const map: Record<number, Invoice[]> = {};
        const hasMoreMap: Record<number, boolean> = {};
        data.forEach((c) => {
            map[c.customer_id] = c.invoices ?? [];
            hasMoreMap[c.customer_id] = (c.invoices?.length ?? 0) < c.invoice_count;
        });
        setCustomerInvoicesMap(map);
        setCustomerHasMoreMap(hasMoreMap);
    }, [data]);

    const getSearchParams = () => {
        const prodIds = multiSearch.filter((s) => s !== '' && !Number.isNaN(Number(s)));
        const sName = multiSearch.filter((s) => s.trim() !== '' && Number.isNaN(Number(s))).join(',');
        return { prodIds, sName };
    };

    async function handleLoadMoreInvoices(customer: CustomerEntry) {
        const cid = customer.customer_id;
        if (loadingCustomerMap[cid]) return;

        const currentInvoices = customerInvoicesMap[cid] || customer.invoices || [];
        const offset = currentInvoices.length;

        setLoadingCustomerMap((prev) => ({ ...prev, [cid]: true }));

        try {
            const params = new URLSearchParams();
            params.append('customer_id', String(cid));
            params.append('offset', String(offset));
            params.append('limit', '30');
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);
            if (userId) params.append('user_id', userId);
            if (paymentMethodId) params.append('payment_method_id', paymentMethodId);
            if (categoryId) params.append('category_id', categoryId);
            const { prodIds, sName } = getSearchParams();
            if (prodIds.length > 0) params.append('product_ids', prodIds.join(','));
            if (sName) params.append('search_name', sName);

            const res = await fetch(`/reports/sales/customer-invoices/load-more?${params.toString()}`);
            if (!res.ok) throw new Error('Failed to load more');

            const json = await res.json();
            const newInvoices: Invoice[] = json.invoices || [];

            setCustomerInvoicesMap((prev) => {
                const existing = prev[cid] || customer.invoices || [];
                return {
                    ...prev,
                    [cid]: [...existing, ...newInvoices],
                };
            });

            setCustomerHasMoreMap((prev) => ({
                ...prev,
                [cid]: json.has_more ?? false,
            }));
        } catch (e) {
            console.error('Error loading more customer invoices:', e);
        } finally {
            setLoadingCustomerMap((prev) => ({ ...prev, [cid]: false }));
        }
    }

    const activeFilterCount =
        (dateFrom ? 1 : 0) +
        (dateTo ? 1 : 0) +
        (userId ? 1 : 0) +
        (customerId ? 1 : 0) +
        (paymentMethodId ? 1 : 0) +
        (categoryId ? 1 : 0) +
        (multiSearch.length > 0 ? 1 : 0);

    function toggleCustomer(id: number) {
        setExpandedCustomers((prev) => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    }

    function toggleInvoice(id: number) {
        setExpandedInvoices((prev) => {
            const next = new Set(prev);
            next.has(id) ? next.delete(id) : next.add(id);
            return next;
        });
    }

    function buildParams() {
        const p: Record<string, string> = {};
        if (dateFrom) p.date_from = dateFrom;
        if (dateTo) p.date_to = dateTo;
        if (userId) p.user_id = userId;
        if (customerId) p.customer_id = customerId;
        if (paymentMethodId) p.payment_method_id = paymentMethodId;
        if (categoryId) p.category_id = categoryId;
        const { prodIds, sName } = getSearchParams();
        if (prodIds.length > 0) p.product_ids = prodIds.join(',');
        if (sName) p.search_name = sName;
        return p;
    }

    function search() {
        router.get('/reports/sales/customer-invoices', buildParams(), { preserveScroll: true });
    }

    function reset() {
        setDateFrom('');
        setDateTo('');
        setUserId('');
        setCustomerId('');
        setPaymentMethodId('');
        setCategoryId('');
        setMultiSearch([]);
        router.get('/reports/sales/customer-invoices', {}, { preserveScroll: true });
    }

    function buildExportUrl(format: 'excel' | 'pdf') {
        const params = new URLSearchParams(buildParams());
        const qs = params.toString();
        return `/reports/sales/customer-invoices/${format}${qs ? `?${qs}` : ''}`;
    }

    const grandTotal = data.reduce((s, c) => s + c.total_amount, 0);
    const grandCount = data.reduce((s, c) => s + c.invoice_count, 0);
    const grandPaid = data.reduce((s, c) => s + (c.total_paid || 0), 0);
    const grandDue = data.reduce((s, c) => s + (c.total_due || 0), 0);
    const avgInvoice = grandCount > 0 ? grandTotal / grandCount : 0;
    const paidPct = grandTotal > 0 ? ((grandPaid / grandTotal) * 100).toFixed(1) : '0.0';
    const duePct = grandTotal > 0 ? ((grandDue / grandTotal) * 100).toFixed(1) : '0.0';

    const hasMatchedItems = data.some(
        (c) => c.has_matched ?? c.invoices.some((inv) => inv.items.some((item) => item.is_matched))
    );
    const matchedTotal = data.reduce(
        (sum, customer) =>
            sum +
            (customer.matched_total ??
                customer.invoices.reduce(
                    (invSum, inv) =>
                        invSum +
                        inv.items.reduce(
                            (itemSum, item) =>
                                itemSum + (item.is_matched ? Number(item.line_total) : 0),
                            0
                        ),
                    0
                )),
        0
    );

    return (
        <AppShell pageTitle="فواتير العملاء التفصيلية">
            <Head title="فواتير العملاء التفصيلية" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6" dir="rtl">
                {/* Top Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <Link
                                href="/reports/sales"
                                title="العودة إلى تقرير المبيعات"
                                aria-label="العودة إلى تقرير المبيعات"
                                className={cn(
                                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                                    'modern:h-10 modern:w-10 modern:px-0 shrink-0'
                                )}
                            >
                                <ArrowRight className="w-5 h-5 modern:w-4 modern:h-4" />
                            </Link>
                            <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <Users className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-xl sm:text-2xl modern:text-xl font-black text-foreground truncate">
                                    فواتير العملاء التفصيلية
                                </h1>
                                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                                    استعراض وتفصيل الفواتير والمنتجات لكل عميل مع التصفية المتقدمة
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => setIsFilterOpen(true)}
                                className={cn(
                                    buttonVariants({
                                        variant: activeFilterCount > 0 ? 'dashboard-soft' : 'dashboard-primary',
                                        size: 'dashboard-sm',
                                    }),
                                    'cursor-pointer'
                                )}
                            >
                                <SlidersHorizontal className="w-4 h-4" />
                                <span>تصفية وفلترة</span>
                                {activeFilterCount > 0 && (
                                    <span className="px-2 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-xs font-black">
                                        {activeFilterCount}
                                    </span>
                                )}
                            </button>

                            <ExportButton href={buildExportUrl('excel')} format="excel" />
                            <PdfExportButton
                                href={buildExportUrl('pdf')}
                                excelHref={buildExportUrl('excel')}
                                totalCount={grandCount}
                            />
                        </div>
                    </div>
                </SpatialCard>

                {/* Included Products Tag Card */}
                {includedProducts.length > 0 && (
                    <SpatialCard hideHeader className="border-primary/20 bg-primary/5">
                        <div className="flex items-center gap-2 text-xs font-extrabold text-primary mb-2.5">
                            <Package className="w-4 h-4" />
                            <span>المنتجات المشمولة في البحث ({formatQuantity(includedProducts.length)}):</span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {includedProducts.map((p) => (
                                <span
                                    key={p.id}
                                    className="px-3 py-1 rounded-badge bg-card border border-primary/20 text-xs font-bold text-foreground shadow-sm"
                                >
                                    {p.name}
                                </span>
                            ))}
                        </div>
                    </SpatialCard>
                )}

                {/* KPI Overview Section: 7 cols Financial Summary + 5 cols Payment Methods Breakdown */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 modern:gap-4">
                    {/* 7 columns: Core Financial Summary */}
                    <SpatialCard hideHeader className="xl:col-span-7 flex flex-col justify-between">
                        <div className="flex flex-col justify-between h-full text-start">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-badge bg-primary shrink-0" />
                                    <h2 className="text-sm font-black text-foreground">الملخص المالي لفواتير العملاء</h2>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {(dateFrom || dateTo) && (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-surface-subtle border border-borderSubtle px-2.5 py-1 rounded-badge font-number">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {dateFrom || 'البداية'} — {dateTo || 'الآن'}
                                        </span>
                                    )}
                                    <span className="px-2.5 py-1 rounded-badge bg-primary/15 text-primary text-xs font-black border border-primary/25 font-number">
                                        {formatQuantity(data.length)} عملاء
                                    </span>
                                </div>
                            </div>

                            {/* Hero Metric */}
                            <div className="mb-6">
                                <p className="text-xs font-bold text-muted-foreground mb-1">إجمالي مبيعات العملاء</p>
                                <div className="flex items-baseline gap-2.5 flex-wrap">
                                    <span className="text-4xl sm:text-5xl font-black text-foreground tracking-tight font-number">
                                        {formatMoney(grandTotal)}
                                    </span>
                                    <span className="text-lg font-extrabold text-muted-foreground">{CURRENCY_LABEL}</span>
                                </div>
                                <p className="text-xs font-semibold text-muted-foreground mt-1.5 font-number">
                                    إجمالي الفواتير الصادرة: {formatQuantity(grandCount)} فاتورة
                                </p>
                            </div>

                            {/* Paid vs Due Ratio */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                                <div className="p-4 rounded-control bg-success/[0.04] dark:bg-success/[0.06] border-2 border-success/60 dark:border-success/70 shadow-sm">
                                    <div className="flex items-center justify-between mb-2 gap-2">
                                        <span className="text-sm font-black text-success">المبالغ المحصّلة (المدفوع)</span>
                                        <span className="text-sm font-black bg-success text-success-foreground px-3 py-0.5 rounded-badge font-number shadow-sm">
                                            {paidPct}%
                                        </span>
                                    </div>
                                    <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                                        {formatMoney(grandPaid)}{' '}
                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </div>
                                </div>

                                <div className="p-4 rounded-control bg-destructive/[0.04] dark:bg-destructive/[0.06] border-2 border-destructive/60 dark:border-destructive/70 shadow-sm">
                                    <div className="flex items-center justify-between mb-2 gap-2">
                                        <span className="text-sm font-black text-destructive">المتبقي الآجل (الديون)</span>
                                        <span className="text-sm font-black bg-destructive text-destructive-foreground px-3 py-0.5 rounded-badge font-number shadow-sm">
                                            {duePct}%
                                        </span>
                                    </div>
                                    <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                                        {formatMoney(grandDue)}{' '}
                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Quick Bottom Insights Strip */}
                            <div className="grid grid-cols-3 gap-3 pt-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    <span className="text-xs font-bold text-muted-foreground block mb-1">متوسط الفاتورة</span>
                                    <span className="text-lg font-black text-foreground font-number">
                                        {formatMoney(avgInvoice)}{' '}
                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </span>
                                </div>
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    <span className="text-xs font-bold text-muted-foreground block mb-1">نسبة التحصيل</span>
                                    <span className="text-lg font-black text-success font-number">{paidPct}%</span>
                                </div>
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    {hasMatchedItems ? (
                                        <>
                                            <span className="text-xs font-bold text-warning flex items-center justify-center gap-1 mb-1">
                                                <Star className="w-3.5 h-3.5 fill-warning" /> نتائج البحث
                                            </span>
                                            <span className="text-lg font-black text-warning font-number">
                                                {formatMoney(matchedTotal)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            <span className="text-xs font-bold text-muted-foreground block mb-1">فواتير / عميل</span>
                                            <span className="text-lg font-black text-foreground font-number">
                                                {(grandCount / (data.length || 1)).toFixed(1)}
                                            </span>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </SpatialCard>

                    {/* 5 columns: Payment Methods Breakdown */}
                    <SpatialCard hideHeader className="xl:col-span-5 flex flex-col justify-between">
                        <div className="flex flex-col justify-between h-full text-start gap-4">
                            <div className="flex-1 flex flex-col">
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-9 h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                            <CreditCard className="w-4 h-4" />
                                        </div>
                                        <h2 className="text-base font-black text-foreground">تفصيل وسائل الدفع والتحصيل</h2>
                                    </div>
                                    <span className="text-xs font-extrabold px-2.5 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-muted-foreground font-number">
                                        {formatQuantity(paymentMethodsBreakdown.length)} وسائل
                                    </span>
                                </div>

                                {paymentMethodsBreakdown.length > 0 ? (
                                    <div className="flex-1 flex flex-col justify-evenly gap-3 max-h-[300px] overflow-y-auto pl-1">
                                        {paymentMethodsBreakdown.map((pm, index) => (
                                            <div
                                                key={pm.id || index}
                                                className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle space-y-2.5"
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <span className="font-black text-sm text-foreground truncate">{pm.name}</span>
                                                        <span className="text-xs font-bold text-muted-foreground shrink-0 font-number">
                                                            ({formatQuantity(pm.count)} عملية)
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <span className="text-sm font-black text-foreground font-number">
                                                            {formatMoney(pm.total_amount)} {CURRENCY_LABEL}
                                                        </span>
                                                        <span className="px-2.5 py-0.5 rounded-badge bg-primary text-primary-foreground font-black text-xs font-number shadow-sm">
                                                            {pm.percentage}%
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="h-2.5 w-full bg-black/10 dark:bg-white/10 modern:bg-muted legacy:rounded-full modern:rounded-badge overflow-hidden">
                                                    <div
                                                        className="h-full bg-primary legacy:rounded-full modern:rounded-badge transition-all duration-500"
                                                        style={{ width: `${Math.min(100, Math.max(0, pm.percentage))}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <div className="py-12 text-center text-muted-foreground text-sm font-semibold">
                                        لا توجد عمليات دفع مسجلة للفواتير المحددة
                                    </div>
                                )}
                            </div>

                            <div className="pt-3.5 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex items-center justify-between text-sm font-bold text-muted-foreground">
                                <span>إجمالي المدفوعات الموزعة</span>
                                <span className="text-base font-black text-foreground font-number">
                                    {formatMoney(grandPaid)} {CURRENCY_LABEL}
                                </span>
                            </div>
                        </div>
                    </SpatialCard>
                </div>

                {/* Main Customers Accordion & Invoices List */}
                <SpatialCard hideHeader>
                    <div className="pb-5 mb-5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                <Users className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-black text-foreground">
                                    جدول ديون وفواتير العملاء ({formatQuantity(data.length)} عميل)
                                </h2>
                                <p className="text-xs font-medium text-muted-foreground mt-0.5">
                                    اضغط على أي عميل لعرض فواتيره وتفاصيل الأصناف داخل كل فاتورة
                                </p>
                            </div>
                        </div>
                    </div>

                    {data.length === 0 ? (
                        <div className="py-16 text-center text-muted-foreground font-semibold text-sm flex flex-col items-center gap-2">
                            <Users className="w-12 h-12 opacity-30" />
                            <span>لا توجد بيانات مطابقة لخيارات البحث</span>
                        </div>
                    ) : (
                        <DashboardDataTable
                            minWidthClass="min-w-[680px]"
                            headerRow={
                                <>
                                    <th className="py-3.5 px-4 text-start">العميل</th>
                                    <th className="py-3.5 px-4 text-center border-s border-borderSubtle">الفواتير</th>
                                    <th className="py-3.5 px-4 text-end border-s border-borderSubtle">المدفوع</th>
                                    <th className="py-3.5 px-4 text-end border-s border-borderSubtle">المتبقي</th>
                                    <th className="py-3.5 px-4 text-end border-s border-borderSubtle">الإجمالي</th>
                                </>
                            }
                        >
                            {data.map((customer) => {
                                const isCustomerExpanded = expandedCustomers.has(customer.customer_id);
                                const loadedInvoices = customerInvoicesMap[customer.customer_id] || customer.invoices || [];
                                const hasMore =
                                    customerHasMoreMap[customer.customer_id] ||
                                    loadedInvoices.length < customer.invoice_count;

                                return (
                                    <React.Fragment key={customer.customer_id}>
                                        {/* Customer Row */}
                                        <tr
                                            onClick={() => toggleCustomer(customer.customer_id)}
                                            className={cn(
                                                'cursor-pointer transition-colors',
                                                isCustomerExpanded
                                                    ? 'bg-primary/5 dark:bg-primary/10 hover:bg-primary/10 dark:hover:bg-primary/15'
                                                    : 'hover:bg-primary/10 dark:hover:bg-primary/15'
                                            )}
                                        >
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <span
                                                        className={cn(
                                                            'w-8 h-8 rounded-control flex items-center justify-center transition-colors shrink-0 border',
                                                            isCustomerExpanded
                                                                ? 'bg-primary text-primary-foreground border-primary'
                                                                : 'bg-surface-subtle text-muted-foreground border-borderSubtle'
                                                        )}
                                                    >
                                                        {isCustomerExpanded ? (
                                                            <ChevronUp className="w-4 h-4" />
                                                        ) : (
                                                            <ChevronDown className="w-4 h-4" />
                                                        )}
                                                    </span>
                                                    <span className="font-black text-sm sm:text-base text-foreground truncate">
                                                        {customer.customer_name}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4 text-center border-s border-borderSubtle text-sm font-bold text-muted-foreground font-number whitespace-nowrap">
                                                {formatQuantity(customer.invoice_count)}
                                            </td>
                                            <td className="py-3.5 px-4 text-end border-s border-borderSubtle text-sm sm:text-base font-black text-success font-number whitespace-nowrap">
                                                {customer.total_paid !== undefined
                                                    ? `${formatMoney(customer.total_paid)} ${CURRENCY_LABEL}`
                                                    : '—'}
                                            </td>
                                            <td
                                                className={cn(
                                                    'py-3.5 px-4 text-end border-s border-borderSubtle text-sm sm:text-base font-black font-number whitespace-nowrap',
                                                    (customer.total_due ?? 0) > 0
                                                        ? 'text-destructive'
                                                        : 'text-muted-foreground'
                                                )}
                                            >
                                                {customer.total_due !== undefined
                                                    ? `${formatMoney(customer.total_due)} ${CURRENCY_LABEL}`
                                                    : '—'}
                                            </td>
                                            <td className="py-3.5 px-4 text-end border-s border-borderSubtle text-sm sm:text-base font-black text-foreground font-number whitespace-nowrap">
                                                {formatMoney(customer.total_amount)} {CURRENCY_LABEL}
                                            </td>
                                        </tr>

                                        {/* Expanded Customer Invoices */}
                                        {isCustomerExpanded && (
                                            <tr>
                                                <td colSpan={5} className="p-3 sm:p-5 bg-surface-subtle/50 border-t border-borderSubtle space-y-4">
                                                    <div className="space-y-4">
                                                        <DashboardDataTable
                                                            headerRow={
                                                                <>
                                                                    <th className="py-3 px-4 text-start">رقم الفاتورة</th>
                                                                    <th className="py-3 px-4 text-start border-s border-borderSubtle">التاريخ</th>
                                                                    <th className="py-3 px-4 text-end border-s border-borderSubtle">الإجمالي</th>
                                                                    <th className="py-3 px-4 text-center border-s border-borderSubtle">التفاصيل</th>
                                                                </>
                                                            }
                                                        >
                                                            {loadedInvoices.map((inv) => {
                                                                const isInvoiceExpanded = expandedInvoices.has(inv.id);
                                                                return (
                                                                    <React.Fragment key={inv.id}>
                                                                        <tr className="hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors">
                                                                            <td className="py-3.5 px-4 font-black text-primary font-number">
                                                                                <div className="flex items-center gap-2">
                                                                                    <Receipt className="w-4 h-4 text-primary/70 shrink-0" />
                                                                                    <span>#{inv.invoice_number || inv.id}</span>
                                                                                </div>
                                                                            </td>
                                                                            <td className="py-3.5 px-4 border-s border-borderSubtle text-sm font-bold text-muted-foreground font-number whitespace-nowrap">
                                                                                {inv.date ? inv.date.substring(0, 10) : '—'}
                                                                            </td>
                                                                            <td className="py-3.5 px-4 border-s border-borderSubtle text-end font-black text-foreground text-sm font-number whitespace-nowrap">
                                                                                {formatMoney(inv.total)} {CURRENCY_LABEL}
                                                                            </td>
                                                                            <td className="py-3.5 px-4 border-s border-borderSubtle text-center whitespace-nowrap">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => toggleInvoice(inv.id)}
                                                                                    className={cn(
                                                                                        buttonVariants({
                                                                                            variant: isInvoiceExpanded
                                                                                                ? 'dashboard-primary'
                                                                                                : 'dashboard-soft',
                                                                                            size: 'dashboard-xs',
                                                                                        }),
                                                                                        'gap-1.5 cursor-pointer'
                                                                                    )}
                                                                                >
                                                                                    {isInvoiceExpanded ? (
                                                                                        <ChevronUp className="w-3.5 h-3.5" />
                                                                                    ) : (
                                                                                        <ChevronDown className="w-3.5 h-3.5" />
                                                                                    )}
                                                                                    <span>{isInvoiceExpanded ? 'إخفاء الأصناف' : 'عرض الأصناف'}</span>
                                                                                    <span className="font-number">({inv.items?.length || 0})</span>
                                                                                </button>
                                                                            </td>
                                                                        </tr>

                                                                        {isInvoiceExpanded && (
                                                                            <tr>
                                                                                <td colSpan={4} className="p-3 sm:p-4 bg-surface-subtle/70">
                                                                                    <div className="rounded-control border border-borderSubtle bg-card overflow-hidden">
                                                                                        <div className="px-4 py-2.5 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between gap-2">
                                                                                            <div className="flex items-center gap-2 text-sm font-black text-foreground">
                                                                                                <FileText className="w-4 h-4 text-primary" />
                                                                                                <span>
                                                                                                    أصناف الفاتورة #{inv.invoice_number || inv.id}
                                                                                                </span>
                                                                                            </div>
                                                                                            <span className="text-xs font-bold text-muted-foreground font-number">
                                                                                                {formatQuantity(inv.items?.length || 0)} أصناف
                                                                                            </span>
                                                                                        </div>

                                                                                        <div className="overflow-x-auto">
                                                                                            <table className="w-full text-start border-collapse min-w-[520px]">
                                                                                                <thead>
                                                                                                    <tr className="border-b border-borderSubtle bg-surface-subtle/50 text-xs font-black text-muted-foreground">
                                                                                                        <th className="py-2.5 px-4 text-start">الصنف</th>
                                                                                                        <th className="py-2.5 px-3 text-center border-s border-borderSubtle">العدد</th>
                                                                                                        <th className="py-2.5 px-3 text-center border-s border-borderSubtle">الكمية</th>
                                                                                                        <th className="py-2.5 px-3 text-end border-s border-borderSubtle">السعر الفردي</th>
                                                                                                        <th className="py-2.5 px-4 text-end border-s border-borderSubtle">الإجمالي</th>
                                                                                                    </tr>
                                                                                                </thead>
                                                                                                <tbody className="divide-y divide-borderSubtle text-sm">
                                                                                                    {inv.items.map((item, idx) => (
                                                                                                        <tr
                                                                                                            key={idx}
                                                                                                            className={cn(
                                                                                                                'transition-colors',
                                                                                                                item.is_matched
                                                                                                                    ? 'bg-warning/10 dark:bg-warning/15 hover:bg-warning/20 dark:hover:bg-warning/25'
                                                                                                                    : 'hover:bg-primary/10 dark:hover:bg-primary/15'
                                                                                                            )}
                                                                                                        >
                                                                                                            <td className="py-3 px-4 font-black text-foreground">
                                                                                                                <div className="flex items-center gap-2">
                                                                                                                    {item.is_matched && (
                                                                                                                        <Star className="w-4 h-4 text-warning fill-warning shrink-0" />
                                                                                                                    )}
                                                                                                                    <span>{item.product_name}</span>
                                                                                                                </div>
                                                                                                            </td>
                                                                                                            <td className="py-3 px-3 text-center border-s border-borderSubtle font-bold text-foreground font-number">
                                                                                                                {formatQuantity(item.count)}
                                                                                                            </td>
                                                                                                            <td className="py-3 px-3 text-center border-s border-borderSubtle font-bold text-primary font-number">
                                                                                                                {formatQuantity(item.quantity)}
                                                                                                            </td>
                                                                                                            <td className="py-3 px-3 text-end border-s border-borderSubtle text-muted-foreground font-bold font-number whitespace-nowrap">
                                                                                                                {formatMoney(item.unit_price)} {CURRENCY_LABEL}
                                                                                                            </td>
                                                                                                            <td className="py-3 px-4 text-end border-s border-borderSubtle font-black text-foreground font-number whitespace-nowrap">
                                                                                                                {formatMoney(item.line_total)} {CURRENCY_LABEL}
                                                                                                            </td>
                                                                                                        </tr>
                                                                                                    ))}
                                                                                                </tbody>
                                                                                            </table>
                                                                                        </div>
                                                                                    </div>
                                                                                </td>
                                                                            </tr>
                                                                        )}
                                                                    </React.Fragment>
                                                                );
                                                            })}
                                                        </DashboardDataTable>

                                                        {hasMore && (
                                                            <div className="flex items-center justify-center pt-1">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleLoadMoreInvoices(customer)}
                                                                    disabled={loadingCustomerMap[customer.customer_id]}
                                                                    className={cn(
                                                                        buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                                                        'gap-2 cursor-pointer disabled:opacity-60'
                                                                    )}
                                                                >
                                                                    {loadingCustomerMap[customer.customer_id] ? (
                                                                        <>
                                                                            <RotateCcw className="w-4 h-4 animate-spin" />
                                                                            <span>جاري تحميل 30 فاتورة إضافية...</span>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Download className="w-4 h-4" />
                                                                            <span className="font-number">
                                                                                رؤية المزيد ({formatQuantity(loadedInvoices.length)} من أصل{' '}
                                                                                {formatQuantity(customer.invoice_count)})
                                                                            </span>
                                                                        </>
                                                                    )}
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </DashboardDataTable>
                    )}
                </SpatialCard>
            </div>

            <SalesCustomerInvoicesFilterDrawer
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                activeCount={activeFilterCount}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                userId={userId}
                setUserId={setUserId}
                customerId={customerId}
                setCustomerId={setCustomerId}
                paymentMethodId={paymentMethodId}
                setPaymentMethodId={setPaymentMethodId}
                categoryId={categoryId}
                setCategoryId={setCategoryId}
                multiSearch={multiSearch}
                setMultiSearch={setMultiSearch}
                users={users}
                customers={customers}
                paymentMethods={paymentMethods}
                categories={categories}
                products={products}
                onApply={search}
                onReset={reset}
            />
        </AppShell>
    );
}
