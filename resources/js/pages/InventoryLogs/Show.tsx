import React, { useMemo } from 'react';
import { Head, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    ArrowRight,
    FileText,
    Calendar,
    User,
    Info,
    PackageOpen,
    CheckCircle2,
    TrendingUp,
    TrendingDown,
} from 'lucide-react';

interface Category {
    id: number;
    name: string;
    unit?: string | null;
}

interface Product {
    id: number;
    name: string;
    category?: Category | null;
}

interface LogItem {
    id: number;
    product: Product | null;
    system_stock: string;
    actual_stock: string;
    difference: string;
    reason: string | null;
}

interface Log {
    id: number;
    notes: string | null;
    created_at: string;
    user: { id: number; name: string } | null;
    items: LogItem[];
}

interface Props {
    log: Log;
}

const reasonLabels: Record<string, string> = {
    broken: 'كسر',
    spilled: 'انسكاب',
    expired: 'منتهي الصلاحية',
    lost: 'مفقود',
    other: 'أخرى',
};

export default function InventoryLogsShow({ log }: Props) {
    const dateObj = new Date(log.created_at);
    const dateStr = Number.isNaN(dateObj.getTime())
        ? '—'
        : dateObj
              .toLocaleDateString('en-GB', {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric',
              })
              .replace(/\//g, '-');
    const timeStr = Number.isNaN(dateObj.getTime())
        ? '—'
        : dateObj.toLocaleTimeString('en-GB', {
              hour: '2-digit',
              minute: '2-digit',
              hour12: false,
          });

    const stats = useMemo(() => {
        let matched = 0;
        let surplus = 0;
        let shortage = 0;

        log.items.forEach((item) => {
            const diff = parseFloat(item.difference) || 0;
            if (Math.abs(diff) <= 0.0001) matched++;
            else if (diff > 0) surplus++;
            else shortage++;
        });

        const total = log.items.length;
        return {
            total,
            matched,
            surplus,
            shortage,
            matchPct: total > 0 ? (matched / total) * 100 : 0,
            diffPct: total > 0 ? ((surplus + shortage) / total) * 100 : 0,
        };
    }, [log.items]);

    const innerCardCls =
        'rounded-control p-3.5 shadow-sm border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle';

    return (
        <AppShell pageTitle={`سجل الجرد #${log.id}`}>
            <Head title={`تفاصيل سجل الجرد #${log.id}`} />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6" dir="rtl">
                {/* Top Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <Link
                                href="/inventory-logs"
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-secondary',
                                        size: 'dashboard-sm',
                                    }),
                                    'modern:h-10 modern:w-10 modern:px-0 shrink-0'
                                )}
                                title="العودة لأرشيف الجرد"
                            >
                                <ArrowRight className="w-4 h-4" />
                            </Link>

                            <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <PackageOpen className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight font-number">
                                        تفاصيل سجل الجرد #{log.id}
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(stats.total)} صنف
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    مقارنة الأرصدة النظامية والفعلية والفروقات المسجلة لهذه الجلسة
                                </p>
                            </div>
                        </div>

                        <a
                            href={`/inventory-logs/${log.id}/pdf`}
                            target="_blank"
                            rel="noreferrer"
                            className={cn(
                                buttonVariants({
                                    variant: 'dashboard-destructive',
                                    size: 'dashboard-sm',
                                }),
                                'cursor-pointer whitespace-nowrap gap-2 shrink-0 self-start sm:self-center'
                            )}
                        >
                            <FileText className="w-4 h-4 shrink-0" />
                            <span>طباعة PDF</span>
                        </a>
                    </div>
                </SpatialCard>

                {/* Executive KPI Grid (7 + 5) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Summary KPI (7 cols) */}
                    <div className="lg:col-span-7 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col justify-between">
                            <div className="flex flex-col gap-5 h-full justify-between">
                                <div className="flex items-start justify-between gap-4 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                                    <div>
                                        <div className="text-xs font-bold text-muted-foreground mb-1.5">
                                            إجمالي الأصناف في السجل
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-3xl sm:text-4xl font-black text-foreground font-number">
                                                {formatQuantity(stats.total)}
                                            </span>
                                            <span className="text-sm font-extrabold text-muted-foreground">
                                                صنف مسجل
                                            </span>
                                        </div>
                                    </div>

                                    <div className="px-3 py-1.5 rounded-control bg-primary/10 border border-primary/20 text-primary text-xs font-black font-number shrink-0">
                                        {stats.surplus + stats.shortage === 0
                                            ? 'مطابق بالكامل'
                                            : `${formatQuantity(stats.surplus + stats.shortage)} فروقات`}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="rounded-control p-4 bg-success/[0.04] dark:bg-success/[0.06] border-2 border-success/60 dark:border-success/70 shadow-sm flex flex-col justify-between gap-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 text-sm font-black text-success">
                                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                                <span>بنود مطابقة</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-success text-success-foreground font-number">
                                                {stats.matchPct.toFixed(1)}%
                                            </span>
                                        </div>
                                        <div className="text-2xl font-black text-foreground font-number">
                                            {formatQuantity(stats.matched)} صنف
                                        </div>
                                    </div>

                                    <div className="rounded-control p-4 bg-warning/[0.04] dark:bg-warning/[0.06] border-2 border-warning/60 dark:border-warning/70 shadow-sm flex flex-col justify-between gap-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 text-sm font-black text-warning">
                                                <Info className="w-4 h-4 shrink-0" />
                                                <span>بنود معدّلة</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-warning text-warning-foreground font-number">
                                                {stats.diffPct.toFixed(1)}%
                                            </span>
                                        </div>
                                        <div className="text-2xl font-black text-foreground font-number">
                                            {formatQuantity(stats.surplus + stats.shortage)} صنف
                                        </div>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1 flex items-center gap-1">
                                            <TrendingUp className="w-3.5 h-3.5 text-success shrink-0" />
                                            <span>فائض (زيادة)</span>
                                        </div>
                                        <div
                                            className={cn(
                                                'text-xl font-black font-number',
                                                stats.surplus > 0
                                                    ? 'text-success'
                                                    : 'text-foreground'
                                            )}
                                        >
                                            {formatQuantity(stats.surplus)} صنف
                                        </div>
                                    </div>

                                    <div className={innerCardCls}>
                                        <div className="text-xs font-bold text-muted-foreground mb-1 flex items-center gap-1">
                                            <TrendingDown className="w-3.5 h-3.5 text-destructive shrink-0" />
                                            <span>عجز (نقص)</span>
                                        </div>
                                        <div
                                            className={cn(
                                                'text-xl font-black font-number',
                                                stats.shortage > 0
                                                    ? 'text-destructive'
                                                    : 'text-foreground'
                                            )}
                                        >
                                            {formatQuantity(stats.shortage)} صنف
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </SpatialCard>
                    </div>

                    {/* Session Details Card (5 cols) */}
                    <div className="lg:col-span-5 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col">
                            <div className="flex flex-col gap-4 h-full">
                                <div className="flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3.5">
                                    <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                        <Info className="w-4 h-4" />
                                    </span>
                                    <div>
                                        <h2 className="text-base font-black text-foreground">
                                            بيانات جلسة الجرد
                                        </h2>
                                        <p className="text-xs font-semibold text-muted-foreground">
                                            التوقيت، المسؤول، والملاحظات المسجلة
                                        </p>
                                    </div>
                                </div>

                                <div className="flex-1 flex flex-col justify-between gap-3">
                                    <div className={cn(innerCardCls, 'flex items-center gap-3')}>
                                        <span className="w-9 h-9 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                                            <Calendar className="w-4 h-4" />
                                        </span>
                                        <div>
                                            <div className="text-xs font-bold text-muted-foreground">
                                                تاريخ ووقت السجل
                                            </div>
                                            <div className="text-sm font-black text-foreground font-number">
                                                {dateStr} — {timeStr}
                                            </div>
                                        </div>
                                    </div>

                                    <div className={cn(innerCardCls, 'flex items-center gap-3')}>
                                        <span className="w-9 h-9 rounded-control bg-success/15 text-success border border-success/25 flex items-center justify-center shrink-0">
                                            <User className="w-4 h-4" />
                                        </span>
                                        <div>
                                            <div className="text-xs font-bold text-muted-foreground">
                                                بواسطة المسؤول
                                            </div>
                                            <div className="text-sm font-black text-foreground">
                                                {log.user?.name ?? 'غير محدد'}
                                            </div>
                                        </div>
                                    </div>

                                    <div className={cn(innerCardCls, 'flex items-start gap-3')}>
                                        <span className="w-9 h-9 rounded-control bg-warning/15 text-warning border border-warning/25 flex items-center justify-center shrink-0">
                                            <FileText className="w-4 h-4" />
                                        </span>
                                        <div className="min-w-0">
                                            <div className="text-xs font-bold text-muted-foreground">
                                                الملاحظات / البيان
                                            </div>
                                            <div className="text-sm font-bold text-foreground leading-relaxed">
                                                {log.notes || 'لا توجد ملاحظات'}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </SpatialCard>
                    </div>
                </div>

                {/* Items Comparison Table */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center gap-2.5">
                            <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                <PackageOpen className="w-4 h-4" />
                            </span>
                            <div>
                                <h3 className="text-base font-black text-foreground">
                                    الأصناف المشمولة في الجرد ({formatQuantity(log.items.length)})
                                </h3>
                                <p className="text-xs font-semibold text-muted-foreground">
                                    الرصيد النظامي وقت الجرد مقابل الرصيد الفعلي والفارق
                                </p>
                            </div>
                        </div>

                        <DashboardDataTable
                            minWidthClass="min-w-[760px]"
                            isEmpty={log.items.length === 0}
                            emptyState={
                                <div className="py-12 text-center flex flex-col items-center gap-2">
                                    <PackageOpen className="w-10 h-10 text-muted-foreground/50" />
                                    <p className="text-base font-black text-foreground">
                                        لا توجد بنود مسجلة في هذا السجل
                                    </p>
                                </div>
                            }
                            headerRow={
                                <>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                        الصنف والتصنيف
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        الرصيد النظامي
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        الرصيد الفعلي
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        الفارق
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        السبب
                                    </th>
                                </>
                            }
                        >
                            {log.items.map((item) => {
                                const sysVal = parseFloat(item.system_stock) || 0;
                                const actVal = parseFloat(item.actual_stock) || 0;
                                const diff = parseFloat(item.difference) || 0;
                                const isGain = diff > 0.0001;
                                const isWaste = diff < -0.0001;
                                const unit = item.product?.category?.unit;
                                const sysUnit = formatQuantityUnitLabel(sysVal, unit) || 'قطعة';
                                const actUnit = formatQuantityUnitLabel(actVal, unit) || 'قطعة';
                                const diffUnit =
                                    formatQuantityUnitLabel(Math.abs(diff), unit) || 'قطعة';

                                return (
                                    <tr
                                        key={item.id}
                                        className="border-t border-borderSubtle hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors"
                                    >
                                        <td className="py-3.5 px-4 align-middle">
                                            <div className="flex flex-col gap-0.5">
                                                <span className="text-[15px] font-black text-foreground">
                                                    {item.product?.name ?? 'صنف محذوف'}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {item.product?.category?.name ?? '—'}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-base font-black text-foreground font-number">
                                            {formatQuantity(sysVal)}{' '}
                                            <span className="text-xs font-bold text-muted-foreground">
                                                {sysUnit}
                                            </span>
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-base font-black text-foreground font-number">
                                            {formatQuantity(actVal)}{' '}
                                            <span className="text-xs font-bold text-muted-foreground">
                                                {actUnit}
                                            </span>
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            {!isGain && !isWaste ? (
                                                <span className="text-sm font-bold text-muted-foreground">
                                                    مطابق
                                                </span>
                                            ) : isGain ? (
                                                <span className="text-base font-black text-success font-number">
                                                    +{formatQuantity(diff)}{' '}
                                                    <span className="text-xs font-bold">
                                                        {diffUnit}
                                                    </span>
                                                </span>
                                            ) : (
                                                <span className="text-base font-black text-destructive font-number">
                                                    -{formatQuantity(Math.abs(diff))}{' '}
                                                    <span className="text-xs font-bold">
                                                        {diffUnit}
                                                    </span>
                                                </span>
                                            )}
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            {isWaste ? (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-badge text-xs font-black bg-destructive/15 text-destructive border border-destructive/30">
                                                    {reasonLabels[item.reason || ''] ||
                                                        item.reason ||
                                                        'أخرى'}
                                                </span>
                                            ) : (
                                                <span className="text-xs font-semibold text-muted-foreground">
                                                    —
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </DashboardDataTable>
                    </div>
                </SpatialCard>
            </div>
        </AppShell>
    );
}
