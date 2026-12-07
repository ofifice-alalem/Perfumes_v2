import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { ExportButton } from '@/components/ui/ExportButton';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    RotateCcw,
    SlidersHorizontal,
    ChevronDown,
    ChevronUp,
    ArrowRight,
    Star,
    Receipt,
    FileText,
    Users,
    Truck,
    Percent,
    Calendar,
} from 'lucide-react';
import {
    ReturnsDetailsFilterDrawer,
    type FilterOption,
} from './components/ReturnsDetailsFilterDrawer';

interface ReturnItem {
    product_name: string;
    quantity: number;
    unit_price: number;
    size_label: string | null;
    count: number;
    line_total: number;
    is_matched?: boolean;
}

interface ReturnEntry {
    id: number;
    total: number;
    date: string;
    items: ReturnItem[];
}

interface EntityEntry {
    entity_id: number;
    entity_name: string;
    entity_type: 'customer' | 'supplier';
    return_count: number;
    total_amount: number;
    returns: ReturnEntry[];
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
        type: string;
        searchName?: string | null;
    };
    data: EntityEntry[];
}

export default function ReturnsDetails({
    users,
    customers,
    suppliers,
    categories,
    products,
    filters,
    data,
}: Props) {
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');
    const [userId, setUserId] = useState(filters.userId ? String(filters.userId) : '');
    const [customerId, setCustomerId] = useState(filters.customerId ? String(filters.customerId) : '');
    const [supplierId, setSupplierId] = useState(filters.supplierId ? String(filters.supplierId) : '');
    const [categoryId, setCategoryId] = useState(filters.categoryId ? String(filters.categoryId) : '');
    const [type, setType] = useState(filters.type ?? 'all');
    const [searchName, setSearchName] = useState(filters.searchName ?? '');

    const [expandedEntities, setExpandedEntities] = useState<Set<string>>(new Set());
    const [expandedReturns, setExpandedReturns] = useState<Set<string>>(new Set());

    function toggleEntity(key: string) {
        setExpandedEntities((prev) => {
            const next = new Set(prev);
            next.has(key) ? next.delete(key) : next.add(key);
            return next;
        });
    }

    function toggleReturn(retKey: string) {
        setExpandedReturns((prev) => {
            const next = new Set(prev);
            next.has(retKey) ? next.delete(retKey) : next.add(retKey);
            return next;
        });
    }

    const activeFilterCount = [
        dateFrom,
        dateTo,
        userId,
        customerId,
        supplierId,
        categoryId,
        type !== 'all' ? '1' : '',
        searchName,
    ].filter(Boolean).length;

    function buildParams() {
        const p: Record<string, string> = {};
        if (dateFrom) p.date_from = dateFrom;
        if (dateTo) p.date_to = dateTo;
        if (userId) p.user_id = userId;
        if (customerId) p.customer_id = customerId;
        if (supplierId) p.supplier_id = supplierId;
        if (categoryId) p.category_id = categoryId;
        if (type !== 'all') p.type = type;
        if (searchName) p.search_name = searchName;
        return p;
    }

    function handleSearch() {
        router.get('/reports/returns/details', buildParams(), { preserveScroll: true });
    }

    function handleReset() {
        setDateFrom('');
        setDateTo('');
        setUserId('');
        setCustomerId('');
        setSupplierId('');
        setCategoryId('');
        setType('all');
        setSearchName('');
        router.get('/reports/returns/details', {}, { preserveScroll: true });
    }

    function buildExportUrl(format: 'excel' | 'pdf') {
        const qs = new URLSearchParams(buildParams()).toString();
        return `/reports/returns/details/${format}${qs ? `?${qs}` : ''}`;
    }

    const grandTotal = data.reduce((s, e) => s + e.total_amount, 0);
    const grandCount = data.reduce((s, e) => s + e.return_count, 0);
    const customerTotal = data
        .filter((e) => e.entity_type === 'customer')
        .reduce((s, e) => s + e.total_amount, 0);
    const customerCount = data
        .filter((e) => e.entity_type === 'customer')
        .reduce((s, e) => s + e.return_count, 0);
    const customerEntities = data.filter((e) => e.entity_type === 'customer').length;
    const supplierTotal = data
        .filter((e) => e.entity_type === 'supplier')
        .reduce((s, e) => s + e.total_amount, 0);
    const supplierCount = data
        .filter((e) => e.entity_type === 'supplier')
        .reduce((s, e) => s + e.return_count, 0);
    const supplierEntities = data.filter((e) => e.entity_type === 'supplier').length;

    const avgReturn = grandCount > 0 ? grandTotal / grandCount : 0;
    const customerShare = grandTotal > 0 ? Math.round((customerTotal / grandTotal) * 1000) / 10 : 0;
    const supplierShare = grandTotal > 0 ? Math.round((supplierTotal / grandTotal) * 1000) / 10 : 0;

    const hasMatchedItems = data.some((e) =>
        e.returns.some((r) => r.items.some((item) => item.is_matched))
    );
    const matchedTotal = data.reduce(
        (sum, entity) =>
            sum +
            entity.returns.reduce(
                (rSum, ret) =>
                    rSum +
                    ret.items.reduce(
                        (iSum, item) => iSum + (item.is_matched ? Number(item.line_total) : 0),
                        0
                    ),
                0
            ),
        0
    );

    return (
        <AppShell pageTitle="تفاصيل المرتجعات">
            <Head title="تفاصيل مرتجعات الجهات والأصناف" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6" dir="rtl">
                {/* Top Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <Link
                                href="/reports/returns"
                                title="العودة إلى تقرير المرتجعات"
                                aria-label="العودة إلى تقرير المرتجعات"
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
                                    تفاصيل مرتجعات الجهات والأصناف
                                </h1>
                                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                                    تفصيل عمليات الإرجاع بحسب العملاء والموردين وفواتير الإرجاع والأصناف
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

                {/* Executive KPI Section (12 columns) */}
                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 modern:gap-4">
                    {/* 7 columns: Core Financial Summary */}
                    <SpatialCard hideHeader className="xl:col-span-7 flex flex-col justify-between">
                        <div className="flex flex-col justify-between h-full text-start">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
                                <div className="flex items-center gap-2">
                                    <span className="w-2.5 h-2.5 rounded-badge bg-primary shrink-0" />
                                    <h2 className="text-sm font-black text-foreground">ملخص مرتجعات الجهات والأصناف</h2>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {(dateFrom || dateTo) && (
                                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted-foreground bg-surface-subtle border border-borderSubtle px-2.5 py-1 rounded-badge font-number">
                                            <Calendar className="w-3.5 h-3.5" />
                                            {dateFrom || 'البداية'} — {dateTo || 'الآن'}
                                        </span>
                                    )}
                                    <span className="px-2.5 py-1 rounded-badge bg-primary/15 text-primary text-xs font-black border border-primary/25 font-number">
                                        {formatQuantity(data.length)} جهة
                                    </span>
                                </div>
                            </div>

                            {/* Hero Metric */}
                            <div className="mb-6">
                                <p className="text-xs font-bold text-muted-foreground mb-1">الإجمالي الكلي للمرتجعات</p>
                                <div className="flex items-baseline gap-2.5 flex-wrap">
                                    <span className="text-4xl sm:text-5xl font-black text-foreground tracking-tight font-number">
                                        {formatMoney(grandTotal)}
                                    </span>
                                    <span className="text-lg font-extrabold text-muted-foreground">{CURRENCY_LABEL}</span>
                                </div>
                                <p className="text-xs font-semibold text-muted-foreground mt-1.5 font-number">
                                    إجمالي حالات الإرجاع المسجلة: {formatQuantity(grandCount)} عملية
                                </p>
                            </div>

                            {/* Customer vs Supplier Returns */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5">
                                <div className="p-4 rounded-control bg-destructive/[0.04] dark:bg-destructive/[0.06] border-2 border-destructive/60 dark:border-destructive/70 shadow-sm">
                                    <div className="flex items-center justify-between mb-2 gap-2">
                                        <span className="text-sm font-black text-destructive flex items-center gap-1.5">
                                            <RotateCcw className="w-4 h-4 shrink-0" />
                                            مرتجعات العملاء
                                        </span>
                                        <span className="text-xs font-black bg-destructive text-destructive-foreground px-2.5 py-0.5 rounded-badge font-number shadow-sm">
                                            {formatQuantity(customerCount)} حالة
                                        </span>
                                    </div>
                                    <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                                        {formatMoney(customerTotal)}{' '}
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
                                            {formatQuantity(supplierCount)} حالة
                                        </span>
                                    </div>
                                    <div className="text-xl sm:text-2xl font-black text-foreground font-number">
                                        {formatMoney(supplierTotal)}{' '}
                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Bottom Quick Insights Strip */}
                            <div className="grid grid-cols-3 gap-3 pt-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    <span className="text-xs font-bold text-muted-foreground block mb-1">عدد الجهات</span>
                                    <span className="text-lg font-black text-foreground font-number">
                                        {formatQuantity(data.length)}
                                    </span>
                                </div>
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    <span className="text-xs font-bold text-muted-foreground block mb-1">إجمالي الحالات</span>
                                    <span className="text-lg font-black text-foreground font-number">
                                        {formatQuantity(grandCount)}
                                    </span>
                                </div>
                                <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                    <span className="text-xs font-bold text-muted-foreground block mb-1">متوسط العملية</span>
                                    <span className="text-lg font-black text-foreground font-number">
                                        {formatMoney(avgReturn)}{' '}
                                        <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                                    </span>
                                </div>
                            </div>
                        </div>
                    </SpatialCard>

                    {/* 5 columns: Distribution & Matched Search */}
                    <SpatialCard hideHeader className="xl:col-span-5 flex flex-col justify-between">
                        <div className="flex flex-col justify-between h-full text-start gap-4">
                            <div className="flex-1 flex flex-col">
                                <div className="flex items-center justify-between mb-4 shrink-0">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-9 h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                            <Percent className="w-4 h-4" />
                                        </div>
                                        <h2 className="text-base font-black text-foreground">توزيع المرتجعات حسب الجهة</h2>
                                    </div>
                                    <span className="text-xs font-extrabold px-2.5 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-muted-foreground font-number">
                                        {formatQuantity(data.length)} جهة
                                    </span>
                                </div>

                                <div className="flex-1 flex flex-col justify-between gap-3">
                                    {/* Customer Share */}
                                    <div className="flex-1 p-4 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex flex-col justify-center gap-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="font-black text-sm text-foreground truncate">حصة مرتجعات العملاء</span>
                                                <span className="text-xs font-bold text-muted-foreground shrink-0 font-number">
                                                    ({formatQuantity(customerEntities)} عميل)
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="text-sm font-black text-foreground font-number">
                                                    {formatMoney(customerTotal)} {CURRENCY_LABEL}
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
                                    <div className="flex-1 p-4 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex flex-col justify-center gap-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span className="font-black text-sm text-foreground truncate">حصة مرتجعات الموردين</span>
                                                <span className="text-xs font-bold text-muted-foreground shrink-0 font-number">
                                                    ({formatQuantity(supplierEntities)} مورد)
                                                </span>
                                            </div>
                                            <div className="flex items-center gap-2 shrink-0">
                                                <span className="text-sm font-black text-foreground font-number">
                                                    {formatMoney(supplierTotal)} {CURRENCY_LABEL}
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

                                    {/* Entities / Search Match Summary Bar */}
                                    {hasMatchedItems ? (
                                        <div className="p-3.5 rounded-control bg-warning/10 dark:bg-warning/15 border border-warning/40 flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 text-warning font-black text-sm">
                                                <Star className="w-4 h-4 fill-warning shrink-0" />
                                                <span>إجمالي الصنف المطابق للبحث</span>
                                            </div>
                                            <span className="text-base font-black text-foreground font-number">
                                                {formatMoney(matchedTotal)} {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    ) : (
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-2">
                                            <span className="text-sm font-black text-foreground">توزيع الجهات المسجلة</span>
                                            <div className="flex items-center gap-3 text-xs font-extrabold font-number">
                                                <span className="text-destructive">{formatQuantity(customerEntities)} عملاء</span>
                                                <span className="text-muted-foreground">•</span>
                                                <span className="text-warning">{formatQuantity(supplierEntities)} موردين</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="pt-3.5 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex items-center justify-between text-sm font-bold text-muted-foreground shrink-0">
                                <span>إجمالي المرتجعات الموزعة</span>
                                <span className="text-base font-black text-foreground font-number">
                                    {formatMoney(grandTotal)} {CURRENCY_LABEL}
                                </span>
                            </div>
                        </div>
                    </SpatialCard>
                </div>

                {/* Main Entities & Items Table */}
                <SpatialCard hideHeader>
                    <div className="pb-5 mb-5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex flex-wrap items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                <Users className="w-5 h-5" />
                            </div>
                            <div>
                                <h2 className="text-base font-black text-foreground">
                                    جدول مرتجعات الجهات ({formatQuantity(data.length)} جهة)
                                </h2>
                                <p className="text-xs font-medium text-muted-foreground mt-0.5">
                                    اضغط على أي جهة لعرض فواتير الإرجاع وتفاصيل الأصناف المرجعة
                                </p>
                            </div>
                        </div>
                    </div>

                    {data.length === 0 ? (
                        <div className="py-16 text-center text-muted-foreground font-semibold text-sm flex flex-col items-center gap-2">
                            <RotateCcw className="w-12 h-12 opacity-30" />
                            <span>لا توجد مرتجعات مطابقة لخيارات البحث</span>
                        </div>
                    ) : (
                        <DashboardDataTable
                            minWidthClass="min-w-[660px]"
                            headerRow={
                                <>
                                    <th className="py-3.5 px-4 text-start">الجهة</th>
                                    <th className="py-3.5 px-4 text-center border-s border-borderSubtle">النوع</th>
                                    <th className="py-3.5 px-4 text-center border-s border-borderSubtle">الحالات</th>
                                    <th className="py-3.5 px-4 text-end border-s border-borderSubtle">الإجمالي</th>
                                </>
                            }
                        >
                            {data.map((entity) => {
                                const entityKey = `${entity.entity_type}-${entity.entity_id}`;
                                const isEntityExpanded = expandedEntities.has(entityKey);
                                const isCustomer = entity.entity_type === 'customer';
                                const prefix = isCustomer ? 'RET#' : 'PRET#';

                                return (
                                    <React.Fragment key={entityKey}>
                                        {/* Entity Row */}
                                        <tr
                                            onClick={() => toggleEntity(entityKey)}
                                            className={cn(
                                                'cursor-pointer transition-colors',
                                                isEntityExpanded
                                                    ? 'bg-primary/5 dark:bg-primary/10 hover:bg-primary/10 dark:hover:bg-primary/15'
                                                    : 'hover:bg-primary/10 dark:hover:bg-primary/15'
                                            )}
                                        >
                                            <td className="py-3.5 px-4">
                                                <div className="flex items-center gap-3 min-w-0">
                                                    <span
                                                        className={cn(
                                                            'w-8 h-8 rounded-control flex items-center justify-center transition-colors shrink-0 border',
                                                            isEntityExpanded
                                                                ? 'bg-primary text-primary-foreground border-primary'
                                                                : 'bg-surface-subtle text-muted-foreground border-borderSubtle'
                                                        )}
                                                    >
                                                        {isEntityExpanded ? (
                                                            <ChevronUp className="w-4 h-4" />
                                                        ) : (
                                                            <ChevronDown className="w-4 h-4" />
                                                        )}
                                                    </span>
                                                    <span className="font-black text-sm sm:text-base text-foreground truncate">
                                                        {entity.entity_name}
                                                    </span>
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-4 text-center border-s border-borderSubtle">
                                                <span
                                                    className={cn(
                                                        'text-xs font-black px-2.5 py-0.5 rounded-badge shadow-sm',
                                                        isCustomer
                                                            ? 'bg-destructive text-destructive-foreground'
                                                            : 'bg-warning text-warning-foreground'
                                                    )}
                                                >
                                                    {isCustomer ? 'عميل' : 'مورد'}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-4 text-center border-s border-borderSubtle text-sm font-bold text-muted-foreground font-number whitespace-nowrap">
                                                {formatQuantity(entity.return_count)} مرتجع
                                            </td>
                                            <td
                                                className={cn(
                                                    'py-3.5 px-4 text-end border-s border-borderSubtle text-sm sm:text-base font-black font-number whitespace-nowrap',
                                                    isCustomer ? 'text-destructive' : 'text-warning'
                                                )}
                                            >
                                                {formatMoney(entity.total_amount)} {CURRENCY_LABEL}
                                            </td>
                                        </tr>

                                        {/* Expanded Entity Returns */}
                                        {isEntityExpanded && (
                                            <tr>
                                                <td colSpan={4} className="p-3 sm:p-5 bg-surface-subtle/50 border-t border-borderSubtle">
                                                    <DashboardDataTable
                                                        headerRow={
                                                            <>
                                                                <th className="py-3 px-4 text-start">رقم المرتجع</th>
                                                                <th className="py-3 px-4 text-start border-s border-borderSubtle">التاريخ</th>
                                                                <th className="py-3 px-4 text-end border-s border-borderSubtle">الإجمالي</th>
                                                                <th className="py-3 px-4 text-center border-s border-borderSubtle">التفاصيل</th>
                                                            </>
                                                        }
                                                    >
                                                        {entity.returns.map((ret) => {
                                                            const retKey = `${entity.entity_type}-${ret.id}`;
                                                            const isReturnExpanded = expandedReturns.has(retKey);
                                                            return (
                                                                <React.Fragment key={retKey}>
                                                                    <tr className="hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors">
                                                                        <td className="py-3.5 px-4 font-black text-primary font-number">
                                                                            <div className="flex items-center gap-2">
                                                                                <Receipt className="w-4 h-4 text-primary/70 shrink-0" />
                                                                                <span>{prefix}{ret.id}</span>
                                                                            </div>
                                                                        </td>
                                                                        <td className="py-3.5 px-4 border-s border-borderSubtle text-sm font-bold text-muted-foreground font-number whitespace-nowrap">
                                                                            {ret.date ? ret.date.substring(0, 10) : '—'}
                                                                        </td>
                                                                        <td
                                                                            className={cn(
                                                                                'py-3.5 px-4 border-s border-borderSubtle text-end font-black text-sm font-number whitespace-nowrap',
                                                                                isCustomer ? 'text-destructive' : 'text-warning'
                                                                            )}
                                                                        >
                                                                            {formatMoney(ret.total)} {CURRENCY_LABEL}
                                                                        </td>
                                                                        <td className="py-3.5 px-4 border-s border-borderSubtle text-center whitespace-nowrap">
                                                                            <button
                                                                                type="button"
                                                                                onClick={() => toggleReturn(retKey)}
                                                                                className={cn(
                                                                                    buttonVariants({
                                                                                        variant: isReturnExpanded
                                                                                            ? 'dashboard-primary'
                                                                                            : 'dashboard-soft',
                                                                                        size: 'dashboard-xs',
                                                                                    }),
                                                                                    'gap-1.5 cursor-pointer'
                                                                                )}
                                                                            >
                                                                                {isReturnExpanded ? (
                                                                                    <ChevronUp className="w-3.5 h-3.5" />
                                                                                ) : (
                                                                                    <ChevronDown className="w-3.5 h-3.5" />
                                                                                )}
                                                                                <span>{isReturnExpanded ? 'إخفاء الأصناف' : 'عرض الأصناف'}</span>
                                                                                <span className="font-number">({ret.items?.length || 0})</span>
                                                                            </button>
                                                                        </td>
                                                                    </tr>

                                                                    {isReturnExpanded && (
                                                                        <tr>
                                                                            <td colSpan={4} className="p-3 sm:p-4 bg-surface-subtle/70">
                                                                                <div className="rounded-control border border-borderSubtle bg-card overflow-hidden">
                                                                                    <div className="px-4 py-2.5 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between gap-2">
                                                                                        <div className="flex items-center gap-2 text-sm font-black text-foreground">
                                                                                            <FileText className="w-4 h-4 text-primary" />
                                                                                            <span>الأصناف المرجعة بالعملية {prefix}{ret.id}</span>
                                                                                        </div>
                                                                                        <span className="text-xs font-bold text-muted-foreground font-number">
                                                                                            {formatQuantity(ret.items?.length || 0)} أصناف
                                                                                        </span>
                                                                                    </div>

                                                                                    <div className="overflow-x-auto">
                                                                                        <table className="w-full text-start border-collapse min-w-[560px]">
                                                                                            <thead>
                                                                                                <tr className="border-b border-borderSubtle bg-surface-subtle/50 text-xs font-black text-muted-foreground">
                                                                                                    <th className="py-2.5 px-4 text-start">الصنف</th>
                                                                                                    <th className="py-2.5 px-3 text-center border-s border-borderSubtle">الحجم</th>
                                                                                                    <th className="py-2.5 px-3 text-center border-s border-borderSubtle">العدد</th>
                                                                                                    <th className="py-2.5 px-3 text-center border-s border-borderSubtle">الكمية</th>
                                                                                                    <th className="py-2.5 px-3 text-end border-s border-borderSubtle">السعر الفردي</th>
                                                                                                    <th className="py-2.5 px-4 text-end border-s border-borderSubtle">الإجمالي</th>
                                                                                                </tr>
                                                                                            </thead>
                                                                                            <tbody className="divide-y divide-borderSubtle text-sm">
                                                                                                {ret.items.map((item, idx) => (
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
                                                                                                        <td className="py-3 px-3 text-center border-s border-borderSubtle text-xs font-bold text-primary">
                                                                                                            {item.size_label || '—'}
                                                                                                        </td>
                                                                                                        <td className="py-3 px-3 text-center border-s border-borderSubtle font-bold text-foreground font-number">
                                                                                                            {formatQuantity(item.count || 1)}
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

            <ReturnsDetailsFilterDrawer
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
                type={type}
                setType={setType}
                searchName={searchName}
                setSearchName={setSearchName}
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
