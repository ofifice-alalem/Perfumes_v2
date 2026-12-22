import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { ExportButton } from '@/components/ui/ExportButton';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    ShoppingBag,
    SlidersHorizontal,
    ChevronDown,
    ChevronUp,
    ChevronLeft,
    ArrowRight,
    ArrowUpRight,
    ArrowDownRight,
    Truck,
    Package,
    Calendar,
    CreditCard,
} from 'lucide-react';
import {
    PurchasesFilterDrawer,
    type FilterOption,
} from './components/PurchasesFilterDrawer';

interface DailyBreakdown {
    date: string;
    total: number;
    count: number;
}

interface MonthlyBreakdown {
    month: string;
    total: number;
    count: number;
    days: DailyBreakdown[];
}

interface Comparison {
    total_purchases: number;
    purchases_count: number;
    diff_pct: number | null;
}

interface PaymentMethodBreakdown {
    id: number;
    name: string;
    total_amount: number;
    count: number;
    percentage: number;
}

interface PurchasesData {
    totalPurchases: number;
    purchasesCount: number;
    avgPurchase: number;
    totalPaid: number;
    totalDue: number;
    monthly: MonthlyBreakdown[];
    comparison: Comparison | null;
    includedProducts?: FilterOption[];
    paymentMethodsBreakdown?: PaymentMethodBreakdown[];
    supplierBalance?: {
        name: string;
        total_debt: number;
        opening_balance: number;
        invoices_due: number;
        unlinked_payments: number;
        total_returns: number;
        total_settlements: number;
    } | null;
}

interface Props {
    users: FilterOption[];
    suppliers: FilterOption[];
    paymentMethods: FilterOption[];
    categories: FilterOption[];
    products: FilterOption[];
    filters: {
        dateFrom: string | null;
        dateTo: string | null;
        userId: number | null;
        supplierId: number | null;
        paymentMethodId: number | null;
        categoryId: number | null;
        compare: boolean;
        productIds?: number[];
        searchName?: string | null;
    };
    data: PurchasesData;
    includedProducts?: FilterOption[];
}

const ARABIC_MONTHS: Record<string, string> = {
    '01': 'يناير',
    '02': 'فبراير',
    '03': 'مارس',
    '04': 'أبريل',
    '05': 'مايو',
    '06': 'يونيو',
    '07': 'يوليو',
    '08': 'أغسطس',
    '09': 'سبتمبر',
    '10': 'أكتوبر',
    '11': 'نوفمبر',
    '12': 'ديسمبر',
};

function formatMonthAr(ym: string): string {
    const [year, month] = ym.split('-');
    return `${ARABIC_MONTHS[month] ?? month} ${year}`;
}

function formatDateAr(dateStr: string): string {
    if (!dateStr) return '—';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('ar-LY', { weekday: 'short', day: 'numeric', month: 'short' });
}

