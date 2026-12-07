import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { ExportButton } from '@/components/ui/ExportButton';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    RotateCcw,
    SlidersHorizontal,
    ChevronDown,
    ChevronUp,
    ChevronLeft,
    ArrowRight,
    List,
    Package,
    Truck,
    TrendingDown,
    Percent,
    Calendar,
} from 'lucide-react';
import {
    ReturnsFilterDrawer,
    type FilterOption,
} from './components/ReturnsFilterDrawer';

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

interface ReturnsData {
    customerReturnsTotal: number;
    customerReturnsCount: number;
    supplierReturnsTotal: number;
    supplierReturnsCount: number;
    totalSales: number;
    returnRate: number | null;
    customerMonthly: MonthlyBreakdown[];
    supplierMonthly: MonthlyBreakdown[];
}

interface Props {
    users: FilterOption[];
    customers: FilterOption[];
    suppliers: FilterOption[];
    categories: FilterOption[];
    products: FilterOption[];
    filters: {
        dateFrom: string | null;
        dateTo: string | null;
        userId: number | null;
        customerId: number | null;
        supplierId: number | null;
        categoryId: number | null;
        productIds?: number[];
        searchName?: string | null;
    };
    data: ReturnsData;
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

interface MonthlyReturnsSectionProps {
    monthly: MonthlyBreakdown[];
    label: string;
    subtitle: string;
    accent: 'destructive' | 'warning';
    detailsHref?: string;
}

function MonthlyReturnsSection({
    monthly,
    label,
    subtitle,
    accent,
    detailsHref,
}: MonthlyReturnsSectionProps) {
    const [expandedMonths, setExpandedMonths] = useState<string[]>(
        monthly.length > 0 ? [monthly[monthly.length - 1].month] : []
    );

    const toggleMonth = (month: string) => {
        setExpandedMonths((prev) =>
            prev.includes(month) ? prev.filter((m) => m !== month) : [...prev, month]
        );
    };

    const totalCount = monthly.reduce((s, m) => s + m.count, 0);
    const totalAmount = monthly.reduce((s, m) => s + m.total, 0);

    const isDestructive = accent === 'destructive';
    const iconBadgeCls = isDestructive
        ? 'bg-destructive/10 text-destructive border-destructive/25'
        : 'bg-warning/10 text-warning border-warning/25';
    const openWrapperCls = isDestructive
        ? 'legacy:rounded-[22px] modern:rounded-control border-2 border-destructive bg-destructive/[0.025] dark:bg-destructive/[0.08] shadow-md'
        : 'legacy:rounded-[22px] modern:rounded-control border-2 border-warning bg-warning/[0.025] dark:bg-warning/[0.08] shadow-md';
    const openHeaderCls = isDestructive
        ? 'bg-destructive/[0.07] dark:bg-destructive/20 hover:bg-destructive/[0.11] dark:hover:bg-destructive/25'
        : 'bg-warning/[0.07] dark:bg-warning/20 hover:bg-warning/[0.11] dark:hover:bg-warning/25';
    const openBorderCls = isDestructive ? 'border-destructive/25' : 'border-warning/25';
    const dayBorderCls = isDestructive ? 'border-destructive/15' : 'border-warning/15';
    const dayRowCls = isDestructive
        ? 'bg-transparent dark:bg-destructive/[0.05] hover:bg-destructive/[0.07] dark:hover:bg-destructive/15'
        : 'bg-transparent dark:bg-warning/[0.05] hover:bg-warning/[0.07] dark:hover:bg-warning/15';
    const textAccentCls = isDestructive ? 'text-destructive' : 'text-warning';
    const dotBgCls = isDestructive ? 'bg-destructive' : 'bg-warning';

    return (
        <SpatialCard hideHeader>
            <div className="pb-5 mb-5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className={cn('w-10 h-10 rounded-control border flex items-center justify-center shrink-0', iconBadgeCls)}>
                        <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-base font-black text-foreground">
                            {label} ({formatQuantity(monthly.length)} شهر)
                        </h2>
                        <p className="text-xs font-medium text-muted-foreground mt-0.5">{subtitle}</p>
                    </div>
                </div>

                {detailsHref && (
                    <Link
                        href={detailsHref}
                        className={cn(
                            buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-sm' }),
                            'gap-2'
                        )}
                    >
                        <List className="w-4 h-4" />
                        <span>التقرير التفصيلي للمرتجعات</span>
                        <ChevronLeft className="w-4 h-4" />
                    </Link>
                )}
            </div>

            {monthly.length === 0 ? (
                <div className="p-14 text-center text-muted-foreground font-semibold text-sm flex flex-col items-center gap-2">
                    <RotateCcw className="w-10 h-10 opacity-30" />
                    <span>لا توجد بيانات مرتجعات مطابقة للفلاتر المحددة</span>
                </div>
            ) : (
                <div className="overflow-x-auto">
                    <div className="min-w-[600px] space-y-2.5">
                        {/* Table Header */}
                        <div className="grid grid-cols-[48px_minmax(180px,1.5fr)_minmax(130px,1fr)_minmax(150px,1.1fr)] rounded-control legacy:rounded-[18px] bg-surface-subtle border border-borderSubtle text-muted-foreground text-sm font-black">
                            <div className="py-3.5 px-3 text-center" />
                            <div className="py-3.5 px-4 text-start border-s border-borderSubtle">الفترة / الشهر</div>
                            <div className="py-3.5 px-4 text-center border-s border-borderSubtle">عدد المرتجعات</div>
                            <div className="py-3.5 px-4 text-end border-s border-borderSubtle">إجمالي القيمة</div>
                        </div>

                        {/* Month Groups */}
                        <div className="space-y-2.5">
                            {monthly.map((m) => {
                                const isOpen = expandedMonths.includes(m.month);
                                return (
                                    <div
                                        key={m.month}
                                        className={cn(
                                            'overflow-hidden transition-all',
                                            isOpen
                                                ? openWrapperCls
                                                : 'legacy:rounded-[18px] modern:rounded-control border border-borderSubtle legacy:bg-white/60 dark:legacy:bg-white/[0.03] modern:bg-card hover:border-primary/40'
                                        )}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => toggleMonth(m.month)}
                                            className={cn(
                                                'w-full grid grid-cols-[48px_minmax(180px,1.5fr)_minmax(130px,1fr)_minmax(150px,1.1fr)] items-center text-start cursor-pointer transition-colors',
                                                isOpen ? openHeaderCls : 'hover:bg-primary/10 dark:hover:bg-primary/15'
                                            )}
                                        >
                                            <div className="py-3.5 px-3 flex items-center justify-center text-muted-foreground">
                                                {isOpen ? (
                                                    <ChevronUp className={cn('w-4 h-4', textAccentCls)} />
                                                ) : (
                                                    <ChevronDown className="w-4 h-4" />
                                                )}
                                            </div>
                                            <div
                                                className={cn(
                                                    'py-3.5 px-4 border-s flex items-center gap-2',
                                                    isOpen ? openBorderCls : 'border-borderSubtle'
                                                )}
                                            >
                                                <span className={cn('font-extrabold text-sm', isOpen ? textAccentCls : 'text-foreground')}>
                                                    {formatMonthAr(m.month)}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground font-number">
                                                    ({m.month})
                                                </span>
                                            </div>
                                            <div
                                                className={cn(
                                                    'py-3.5 px-4 text-center border-s text-sm font-black text-foreground font-number',
                                                    isOpen ? openBorderCls : 'border-borderSubtle'
                                                )}
                                            >
                                                {formatQuantity(m.count)} مرتجع
                                            </div>
                                            <div
                                                className={cn(
                                                    'py-3.5 px-4 text-end border-s font-black text-sm font-number',
                                                    isOpen ? openBorderCls : 'border-borderSubtle',
                                                    textAccentCls
                                                )}
                                            >
                                                {formatMoney(m.total)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                            </div>
                                        </button>

                                        {isOpen && m.days && m.days.length > 0 && (
                                            <div className={cn('divide-y border-t', isDestructive ? 'divide-destructive/15 border-destructive/25' : 'divide-warning/15 border-warning/25')}>
                                                {m.days.map((d) => (
                                                    <div
                                                        key={d.date}
                                                        className={cn(
                                                            'grid grid-cols-[48px_minmax(180px,1.5fr)_minmax(130px,1fr)_minmax(150px,1.1fr)] items-center transition-colors',
                                                            dayRowCls
                                                        )}
                                                    >
                                                        <div className="py-3 px-3" />
                                                        <div className={cn('py-3 px-4 pr-7 border-s text-sm font-bold text-foreground/85 flex items-center gap-2.5', dayBorderCls)}>
                                                            <span className={cn('w-2 h-2 rounded-badge shrink-0', dotBgCls)} />
                                                            <span>{formatDateAr(d.date)}</span>
                                                            <span className="text-xs text-muted-foreground font-number">
                                                                ({d.date})
                                                            </span>
                                                        </div>
                                                        <div className={cn('py-3 px-4 text-center border-s text-sm font-bold text-foreground/80 font-number', dayBorderCls)}>
                                                            {formatQuantity(d.count)} مرتجع
                                                        </div>
                                                        <div className={cn('py-3 px-4 text-end border-s text-sm font-extrabold text-foreground font-number', dayBorderCls)}>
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
                            <div className="py-4 px-4 text-foreground border-s border-borderSubtle">الإجمالي الشامل</div>
                            <div className="py-4 px-4 text-center text-foreground font-number border-s border-borderSubtle">
                                {formatQuantity(totalCount)} مرتجع
                            </div>
                            <div className={cn('py-4 px-4 text-end text-base font-black font-number border-s border-borderSubtle', textAccentCls)}>
                                {formatMoney(totalAmount)} {CURRENCY_LABEL}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </SpatialCard>
    );
}

export default function Returns({
    users,
    customers,
    suppliers,
    categories,
    products,
    filters,
    data,
    includedProducts = [],
}: Props) {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');
    const [userId, setUserId] = useState(filters.userId ? String(filters.userId) : '');
    const [customerId, setCustomerId] = useState(filters.customerId ? String(filters.customerId) : '');
    const [supplierId, setSupplierId] = useState(filters.supplierId ? String(filters.supplierId) : '');
    const [categoryId, setCategoryId] = useState(filters.categoryId ? String(filters.categoryId) : '');
    const [multiSearch, setMultiSearch] = useState<string[]>([
        ...(filters.productIds?.map(String) ?? []),
        ...(filters.searchName ? filters.searchName.split(',').map((s) => s.trim()).filter(Boolean) : []),
    ]);

    const activeFilterCount = [
        dateFrom,
        dateTo,
        userId,
        customerId,
        supplierId,
        categoryId,
        multiSearch.length > 0 ? '1' : '',
    ].filter(Boolean).length;

    const getSearchParams = () => {
        const prodIds = multiSearch.filter((s) => s !== '' && !Number.isNaN(Number(s)));
        const sName = multiSearch.filter((s) => s.trim() !== '' && Number.isNaN(Number(s))).join(',');
        return { prodIds, sName };
    };

    function buildParams() {
        const p: Record<string, string> = {};
        if (dateFrom) p.date_from = dateFrom;
        if (dateTo) p.date_to = dateTo;
        if (userId) p.user_id = userId;
        if (customerId) p.customer_id = customerId;
        if (supplierId) p.supplier_id = supplierId;
        if (categoryId) p.category_id = categoryId;
        const { prodIds, sName } = getSearchParams();
        if (prodIds.length > 0) p.product_ids = prodIds.join(',');
        if (sName) p.search_name = sName;
        return p;
    }

    function handleSearch() {
        router.get('/reports/returns', buildParams(), { preserveScroll: true });
    }

    function handleReset() {
        setDateFrom('');
        setDateTo('');
        setUserId('');
        setCustomerId('');
        setSupplierId('');
        setCategoryId('');
        setMultiSearch([]);
        router.get('/reports/returns', {}, { preserveScroll: true });
    }

    function buildExportUrl(format: 'excel' | 'pdf') {
        const qs = new URLSearchParams(buildParams()).toString();
        return `/reports/returns/${format}${qs ? `?${qs}` : ''}`;
    }

    function buildDetailsUrl(type?: 'customer' | 'supplier') {
        const params = new URLSearchParams(buildParams());
        if (type) params.set('type', type);
        const qs = params.toString();
        return `/reports/returns/details${qs ? `?${qs}` : ''}`;
    }

    const rateBadgeCls =
        data.returnRate === null
            ? 'bg-muted text-muted-foreground'
            : data.returnRate > 10
              ? 'bg-destructive text-destructive-foreground'
              : data.returnRate > 5
                ? 'bg-warning text-warning-foreground'
                : 'bg-success text-success-foreground';

    return (
        <AppShell pageTitle="تقرير المرتجعات">
            <Head title="تقرير المرتجعات الشامل" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6" dir="rtl">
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
                            <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-destructive/15 border border-destructive/25 text-destructive flex items-center justify-center shrink-0">
                                <RotateCcw className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-xl sm:text-2xl modern:text-xl font-black text-foreground truncate">
                                    تقرير المرتجعات الشامل
                                </h1>
                                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                                    تحليل مرتجعات العملاء والموردين ومقارنتها بالمبيعات الإجمالية
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => setDrawerOpen(true)}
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
                            <ExportButton href={buildExportUrl('pdf')} format="pdf" />
                        </div>
                    </div>
                </SpatialCard>

                {/* Included Products Tags */}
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

                {/* Executive KPI Section (12 columns) */}
                {(() => {
                    const combinedTotal = data.customerReturnsTotal + data.supplierReturnsTotal;
                    const customerShare = combinedTotal > 0 ? Math.round((data.customerReturnsTotal / combinedTotal) * 1000) / 10 : 0;
                    const supplierShare = combinedTotal > 0 ? Math.round((data.supplierReturnsTotal / combinedTotal) * 1000) / 10 : 0;
                    const avgCustomerReturn = data.customerReturnsCount > 0 ? data.customerReturnsTotal / data.customerReturnsCount : 0;
                    const avgSupplierReturn = data.supplierReturnsCount > 0 ? data.supplierReturnsTotal / data.supplierReturnsCount : 0;
                    const rateProgress = data.returnRate !== null ? Math.min(100, Math.max(0, data.returnRate)) : 0;

                    return (
                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 modern:gap-4">
                            {/* 7 columns: Core Returns Financial Summary */}
                            <SpatialCard hideHeader className="xl:col-span-7 flex flex-col justify-between">
                                <div className="flex flex-col justify-between h-full text-start">
                                    <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                                        <div className="flex items-center gap-2">
                                            <span className="w-2.5 h-2.5 rounded-badge bg-primary shrink-0" />
                                            <h2 className="text-sm font-black text-foreground">ملخص حركة المرتجعات المالي</h2>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {(dateFrom || dateTo) && (
                                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-surface-subtle border border-borderSubtle px-2.5 py-1 rounded-badge font-number">
                                                    <Calendar className="w-3.5 h-3.5" />
                                                    {dateFrom || 'البداية'} — {dateTo || 'الآن'}
                                                </span>
                                            )}
                                            {data.returnRate !== null && (
                                                <span
                                                    className={cn(
                                                        'inline-flex items-center gap-1.5 px-3 py-1 rounded-badge text-xs font-black font-number shadow-sm',
                                                        rateBadgeCls
                                                    )}
                                                >
                                                    <TrendingDown className="w-3.5 h-3.5" />
                                                    نسبة المرتجعات: {data.returnRate}%
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {/* Hero Metric */}
                                    <div className="mb-6">
                                        <p className="text-xs font-bold text-muted-foreground mb-1">إجمالي قيمة المرتجعات (عملاء وموردين)</p>
                                        <div className="flex items-baseline gap-2.5 flex-wrap">
                                            <span className="text-4xl sm:text-5xl font-black text-foreground tracking-tight font-number">
                                                {formatMoney(combinedTotal)}
                                            </span>
                                            <span className="text-lg font-extrabold text-muted-foreground">{CURRENCY_LABEL}</span>
                                        </div>
                                        <p className="text-xs font-semibold text-muted-foreground mt-1.5 font-number">
                                            إجمالي العمليات: {formatQuantity(data.customerReturnsCount + data.supplierReturnsCount)} عملية مرتجع
                                        </p>
                                    </div>

                                    {/* Customer Returns vs Supplier Returns */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                                        <div className="p-4 rounded-control bg-destructive/[0.04] dark:bg-destructive/[0.06] border-2 border-destructive/60 dark:border-destructive/70 shadow-sm">
                                            <div className="flex items-center justify-between mb-2 gap-2">
                                                <span className="text-sm font-black text-destructive flex items-center gap-1.5">
                                                    <RotateCcw className="w-4 h-4 shrink-0" />
                                                    مرتجعات العملاء
                                                </span>
                                                <span className="text-xs font-black bg-destructive text-destructive-foreground px-2.5 py-0.5 rounded-badge font-number shadow-sm">
                                                    {formatQuantity(data.customerReturnsCount)} حالة
                                                </span>
                                            </div>
                                            <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                                                {formatMoney(data.customerReturnsTotal)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                            </div>
                                        </div>

                                        <div className="p-4 rounded-control bg-warning/[0.04] dark:bg-warning/[0.06] border-2 border-warning/60 dark:border-warning/70 shadow-sm">
                                            <div className="flex items-center justify-between mb-2 gap-2">
                                                <span className="text-sm font-black text-warning flex items-center gap-1.5">
                                                    <Truck className="w-4 h-4 shrink-0" />
                                                    مرتجعات الموردين
                                                </span>
                                                <span className="text-xs font-black bg-warning text-warning-foreground px-2.5 py-0.5 rounded-badge font-number shadow-sm">
                                                    {formatQuantity(data.supplierReturnsCount)} حالة
                                                </span>
                                            </div>
                                            <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                                                {formatMoney(data.supplierReturnsTotal)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bottom Quick Insights Strip */}
                                    <div className="grid grid-cols-3 gap-3 pt-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                            <span className="text-xs font-bold text-muted-foreground block mb-1">إجمالي المبيعات</span>
                                            <span className="text-base sm:text-lg font-black text-foreground font-number">
                                                {formatMoney(data.totalSales)}{' '}
                                                <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                            </span>
                                        </div>
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                            <span className="text-xs font-bold text-muted-foreground block mb-1">متوسط مرتجع العميل</span>
                                            <span className="text-base sm:text-lg font-black text-foreground font-number">
                                                {formatMoney(avgCustomerReturn)}{' '}
                                                <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                            </span>
                                        </div>
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                            <span className="text-xs font-bold text-muted-foreground block mb-1">متوسط مرتجع المورد</span>
                                            <span className="text-base sm:text-lg font-black text-foreground font-number">
                                                {formatMoney(avgSupplierReturn)}{' '}
                                                <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </SpatialCard>

                            {/* 5 columns: Return Rate & Distribution */}
                            <SpatialCard hideHeader className="xl:col-span-5 flex flex-col justify-between">
                                <div className="flex flex-col justify-between h-full text-start gap-4">
                                    <div className="flex-1 flex flex-col gap-3.5">
                                        <div className="flex items-center justify-between mb-1">
                                            <div className="flex items-center gap-2.5">
                                                <div className="w-9 h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                                    <Percent className="w-4 h-4" />
                                                </div>
                                                <h2 className="text-base font-black text-foreground">توزيع ونسبة المرتجعات</h2>
                                            </div>
                                            <span className="text-xs font-extrabold px-2.5 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-muted-foreground font-number">
                                                تحليل المقارنة
                                            </span>
                                        </div>

                                        {/* Customer Share */}
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle space-y-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-black text-sm text-foreground">حصة مرتجعات العملاء</span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-black text-foreground font-number">
                                                        {formatMoney(data.customerReturnsTotal)} {CURRENCY_LABEL}
                                                    </span>
                                                    <span className="px-2.5 py-0.5 rounded-badge bg-destructive text-destructive-foreground font-black text-xs font-number shadow-sm">
                                                        {customerShare}%
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="h-2.5 w-full bg-black/10 dark:bg-white/10 modern:bg-muted legacy:rounded-full modern:rounded-badge overflow-hidden">
                                                <div
                                                    className="h-full bg-destructive legacy:rounded-full modern:rounded-badge transition-all duration-500"
                                                    style={{ width: `${customerShare}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Supplier Share */}
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle space-y-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-black text-sm text-foreground">حصة مرتجعات الموردين</span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-black text-foreground font-number">
                                                        {formatMoney(data.supplierReturnsTotal)} {CURRENCY_LABEL}
                                                    </span>
                                                    <span className="px-2.5 py-0.5 rounded-badge bg-warning text-warning-foreground font-black text-xs font-number shadow-sm">
                                                        {supplierShare}%
                                                    </span>
                                                </div>
                                            </div>
                                            <div className="h-2.5 w-full bg-black/10 dark:bg-white/10 modern:bg-muted legacy:rounded-full modern:rounded-badge overflow-hidden">
                                                <div
                                                    className="h-full bg-warning legacy:rounded-full modern:rounded-badge transition-all duration-500"
                                                    style={{ width: `${supplierShare}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Return Rate vs Sales */}
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle space-y-2.5">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-black text-sm text-foreground">نسبة المرتجعات من المبيعات</span>
                                                <span className={cn('px-2.5 py-0.5 rounded-badge font-black text-xs font-number shadow-sm', rateBadgeCls)}>
                                                    {data.returnRate !== null ? `${data.returnRate}%` : '—'}
                                                </span>
                                            </div>
                                            <div className="h-2.5 w-full bg-black/10 dark:bg-white/10 modern:bg-muted legacy:rounded-full modern:rounded-badge overflow-hidden">
                                                <div
                                                    className="h-full bg-primary legacy:rounded-full modern:rounded-badge transition-all duration-500"
                                                    style={{ width: `${rateProgress}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-3.5 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex items-center justify-between text-sm font-bold text-muted-foreground">
                                        <span>إجمالي المبيعات المرجعية</span>
                                        <span className="text-base font-black text-foreground font-number">
                                            {formatMoney(data.totalSales)} {CURRENCY_LABEL}
                                        </span>
                                    </div>
                                </div>
                            </SpatialCard>
                        </div>
                    );
                })()}

                {/* Monthly & Daily Sections */}
                <div className="grid grid-cols-1 gap-5 modern:gap-4">
                    <MonthlyReturnsSection
                        monthly={data.customerMonthly}
                        label="مرتجعات العملاء الشهرية"
                        subtitle="اضغط على أي شهر لعرض أو إخفاء تفاصيل مرتجعات العملاء اليومية"
                        accent="destructive"
                        detailsHref={buildDetailsUrl()}
                    />

                    <MonthlyReturnsSection
                        monthly={data.supplierMonthly}
                        label="مرتجعات الموردين الشهرية"
                        subtitle="اضغط على أي شهر لعرض أو إخفاء تفاصيل مرتجعات الموردين اليومية"
                        accent="warning"
                        detailsHref={buildDetailsUrl('supplier')}
                    />
                </div>
            </div>

            <ReturnsFilterDrawer
                isOpen={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                activeCount={activeFilterCount}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                userId={userId}
                setUserId={setUserId}
                customerId={customerId}
                setCustomerId={setCustomerId}
                supplierId={supplierId}
                setSupplierId={setSupplierId}
                categoryId={categoryId}
                setCategoryId={setCategoryId}
                multiSearch={multiSearch}
                setMultiSearch={setMultiSearch}
                users={users}
                customers={customers}
                suppliers={suppliers}
                categories={categories}
                products={products}
                onApply={handleSearch}
                onReset={handleReset}
            />
        </AppShell>
    );
}
