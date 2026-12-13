import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { ExportButton } from '@/components/ui/ExportButton';
import { buttonVariants } from '@/components/ui/button';
import {
    CURRENCY_LABEL,
    formatMoney,
    formatQuantity,
    formatQuantityUnitLabel,
} from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    StockStatusFilterDrawer,
    CategoryOption,
    PriceTierOption,
    ProductOption,
} from './components/StockStatusFilterDrawer';
import {
    ArrowRight,
    SlidersHorizontal,
    Boxes,
    PackageCheck,
    AlertTriangle,
    XCircle,
    Layers,
    Wrench,
    Package,
    ShoppingBag,
    Trash2,
    ChevronDown,
    ArrowUpDown,
    ArrowUp,
    ArrowDown,
} from 'lucide-react';

interface StockProduct {
    id: number;
    name: string;
    category: string;
    is_operational: boolean;
    unit: string;
    selling_type: string;
    tier: string | null;
    stock: number;
    min_stock: number;
    status: 'ok' | 'warning' | 'critical';
    last_purchase_cost: number | null;
    avg_purchase_cost: number | null;
    last_sale_price: number | null;
    avg_sale_price: number | null;
    total_sold: number | null;
    net_sale_qty: number | null;
    total_wasted: number | null;
    total_return_in: number | null;
    avg_return_in_price: number | null;
    total_return_out: number | null;
    avg_return_out_price: number | null;
    total_purchased: number | null;
    profit: number;
}

interface StockStatusProps {
    categories: CategoryOption[];
    priceTiers?: PriceTierOption[];
    products: ProductOption[];
    filters: {
        categoryId?: number | null;
        sellingType?: string | null;
        priceTierId?: number | null;
        lowStockOnly?: boolean;
        showSold?: boolean;
        showWasted?: boolean;
        showPurchased?: boolean;
        dateFrom?: string | null;
        dateTo?: string | null;
        productIds?: (number | string)[];
        searchName?: string | null;
    };
    data: StockProduct[];
}