export default function Purchases({
    users,
    suppliers,
    paymentMethods,
    categories,
    products,
    filters,
    data,
    includedProducts: propIncludedProducts,
}: Props) {
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');
    const [userId, setUserId] = useState(filters.userId ? String(filters.userId) : '');
    const [supplierId, setSupplierId] = useState(filters.supplierId ? String(filters.supplierId) : '');
    const [paymentMethodId, setPaymentMethodId] = useState(filters.paymentMethodId ? String(filters.paymentMethodId) : '');
    const [categoryId, setCategoryId] = useState(filters.categoryId ? String(filters.categoryId) : '');
    const [compare, setCompare] = useState(filters.compare ?? false);
    const [multiSearch, setMultiSearch] = useState<string[]>([
        ...(filters.productIds?.map(String) ?? []),
        ...(filters.searchName ? filters.searchName.split(',').map((s) => s.trim()).filter(Boolean) : []),
    ]);
    const [expandedMonths, setExpandedMonths] = useState<string[]>(
        data.monthly.length > 0 ? [data.monthly[data.monthly.length - 1].month] : []
    );

    const includedProducts = propIncludedProducts ?? data.includedProducts ?? [];

    const activeFilterCount =
        (dateFrom ? 1 : 0) +
        (dateTo ? 1 : 0) +
        (userId ? 1 : 0) +
        (supplierId ? 1 : 0) +
        (paymentMethodId ? 1 : 0) +
        (categoryId ? 1 : 0) +
        (multiSearch.length > 0 ? 1 : 0) +
        (compare ? 1 : 0);

    const toggleMonth = (month: string) => {
        setExpandedMonths((prev) =>
            prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month]
        );
    };

    const getSearchParams = () => {
        const prodIds = multiSearch.filter((s) => s !== '' && !Number.isNaN(Number(s)));
        const sName = multiSearch.filter((s) => s.trim() !== '' && Number.isNaN(Number(s))).join(',');
        return { prodIds, sName };
    };

    function search() {
        const { prodIds, sName } = getSearchParams();
        router.get(
            '/reports/purchases',
            {
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                user_id: userId || undefined,
                supplier_id: supplierId || undefined,
                payment_method_id: paymentMethodId || undefined,
                category_id: categoryId || undefined,
                product_ids: prodIds.length > 0 ? prodIds.join(',') : undefined,
                search_name: sName || undefined,
                compare: compare ? 1 : undefined,
            },
            { preserveScroll: true }
        );
    }

    function reset() {
        setDateFrom('');
        setDateTo('');
        setUserId('');
        setSupplierId('');
        setPaymentMethodId('');
        setCategoryId('');
        setMultiSearch([]);
        setCompare(false);
        router.get('/reports/purchases', {}, { preserveScroll: true });
    }

    function buildQueryString() {
        const params = new URLSearchParams();
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        if (userId) params.set('user_id', userId);
        if (supplierId) params.set('supplier_id', supplierId);
        if (paymentMethodId) params.set('payment_method_id', paymentMethodId);
        if (categoryId) params.set('category_id', categoryId);
        const { prodIds, sName } = getSearchParams();
        if (prodIds.length > 0) params.set('product_ids', prodIds.join(','));
        if (sName) params.set('search_name', sName);
        return params.toString();
    }

    const buildExportUrl = (format: 'excel' | 'pdf') => {
        const qs = buildQueryString();
        return `/reports/purchases/${format}${qs ? `?${qs}` : ''}`;
    };

    const buildSupplierInvoicesUrl = () => {
        const qs = buildQueryString();
        return `/reports/purchases/supplier-invoices${qs ? `?${qs}` : ''}`;
    };

    const paidPct = data.totalPurchases > 0 ? ((data.totalPaid / data.totalPurchases) * 100).toFixed(1) : '0.0';
    const duePct = data.totalPurchases > 0 ? ((data.totalDue / data.totalPurchases) * 100).toFixed(1) : '0.0';
    const dailyCount = data.monthly.reduce((sum, m) => sum + (m.days?.length ?? 0), 0);

    return (
        <AppShell pageTitle="تقرير المشتريات">
            <Head title="تقرير المشتريات الشامل" />

            <div className="flex flex-col gap-5 modern:gap-4" dir="rtl">
                {/* Top Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <Link
                                href="/reports"
                                title="العودة إلى التقارير"
                                aria-label="العودة إلى التقارير"
                                className={cn(
                                    buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                                    'modern:h-10 modern:w-10 modern:px-0 shrink-0'
                                )}
                            >
                                <ArrowRight className="w-5 h-5 modern:w-4 modern:h-4" />
                            </Link>
                            <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <ShoppingBag className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-xl sm:text-2xl modern:text-xl font-black text-foreground truncate">
                                    تقرير المشتريات الشامل
                                </h1>
                                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                                    تحليل حركة المشتريات الشهري واليومي وسداد ديون الموردين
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

                            <ExportButton format="excel" href={buildExportUrl('excel')} />
                            <ExportButton format="pdf" href={buildExportUrl('pdf')} />
                        </div>
                    </div>
                </SpatialCard>

                {/* Included Products Banner */}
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

                {/* Main Executive KPI Section & Payment Methods Breakdown (12 columns) */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 modern:gap-4">
                    {/* 7 columns: Core Financial Summary */}
                    <SpatialCard hideHeader className="xl:col-span-7 flex flex-col justify-between relative overflow-hidden">
                        <div className="flex flex-col justify-between h-full text-start">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-badge bg-primary shrink-0" />
                                    <h2 className="text-sm font-black text-foreground">ملخص المشتريات المالي</h2>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {(dateFrom || dateTo) && (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-surface-subtle border border-borderSubtle px-2.5 py-1 rounded-badge font-number">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {dateFrom || 'البداية'} — {dateTo || 'الآن'}
                                        </span>
                                    )}
                                    {data.comparison && data.comparison.diff_pct !== null && (
                                        <span
                                            className={cn(
                                                'inline-flex items-center gap-1 px-2.5 py-1 rounded-badge text-xs font-extrabold border font-number',
                                                data.comparison.diff_pct >= 0
                                                    ? 'bg-success/10 text-success border-success/20'
                                                    : 'bg-destructive/10 text-destructive border-destructive/20'
                                            )}
                                        >
                                            {data.comparison.diff_pct >= 0 ? (
                                                <ArrowUpRight className="w-3.5 h-3.5" />
                                            ) : (
                                                <ArrowDownRight className="w-3.5 h-3.5" />
                                            )}
                                            {Math.abs(data.comparison.diff_pct)}% مقارنة بالسابق
                                        </span>
                                    )}
                                </div>
                            </div>

                            {/* Hero Metric */}
                            <div className="mb-6">
                                <p className="text-xs font-bold text-muted-foreground mb-1">إجمالي المشتريات المسجلة</p>
                                <div className="flex items-baseline gap-2.5 flex-wrap">
                                    <span className="text-4xl sm:text-5xl font-black text-foreground tracking-tight font-number">
                                        {formatMoney(data.totalPurchases)}
                                    </span>
                                    <span className="text-lg font-extrabold text-muted-foreground">{CURRENCY_LABEL}</span>
                                </div>
                                {data.comparison && (
                                    <p className="text-xs font-semibold text-muted-foreground mt-1.5 font-number">
                                        الفترة السابقة: {formatMoney(data.comparison.total_purchases)} {CURRENCY_LABEL} ({formatQuantity(data.comparison.purchases_count)} فاتورة)
                                    </p>
                                )}
                            </div>

                            {/* Paid vs Due Ratio */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                                <div className="p-4 rounded-control bg-success/[0.04] dark:bg-success/[0.06] border-2 border-success/60 dark:border-success/70 shadow-sm">
                                    <div className="flex items-center justify-between mb-2 gap-2">
                                        <span className="text-sm font-black text-success">المبالغ المسددة للموردين</span>
                                        <span className="text-sm font-black bg-success text-success-foreground px-3 py-0.5 rounded-badge font-number shadow-sm">
                                            {paidPct}%
                                        </span>
                                    </div>
                                    <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                                        {formatMoney(data.totalPaid)}{' '}
                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </div>
                                </div>

                                <div className="p-4 rounded-control bg-destructive/[0.04] dark:bg-destructive/[0.06] border-2 border-destructive/60 dark:border-destructive/70 shadow-sm">
                                    <div className="flex items-center justify-between mb-2 gap-2">
                                        <span className="text-sm font-black text-destructive">المتبقي الآجل (ديون الموردين)</span>
                                        <span className="text-sm font-black bg-destructive text-destructive-foreground px-3 py-0.5 rounded-badge font-number shadow-sm">
                                            {duePct}%
                                        </span>
                                    </div>
                                    <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                                        {formatMoney(data.supplierBalance ? data.supplierBalance.total_debt : data.totalDue)}{' '}
                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </div>
                                    {data.supplierBalance && (
                                        <div className="mt-2 text-xs font-bold text-muted-foreground space-y-0.5 font-number">
                                            <div className="text-foreground">رصيد المورد «{data.supplierBalance.name}» الفعلي (كل الفترات)</div>
                                            <div>متبقي الفواتير (كل الفترات): {formatMoney(data.supplierBalance.invoices_due)}</div>
                                            {data.supplierBalance.opening_balance !== 0 && <div>رصيد افتتاحي: {formatMoney(data.supplierBalance.opening_balance)}</div>}
                                            {data.supplierBalance.unlinked_payments > 0 && <div>دفعات غير مربوطة بفاتورة: −{formatMoney(data.supplierBalance.unlinked_payments)}</div>}
                                            {data.supplierBalance.total_returns > 0 && <div>مرتجعات المشتريات: −{formatMoney(data.supplierBalance.total_returns)}</div>}
                                            {data.supplierBalance.total_settlements !== 0 && <div>تسويات: +{formatMoney(data.supplierBalance.total_settlements)}</div>}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Bottom Quick Insights Strip */}
                            <div className="grid grid-cols-3 gap-3 pt-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    <span className="text-xs font-bold text-muted-foreground block mb-1">عدد الفواتير</span>
                                    <span className="text-lg font-black text-foreground font-number">
                                        {formatQuantity(data.purchasesCount)}
                                    </span>
                                </div>
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    <span className="text-xs font-bold text-muted-foreground block mb-1">متوسط الفاتورة</span>
                                    <span className="text-lg font-black text-foreground font-number">
                                        {formatMoney(data.avgPurchase)}{' '}
                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </span>
                                </div>
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    <span className="text-xs font-bold text-muted-foreground block mb-1">أيام المشتريات</span>
                                    <span className="text-lg font-black text-foreground font-number">
                                        {formatQuantity(dailyCount)}
                                    </span>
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
                                        <h2 className="text-base font-black text-foreground">تفصيل وسائل السداد</h2>
                                    </div>
                                    <span className="text-xs font-extrabold px-2.5 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-muted-foreground font-number">
                                        {formatQuantity(data.paymentMethodsBreakdown?.length ?? 0)} وسائل
                                    </span>
                                </div>

                                {data.paymentMethodsBreakdown && data.paymentMethodsBreakdown.length > 0 ? (
                                    <div className="flex-1 flex flex-col justify-evenly gap-3 max-h-[300px] overflow-y-auto pl-1">
                                        {data.paymentMethodsBreakdown.map((pm) => (
                                            <div
                                                key={pm.id}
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
                                        لا توجد عمليات سداد مسجلة في هذه الفترة
                                    </div>
                                )}
                            </div>

                            <div className="pt-3.5 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex items-center justify-between text-sm font-bold text-muted-foreground">
                                <span>إجمالي السداد الموزع</span>
                                <span className="text-base font-black text-foreground font-number">
                                    {formatMoney(data.totalPaid)} {CURRENCY_LABEL}
                                </span>
                            </div>
                        </div>
                    </SpatialCard>
                </div>

                {/* Monthly & Daily Expandable Table */}
                <SpatialCard hideHeader>
                    <div className="pb-5 mb-5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                <Calendar className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-black text-foreground">التفصيل الشهري واليومي للمشتريات</h2>
                                <p className="text-xs font-medium text-muted-foreground mt-0.5">
                                    اضغط على أي شهر لعرض أو إخفاء تفاصيل المشتريات اليومية
                                </p>
                            </div>
                        </div>

                        <Link
                            href={buildSupplierInvoicesUrl()}
                            className={cn(
                                buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                                'gap-2'
                            )}
                        >
                            <Truck className="w-4 h-4" />
                            <span>فواتير الموردين</span>
                            <ChevronLeft className="w-4 h-4" />
                        </Link>
                    </div>

                    {data.monthly.length === 0 ? (
                        <div className="p-16 text-center text-muted-foreground font-semibold text-sm">
                            لا توجد مشتريات مطابقة للفلاتر المحددة
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <div className="min-w-[600px] space-y-2.5">
                                {/* Table Header */}
                                <div className="grid grid-cols-[48px_minmax(180px,1.5fr)_minmax(130px,1fr)_minmax(150px,1.1fr)] rounded-control legacy:rounded-[18px] bg-surface-subtle border border-borderSubtle text-muted-foreground text-sm font-black">
                                    <div className="py-3.5 px-3 text-center" />
                                    <div className="py-3.5 px-4 text-start border-s border-borderSubtle">الفترة / الشهر</div>
                                    <div className="py-3.5 px-4 text-center border-s border-borderSubtle">عدد الفواتير</div>
                                    <div className="py-3.5 px-4 text-end border-s border-borderSubtle">إجمالي المشتريات</div>
                                </div>

                                {/* Month Groups */}
                                <div className="space-y-2.5">
                                    {data.monthly.map((m) => {
                                        const isOpen = expandedMonths.includes(m.month);
                                        return (
                                            <div
                                                key={m.month}
                                                className={cn(
                                                    'overflow-hidden transition-all',
                                                    isOpen
                                                        ? 'legacy:rounded-[22px] modern:rounded-control border-2 border-primary bg-primary/[0.025] dark:bg-primary/[0.08] shadow-md'
                                                        : 'legacy:rounded-[18px] modern:rounded-control border border-borderSubtle legacy:bg-white/60 dark:legacy:bg-white/[0.03] modern:bg-card hover:border-primary/40'
                                                )}
                                            >
                                                {/* Month Header Row */}
                                                <button
                                                    type="button"
                                                    onClick={() => toggleMonth(m.month)}
                                                    className={cn(
                                                        'w-full grid grid-cols-[48px_minmax(180px,1.5fr)_minmax(130px,1fr)_minmax(150px,1.1fr)] items-center text-start cursor-pointer transition-colors',
                                                        isOpen
                                                            ? 'bg-primary/[0.07] dark:bg-primary/25 hover:bg-primary/[0.11] dark:hover:bg-primary/30'
                                                            : 'hover:bg-primary/10 dark:hover:bg-primary/15'
                                                    )}
                                                >
                                                    <div className="py-3.5 px-3 flex items-center justify-center text-muted-foreground">
                                                        {isOpen ? (
                                                            <ChevronUp className="w-4 h-4 text-primary" />
                                                        ) : (
                                                            <ChevronDown className="w-4 h-4" />
                                                        )}
                                                    </div>
                                                    <div
                                                        className={cn(
                                                            'py-3.5 px-4 border-s flex items-center gap-2',
                                                            isOpen ? 'border-primary/25' : 'border-borderSubtle'
                                                        )}
                                                    >
                                                        <span className={cn('font-extrabold text-sm', isOpen ? 'text-primary' : 'text-foreground')}>
                                                            {formatMonthAr(m.month)}
                                                        </span>
                                                        <span className="text-xs font-bold text-muted-foreground font-number">
                                                            ({m.month})
                                                        </span>
                                                    </div>
                                                    <div
                                                        className={cn(
                                                            'py-3.5 px-4 text-center border-s text-sm font-black text-foreground font-number',
                                                            isOpen ? 'border-primary/25' : 'border-borderSubtle'
                                                        )}
                                                    >
                                                        {formatQuantity(m.count)} فاتورة
                                                    </div>
                                                    <div
                                                        className={cn(
                                                            'py-3.5 px-4 text-end border-s font-black text-foreground text-sm font-number',
                                                            isOpen ? 'border-primary/25' : 'border-borderSubtle'
                                                        )}
                                                    >
                                                        {formatMoney(m.total)}{' '}
                                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                                    </div>
                                                </button>

                                                {/* Expanded Daily Rows */}
                                                {isOpen && m.days && m.days.length > 0 && (
                                                    <div className="divide-y divide-primary/15 border-t border-primary/25">
                                                        {m.days.map((d) => (
                                                            <div
                                                                key={d.date}
                                                                className="grid grid-cols-[48px_minmax(180px,1.5fr)_minmax(130px,1fr)_minmax(150px,1.1fr)] items-center bg-transparent dark:bg-primary/[0.06] hover:bg-primary/[0.07] dark:hover:bg-primary/20 transition-colors"
                                                            >
                                                                <div className="py-3 px-3" />
                                                                <div className="py-3 px-4 pr-7 border-s border-primary/15 text-sm font-bold text-foreground/85 flex items-center gap-2.5">
                                                                    <span className="w-2 h-2 rounded-badge bg-primary shrink-0" />
                                                                    <span>{formatDateAr(d.date)}</span>
                                                                    <span className="text-xs text-muted-foreground font-number">
                                                                        ({d.date})
                                                                    </span>
                                                                </div>
                                                                <div className="py-3 px-4 text-center border-s border-primary/15 text-sm font-bold text-foreground/80 font-number">
                                                                    {formatQuantity(d.count)} فاتورة
                                                                </div>
                                                                <div className="py-3 px-4 text-end border-s border-primary/15 text-sm font-extrabold text-foreground font-number">
                                                                    {formatMoney(d.total)} {CURRENCY_LABEL}
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Footer Total */}
                                <div className="grid grid-cols-[48px_minmax(180px,1.5fr)_minmax(130px,1fr)_minmax(150px,1.1fr)] items-center rounded-control legacy:rounded-[18px] bg-surface-subtle border border-borderSubtle font-extrabold">
                                    <div className="py-4 px-3" />
                                    <div className="py-4 px-4 text-foreground border-s border-borderSubtle">الإجمالي الكلي</div>
                                    <div className="py-4 px-4 text-center text-foreground font-number border-s border-borderSubtle">
                                        {formatQuantity(data.purchasesCount)} فاتورة
                                    </div>
                                    <div className="py-4 px-4 text-end text-primary text-base font-black font-number border-s border-borderSubtle">
                                        {formatMoney(data.totalPurchases)} {CURRENCY_LABEL}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}
                </SpatialCard>
            </div>

            <PurchasesFilterDrawer
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                activeCount={activeFilterCount}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                userId={userId}
                setUserId={setUserId}
                supplierId={supplierId}
                setSupplierId={setSupplierId}
                paymentMethodId={paymentMethodId}
                setPaymentMethodId={setPaymentMethodId}
                categoryId={categoryId}
                setCategoryId={setCategoryId}
                multiSearch={multiSearch}
                setMultiSearch={setMultiSearch}
                compare={compare}
                setCompare={setCompare}
                users={users}
                suppliers={suppliers}
                paymentMethods={paymentMethods}
                categories={categories}
                products={products}
                onApply={search}
                onReset={reset}
            />
        </AppShell>
    );
}
