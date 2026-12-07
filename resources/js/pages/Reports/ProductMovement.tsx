import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { ExportButton } from '@/components/ui/ExportButton';
import { PdfExportButton } from '@/components/ui/PdfExportButton';
import { buttonVariants } from '@/components/ui/button';
import {
    CURRENCY_LABEL,
    formatMoney,
    formatQuantity,
    formatQuantityUnitLabel,
} from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    ProductMovementFilterDrawer,
    MovementProductOption,
    MOVEMENT_TYPE_OPTIONS,
} from './components/ProductMovementFilterDrawer';
import {
    ArrowRight,
    ArrowUp,
    ArrowDown,
    Package,
    SlidersHorizontal,
    Search,
    TrendingUp,
    TrendingDown,
    Layers,
    RotateCcw,
    Download,
    Activity,
} from 'lucide-react';

interface Movement {
    date: string;
    type: 'purchase' | 'sale' | 'return_in' | 'return_out' | 'waste' | 'opening_balance';
    quantity: number;
    unit_price: number | null;
    reference: string;
    balance: number;
}

interface ReportData {
    opening_stock: number;
    movements: Movement[];
    total_movements_count?: number;
    closing_stock: number;
    summary?: {
        in_qty: number;
        out_qty: number;
        actual_movements_count: number;
        by_type?: Record<
            'purchase' | 'sale' | 'return_in' | 'return_out' | 'waste',
            { count: number; qty: number }
        >;
    };
}

interface Props {
    products: MovementProductOption[];
    product: MovementProductOption | null;
    filters: {
        productId: number | null;
        dateFrom: string | null;
        dateTo: string | null;
        type: string | null;
    };
    data: ReportData | null;
}

const typeConfig: Record<string, { label: string; badgeCls: string; barCls: string }> = {
    purchase: {
        label: 'شراء',
        badgeCls: 'bg-success/15 text-success border-success/30',
        barCls: 'bg-success',
    },
    sale: {
        label: 'بيع',
        badgeCls: 'bg-destructive/15 text-destructive border-destructive/30',
        barCls: 'bg-destructive',
    },
    return_in: {
        label: 'مرتجع عميل',
        badgeCls: 'bg-info/15 text-info border-info/30',
        barCls: 'bg-info',
    },
    return_out: {
        label: 'مرتجع مورد',
        badgeCls: 'bg-warning/15 text-warning border-warning/30',
        barCls: 'bg-warning',
    },
    waste: {
        label: 'تالف',
        badgeCls: 'bg-black/[0.06] dark:bg-white/[0.08] text-muted-foreground border-borderSubtle',
        barCls: 'bg-muted-foreground',
    },
    opening_balance: {
        label: 'رصيد افتتاحي',
        badgeCls: 'bg-primary/15 text-primary border-primary/30',
        barCls: 'bg-primary',
    },
};

function fmtDate(v: string) {
    if (!v) return '—';
    const d = new Date(v.replace(' ', 'T'));
    return Number.isNaN(d.getTime())
        ? '—'
        : d
              .toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: '2-digit',
                  year: '2-digit',
              })
              .replace(/\//g, '-');
}

