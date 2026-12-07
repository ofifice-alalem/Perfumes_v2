import React, { useEffect, useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { ExportButton } from '@/components/ui/ExportButton';
import { PdfExportButton } from '@/components/ui/PdfExportButton';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    SupplierAgingFilterDrawer,
    AgingSupplierOption,
} from './components/SupplierAgingFilterDrawer';
import {
    ArrowRight,
    Truck,
    SlidersHorizontal,
    ChevronLeft,
    RotateCcw,
    Download,
    Clock,
    History,
    Wallet,
    AlertTriangle,
    CheckCircle2,
    FileText,
} from 'lucide-react';

interface Movement {
    type: 'purchase' | 'payment' | 'settlement' | 'return' | 'opening_balance';
    ref: string;
    ref_id: number | null;
    amount: number;
    date: string | null;
    days_old: number | null;
    balance: number;
}

interface SupplierAgingRow {
    supplier_id: number;
    supplier_name: string;
    total_debt: number;
    total_purchased: number;
    total_paid: number;
    total_settled: number;
    total_returned: number;
    current: number;
    days_30_60: number;
    days_60_90: number;
    over_90: number;
    movements: Movement[];
    movements_count?: number;
}

interface Props {
    suppliers: AgingSupplierOption[];
    filters: {
        supplierId: number | null;
        dateFrom: string | null;
        dateTo: string | null;
        showAllHistory: boolean | null;
    };
    data: SupplierAgingRow[];
}

const typeConfig: Record<
    Movement['type'],
    { label: string; badgeCls: string; amountCls: string }
> = {
    purchase: {
        label: 'شراء',
        badgeCls: 'bg-destructive/15 text-destructive border-destructive/30',
        amountCls: 'text-destructive font-black',
    },
    payment: {
        label: 'دفعة',
        badgeCls: 'bg-success/15 text-success border-success/30',
        amountCls: 'text-success font-black',
    },
    settlement: {
        label: 'تسوية',
        badgeCls: 'bg-info/15 text-info border-info/30',
        amountCls: 'text-info font-black',
    },
    return: {
        label: 'مرتجع',
        badgeCls: 'bg-warning/15 text-warning border-warning/30',
        amountCls: 'text-warning font-black',
    },
    opening_balance: {
        label: 'رصيد سابق',
        badgeCls: 'bg-primary/15 text-primary border-primary/30',
        amountCls: 'text-primary font-black',
    },
};

