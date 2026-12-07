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
    CustomerAgingFilterDrawer,
    AgingCustomerOption,
} from './components/CustomerAgingFilterDrawer';
import {
    ArrowRight,
    Users,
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
    type: 'invoice' | 'payment' | 'settlement' | 'return' | 'opening_balance';
    ref: string;
    ref_id: number | null;
    amount: number;
    date: string | null;
    days_old: number | null;
    balance: number;
}

interface CustomerAgingRow {
    customer_id: number;
    customer_name: string;
    total_debt: number;
    total_invoiced: number;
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
    customers: AgingCustomerOption[];
    filters: {
        customerId: number | null;
        dateFrom: string | null;
        dateTo: string | null;
        showAllHistory: boolean | null;
    };
    data: CustomerAgingRow[];
}

const typeConfig: Record<
    Movement['type'],
    { label: string; badgeCls: string; amountCls: string }
> = {
    invoice: {
        label: 'فاتورة',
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

export default function CustomerAging({ customers, filters, data }: Props) {
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    const [customerId, setCustomerId] = useState(
        filters.customerId ? String(filters.customerId) : ''
    );
    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');
    const [showAllHistory, setShowAllHistory] = useState(Boolean(filters.showAllHistory));
    const [expanded, setExpanded] = useState<Set<number>>(new Set());

    useEffect(() => {
        setCustomerId(filters.customerId ? String(filters.customerId) : '');
        setDateFrom(filters.dateFrom ?? '');
        setDateTo(filters.dateTo ?? '');
        setShowAllHistory(Boolean(filters.showAllHistory));
    }, [filters.customerId, filters.dateFrom, filters.dateTo, filters.showAllHistory]);

    const [customerMovementsMap, setCustomerMovementsMap] = useState<
        Record<number, Movement[]>
    >(() => {
        const map: Record<number, Movement[]> = {};
        data.forEach((c) => {
            map[c.customer_id] = c.movements ?? [];
        });
        return map;
    });

    const [customerHasMoreMap, setCustomerHasMoreMap] = useState<Record<number, boolean>>(() => {
        const map: Record<number, boolean> = {};
        data.forEach((c) => {
            const loaded = c.movements?.length ?? 0;
            const total = c.movements_count ?? loaded;
            map[c.customer_id] = loaded < total;
        });
        return map;
    });

    const [loadingCustomerMap, setLoadingCustomerMap] = useState<Record<number, boolean>>({});

    useEffect(() => {
        const map: Record<number, Movement[]> = {};
        const hasMoreMap: Record<number, boolean> = {};
        data.forEach((c) => {
            const loaded = c.movements?.length ?? 0;
            const total = c.movements_count ?? loaded;
            map[c.customer_id] = c.movements ?? [];
            hasMoreMap[c.customer_id] = loaded < total;
        });
        setCustomerMovementsMap(map);
        setCustomerHasMoreMap(hasMoreMap);
    }, [data]);

    async function handleLoadMoreMovements(c: CustomerAgingRow) {
        const cid = c.customer_id;
        if (loadingCustomerMap[cid]) return;

        const currentMovements = customerMovementsMap[cid] || c.movements || [];
        const offset = currentMovements.length;

        setLoadingCustomerMap((prev) => ({ ...prev, [cid]: true }));

        try {
            const params = new URLSearchParams();
            params.append('customer_id', String(cid));
            params.append('offset', String(offset));
            params.append('limit', '30');
            if (dateFrom) params.append('date_from', dateFrom);
            if (dateTo) params.append('date_to', dateTo);
            if (showAllHistory) params.append('show_all_history', '1');

            const res = await fetch(`/reports/customer-aging/load-more?${params.toString()}`);
            if (!res.ok) throw new Error('Failed to load more');

            const json = await res.json();
            const newMovements: Movement[] = json.movements || [];

            setCustomerMovementsMap((prev) => {
                const existing = prev[cid] || c.movements || [];
                return {
                    ...prev,
                    [cid]: [...existing, ...newMovements],
                };
            });

            setCustomerHasMoreMap((prev) => ({
                ...prev,
                [cid]: Boolean(json.has_more),
            }));
        } catch (err) {
            console.error('Error loading more customer movements:', err);
        } finally {
            setLoadingCustomerMap((prev) => ({ ...prev, [cid]: false }));
        }
    }

    const activeFilterCount = [customerId, dateFrom, dateTo, showAllHistory].filter(Boolean).length;

    const applyFilter = () => {
        const query: Record<string, string | number> = {};
        if (customerId) query.customer_id = customerId;
        if (dateFrom) query.date_from = dateFrom;
        if (dateTo) query.date_to = dateTo;
        if (showAllHistory) query.show_all_history = 1;

        router.get('/reports/customer-aging', query, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const resetFilter = () => {
        setCustomerId('');
        setDateFrom('');
        setDateTo('');
        setShowAllHistory(false);
        router.get('/reports/customer-aging', {}, { preserveState: true, preserveScroll: true });
    };

    const buildExportUrl = (format: 'excel' | 'pdf') => {
        const params = new URLSearchParams();
        if (customerId) params.set('customer_id', customerId);
        if (dateFrom) params.set('date_from', dateFrom);
        if (dateTo) params.set('date_to', dateTo);
        if (showAllHistory) params.set('show_all_history', '1');
        const qs = params.toString();
        return `/reports/customer-aging/${format}${qs ? `?${qs}` : ''}`;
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
        let totalInvoiced = 0;
        let totalSettled = 0;
        let totalPaid = 0;
        let totalReturned = 0;
        let debtorsCount = 0;

        data.forEach((c) => {
            totalDebt += c.total_debt || 0;
            sumCurrent += c.current || 0;
            sum3060 += c.days_30_60 || 0;
            sum6090 += c.days_60_90 || 0;
            sumOver90 += c.over_90 || 0;
            totalInvoiced += c.total_invoiced || 0;
            totalSettled += c.total_settled || 0;
            totalPaid += c.total_paid || 0;
            totalReturned += c.total_returned || 0;
            if ((c.total_debt || 0) > 0.01) debtorsCount++;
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
            totalInvoiced,
            totalSettled,
            totalPaid,
            totalReturned,
            debtorsCount,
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
        <AppShell pageTitle="ديون العملاء">
            <Head title="تقرير ديون وأعمار ديون العملاء" />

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
                                <Users className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight truncate">
                                        تقرير ديون وأعمار ديون العملاء
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(data.length)} عميل
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    تحليل الديون المستحقة على العملاء وتصنيفها حسب فترات التأخير والتحصيل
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
                                itemName="عميل"
                            />
                        </div>
                    </div>
                </SpatialCard>

                {/* Executive KPI Bento Grid (7 + 5) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Right Card (7 cols): Debt & Collection Summary */}
                    <div className="lg:col-span-7 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col justify-between">
                            <div className="flex flex-col gap-5 h-full justify-between">
                                <div className="flex items-start justify-between gap-4 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                                    <div>
                                        <div className="flex items-center gap-2 text-muted-foreground text-xs font-bold mb-1.5">
                                            <Wallet className="w-4 h-4 text-primary" />
                                            <span>إجمالي الديون المستحقة على العملاء</span>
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
                                        {formatQuantity(summary.debtorsCount)} عميل مدين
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
                                            إجمالي الفواتير
                                        </div>
                                        <div className="text-lg font-black text-foreground font-number flex items-baseline gap-1">
                                            <span>{formatMoney(summary.totalInvoiced)}</span>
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
                                                تصنيف المديونية حسب مدة الاستحقاق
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

                {/* Customers Aging Table Card */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                    <Users className="w-4 h-4" />
                                </span>
                                <div>
                                    <h3 className="text-base font-black text-foreground">
                                        تفصيل ديون العملاء والحركات
                                    </h3>
                                    <p className="text-xs font-semibold text-muted-foreground">
                                        اضغط على أي عميل لعرض كشف الحساب والحركات المالية التفصيلية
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
                                    <Users className="w-10 h-10 text-muted-foreground/50" />
                                    <p className="text-base font-black text-foreground">
                                        لا توجد بيانات ديون مطابقة لمعايير التصفية الحالية
                                    </p>
                                </div>
                            }
                            headerRow={
                                <>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                        اسم العميل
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
                                            الإجمالي الكلي ({formatQuantity(data.length)} عميل)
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
                            {data.map((c) => {
                                const isExpanded = expanded.has(c.customer_id);
                                const loadedMovements =
                                    customerMovementsMap[c.customer_id] || c.movements || [];
                                const totalMovements =
                                    c.movements_count ?? loadedMovements.length;
                                const canLoadMore =
                                    Boolean(customerHasMoreMap[c.customer_id]) ||
                                    loadedMovements.length < totalMovements;

                                return (
                                    <React.Fragment key={c.customer_id}>
                                        <tr
                                            onClick={() => toggleExpand(c.customer_id)}
                                            className={cn(
                                                'border-t border-borderSubtle transition-colors cursor-pointer',
                                                isExpanded
                                                    ? 'bg-primary/[0.06]'
                                                    : 'hover:bg-primary/10 dark:hover:bg-primary/15'
                                            )}
                                        >
                                            <td className="py-3.5 px-4 align-middle text-[15px] font-black text-foreground">
                                                {c.customer_name}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                <span
                                                    className={cn(
                                                        'text-base font-black font-number',
                                                        c.total_debt > 0
                                                            ? 'text-foreground'
                                                            : 'text-success'
                                                    )}
                                                >
                                                    {formatMoney(c.total_debt)}{' '}
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {CURRENCY_LABEL}
                                                    </span>
                                                </span>
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-success font-number">
                                                {formatMoney(c.current)}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-warning font-number">
                                                {formatMoney(c.days_30_60)}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-warning font-number">
                                                {formatMoney(c.days_60_90)}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-destructive font-number">
                                                {formatMoney(c.over_90)}
                                            </td>

                                            <td className="py-3.5 px-4 align-middle border-s border-borderSubtle text-center whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        toggleExpand(c.customer_id);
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
                                                        {/* Customer Account Strip */}
                                                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-borderSubtle pb-4">
                                                            <div className="flex items-center gap-3">
                                                                <span className="w-10 h-10 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                                                    <Users className="w-5 h-5" />
                                                                </span>
                                                                <div>
                                                                    <h4 className="text-base font-black text-foreground">
                                                                        كشف حساب العميل:{' '}
                                                                        <span className="text-primary">
                                                                            {c.customer_name}
                                                                        </span>
                                                                    </h4>
                                                                    <p className="text-xs font-semibold text-muted-foreground">
                                                                        سجل الفواتير، الدفعات، التسويات، والمرتجعات
                                                                    </p>
                                                                </div>
                                                            </div>

                                                            {(() => {
                                                                const openingBalance =
                                                                    loadedMovements.find(
                                                                        (m) =>
                                                                            m.type ===
                                                                            'opening_balance'
                                                                    )?.amount ?? 0;

                                                                const cols = [
                                                                    ...(Math.abs(openingBalance) >
                                                                    0.001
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
                                                                        label: 'الفواتير (+)',
                                                                        val: c.total_invoiced,
                                                                        cls: 'text-destructive',
                                                                        highlight: false,
                                                                    },
                                                                    {
                                                                        label: 'التسويات (+)',
                                                                        val: c.total_settled,
                                                                        cls: 'text-info',
                                                                        highlight: false,
                                                                    },
                                                                    {
                                                                        label: 'المسدد (-)',
                                                                        val: c.total_paid,
                                                                        cls: 'text-success',
                                                                        highlight: false,
                                                                    },
                                                                    {
                                                                        label: 'المرتجعات (-)',
                                                                        val: c.total_returned,
                                                                        cls: 'text-warning',
                                                                        highlight: false,
                                                                    },
                                                                    {
                                                                        label: 'المتبقي (=)',
                                                                        val: c.total_debt,
                                                                        cls: 'text-primary',
                                                                        highlight: true,
                                                                    },
                                                                ];

                                                                return (
                                                                    <div className="rounded-control border border-borderSubtle bg-surface-subtle legacy:bg-black/[0.02] dark:legacy:bg-white/[0.03] flex flex-wrap lg:flex-nowrap overflow-hidden divide-x divide-x-reverse divide-borderSubtle">
                                                                        {cols.map((col) => (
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
                                                                                    {formatMoney(
                                                                                        col.val
                                                                                    )}{' '}
                                                                                    <span className="text-[11px] font-bold text-muted-foreground">
                                                                                        {
                                                                                            CURRENCY_LABEL
                                                                                        }
                                                                                    </span>
                                                                                </span>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                );
                                                            })()}
                                                        </div>

                                                        {/* Customer Movements Subtable */}
                                                        <DashboardDataTable
                                                            minWidthClass="min-w-[740px]"
                                                            isEmpty={loadedMovements.length === 0}
                                                            emptyState={
                                                                <div className="py-8 text-center flex flex-col items-center gap-2">
                                                                    <History className="w-8 h-8 text-muted-foreground/50" />
                                                                    <p className="text-sm font-black text-muted-foreground">
                                                                        لا توجد حركات مسجلة لهذا العميل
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
                                                                    typeConfig.invoice;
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
                                                                        handleLoadMoreMovements(c)
                                                                    }
                                                                    disabled={
                                                                        loadingCustomerMap[
                                                                            c.customer_id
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
                                                                    {loadingCustomerMap[
                                                                        c.customer_id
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

            <CustomerAgingFilterDrawer
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                activeCount={activeFilterCount}
                customerId={customerId}
                setCustomerId={setCustomerId}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                showAllHistory={showAllHistory}
                setShowAllHistory={setShowAllHistory}
                customers={customers}
                onApply={applyFilter}
                onReset={resetFilter}
            />
        </AppShell>
    );
}