export default function StockStatus({
    categories,
    priceTiers = [],
    products,
    filters,
    data,
}: StockStatusProps) {
    const [isFilterOpen, setIsFilterOpen] = useState(false);
    const BATCH_SIZE = 50;
    const [visibleCount, setVisibleCount] = useState(BATCH_SIZE);
    type SortKey = 'stock' | 'cost' | 'sale' | 'value' | 'profit';
    const [sortKey, setSortKey] = useState<SortKey | null>(null);
    const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

    useEffect(() => {
        setVisibleCount(BATCH_SIZE);
    }, [data]);

    const handleSort = (key: SortKey) => {
        if (sortKey !== key) {
            setSortKey(key);
            setSortDir('asc');
            return;
        }
        if (sortDir === 'asc') {
            setSortDir('desc');
            return;
        }
        setSortKey(null);
    };

    const sortedData = useMemo(() => {
        if (!sortKey) return data;

        const getSortRaw = (p: StockProduct): number | null => {
            switch (sortKey) {
                case 'stock':
                    return Number.isFinite(Number(p.stock)) ? Number(p.stock) : null;
                case 'cost': {
                    const c = p.avg_purchase_cost ?? p.last_purchase_cost;
                    return c !== null && c !== undefined ? Number(c) : null;
                }
                case 'sale': {
                    if (p.is_operational) return null;
                    const s = p.avg_sale_price ?? p.last_sale_price;
                    return s !== null && s !== undefined ? Number(s) : null;
                }
                case 'value': {
                    const qty = Math.max(0, Number(p.stock) || 0);
                    const c = p.avg_purchase_cost ?? p.last_purchase_cost;
                    if (c === null || c === undefined) return null;
                    return qty * Number(c);
                }
                case 'profit':
                    return p.profit !== null && p.profit !== undefined ? Number(p.profit) : null;
            }
        };

        return [...data].sort((a, b) => {
            const rawA = getSortRaw(a);
            const rawB = getSortRaw(b);
            const valA = rawA ?? 0;
            const valB = rawB ?? 0;

            if (valA !== valB) {
                return sortDir === 'asc' ? valA - valB : valB - valA;
            }

            const nullA = rawA === null ? 1 : 0;
            const nullB = rawB === null ? 1 : 0;
            return nullA - nullB;
        });
    }, [data, sortKey, sortDir]);

    const visibleData = useMemo(() => sortedData.slice(0, visibleCount), [sortedData, visibleCount]);
    const remainingCount = Math.max(0, sortedData.length - visibleData.length);

    const [categoryId, setCategoryId] = useState(
        filters.categoryId ? String(filters.categoryId) : ''
    );
    const [priceTierId, setPriceTierId] = useState(
        filters.priceTierId ? String(filters.priceTierId) : ''
    );
    const [lowStockOnly, setLowStockOnly] = useState(Boolean(filters.lowStockOnly));
    const [showSold, setShowSold] = useState(Boolean(filters.showSold));
    const [showWasted, setShowWasted] = useState(Boolean(filters.showWasted));
    const [dateFrom, setDateFrom] = useState(filters.dateFrom || '');
    const [dateTo, setDateTo] = useState(filters.dateTo || '');

    const initialMultiSearch = useMemo(() => {
        const ids = (filters.productIds || [])
            .map((v) => String(v).trim())
            .filter((v) => v !== '');
        const names = filters.searchName
            ? filters.searchName
                  .split(',')
                  .map((s) => s.trim())
                  .filter((s) => s !== '')
            : [];
        return [...ids, ...names];
    }, [filters.productIds, filters.searchName]);

    const [multiSearch, setMultiSearch] = useState<string[]>(initialMultiSearch);

    const parseMultiSearch = (items: string[]) => {
        const prodIds: string[] = [];
        const sNames: string[] = [];
        items.forEach((raw) => {
            const trimmed = raw.trim();
            if (!trimmed) return;
            if (!Number.isNaN(Number(trimmed))) {
                prodIds.push(trimmed);
            } else {
                sNames.push(trimmed);
            }
        });
        return { prodIds, sNames };
    };

    const applyFilter = () => {
        const { prodIds, sNames } = parseMultiSearch(multiSearch);
        const query: Record<string, string | number> = {};

        if (categoryId) query.category_id = categoryId;
        if (priceTierId) query.price_tier_id = priceTierId;
        if (lowStockOnly) query.low_stock_only = 1;
        if (showSold) query.show_sold = 1;
        if (showWasted) query.show_wasted = 1;
        if (dateFrom) query.date_from = dateFrom;
        if (dateTo) query.date_to = dateTo;
        if (prodIds.length > 0) query.product_ids = prodIds.join(',');
        if (sNames.length > 0) query.search_name = sNames.join(',');

        router.get('/reports/stock-status', query, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const resetFilter = () => {
        setCategoryId('');
        setPriceTierId('');
        setLowStockOnly(false);
        setShowSold(false);
        setShowWasted(false);
        setDateFrom('');
        setDateTo('');
        setMultiSearch([]);
        router.get('/reports/stock-status', {}, { preserveState: true, preserveScroll: true });
    };

    const activeFilterCount = [
        categoryId,
        priceTierId,
        lowStockOnly,
        showSold,
        showWasted,
        dateFrom,
        dateTo,
        multiSearch.length > 0,
    ].filter(Boolean).length;

    const buildExportQuery = () => {
        const { prodIds, sNames } = parseMultiSearch(multiSearch);
        const params = new URLSearchParams();

        if (categoryId) params.set('category_id', categoryId);
        if (priceTierId) params.set('price_tier_id', priceTierId);
        if (lowStockOnly) params.set('low_stock_only', '1');
        if (showSold) params.set('show_sold', '1');
        if (showWasted) params.set('show_wasted', '1');
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        if (prodIds.length > 0) params.set('product_ids', prodIds.join(','));
        if (sNames.length > 0) params.set('search_name', sNames.join(','));
        if (sortKey) {
            params.set('sort_by', sortKey);
            params.set('sort_dir', sortDir);
        }

        const qs = params.toString();
        return qs ? `?${qs}` : '';
    };

    const exportQuery = buildExportQuery();
    const exportExcelUrl = `/reports/stock-status/excel${exportQuery}`;
    const exportPdfUrl = `/reports/stock-status/pdf${exportQuery}`;

    const summary = useMemo(() => {
        let okCount = 0;
        let warningCount = 0;
        let criticalCount = 0;
        let storeCapital = 0;
        let operationalCapital = 0;
        let storeCount = 0;
        let operationalCount = 0;
        let totalUnits = 0;
        let totalProfit = 0;
        let totalSoldUnits = 0;
        let totalWastedUnits = 0;

        data.forEach((p) => {
            if (p.status === 'ok') okCount++;
            else if (p.status === 'warning') warningCount++;
            else criticalCount++;

            const stockQty = Math.max(0, Number(p.stock) || 0);
            const unitCost = Number(p.avg_purchase_cost ?? p.last_purchase_cost ?? 0);
            const val = stockQty * unitCost;

            totalUnits += stockQty;
            totalProfit += Number(p.profit) || 0;
            if (p.total_sold !== null) totalSoldUnits += Number(p.total_sold) || 0;
            if (p.total_wasted !== null) totalWastedUnits += Number(p.total_wasted) || 0;

            if (p.is_operational) {
                operationalCapital += val;
                operationalCount++;
            } else {
                storeCapital += val;
                storeCount++;
            }
        });

        const totalCapital = storeCapital + operationalCapital;
        const totalProducts = data.length;

        return {
            totalProducts,
            okCount,
            warningCount,
            criticalCount,
            storeCapital,
            operationalCapital,
            totalCapital,
            storeCount,
            operationalCount,
            totalUnits,
            totalProfit,
            totalSoldUnits,
            totalWastedUnits,
            storePct: totalCapital > 0 ? (storeCapital / totalCapital) * 100 : 0,
            operationalPct: totalCapital > 0 ? (operationalCapital / totalCapital) * 100 : 0,
        };
    }, [data]);

    const statusConfig = {
        ok: {
            label: 'متوفر',
            badgeCls: 'bg-success/15 text-success border-success/30',
        },
        warning: {
            label: 'منخفض',
            badgeCls: 'bg-warning/15 text-warning border-warning/30',
        },
        critical: {
            label: 'نافد',
            badgeCls: 'bg-destructive/15 text-destructive border-destructive/30',
        },
    } as const;

    const innerCardCls =
        'rounded-control p-3.5 shadow-sm border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle';

    const statusRows = [
        {
            key: 'ok',
            label: 'متوفر بكمية آمنة',
            count: summary.okCount,
            pct: summary.totalProducts > 0 ? (summary.okCount / summary.totalProducts) * 100 : 0,
            pillCls: 'bg-success text-success-foreground',
            barCls: 'bg-success',
            icon: PackageCheck,
            iconCls: 'text-success',
        },
        {
            key: 'warning',
            label: 'قارب على النفاد (نواقص)',
            count: summary.warningCount,
            pct:
                summary.totalProducts > 0
                    ? (summary.warningCount / summary.totalProducts) * 100
                    : 0,
            pillCls: 'bg-warning text-warning-foreground',
            barCls: 'bg-warning',
            icon: AlertTriangle,
            iconCls: 'text-warning',
        },
        {
            key: 'critical',
            label: 'نافد / رصيد صفر',
            count: summary.criticalCount,
            pct:
                summary.totalProducts > 0
                    ? (summary.criticalCount / summary.totalProducts) * 100
                    : 0,
            pillCls: 'bg-destructive text-destructive-foreground',
            barCls: 'bg-destructive',
            icon: XCircle,
            iconCls: 'text-destructive',
        },
    ];

    const colSpanTotal = 7 + (showSold ? 1 : 0) + (showWasted ? 1 : 0);

    return (
        <AppShell pageTitle="تقرير المخزون الحالي">
            <Head title="تقرير المخزون الحالي - التقارير" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6" dir="rtl">
                {/* Top Action Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <Link
                                href="/reports"
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-secondary',
                                        size: 'dashboard-sm',
                                    }),
                                    'modern:h-10 modern:w-10 modern:px-0 shrink-0'
                                )}
                                title="العودة للتقارير"
                            >
                                <ArrowRight className="w-4 h-4" />
                            </Link>

                            <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <Boxes className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight truncate">
                                        تقرير المخزون الحالي
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(summary.totalProducts)} صنف
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    جرد الكميات المتوفرة، تقييم رأس المال، وحالة التنبيهات للنواقص والأصناف النافدة
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                            <button
                                type="button"
                                onClick={() => setIsFilterOpen(true)}
                                className={cn(
                                    buttonVariants({
                                        variant:
                                            activeFilterCount > 0
                                                ? 'dashboard-primary'
                                                : 'dashboard-secondary',
                                        size: 'dashboard-sm',
                                    }),
                                    'cursor-pointer whitespace-nowrap gap-2'
                                )}
                            >
                                <SlidersHorizontal className="w-4 h-4 shrink-0" />
                                <span>تصفية وفلترة</span>
                                {activeFilterCount > 0 && (
                                    <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-badge text-[11px] font-black bg-white/25 text-current font-number">
                                        {activeFilterCount}
                                    </span>
                                )}
                            </button>

                            <ExportButton format="excel" href={exportExcelUrl} />
                            <ExportButton format="pdf" href={exportPdfUrl} />
                        </div>
                    </div>
                </SpatialCard>

                {/* Executive KPI Bento Grid (7 + 5 cols) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Capital & Value Breakdown (7 cols) */}
                    <div className="lg:col-span-7 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col justify-between">
                            <div className="flex flex-col gap-5 h-full justify-between">
                                <div className="flex items-start justify-between gap-4 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                                    <div>
                                        <div className="flex items-center gap-2 text-muted-foreground text-xs font-bold mb-1.5">
                                            <Boxes className="w-4 h-4 text-primary" />
                                            <span>إجمالي قيمة المخزون الحالي (بسعر التكلفة)</span>
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-3xl sm:text-4xl font-black text-foreground tracking-tight font-number">
                                                {formatMoney(summary.totalCapital)}
                                            </span>
                                            <span className="text-sm font-extrabold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="px-3 py-1.5 rounded-control bg-primary/10 border border-primary/20 text-primary text-xs font-black shrink-0 font-number">
                                        {formatQuantity(summary.totalProducts)} صنف مجرود
                                    </div>
                                </div>

                                {/* Store vs Operational Stock Capital Highlight Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="rounded-control p-4 bg-success/[0.04] dark:bg-success/[0.06] border-2 border-success/60 dark:border-success/70 shadow-sm flex flex-col justify-between gap-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 text-sm font-black text-success">
                                                <Package className="w-4 h-4 shrink-0" />
                                                <span>بضاعة البيع التجارية</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-success text-success-foreground font-number">
                                                {summary.storePct.toFixed(1)}%
                                            </span>
                                        </div>

                                        <div>
                                            <div className="flex items-baseline gap-1.5">
                                                <span className="text-2xl font-black text-foreground font-number">
                                                    {formatMoney(summary.storeCapital)}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {CURRENCY_LABEL}
                                                </span>
                                            </div>
                                            <p className="text-xs font-bold text-muted-foreground mt-1 font-number">
                                                {formatQuantity(summary.storeCount)} صنف تجاري مخصص للبيع
                                            </p>
                                        </div>
                                    </div>

                                    <div className="rounded-control p-4 bg-warning/[0.04] dark:bg-warning/[0.06] border-2 border-warning/60 dark:border-warning/70 shadow-sm flex flex-col justify-between gap-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 text-sm font-black text-warning">
                                                <Wrench className="w-4 h-4 shrink-0" />
                                                <span>المواد التشغيلية والتعبئة</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-warning text-warning-foreground font-number">
                                                {summary.operationalPct.toFixed(1)}%
                                            </span>
                                        </div>

                                        <div>
                                            <div className="flex items-baseline gap-1.5">
                                                <span className="text-2xl font-black text-foreground font-number">
                                                    {formatMoney(summary.operationalCapital)}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {CURRENCY_LABEL}
                                                </span>
                                            </div>
                                            <p className="text-xs font-bold text-muted-foreground mt-1 font-number">
                                                {formatQuantity(summary.operationalCount)} صنف تشغيلي ومستلزمات
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Bottom 3 Metric Summary Boxes */}
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1">
                                            إجمالي الرصيد المتاح
                                        </div>
                                        <div className="text-xl font-black text-foreground font-number">
                                            {formatQuantity(summary.totalUnits)}
                                        </div>
                                    </div>

                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1">
                                            أصناف بحاجة للتنبيه
                                        </div>
                                        <div
                                            className={cn(
                                                'text-xl font-black font-number',
                                                summary.warningCount + summary.criticalCount > 0
                                                    ? 'text-destructive'
                                                    : 'text-success'
                                            )}
                                        >
                                            {formatQuantity(
                                                summary.warningCount + summary.criticalCount
                                            )}
                                        </div>
                                    </div>

                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1">
                                            صافي الأرباح بالفترة
                                        </div>
                                        <div
                                            className={cn(
                                                'text-xl font-black font-number flex items-baseline gap-1',
                                                summary.totalProfit >= 0
                                                    ? 'text-success'
                                                    : 'text-destructive'
                                            )}
                                        >
                                            <span>{formatMoney(summary.totalProfit)}</span>
                                            <span className="text-[11px] font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </SpatialCard>
                    </div>

                    {/* Availability Status Breakdown (5 cols) */}
                    <div className="lg:col-span-5 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col">
                            <div className="flex flex-col gap-4 h-full">
                                <div className="flex items-center justify-between gap-3 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3.5">
                                    <div className="flex items-center gap-2.5">
                                        <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                            <Layers className="w-4 h-4" />
                                        </span>
                                        <div>
                                            <h2 className="text-base font-black text-foreground">
                                                توزيع حالات توفر المخزون
                                            </h2>
                                            <p className="text-xs font-semibold text-muted-foreground">
                                                تصنيف الأصناف مقارنة بحد التنبيه الأدنى
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex-1 flex flex-col justify-between gap-3">
                                    {statusRows.map((row) => {
                                        const Icon = row.icon;
                                        return (
                                            <div
                                                key={row.key}
                                                className={cn(
                                                    innerCardCls,
                                                    'flex flex-col justify-between gap-2.5'
                                                )}
                                            >
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-2 min-w-0">
                                                        <Icon
                                                            className={cn(
                                                                'w-4 h-4 shrink-0',
                                                                row.iconCls
                                                            )}
                                                        />
                                                        <span className="text-sm font-black text-foreground truncate">
                                                            {row.label}
                                                        </span>
                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <span className="text-sm font-black text-foreground font-number">
                                                            {formatQuantity(row.count)} صنف
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                'px-2 py-0.5 rounded-badge text-[11px] font-black font-number min-w-[46px] text-center',
                                                                row.pillCls
                                                            )}
                                                        >
                                                            {row.pct.toFixed(1)}%
                                                        </span>
                                                    </div>
                                                </div>

                                                <div className="h-2 w-full rounded-control bg-black/[0.07] dark:bg-white/[0.08] overflow-hidden">
                                                    <div
                                                        className={cn(
                                                            'h-full rounded-control transition-all duration-500',
                                                            row.barCls
                                                        )}
                                                        style={{
                                                            width: `${Math.min(100, Math.max(row.count > 0 ? 3 : 0, row.pct))}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        </SpatialCard>
                    </div>
                </div>

                {/* Stock Status Detailed Table */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                    <Boxes className="w-4 h-4" />
                                </span>
                                <div>
                                    <h3 className="text-base font-black text-foreground">
                                        كشف أرصدة وتكاليف الأصناف
                                    </h3>
                                    <p className="text-xs font-semibold text-muted-foreground">
                                        الكميات المتوفرة، أسعار التكلفة، ومتوسطات البيع والأرباح
                                    </p>
                                </div>
                            </div>

                            {(showSold || showWasted || lowStockOnly) && (
                                <div className="flex items-center gap-2 flex-wrap">
                                    {lowStockOnly && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-badge text-xs font-black bg-warning/15 text-warning border border-warning/25">
                                            <AlertTriangle className="w-3.5 h-3.5" />
                                            <span>النواقص والنافد فقط</span>
                                        </span>
                                    )}
                                    {showSold && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25">
                                            <ShoppingBag className="w-3.5 h-3.5" />
                                            <span>عمود المبيعات مفعل</span>
                                        </span>
                                    )}
                                    {showWasted && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-badge text-xs font-black bg-destructive/15 text-destructive border border-destructive/25">
                                            <Trash2 className="w-3.5 h-3.5" />
                                            <span>عمود التوالف مفعل</span>
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        <DashboardDataTable
                            minWidthClass={
                                showSold || showWasted ? 'min-w-[1060px]' : 'min-w-[860px]'
                            }
                            isEmpty={data.length === 0}
                            emptyState={
                                <div className="py-12 text-center flex flex-col items-center gap-2">
                                    <Boxes className="w-10 h-10 text-muted-foreground/50" />
                                    <p className="text-base font-black text-foreground">
                                        لا توجد أصناف مطابقة لمعايير التصفية الحالية
                                    </p>
                                    <p className="text-xs font-semibold text-muted-foreground">
                                        جرّب تعديل الفلاتر أو إعادة تعيين البحث لعرض جميع الأصناف
                                    </p>
                                </div>
                            }
                            headerRow={
                                <>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                        الصنف والتصنيف
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black border-s border-borderSubtle whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() => handleSort('stock')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 cursor-pointer transition-colors hover:text-primary',
                                                sortKey === 'stock'
                                                    ? 'text-primary'
                                                    : 'text-muted-foreground'
                                            )}
                                        >
                                            <span>الرصيد الحالي</span>
                                            {sortKey === 'stock' ? (
                                                sortDir === 'asc' ? (
                                                    <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                                                ) : (
                                                    <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                                                )
                                            ) : (
                                                <ArrowUpDown className="w-3.5 h-3.5 opacity-55 shrink-0" />
                                            )}
                                        </button>
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        الحالة
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black border-s border-borderSubtle whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() => handleSort('cost')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 cursor-pointer transition-colors hover:text-primary',
                                                sortKey === 'cost'
                                                    ? 'text-primary'
                                                    : 'text-muted-foreground'
                                            )}
                                        >
                                            <span>سعر التكلفة</span>
                                            {sortKey === 'cost' ? (
                                                sortDir === 'asc' ? (
                                                    <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                                                ) : (
                                                    <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                                                )
                                            ) : (
                                                <ArrowUpDown className="w-3.5 h-3.5 opacity-55 shrink-0" />
                                            )}
                                        </button>
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black border-s border-borderSubtle whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() => handleSort('sale')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 cursor-pointer transition-colors hover:text-primary',
                                                sortKey === 'sale'
                                                    ? 'text-primary'
                                                    : 'text-muted-foreground'
                                            )}
                                        >
                                            <span>سعر البيع</span>
                                            {sortKey === 'sale' ? (
                                                sortDir === 'asc' ? (
                                                    <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                                                ) : (
                                                    <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                                                )
                                            ) : (
                                                <ArrowUpDown className="w-3.5 h-3.5 opacity-55 shrink-0" />
                                            )}
                                        </button>
                                    </th>
                                    {showSold && (
                                        <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                            حركة المبيعات
                                        </th>
                                    )}
                                    {showWasted && (
                                        <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                            التوالف
                                        </th>
                                    )}
                                    <th className="py-3.5 px-4 text-start text-xs font-black border-s border-borderSubtle whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() => handleSort('value')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 cursor-pointer transition-colors hover:text-primary',
                                                sortKey === 'value'
                                                    ? 'text-primary'
                                                    : 'text-muted-foreground'
                                            )}
                                        >
                                            <span>قيمة الرصيد</span>
                                            {sortKey === 'value' ? (
                                                sortDir === 'asc' ? (
                                                    <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                                                ) : (
                                                    <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                                                )
                                            ) : (
                                                <ArrowUpDown className="w-3.5 h-3.5 opacity-55 shrink-0" />
                                            )}
                                        </button>
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black border-s border-borderSubtle whitespace-nowrap">
                                        <button
                                            type="button"
                                            onClick={() => handleSort('profit')}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 cursor-pointer transition-colors hover:text-primary',
                                                sortKey === 'profit'
                                                    ? 'text-primary'
                                                    : 'text-muted-foreground'
                                            )}
                                        >
                                            <span>صافي الربح</span>
                                            {sortKey === 'profit' ? (
                                                sortDir === 'asc' ? (
                                                    <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                                                ) : (
                                                    <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                                                )
                                            ) : (
                                                <ArrowUpDown className="w-3.5 h-3.5 opacity-55 shrink-0" />
                                            )}
                                        </button>
                                    </th>
                                </>
                            }
                            footerRow={
                                data.length > 0 ? (
                                    <>
                                        <td
                                            colSpan={colSpanTotal - 2}
                                            className="py-4 px-4 text-sm font-black text-foreground"
                                        >
                                            الإجمالي الكلي ({formatQuantity(summary.totalProducts)} صنف)
                                        </td>
                                        <td className="py-4 px-4 text-base font-black text-foreground font-number border-s border-borderSubtle whitespace-nowrap">
                                            {formatMoney(summary.totalCapital)}{' '}
                                            <span className="text-xs font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </td>
                                        <td
                                            className={cn(
                                                'py-4 px-4 text-base font-black font-number border-s border-borderSubtle whitespace-nowrap',
                                                summary.totalProfit >= 0
                                                    ? 'text-success'
                                                    : 'text-destructive'
                                            )}
                                        >
                                            {formatMoney(summary.totalProfit)}{' '}
                                            <span className="text-xs font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </td>
                                    </>
                                ) : undefined
                            }
                        >
                            {visibleData.map((p) => {
                                const statusInfo = statusConfig[p.status] ?? statusConfig.ok;
                                const stockQty = Math.max(0, Number(p.stock) || 0);
                                const unitCost = Number(
                                    p.avg_purchase_cost ?? p.last_purchase_cost ?? 0
                                );
                                const stockValue = stockQty * unitCost;
                                const stockUnitLabel = formatQuantityUnitLabel(p.stock, p.unit);
                                const netSaleQty = p.net_sale_qty ?? 0;
                                const netSaleUnitLabel = formatQuantityUnitLabel(
                                    netSaleQty,
                                    p.unit
                                );
                                const totalSoldQty = p.total_sold ?? 0;
                                const wastedQty = p.total_wasted ?? 0;
                                const wastedUnitLabel = formatQuantityUnitLabel(wastedQty, p.unit);

                                return (
                                    <tr
                                        key={p.id}
                                        className="border-t border-borderSubtle hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors"
                                    >
                                        {/* الصنف والتصنيف */}
                                        <td className="py-4 px-4 align-middle">
                                            <div className="flex flex-col gap-0.5">
                                                <span className="text-[15px] font-black text-foreground">
                                                    {p.name}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {p.category}
                                                </span>
                                            </div>
                                        </td>

                                        {/* الرصيد الحالي */}
                                        <td className="py-4 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <div className="flex flex-col gap-1">
                                                <span
                                                    className={cn(
                                                        'text-base font-black font-number',
                                                        p.status === 'critical'
                                                            ? 'text-destructive'
                                                            : p.status === 'warning'
                                                              ? 'text-warning'
                                                              : 'text-foreground'
                                                    )}
                                                >
                                                    {formatQuantity(p.stock)}{' '}
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {stockUnitLabel || 'قطعة'}
                                                    </span>
                                                </span>
                                                <span className="text-[13px] font-bold text-muted-foreground">
                                                    الحد الأدنى:{' '}
                                                    <span className="text-sm font-black text-foreground/85 font-number">
                                                        {formatQuantity(p.min_stock)}
                                                    </span>
                                                </span>
                                            </div>
                                        </td>

                                        {/* حالة التوفر */}
                                        <td className="py-4 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <span
                                                className={cn(
                                                    'inline-flex items-center px-2.5 py-1 rounded-badge text-xs font-black border',
                                                    statusInfo.badgeCls
                                                )}
                                            >
                                                {statusInfo.label}
                                            </span>
                                        </td>

                                        {/* سعر التكلفة */}
                                        <td className="py-4 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <div className="flex flex-col gap-1">
                                                <div className="flex items-baseline gap-1.5">
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        متوسط:
                                                    </span>
                                                    <span className="text-base font-black text-foreground font-number">
                                                        {p.avg_purchase_cost !== null
                                                            ? `${formatMoney(p.avg_purchase_cost)} ${CURRENCY_LABEL}`
                                                            : '—'}
                                                    </span>
                                                </div>
                                                <div className="flex items-baseline gap-1.5">
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        آخر:
                                                    </span>
                                                    <span className="text-sm font-extrabold text-foreground/85 font-number">
                                                        {p.last_purchase_cost !== null
                                                            ? `${formatMoney(p.last_purchase_cost)} ${CURRENCY_LABEL}`
                                                            : '—'}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>

                                        {/* سعر البيع */}
                                        <td className="py-4 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            {p.is_operational ? (
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    غير مخصص للبيع
                                                </span>
                                            ) : (
                                                <div className="flex flex-col gap-1">
                                                    <div className="flex items-baseline gap-1.5">
                                                        <span className="text-xs font-bold text-muted-foreground">
                                                            متوسط:
                                                        </span>
                                                        <span className="text-base font-black text-foreground font-number">
                                                            {p.avg_sale_price !== null
                                                                ? `${formatMoney(p.avg_sale_price)} ${CURRENCY_LABEL}`
                                                                : '—'}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-baseline gap-1.5">
                                                        <span className="text-xs font-bold text-muted-foreground">
                                                            آخر:
                                                        </span>
                                                        <span className="text-sm font-extrabold text-foreground/85 font-number">
                                                            {p.last_sale_price !== null
                                                                ? `${formatMoney(p.last_sale_price)} ${CURRENCY_LABEL}`
                                                                : '—'}
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                        </td>

                                        {/* المبيعات الاختيارية */}
                                        {showSold && (
                                            <td className="py-4 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                <div className="flex flex-col gap-1">
                                                    <div className="flex items-baseline gap-1.5">
                                                        <span className="text-xs font-bold text-muted-foreground">
                                                            الصافي:
                                                        </span>
                                                        <span className="text-base font-black text-primary font-number">
                                                            {formatQuantity(netSaleQty)}{' '}
                                                            <span className="text-xs font-bold">
                                                                {netSaleUnitLabel || 'قطعة'}
                                                            </span>
                                                        </span>
                                                    </div>
                                                    <div className="flex items-baseline gap-1.5 flex-wrap">
                                                        <span className="text-xs font-bold text-muted-foreground">
                                                            إجمالي:
                                                        </span>
                                                        <span className="text-sm font-extrabold text-foreground/85 font-number">
                                                            {formatQuantity(totalSoldQty)}{' '}
                                                            {formatQuantityUnitLabel(
                                                                totalSoldQty,
                                                                p.unit
                                                            ) || 'قطعة'}
                                                        </span>
                                                        {Number(p.total_return_in) > 0 && (
                                                            <span className="text-xs font-bold text-destructive font-number">
                                                                (مرتجع:{' '}
                                                                {formatQuantity(
                                                                    p.total_return_in ?? 0
                                                                )}{' '}
                                                                {formatQuantityUnitLabel(
                                                                    p.total_return_in ?? 0,
                                                                    p.unit
                                                                )}
                                                                )
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                        )}

                                        {/* التوالف الاختيارية */}
                                        {showWasted && (
                                            <td className="py-4 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                <span
                                                    className={cn(
                                                        'text-base font-black font-number',
                                                        Number(p.total_wasted) > 0
                                                            ? 'text-destructive'
                                                            : 'text-muted-foreground'
                                                    )}
                                                >
                                                    {formatQuantity(wastedQty)}{' '}
                                                    <span className="text-xs font-bold">
                                                        {wastedUnitLabel || 'قطعة'}
                                                    </span>
                                                </span>
                                            </td>
                                        )}

                                        {/* قيمة الرصيد */}
                                        <td className="py-4 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <span className="text-base font-black text-foreground font-number">
                                                {formatMoney(stockValue)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {CURRENCY_LABEL}
                                                </span>
                                            </span>
                                        </td>

                                        {/* صافي الربح */}
                                        <td className="py-4 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <span
                                                className={cn(
                                                    'text-base font-black font-number',
                                                    p.profit > 0
                                                        ? 'text-success'
                                                        : p.profit < 0
                                                          ? 'text-destructive'
                                                          : 'text-muted-foreground'
                                                )}
                                            >
                                                {formatMoney(p.profit)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {CURRENCY_LABEL}
                                                </span>
                                            </span>
                                        </td>
                                    </tr>
                                );
                            })}
                        </DashboardDataTable>

                        {remainingCount > 0 && (
                            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 mt-2 border-t border-borderSubtle">
                                <span className="text-xs sm:text-sm font-bold text-muted-foreground font-number">
                                    يتم عرض {formatQuantity(visibleData.length)} من أصل{' '}
                                    {formatQuantity(data.length)} صنف
                                </span>
                                <div className="flex items-center gap-2.5">
                                    <button
                                        type="button"
                                        onClick={() => setVisibleCount((prev) => prev + BATCH_SIZE)}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-soft',
                                                size: 'dashboard-sm',
                                            }),
                                            'cursor-pointer gap-1.5'
                                        )}
                                    >
                                        <ChevronDown className="w-4 h-4 shrink-0" />
                                        <span>
                                            عرض المزيد (
                                            {formatQuantity(Math.min(BATCH_SIZE, remainingCount))}{' '}
                                            صنف)
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setVisibleCount(data.length)}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-secondary',
                                                size: 'dashboard-sm',
                                            }),
                                            'cursor-pointer'
                                        )}
                                    >
                                        عرض الكل ({formatQuantity(remainingCount)} متبقي)
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                </SpatialCard>
            </div>

            <StockStatusFilterDrawer
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                activeCount={activeFilterCount}
                categoryId={categoryId}
                setCategoryId={setCategoryId}
                priceTierId={priceTierId}
                setPriceTierId={setPriceTierId}
                lowStockOnly={lowStockOnly}
                setLowStockOnly={setLowStockOnly}
                showSold={showSold}
                setShowSold={setShowSold}
                showWasted={showWasted}
                setShowWasted={setShowWasted}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                multiSearch={multiSearch}
                setMultiSearch={setMultiSearch}
                categories={categories}
                priceTiers={priceTiers}
                products={products}
                onApply={applyFilter}
                onReset={resetFilter}
            />
        </AppShell>
    );
}