export default function SupplierAging({ suppliers, filters, data }: Props) {
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    const [supplierId, setSupplierId] = useState(
        filters.supplierId ? String(filters.supplierId) : ''
    );
    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');
    const [showAllHistory, setShowAllHistory] = useState(Boolean(filters.showAllHistory));
    const [expanded, setExpanded] = useState<Set<number>>(new Set());

    useEffect(() => {
        setSupplierId(filters.supplierId ? String(filters.supplierId) : '');
        setDateFrom(filters.dateFrom ?? '');
        setDateTo(filters.dateTo ?? '');
        setShowAllHistory(Boolean(filters.showAllHistory));
    }, [filters.supplierId, filters.dateFrom, filters.dateTo, filters.showAllHistory]);

    const [supplierMovementsMap, setSupplierMovementsMap] = useState<
        Record<number, Movement[]>
    >(() => {
        const map: Record<number, Movement[]> = {};
        data.forEach((s) => {
            map[s.supplier_id] = s.movements ?? [];
        });
        return map;
    });

    const [supplierHasMoreMap, setSupplierHasMoreMap] = useState<Record<number, boolean>>(() => {
        const map: Record<number, boolean> = {};
        data.forEach((s) => {
            const loaded = s.movements?.length ?? 0;
            const total = s.movements_count ?? loaded;
            map[s.supplier_id] = loaded < total;
        });
        return map;
    });

    const [loadingSupplierMap, setLoadingSupplierMap] = useState<Record<number, boolean>>({});

    useEffect(() => {
        const map: Record<number, Movement[]> = {};
        const hasMoreMap: Record<number, boolean> = {};
        data.forEach((s) => {
            const loaded = s.movements?.length ?? 0;
            const total = s.movements_count ?? loaded;
            map[s.supplier_id] = s.movements ?? [];
            hasMoreMap[s.supplier_id] = loaded < total;
        });
        setSupplierMovementsMap(map);
        setSupplierHasMoreMap(hasMoreMap);
    }, [data]);

    async function handleLoadMoreMovements(s: SupplierAgingRow) {
        const sid = s.supplier_id;
        if (loadingSupplierMap[sid]) return;

        const currentMovements = supplierMovementsMap[sid] || s.movements || [];
        const offset = currentMovements.length;

        setLoadingSupplierMap((prev) => ({ ...prev, [sid]: true }));

        try {
            const params = new URLSearchParams();
            params.append('supplier_id', String(sid));
            params.append('offset', String(offset));
            params.append('limit', '30');
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);
            if (showAllHistory) params.append('show_all_history', '1');

            const res = await fetch(`/reports/supplier-aging/load-more?${params.toString()}`);
            if (!res.ok) throw new Error('Failed to load more');

            const json = await res.json();
            const newMovements: Movement[] = json.movements || [];

            setSupplierMovementsMap((prev) => {
                const existing = prev[sid] || s.movements || [];
                return {
                    ...prev,
                    [sid]: [...existing, ...newMovements],
                };
            });

            setSupplierHasMoreMap((prev) => ({
                ...prev,
                [sid]: Boolean(json.has_more),
            }));
        } catch (err) {
            console.error('Error loading more supplier movements:', err);
        } finally {
            setLoadingSupplierMap((prev) => ({ ...prev, [sid]: false }));
        }
    }

    const activeFilterCount = [supplierId, dateFrom, dateTo, showAllHistory].filter(Boolean).length;

    const applyFilter = () => {
        const query: Record<string, string | number> = {};
        if (supplierId) query.supplier_id = supplierId;
        if (dateFrom) query.date_from = dateFrom;
        if (dateTo) query.date_to = dateTo;
        if (showAllHistory) query.show_all_history = 1;

        router.get('/reports/supplier-aging', query, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const resetFilter = () => {
        setSupplierId('');
        setDateFrom('');
        setDateTo('');
        setShowAllHistory(false);
        router.get('/reports/supplier-aging', {}, { preserveState: true, preserveScroll: true });
    };

    const buildExportUrl = (format: 'excel' | 'pdf') => {
        const params = new URLSearchParams();
        if (supplierId) params.set('supplier_id', supplierId);
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        if (showAllHistory) params.set('show_all_history', '1');
        const qs = params.toString();
        return `/reports/supplier-aging/${format}${qs ? `?${qs}` : ''}`;
    };

    const toggleExpand = (id: number) => {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const summary = useMemo(() => {
        let totalDebt = 0;
        let sumCurrent = 0;
        let sum3060 = 0;
        let sum6090 = 0;
        let sumOver90 = 0;
        let totalPurchased = 0;
        let totalSettled = 0;
        let totalPaid = 0;
        let totalReturned = 0;
        let activeSuppliersCount = 0;

        data.forEach((s) => {
            totalDebt += s.total_debt || 0;
            sumCurrent += s.current || 0;
            sum3060 += s.days_30_60 || 0;
            sum6090 += s.days_60_90 || 0;
            sumOver90 += s.over_90 || 0;
            totalPurchased += s.total_purchased || 0;
            totalSettled += s.total_settled || 0;
            totalPaid += s.total_paid || 0;
            totalReturned += s.total_returned || 0;
            if ((s.total_debt || 0) > 0.01) activeSuppliersCount++;
        });

        const overdueTotal = sum3060 + sum6090 + sumOver90;
        const absBase = totalDebt > 0 ? totalDebt : 0;

        return {
            totalDebt,
            sumCurrent,
            sum3060,
            sum6090,
            sumOver90,
            overdueTotal,
            totalPurchased,
            totalSettled,
            totalPaid,
            totalReturned,
            activeSuppliersCount,
            currentPct: absBase > 0 ? Math.min(100, Math.max(0, (sumCurrent / absBase) * 100)) : 0,
            overduePct:
                absBase > 0 ? Math.min(100, Math.max(0, (overdueTotal / absBase) * 100)) : 0,
        };
    }, [data]);

    const innerCardCls =
        'rounded-control p-3.5 shadow-sm border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle';

    const agingBuckets = [
        {
            key: 'current',
            label: 'جارية (0 - 30 يوم)',
            amount: summary.sumCurrent,
            pillCls: 'bg-success text-success-foreground',
            barCls: 'bg-success',
        },
        {
            key: 'd3060',
            label: 'تأخير (30 - 60 يوم)',
            amount: summary.sum3060,
            pillCls: 'bg-warning text-warning-foreground',
            barCls: 'bg-warning',
        },
        {
            key: 'd6090',
            label: 'تأخير (60 - 90 يوم)',
            amount: summary.sum6090,
            pillCls: 'bg-warning text-warning-foreground',
            barCls: 'bg-warning',
        },
        {
            key: 'over90',
            label: 'متأخرة (+90 يوم)',
            amount: summary.sumOver90,
            pillCls: 'bg-destructive text-destructive-foreground',
            barCls: 'bg-destructive',
        },
    ];

    return (
        <AppShell pageTitle="ديون الموردين">
            <Head title="تقرير ديون وأعمار ديون الموردين" />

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
                                <Truck className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight truncate">
                                        تقرير ديون وأعمار ديون الموردين
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(data.length)} مورد
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    تحليل مستحقات الموردين وتوزيع الديون حسب فترات التأخير والسداد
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
                                                ? 'dashboard-soft'
                                                : 'dashboard-primary',
                                        size: 'dashboard-sm',
                                    }),
                                    'cursor-pointer whitespace-nowrap gap-2'
                                )}
                            >
                                <SlidersHorizontal className="w-4 h-4 shrink-0" />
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
                                totalCount={data.length}
                                title="تصدير PDF"
                                itemName="مورد"
                            />
                        </div>
                    </div>
                </SpatialCard>

                {/* Executive KPI Bento Grid (7 + 5) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Right Card (7 cols): Supplier Payables Summary */}
                    <div className="lg:col-span-7 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col justify-between">
                            <div className="flex flex-col gap-5 h-full justify-between">
                                <div className="flex items-start justify-between gap-4 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                                    <div>
                                        <div className="flex items-center gap-2 text-muted-foreground text-xs font-bold mb-1.5">
                                            <Wallet className="w-4 h-4 text-primary" />
                                            <span>إجمالي المستحقات القائمة للموردين</span>
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-3xl sm:text-4xl font-black text-foreground tracking-tight font-number">
                                                {formatMoney(summary.totalDebt)}
                                            </span>
                                            <span className="text-sm font-extrabold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="px-3 py-1.5 rounded-control bg-primary/10 border border-primary/20 text-primary text-xs font-black shrink-0 font-number">
                                        {formatQuantity(summary.activeSuppliersCount)} مورد مستحق
                                    </div>
                                </div>

                                {/* Current vs Overdue Highlight Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="rounded-control p-4 bg-success/[0.04] dark:bg-success/[0.06] border-2 border-success/60 dark:border-success/70 shadow-sm flex flex-col justify-between gap-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 text-sm font-black text-success">
                                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                                <span>جارية (0 - 30 يوم)</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-success text-success-foreground font-number">
                                                {summary.currentPct.toFixed(1)}%
                                            </span>
                                        </div>

                                        <div className="flex items-baseline gap-1.5">
                                            <span className="text-2xl font-black text-foreground font-number">
                                                {formatMoney(summary.sumCurrent)}
                                            </span>
                                            <span className="text-xs font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="rounded-control p-4 bg-destructive/[0.04] dark:bg-destructive/[0.06] border-2 border-destructive/60 dark:border-destructive/70 shadow-sm flex flex-col justify-between gap-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 text-sm font-black text-destructive">
                                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                                <span>متأخرة (+30 يوم)</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-destructive text-destructive-foreground font-number">
                                                {summary.overduePct.toFixed(1)}%
                                            </span>
                                        </div>

                                        <div className="flex items-baseline gap-1.5">
                                            <span className="text-2xl font-black text-foreground font-number">
                                                {formatMoney(summary.overdueTotal)}
                                            </span>
                                            <span className="text-xs font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                {/* Bottom 4 Metric Summary Boxes */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1">
                                            إجمالي المشتريات
                                        </div>
                                        <div className="text-lg font-black text-foreground font-number flex items-baseline gap-1">
                                            <span>{formatMoney(summary.totalPurchased)}</span>
                                            <span className="text-[11px] font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>

                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1">
                                            إجمالي التسويات
                                        </div>
                                        <div className="text-lg font-black text-info font-number flex items-baseline gap-1">
                                            <span>{formatMoney(summary.totalSettled)}</span>
                                            <span className="text-[11px] font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>

                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1">
                                            إجمالي المسدد
                                        </div>
                                        <div className="text-lg font-black text-success font-number flex items-baseline gap-1">
                                            <span>{formatMoney(summary.totalPaid)}</span>
                                            <span className="text-[11px] font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>

                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1">
                                            إجمالي المرتجعات
                                        </div>
                                        <div className="text-lg font-black text-warning font-number flex items-baseline gap-1">
                                            <span>{formatMoney(summary.totalReturned)}</span>
                                            <span className="text-[11px] font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </SpatialCard>
                    </div>

                    {/* Left Card (5 cols): Aging Buckets Distribution */}
                    <div className="lg:col-span-5 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col">
                            <div className="flex flex-col gap-4 h-full">
                                <div className="flex items-center justify-between gap-3 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3.5">
                                    <div className="flex items-center gap-2.5">
                                        <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                            <Clock className="w-4 h-4" />
                                        </span>
                                        <div>
                                            <h2 className="text-base font-black text-foreground">
                                                توزيع أعمار الديون
                                            </h2>
                                            <p className="text-xs font-semibold text-muted-foreground">
                                                تصنيف المستحقات حسب مدة الاستحقاق
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="flex-1 flex flex-col justify-between gap-2.5">
                                    {agingBuckets.map((bucket) => {
                                        const pct =
                                            summary.totalDebt > 0
                                                ? Math.min(
                                                      100,
                                                      Math.max(
                                                          0,
                                                          (bucket.amount / summary.totalDebt) * 100
                                                      )
                                                  )
                                                : 0;
                                        return (
                                            <div
                                                key={bucket.key}
                                                className={cn(
                                                    innerCardCls,
                                                    'py-2.5 px-3.5 flex flex-col gap-1.5'
                                                )}
                                            >
                                                <div className="flex items-center justify-between gap-2 text-xs">
                                                    <span className="font-black text-foreground truncate">
                                                        {bucket.label}
                                                    </span>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <span className="text-sm font-black text-foreground font-number">
                                                            {formatMoney(bucket.amount)}{' '}
                                                            <span className="text-[11px] font-bold text-muted-foreground">
                                                                {CURRENCY_LABEL}
                                                            </span>
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                'px-2 py-0.5 rounded-badge text-[11px] font-black font-number min-w-[44px] text-center',
                                                                bucket.pillCls
                                                            )}
                                                        >
                                                            {pct.toFixed(1)}%
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="h-1.5 w-full rounded-control bg-black/[0.07] dark:bg-white/[0.08] overflow-hidden">
                                                    <div
                                                        className={cn(
                                                            'h-full rounded-control transition-all duration-500',
                                                            bucket.barCls
                                                        )}
                                                        style={{
                                                            width: `${Math.min(100, Math.max(bucket.amount > 0 ? 3 : 0, pct))}%`,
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

                {/* Suppliers Aging Table Card */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                    <Truck className="w-4 h-4" />
                                </span>
                                <div>
                                    <h3 className="text-base font-black text-foreground">
                                        تفصيل مستحقات الموردين والحركات
                                    </h3>
                                    <p className="text-xs font-semibold text-muted-foreground">
                                        اضغط على أي مورد لعرض كشف الحساب والحركات المالية التفصيلية
                                    </p>
                                </div>
                            </div>

                            {showAllHistory && (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 self-start sm:self-center">
                                    <History className="w-3.5 h-3.5" />
                                    <span>شامل الحركات التاريخية</span>
                                </span>
                            )}
                        </div>

                        <DashboardDataTable
                            minWidthClass="min-w-[920px]"
                            isEmpty={data.length === 0}
                            emptyState={
                                <div className="py-12 text-center flex flex-col items-center gap-2">
                                    <Truck className="w-10 h-10 text-muted-foreground/50" />
                                    <p className="text-base font-black text-foreground">
                                        لا توجد مستحقات موردين مطابقة لمعايير التصفية الحالية
                                    </p>
                                </div>
                            }
                            headerRow={
                                <>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                        اسم المورد
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        إجمالي الدين
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        جارية (0-30 يوم)
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        30-60 يوم
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        60-90 يوم
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        +90 يوم (حرج)
                                    </th>
                                    <th className="py-3.5 px-4 text-center text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        كشف الحساب
                                    </th>
                                </>
                            }
                            footerRow={
                                data.length > 0 ? (
                                    <>
                                        <td className="py-3.5 px-4 text-sm font-black text-foreground">
                                            الإجمالي الكلي ({formatQuantity(data.length)} مورد)
                                        </td>
                                        <td className="py-3.5 px-4 text-base font-black text-foreground font-number border-s border-borderSubtle whitespace-nowrap">
                                            {formatMoney(summary.totalDebt)}{' '}
                                            <span className="text-xs font-bold text-muted-foreground">
                                                {CURRENCY_LABEL}
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 text-sm font-black text-success font-number border-s border-borderSubtle whitespace-nowrap">
                                            {formatMoney(summary.sumCurrent)}
                                        </td>
                                        <td className="py-3.5 px-4 text-sm font-black text-warning font-number border-s border-borderSubtle whitespace-nowrap">
                                            {formatMoney(summary.sum3060)}
                                        </td>
                                        <td className="py-3.5 px-4 text-sm font-black text-warning font-number border-s border-borderSubtle whitespace-nowrap">
                                            {formatMoney(summary.sum6090)}
                                        </td>
                                        <td className="py-3.5 px-4 text-sm font-black text-destructive font-number border-s border-borderSubtle whitespace-nowrap">
                                            {formatMoney(summary.sumOver90)}
                                        </td>
                                        <td className="py-3.5 px-4 border-s border-borderSubtle" />
                                    </>
                                ) : undefined
                            }
                        >
                            {data.map((s) => {
                                const isExpanded = expanded.has(s.supplier_id);
                                const loadedMovements =
                                    supplierMovementsMap[s.supplier_id] || s.movements || [];
                                const totalMovements =
                                    s.movements_count ?? loadedMovements.length;
                                const canLoadMore =
                                    Boolean(supplierHasMoreMap[s.supplier_id]) ||
                                    loadedMovements.length < totalMovements;
                                const openingBalance =
                                    loadedMovements.find((m) => m.type === 'opening_balance')
                                        ?.amount ?? 0;

                                const accountCols = [
                                    ...(Math.abs(openingBalance) > 0.001
                                        ? [
                                              {
                                                  label: 'رصيد سابق',
                                                  val: openingBalance,
                                                  cls: 'text-foreground',
                                                  highlight: false,
                                              },
                                          ]
                                        : []),
                                    {
                                        label: 'المشتريات (+)',
                                        val: s.total_purchased,
                                        cls: 'text-destructive',
                                        highlight: false,
                                    },
                                    {
                                        label: 'التسويات (+)',
                                        val: s.total_settled,
                                        cls: 'text-info',
                                        highlight: false,
                                    },
                                    {
                                        label: 'المسدد (-)',
                                        val: s.total_paid,
                                        cls: 'text-success',
                                        highlight: false,
                                    },
                                    {
                                        label: 'المرتجعات (-)',
                                        val: s.total_returned,
                                        cls: 'text-warning',
                                        highlight: false,
                                    },
                                    {
                                        label: 'المتبقي (=)',
                                        val: s.total_debt,
                                        cls: 'text-primary',
                                        highlight: true,
                                    },
                                ];

                                return (
                                    <React.Fragment key={s.supplier_id}>
                                        <tr
                                            onClick={() => toggleExpand(s.supplier_id)}
                                            className={cn(
                                                'border-t border-borderSubtle transition-colors cursor-pointer',
                                                isExpanded
                                                    ? 'bg-primary/[0.06]'
                                                    : 'hover:bg-primary/10 dark:hover:bg-primary/15'
                                            )}
                                        >
                                            <td className="py-3.5 px-4 align-middle text-[15px] font-black text-foreground">
                                                {s.supplier_name}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                <span
                                                    className={cn(
                                                        'text-base font-black font-number',
                                                        s.total_debt > 0
                                                            ? 'text-foreground'
                                                            : 'text-success'
                                                    )}
                                                >
                                                    {formatMoney(s.total_debt)}{' '}
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {CURRENCY_LABEL}
                                                    </span>
                                                </span>
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-success font-number">
                                                {formatMoney(s.current)}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-warning font-number">
                                                {formatMoney(s.days_30_60)}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-warning font-number">
                                                {formatMoney(s.days_60_90)}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-destructive font-number">
                                                {formatMoney(s.over_90)}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle text-center whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        toggleExpand(s.supplier_id);
                                                    }}
                                                    className={cn(
                                                        buttonVariants({
                                                            variant: isExpanded
                                                                ? 'dashboard-primary'
                                                                : 'dashboard-soft',
                                                            size: 'dashboard-xs',
                                                        }),
                                                        'cursor-pointer gap-2'
                                                    )}
                                                >
                                                    <ChevronLeft
                                                        className={cn(
                                                            'w-4 h-4 transition-transform duration-200',
                                                            isExpanded && '-rotate-90'
                                                        )}
                                                    />
                                                    <span>
                                                        {isExpanded
                                                            ? 'إخفاء الحركات'
                                                            : 'عرض الحركات'}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            'px-1.5 py-0.5 rounded-badge text-[11px] font-black font-number',
                                                            isExpanded
                                                                ? 'bg-white/25 text-current'
                                                                : 'bg-primary text-primary-foreground'
                                                        )}
                                                    >
                                                        {formatQuantity(totalMovements)}
                                                    </span>
                                                </button>
                                            </td>
                                        </tr>

                                        {isExpanded && (
                                            <tr className="border-t border-borderSubtle bg-black/[0.02] dark:bg-white/[0.02] modern:bg-surface-subtle">
                                                <td colSpan={7} className="p-4 sm:p-5">
                                                    <div className="rounded-control bg-card border border-borderSubtle p-4 sm:p-5 flex flex-col gap-4 shadow-sm">
                                                        {/* Supplier Account Reconciliation Strip */}
                                                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-borderSubtle pb-4">
                                                            <div className="flex items-center gap-3">
                                                                <span className="w-10 h-10 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                                                    <Truck className="w-5 h-5" />
                                                                </span>
                                                                <div>
                                                                    <h4 className="text-base font-black text-foreground">
                                                                        كشف حساب المورد:{' '}
                                                                        <span className="text-primary">
                                                                            {s.supplier_name}
                                                                        </span>
                                                                    </h4>
                                                                    <p className="text-xs font-semibold text-muted-foreground">
                                                                        سجل المشتريات، الدفعات، التسويات، والمرتجعات
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            <div className="rounded-control border border-borderSubtle bg-surface-subtle legacy:bg-black/[0.02] dark:legacy:bg-white/[0.03] flex flex-wrap lg:flex-nowrap overflow-hidden divide-x divide-x-reverse divide-borderSubtle">
                                                                {accountCols.map((col) => (
                                                                    <div
                                                                        key={col.label}
                                                                        className={cn(
                                                                            'px-4 py-2.5 flex flex-col gap-0.5 min-w-[115px] flex-1',
                                                                            col.highlight &&
                                                                                'bg-primary/10'
                                                                        )}
                                                                    >
                                                                        <span
                                                                            className={cn(
                                                                                'text-[11px] font-bold whitespace-nowrap',
                                                                                col.highlight
                                                                                    ? 'text-primary'
                                                                                    : 'text-muted-foreground'
                                                                            )}
                                                                        >
                                                                            {col.label}
                                                                        </span>
                                                                        <span
                                                                            className={cn(
                                                                                'text-sm font-black font-number whitespace-nowrap',
                                                                                col.cls
                                                                            )}
                                                                        >
                                                                            {formatMoney(col.val)}{' '}
                                                                            <span className="text-[11px] font-bold text-muted-foreground">
                                                                                {CURRENCY_LABEL}
                                                                            </span>
                                                                        </span>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>

                                                        {/* Supplier Movements Subtable */}
                                                        <DashboardDataTable
                                                            minWidthClass="min-w-[740px]"
                                                            isEmpty={loadedMovements.length === 0}
                                                            emptyState={
                                                                <div className="py-8 text-center flex flex-col items-center gap-2">
                                                                    <History className="w-8 h-8 text-muted-foreground/50" />
                                                                    <p className="text-sm font-black text-muted-foreground">
                                                                        لا توجد حركات مسجلة لهذا المورد
                                                                    </p>
                                                                </div>
                                                            }
                                                            headerRow={
                                                                <>
                                                                    <th className="py-3 px-3.5 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                                                        المرجع
                                                                    </th>
                                                                    <th className="py-3 px-3.5 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                                        النوع
                                                                    </th>
                                                                    <th className="py-3 px-3.5 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                                        التاريخ
                                                                    </th>
                                                                    <th className="py-3 px-3.5 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                                        المبلغ
                                                                    </th>
                                                                    <th className="py-3 px-3.5 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                                        عمر الحركة
                                                                    </th>
                                                                    <th className="py-3 px-3.5 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                                        الرصيد التراكمي
                                                                    </th>
                                                                </>
                                                            }
                                                        >
                                                            {loadedMovements.map((m, idx) => {
                                                                const cfg =
                                                                    typeConfig[m.type] ??
                                                                    typeConfig.purchase;
                                                                return (
                                                                    <tr
                                                                        key={`${m.ref}-${idx}`}
                                                                        className="border-t border-borderSubtle hover:bg-primary/5 transition-colors"
                                                                    >
                                                                        <td className="py-3 px-3.5 text-sm font-black text-primary font-number whitespace-nowrap">
                                                                            <span className="inline-flex items-center gap-1.5">
                                                                                <FileText className="w-3.5 h-3.5 opacity-70" />
                                                                                <span>{m.ref}</span>
                                                                            </span>
                                                                        </td>
                                                                        <td className="py-3 px-3.5 border-s border-borderSubtle whitespace-nowrap">
                                                                            <span
                                                                                className={cn(
                                                                                    'inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black border',
                                                                                    cfg.badgeCls
                                                                                )}
                                                                            >
                                                                                {cfg.label}
                                                                            </span>
                                                                        </td>
                                                                        <td className="py-3 px-3.5 border-s border-borderSubtle text-xs font-bold text-muted-foreground font-number whitespace-nowrap">
                                                                            {m.date
                                                                                ? m.date.slice(
                                                                                      0,
                                                                                      10
                                                                                  )
                                                                                : '—'}
                                                                        </td>
                                                                        <td
                                                                            className={cn(
                                                                                'py-3 px-3.5 border-s border-borderSubtle text-sm font-number whitespace-nowrap',
                                                                                cfg.amountCls
                                                                            )}
                                                                        >
                                                                            {m.amount > 0
                                                                                ? '+'
                                                                                : ''}
                                                                            {formatMoney(m.amount)}{' '}
                                                                            <span className="text-xs font-bold text-muted-foreground">
                                                                                {CURRENCY_LABEL}
                                                                            </span>
                                                                        </td>
                                                                        <td className="py-3 px-3.5 border-s border-borderSubtle text-xs font-bold text-muted-foreground font-number whitespace-nowrap">
                                                                            {m.days_old !== null
                                                                                ? `${formatQuantity(m.days_old)} يوم`
                                                                                : '—'}
                                                                        </td>
                                                                        <td className="py-3 px-3.5 border-s border-borderSubtle text-sm font-black text-foreground font-number whitespace-nowrap">
                                                                            {formatMoney(m.balance)}{' '}
                                                                            <span className="text-xs font-bold text-muted-foreground">
                                                                                {CURRENCY_LABEL}
                                                                            </span>
                                                                        </td>
                                                                    </tr>
                                                                );
                                                            })}
                                                        </DashboardDataTable>

                                                        {canLoadMore && (
                                                            <div className="pt-1 flex items-center justify-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleLoadMoreMovements(s)
                                                                    }
                                                                    disabled={
                                                                        loadingSupplierMap[
                                                                            s.supplier_id
                                                                        ]
                                                                    }
                                                                    className={cn(
                                                                        buttonVariants({
                                                                            variant:
                                                                                'dashboard-primary',
                                                                            size: 'dashboard-sm',
                                                                        }),
                                                                        'cursor-pointer gap-2 disabled:opacity-60'
                                                                    )}
                                                                >
                                                                    {loadingSupplierMap[
                                                                        s.supplier_id
                                                                    ] ? (
                                                                        <>
                                                                            <RotateCcw className="w-4 h-4 animate-spin" />
                                                                            <span>
                                                                                جاري تحميل 30 حركة
                                                                                إضافية...
                                                                            </span>
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Download className="w-4 h-4" />
                                                                            <span className="font-number">
                                                                                تحميل المزيد (تم
                                                                                عرض{' '}
                                                                                {formatQuantity(
                                                                                    loadedMovements.length
                                                                                )}{' '}
                                                                                من أصل{' '}
                                                                                {formatQuantity(
                                                                                    totalMovements
                                                                                )}
                                                                                )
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
                    </div>
                </SpatialCard>
            </div>

            <SupplierAgingFilterDrawer
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                activeCount={activeFilterCount}
                supplierId={supplierId}
                setSupplierId={setSupplierId}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                showAllHistory={showAllHistory}
                setShowAllHistory={setShowAllHistory}
                suppliers={suppliers}
                onApply={applyFilter}
                onReset={resetFilter}
            />
        </AppShell>
    );
}