export default function ProductMovement({ products, product, filters, data }: Props) {
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    const [productId, setProductId] = useState(filters.productId ? String(filters.productId) : '');
    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');
    const [type, setType] = useState(filters.type ?? '');

    useEffect(() => {
        setProductId(filters.productId ? String(filters.productId) : '');
        setDateFrom(filters.dateFrom ?? '');
        setDateTo(filters.dateTo ?? '');
        setType(filters.type ?? '');
    }, [filters.productId, filters.dateFrom, filters.dateTo, filters.type]);

    // ── Barcode Scanner Listener (with cleanup & input guard) ─────────────────
    useEffect(() => {
        let buffer = '';
        let lastTime = Date.now();

        const handleKeyDown = (e: KeyboardEvent) => {
            if (isFilterOpen || e.ctrlKey || e.altKey || e.metaKey) return;
            const target = e.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable)
            ) {
                return;
            }

            const now = Date.now();
            if (now - lastTime > 100) {
                buffer = '';
            }
            lastTime = now;

            if (e.key === 'Enter') {
                if (buffer.length > 3) {
                    const scanned = products.find(
                        (p) => p.qrcode && p.qrcode.toLowerCase() === buffer.toLowerCase()
                    );
                    if (scanned) {
                        e.preventDefault();
                        setProductId(String(scanned.id));
                        router.get(
                            '/reports/product-movement',
                            {
                                product_id: scanned.id,
                                date_from: dateFrom || undefined,
                                date_to: dateTo || undefined,
                                type: type || undefined,
                            },
                            { preserveState: true, preserveScroll: true }
                        );
                    }
                }
                buffer = '';
            } else if (e.key.length === 1) {
                buffer += e.key;
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [products, dateFrom, dateTo, type, isFilterOpen]);

    // ── Dynamic Pagination State ───────────────────────────────────────────────
    const [movementsList, setMovementsList] = useState<Movement[]>(() => data?.movements ?? []);
    const [hasMore, setHasMore] = useState<boolean>(() => {
        if (!data) return false;
        const loaded = data.movements?.length ?? 0;
        const total = data.total_movements_count ?? loaded;
        return loaded < total;
    });
    const [loadingMore, setLoadingMore] = useState<boolean>(false);

    useEffect(() => {
        const loaded = data?.movements?.length ?? 0;
        const total = data?.total_movements_count ?? loaded;
        setMovementsList(data?.movements ?? []);
        setHasMore(loaded < total);
    }, [data]);

    async function handleLoadMore() {
        if (!productId || loadingMore) return;
        const offset = movementsList.length;
        setLoadingMore(true);

        try {
            const params = new URLSearchParams();
            params.append('product_id', productId);
            params.append('offset', String(offset));
            params.append('limit', '30');
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);
            if (type) params.append('type', type);

            const res = await fetch(`/reports/product-movement/load-more?${params.toString()}`);
            if (!res.ok) throw new Error('Failed to load more');

            const json = await res.json();
            const newItems: Movement[] = json.movements || [];

            setMovementsList((prev) => [...prev, ...newItems]);
            setHasMore(Boolean(json.has_more));
        } catch (err) {
            console.error('Error loading more product movements:', err);
        } finally {
            setLoadingMore(false);
        }
    }

    const activeFilterCount =
        (productId ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0) + (type ? 1 : 0);

    function search() {
        if (!productId) return;
        router.get(
            '/reports/product-movement',
            {
                product_id: productId,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                type: type || undefined,
            },
            { preserveState: true, preserveScroll: true }
        );
    }

    function reset() {
        setProductId('');
        setDateFrom('');
        setDateTo('');
        setType('');
        router.get('/reports/product-movement', {}, { preserveState: true, preserveScroll: true });
    }

    function buildExportUrl(format: 'excel' | 'pdf') {
        const params = new URLSearchParams();
        if (productId) params.set('product_id', productId);
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        if (type) params.set('type', type);
        return `/reports/product-movement/${format}?${params.toString()}`;
    }

    const unit = product?.category?.unit;

    const kpiMetrics = useMemo(() => {
        if (!data) return null;
        const fallbackIn = movementsList
            .filter((m) => m.type !== 'opening_balance' && m.quantity > 0)
            .reduce((s, m) => s + m.quantity, 0);
        const fallbackOut = movementsList
            .filter((m) => m.type !== 'opening_balance' && m.quantity < 0)
            .reduce((s, m) => s + Math.abs(m.quantity), 0);

        const inQty = data.summary?.in_qty ?? fallbackIn;
        const outQty = data.summary?.out_qty ?? fallbackOut;
        const actualCount =
            data.summary?.actual_movements_count ??
            Math.max(0, (data.total_movements_count ?? movementsList.length) - 1);
        const netDelta = data.closing_stock - data.opening_stock;

        const breakdownTypes = (['purchase', 'sale', 'return_in', 'return_out', 'waste'] as const).map(
            (key) => {
                const serverItem = data.summary?.by_type?.[key];
                if (serverItem) {
                    return {
                        key,
                        label: typeConfig[key].label,
                        barCls: typeConfig[key].barCls,
                        count: serverItem.count,
                        qty: serverItem.qty,
                    };
                }
                const matching = movementsList.filter((m) => m.type === key);
                const qty = matching.reduce((s, m) => s + Math.abs(m.quantity), 0);
                return {
                    key,
                    label: typeConfig[key].label,
                    barCls: typeConfig[key].barCls,
                    count: matching.length,
                    qty,
                };
            }
        );

        const totalBreakdownCount = breakdownTypes.reduce((s, b) => s + b.count, 0);

        return {
            inQty,
            outQty,
            actualCount,
            netDelta,
            breakdownTypes,
            totalBreakdownCount,
        };
    }, [data, movementsList]);

    const innerCardCls =
        'rounded-control p-3.5 shadow-sm border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle';

    const activeTypeLabel =
        type ? MOVEMENT_TYPE_OPTIONS.find((t) => t.value === type)?.label : null;

    return (
        <AppShell pageTitle="حركة المنتج">
            <Head title="تقرير حركة المنتج - التقارير" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6" dir="rtl">
                {/* Top Header */}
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
                                <Package className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight truncate">
                                        تقرير حركة المنتج
                                    </h1>
                                    {product && (
                                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25">
                                            {product.name}
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    {product
                                        ? `${product.category?.name ?? ''} — تتبع الوارد والمنصرف والرصيد التراكمي بدقة`
                                        : 'تتبع حركة وتغيرات مخزون الصنف بكل تفاصيل الوارد والمنصرف'}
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

                            {data && product && (
                                <>
                                    <ExportButton href={buildExportUrl('excel')} format="excel" />
                                    <PdfExportButton
                                        href={buildExportUrl('pdf')}
                                        excelHref={buildExportUrl('excel')}
                                        totalCount={data.total_movements_count ?? movementsList.length}
                                        title="تصدير PDF"
                                        itemName="حركة"
                                    />
                                </>
                            )}
                        </div>
                    </div>
                </SpatialCard>

                {/* Main Content Area */}
                {!data || !product || !kpiMetrics ? (
                    <SpatialCard hideHeader>
                        <div className="py-14 px-6 flex flex-col items-center justify-center text-center gap-4">
                            <div className="w-20 h-20 rounded-card bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
                                <Package className="w-10 h-10" />
                            </div>
                            <div className="space-y-1.5 max-w-md">
                                <h2 className="text-xl font-black text-foreground">
                                    الرجاء اختيار صنف لعرض حركة المخزون
                                </h2>
                                <p className="text-sm font-semibold text-muted-foreground">
                                    اضغط على زر «تصفية وفلترة» لاختيار المنتج المطلوب أو امسح الباركود مباشرة من لوحة المفاتيح.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsFilterOpen(true)}
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-primary',
                                        size: 'dashboard',
                                    }),
                                    'cursor-pointer gap-2 mt-1'
                                )}
                            >
                                <Search className="w-4 h-4" />
                                <span>اختر الصنف من الفلاتر</span>
                            </button>
                        </div>
                    </SpatialCard>
                ) : (
                    <>
                        {/* Executive KPI Bento Grid (7 + 5 cols) */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                            {/* Stock Balances & Volume Summary (7 cols) */}
                            <div className="lg:col-span-7 flex flex-col">
                                <SpatialCard hideHeader className="h-full flex flex-col justify-between">
                                    <div className="flex flex-col gap-5 h-full justify-between">
                                        <div className="flex items-start justify-between gap-4 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                                            <div>
                                                <div className="flex items-center gap-2 text-muted-foreground text-xs font-bold mb-1.5">
                                                    <Activity className="w-4 h-4 text-primary" />
                                                    <span>رصيد آخر الفترة</span>
                                                </div>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-3xl sm:text-4xl font-black text-foreground tracking-tight font-number">
                                                        {formatQuantity(data.closing_stock)}
                                                    </span>
                                                    <span className="text-sm font-extrabold text-muted-foreground">
                                                        {formatQuantityUnitLabel(
                                                            data.closing_stock,
                                                            unit
                                                        ) || 'قطعة'}
                                                    </span>
                                                </div>
                                            </div>

                                            {kpiMetrics.netDelta !== 0 ? (
                                                <span
                                                    className={cn(
                                                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control text-xs font-black font-number shrink-0 border',
                                                        kpiMetrics.netDelta > 0
                                                            ? 'bg-success/15 text-success border-success/30'
                                                            : 'bg-destructive/15 text-destructive border-destructive/30'
                                                    )}
                                                >
                                                    {kpiMetrics.netDelta > 0 ? (
                                                        <TrendingUp className="w-3.5 h-3.5" />
                                                    ) : (
                                                        <TrendingDown className="w-3.5 h-3.5" />
                                                    )}
                                                    <span>
                                                        {kpiMetrics.netDelta > 0 ? '+' : ''}
                                                        {formatQuantity(kpiMetrics.netDelta)}{' '}
                                                        {formatQuantityUnitLabel(
                                                            Math.abs(kpiMetrics.netDelta),
                                                            unit
                                                        )}
                                                    </span>
                                                </span>
                                            ) : (
                                                <span className="px-3 py-1.5 rounded-control bg-primary/10 border border-primary/20 text-primary text-xs font-black shrink-0">
                                                    رصيد متوازن
                                                </span>
                                            )}
                                        </div>

                                        {/* Opening vs Inflow Highlight Cards */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                            <div className="rounded-control p-4 bg-success/[0.04] dark:bg-success/[0.06] border-2 border-success/60 dark:border-success/70 shadow-sm flex flex-col justify-between gap-2.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="flex items-center gap-1.5 text-sm font-black text-success">
                                                        <ArrowUp className="w-4 h-4 shrink-0" />
                                                        <span>إجمالي الوارد</span>
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-success text-success-foreground">
                                                        إضافة
                                                    </span>
                                                </div>
                                                <div className="flex items-baseline gap-1.5">
                                                    <span className="text-2xl font-black text-foreground font-number">
                                                        {formatQuantity(kpiMetrics.inQty)}
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {formatQuantityUnitLabel(
                                                            kpiMetrics.inQty,
                                                            unit
                                                        ) || 'قطعة'}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="rounded-control p-4 bg-destructive/[0.04] dark:bg-destructive/[0.06] border-2 border-destructive/60 dark:border-destructive/70 shadow-sm flex flex-col justify-between gap-2.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="flex items-center gap-1.5 text-sm font-black text-destructive">
                                                        <ArrowDown className="w-4 h-4 shrink-0" />
                                                        <span>إجمالي المنصرف</span>
                                                    </span>
                                                    <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-destructive text-destructive-foreground">
                                                        صرف
                                                    </span>
                                                </div>
                                                <div className="flex items-baseline gap-1.5">
                                                    <span className="text-2xl font-black text-foreground font-number">
                                                        {formatQuantity(kpiMetrics.outQty)}
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {formatQuantityUnitLabel(
                                                            kpiMetrics.outQty,
                                                            unit
                                                        ) || 'قطعة'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Bottom 3 Inner Metric Boxes */}
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                            <div className={innerCardCls}>
                                                <div className="text-xs font-bold text-muted-foreground mb-1">
                                                    رصيد أول الفترة
                                                </div>
                                                <div className="text-xl font-black text-foreground font-number flex items-baseline gap-1">
                                                    <span>{formatQuantity(data.opening_stock)}</span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {formatQuantityUnitLabel(
                                                            data.opening_stock,
                                                            unit
                                                        ) || 'قطعة'}
                                                    </span>
                                                </div>
                                            </div>

                                            <div className={innerCardCls}>
                                                <div className="text-xs font-bold text-muted-foreground mb-1">
                                                    عدد الحركات
                                                </div>
                                                <div className="text-xl font-black text-foreground font-number flex items-baseline gap-1">
                                                    <span>
                                                        {formatQuantity(kpiMetrics.actualCount)}
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        حركة
                                                    </span>
                                                </div>
                                            </div>

                                            <div className={innerCardCls}>
                                                <div className="text-xs font-bold text-muted-foreground mb-1">
                                                    الرصيد الفعلي الآن
                                                </div>
                                                <div className="text-xl font-black text-primary font-number flex items-baseline gap-1">
                                                    <span>{formatQuantity(product.stock)}</span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {formatQuantityUnitLabel(
                                                            product.stock,
                                                            unit
                                                        ) || 'قطعة'}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </SpatialCard>
                            </div>

                            {/* Breakdown by Movement Type (5 cols) */}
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
                                                        توزيع الحركات حسب النوع
                                                    </h2>
                                                    <p className="text-xs font-semibold text-muted-foreground font-number">
                                                        إجمالي جميع العمليات ({formatQuantity(kpiMetrics.actualCount)} حركة)
                                                    </p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex-1 flex flex-col justify-between gap-2.5">
                                            {kpiMetrics.breakdownTypes.map((item) => {
                                                const pct =
                                                    kpiMetrics.totalBreakdownCount > 0
                                                        ? (item.count /
                                                              kpiMetrics.totalBreakdownCount) *
                                                          100
                                                        : 0;
                                                return (
                                                    <div
                                                        key={item.key}
                                                        className={cn(
                                                            innerCardCls,
                                                            'py-2.5 px-3.5 flex flex-col gap-1.5'
                                                        )}
                                                    >
                                                        <div className="flex items-center justify-between gap-2 text-xs">
                                                            <span className="font-black text-foreground">
                                                                {item.label}
                                                            </span>
                                                            <div className="flex items-center gap-2 font-number">
                                                                <span className="font-bold text-muted-foreground">
                                                                    {formatQuantity(item.qty)}{' '}
                                                                    {formatQuantityUnitLabel(
                                                                        item.qty,
                                                                        unit
                                                                    )}
                                                                </span>
                                                                <span className="font-black text-foreground">
                                                                    ({formatQuantity(item.count)})
                                                                </span>
                                                            </div>
                                                        </div>
                                                        <div className="h-1.5 w-full rounded-control bg-black/[0.07] dark:bg-white/[0.08] overflow-hidden">
                                                            <div
                                                                className={cn(
                                                                    'h-full rounded-control transition-all duration-500',
                                                                    item.barCls
                                                                )}
                                                                style={{
                                                                    width: `${Math.min(100, Math.max(item.count > 0 ? 4 : 0, pct))}%`,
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

                        {/* Movements Ledger Table */}
                        <SpatialCard hideHeader>
                            <div className="flex flex-col gap-4">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div className="flex items-center gap-2.5">
                                        <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                            <Package className="w-4 h-4" />
                                        </span>
                                        <div>
                                            <h3 className="text-base font-black text-foreground">
                                                سجل حركات الصنف: {product.name}
                                            </h3>
                                            <p className="text-xs font-semibold text-muted-foreground font-number">
                                                إجمالي السجلات:{' '}
                                                {formatQuantity(
                                                    data.total_movements_count ??
                                                        movementsList.length
                                                )}{' '}
                                                سطر
                                                {activeTypeLabel ? ` • النوع: ${activeTypeLabel}` : ''}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <DashboardDataTable
                                    minWidthClass="min-w-[820px]"
                                    isEmpty={movementsList.length === 0}
                                    emptyState={
                                        <div className="py-12 text-center flex flex-col items-center gap-2">
                                            <Package className="w-10 h-10 text-muted-foreground/50" />
                                            <p className="text-base font-black text-foreground">
                                                لا توجد حركات مسجلة لهذا الصنف في الفترة المحددة
                                            </p>
                                        </div>
                                    }
                                    headerRow={
                                        <>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                                التاريخ
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                نوع الحركة
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                الكمية
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                سعر الوحدة
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                المرجع / الفاتورة
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                الرصيد التراكمي
                                            </th>
                                        </>
                                    }
                                >
                                    {movementsList.map((m, idx) => {
                                        const cfg = typeConfig[m.type] ?? {
                                            label: m.type,
                                            badgeCls:
                                                'bg-black/[0.06] dark:bg-white/[0.08] text-foreground border-borderSubtle',
                                            barCls: 'bg-muted-foreground',
                                        };
                                        const absQty = Math.abs(m.quantity);
                                        const qtyUnit = formatQuantityUnitLabel(absQty, unit);
                                        const balUnit = formatQuantityUnitLabel(m.balance, unit);

                                        return (
                                            <tr
                                                key={`${m.reference}-${m.date}-${idx}`}
                                                className="border-t border-borderSubtle hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors"
                                            >
                                                <td className="py-3.5 px-4 align-middle whitespace-nowrap text-sm font-bold text-muted-foreground font-number">
                                                    {fmtDate(m.date)}
                                                </td>

                                                <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                    <span
                                                        className={cn(
                                                            'inline-flex items-center px-2.5 py-1 rounded-badge text-xs font-black border',
                                                            cfg.badgeCls
                                                        )}
                                                    >
                                                        {cfg.label}
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                    <div
                                                        className={cn(
                                                            'inline-flex items-center gap-1.5 text-base font-black font-number',
                                                            m.quantity > 0
                                                                ? 'text-success'
                                                                : m.quantity < 0
                                                                  ? 'text-destructive'
                                                                  : 'text-muted-foreground'
                                                        )}
                                                    >
                                                        {m.quantity > 0 ? (
                                                            <ArrowUp className="w-4 h-4 shrink-0" />
                                                        ) : m.quantity < 0 ? (
                                                            <ArrowDown className="w-4 h-4 shrink-0" />
                                                        ) : null}
                                                        <span>
                                                            {formatQuantity(absQty)}{' '}
                                                            <span className="text-xs font-bold">
                                                                {qtyUnit || 'قطعة'}
                                                            </span>
                                                        </span>
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-base font-black text-foreground font-number">
                                                    {m.unit_price !== null ? (
                                                        <>
                                                            {formatMoney(m.unit_price)}{' '}
                                                            <span className="text-xs font-bold text-muted-foreground">
                                                                {CURRENCY_LABEL}
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span className="text-muted-foreground font-bold">
                                                            —
                                                        </span>
                                                    )}
                                                </td>

                                                <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-primary font-number">
                                                    {m.reference}
                                                </td>

                                                <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-base font-black text-foreground font-number">
                                                    {formatQuantity(m.balance)}{' '}
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {balUnit || 'قطعة'}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </DashboardDataTable>

                                {hasMore && (
                                    <div className="pt-2 flex items-center justify-center">
                                        <button
                                            type="button"
                                            onClick={handleLoadMore}
                                            disabled={loadingMore}
                                            className={cn(
                                                buttonVariants({
                                                    variant: 'dashboard-primary',
                                                    size: 'dashboard',
                                                }),
                                                'cursor-pointer gap-2 disabled:opacity-60'
                                            )}
                                        >
                                            {loadingMore ? (
                                                <>
                                                    <RotateCcw className="w-4 h-4 animate-spin" />
                                                    <span>جاري تحميل 30 حركة إضافية...</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Download className="w-4 h-4" />
                                                    <span className="font-number">
                                                        تحميل المزيد (تم عرض{' '}
                                                        {formatQuantity(movementsList.length)} من
                                                        أصل{' '}
                                                        {formatQuantity(
                                                            data.total_movements_count ??
                                                                movementsList.length
                                                        )}
                                                        )
                                                    </span>
                                                </>
                                            )}
                                        </button>
                                    </div>
                                )}
                            </div>
                        </SpatialCard>
                    </>
                )}
            </div>

            <ProductMovementFilterDrawer
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                activeCount={activeFilterCount}
                products={products}
                productId={productId}
                setProductId={setProductId}
                type={type}
                setType={setType}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                onSearch={search}
                onReset={reset}
            />
        </AppShell>
    );
}
