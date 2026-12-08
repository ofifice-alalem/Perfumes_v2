import { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, Pagination } from '@/components/ui/SpatialComponents';
import { AdminFlashAlert, AdminKpiCard } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity, formatShortDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    Archive,
    Calendar,
    CheckCircle2,
    Eye,
    Play,
    RefreshCw,
    ShieldAlert,
    Sparkles,
    Trash2,
} from 'lucide-react';
import { PurgePeriodModal } from './components/PurgePeriodModal';
import { StartPeriodModal } from './components/StartPeriodModal';
import type { PaginatedData, PeriodSummary } from './types';

interface Props {
    periods: PaginatedData<PeriodSummary>;
    currentPeriod: PeriodSummary | null;
    stats: {
        closed_count: number;
        snapshots_count: number;
    };
    flash?: { success?: string; error?: string };
}

export default function PeriodsIndex({
    periods,
    currentPeriod,
    stats,
    flash: propFlash,
}: Props) {
    const pageProps = usePage().props as {
        flash?: { success?: string; error?: string };
    };
    const flash = propFlash ?? pageProps.flash;

    const [purgeTarget, setPurgeTarget] = useState<PeriodSummary | null>(null);
    const [showStartModal, setShowStartModal] = useState(false);

    return (
        <AppShell pageTitle="الإقفال والجرد">
            <Head title="الإقفال والتدوير المحاسبي" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6 select-none" dir="rtl">
                <AdminFlashAlert flash={flash} />

                {/* Top Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-14 h-14 modern:w-10 modern:h-10 rounded-control bg-primary/15 border legacy:border-2 border-primary/30 text-primary flex items-center justify-center shrink-0 shadow-sm modern:shadow-none">
                                <RefreshCw className="w-7 h-7 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground tracking-tight truncate">
                                        الإقفال للجرد والتدوير المحاسبي
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(periods.total)} فترة
                                    </span>
                                </div>
                                <p className="text-sm modern:text-xs sm:modern:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    متابعة الدورات المحاسبية، توثيق الأرصدة الدائمة (Snapshot)، وتدوير
                                    الحسابات
                                </p>
                            </div>
                        </div>

                        <div className="shrink-0">
                            {currentPeriod ? (
                                <Link
                                    href="/periods/rollover"
                                    className={cn(
                                        buttonVariants({
                                            variant: 'dashboard-primary',
                                            size: 'dashboard',
                                        }),
                                        'cursor-pointer whitespace-nowrap gap-2'
                                    )}
                                >
                                    <RefreshCw className="w-4 h-4 shrink-0" />
                                    <span>تنفيذ التدوير المحاسبي</span>
                                </Link>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setShowStartModal(true)}
                                    className={cn(
                                        buttonVariants({
                                            variant: 'dashboard-success-solid',
                                            size: 'dashboard',
                                        }),
                                        'cursor-pointer whitespace-nowrap gap-2'
                                    )}
                                >
                                    <Play className="w-4 h-4 shrink-0" />
                                    <span>بدء فترة محاسبية جديدة</span>
                                </button>
                            )}
                        </div>
                    </div>
                </SpatialCard>

                {/* KPI Overview Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 modern:gap-3">
                    <AdminKpiCard
                        title="الفترة المحاسبية النشطة"
                        value={currentPeriod ? currentPeriod.name : 'لا توجد'}
                        icon={<CheckCircle2 className="w-4 h-4 text-success" />}
                        highlightColor={
                            currentPeriod ? 'text-success' : 'text-muted-foreground'
                        }
                        subtitle={
                            currentPeriod
                                ? `مفتوحة منذ ${formatShortDate(currentPeriod.started_at)}`
                                : 'يتطلب بدء فترة لتسجيل العمليات'
                        }
                        className="legacy:rounded-control"
                    />

                    <AdminKpiCard
                        title="إجمالي الفترات المسجلة"
                        value={formatQuantity(periods.total)}
                        unit="فترة"
                        icon={<Calendar className="w-4 h-4 text-primary" />}
                        subtitle="السجل التاريخي للدورات المحاسبية"
                        className="legacy:rounded-control"
                    />

                    <AdminKpiCard
                        title="الفترات المغلقة والمؤرشفة"
                        value={formatQuantity(stats.closed_count)}
                        unit="فترة"
                        icon={<Archive className="w-4 h-4 text-info" />}
                        highlightColor="text-info"
                        subtitle={`${formatQuantity(stats.snapshots_count)} فترة تملك Snapshot إحصائي`}
                        className="legacy:rounded-control"
                    />
                </div>

                {/* Active Period Status Banner */}
                {currentPeriod ? (
                    <div className="p-4 sm:p-5 rounded-control border legacy:border-2 border-success/35 bg-success/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <span className="relative flex w-3.5 h-3.5 shrink-0">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
                                <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-success" />
                            </span>
                            <div className="min-w-0">
                                <span className="text-xs font-black text-success block">
                                    الفترة المالية النشطة حالياً
                                </span>
                                <p className="text-base sm:text-lg font-black text-foreground truncate">
                                    {currentPeriod.name}{' '}
                                    <span className="text-sm font-bold text-muted-foreground font-number">
                                        — مفتوحة منذ {formatShortDate(currentPeriod.started_at)}
                                    </span>
                                </p>
                            </div>
                        </div>

                        <Link
                            href="/periods/rollover"
                            className={cn(
                                buttonVariants({
                                    variant: 'dashboard-soft',
                                    size: 'dashboard-sm',
                                }),
                                'cursor-pointer gap-1.5 shrink-0 self-start sm:self-center'
                            )}
                        >
                            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                            <span>معاينة التدوير</span>
                        </Link>
                    </div>
                ) : (
                    <div className="p-4 sm:p-5 rounded-control border legacy:border-2 border-destructive/35 bg-destructive/10 flex items-start gap-3.5">
                        <ShieldAlert className="w-6 h-6 text-destructive-text shrink-0 mt-0.5" />
                        <div className="min-w-0">
                            <span className="text-base font-black text-destructive-text block">
                                لا توجد فترة محاسبية مفتوحة حالياً
                            </span>
                            <p className="text-xs sm:text-sm font-semibold text-foreground/85 mt-0.5 leading-relaxed">
                                يتطلب النظام وجود فترة مالية نشطة لتسجيل المبيعات، المشتريات، وحركات
                                الخزينة.
                            </p>
                        </div>
                    </div>
                )}

                {/* Periods Archive Table & Mobile List */}
                <SpatialCard
                    title={`سجل الفترات المحاسبية (${formatQuantity(periods.total)})`}
                    icon={<Calendar className="w-5 h-5 text-primary" />}
                >
                    {periods.data.length === 0 ? (
                        <div className="py-12 px-4 flex flex-col items-center justify-center gap-3 text-center">
                            <div className="w-16 h-16 modern:w-12 modern:h-12 rounded-control bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                                <Calendar className="w-7 h-7 modern:w-5 modern:h-5 opacity-60" />
                            </div>
                            <div>
                                <p className="text-base font-black text-foreground">
                                    لا توجد فترات محاسبية مسجلة بعد
                                </p>
                                <p className="text-xs font-semibold text-muted-foreground mt-1">
                                    ابدأ أول فترة محاسبية لتفعيل التتبع الزمني وتدوير الأرصدة
                                </p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col gap-4">
                            {/* Desktop Table */}
                            <div className="hidden md:block overflow-x-auto rounded-control border border-borderSubtle">
                                <table className="w-full text-right border-collapse">
                                    <thead>
                                        <tr className="bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                            <th className="p-3.5 whitespace-nowrap">#</th>
                                            <th className="p-3.5">اسم الفترة</th>
                                            <th className="p-3.5 whitespace-nowrap">الحالة</th>
                                            <th className="p-3.5 whitespace-nowrap">تاريخ الفتح</th>
                                            <th className="p-3.5 whitespace-nowrap">تاريخ الإغلاق</th>
                                            <th className="p-3.5 whitespace-nowrap">Snapshot</th>
                                            <th className="p-3.5 text-center whitespace-nowrap">
                                                الإجراءات
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                        {periods.data.map((period) => (
                                            <tr
                                                key={period.id}
                                                className="hover:bg-primary/[0.04] transition-colors align-middle"
                                            >
                                                <td className="p-3.5 text-muted-foreground font-number">
                                                    #{period.id}
                                                </td>
                                                <td className="p-3.5 font-black text-foreground">
                                                    {period.name}
                                                </td>
                                                <td className="p-3.5 whitespace-nowrap">
                                                    <span
                                                        className={cn(
                                                            'inline-flex items-center px-2.5 py-0.5 rounded-badge border text-xs font-black',
                                                            period.status === 'open'
                                                                ? 'bg-success/15 text-success border-success/35'
                                                                : 'bg-surface-subtle text-muted-foreground border-borderSubtle'
                                                        )}
                                                    >
                                                        {period.status === 'open'
                                                            ? 'مفتوحة'
                                                            : 'مغلقة'}
                                                    </span>
                                                </td>
                                                <td className="p-3.5 whitespace-nowrap">
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge bg-surface-subtle border border-borderSubtle text-xs font-bold text-foreground font-number">
                                                        {formatShortDate(period.started_at)}
                                                    </span>
                                                </td>
                                                <td className="p-3.5 whitespace-nowrap">
                                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge bg-surface-subtle border border-borderSubtle text-xs font-bold text-foreground font-number">
                                                        {formatShortDate(period.closed_at)}
                                                    </span>
                                                </td>
                                                <td className="p-3.5 whitespace-nowrap">
                                                    {period.snapshot ? (
                                                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-badge bg-primary/15 text-primary border border-primary/30 text-xs font-black">
                                                            <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                                            <span>محفوظ</span>
                                                        </span>
                                                    ) : (
                                                        <span className="text-muted-foreground/70 text-xs">
                                                            —
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-3.5 whitespace-nowrap">
                                                    <div className="flex items-center justify-center gap-2">
                                                        {period.snapshot ? (
                                                            <Link
                                                                href={`/periods/${period.id}/snapshot`}
                                                                className={cn(
                                                                    buttonVariants({
                                                                        variant: 'dashboard-soft',
                                                                        size: 'dashboard-xs',
                                                                    }),
                                                                    'cursor-pointer gap-1.5'
                                                                )}
                                                            >
                                                                <Eye className="w-3.5 h-3.5 shrink-0" />
                                                                <span>عرض Snapshot</span>
                                                            </Link>
                                                        ) : (
                                                            <span className="text-xs font-semibold text-muted-foreground">
                                                                فترة نشطة
                                                            </span>
                                                        )}

                                                        {period.status === 'closed' &&
                                                            period.snapshot && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setPurgeTarget(period)
                                                                    }
                                                                    className={cn(
                                                                        buttonVariants({
                                                                            variant:
                                                                                'dashboard-destructive',
                                                                            size: 'dashboard-xs',
                                                                        }),
                                                                        'cursor-pointer gap-1.5'
                                                                    )}
                                                                >
                                                                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                                                    <span>تطهير البيانات</span>
                                                                </button>
                                                            )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile Cards View */}
                            <div className="flex flex-col gap-3.5 md:hidden">
                                {periods.data.map((period) => (
                                    <div
                                        key={period.id}
                                        className="rounded-control border legacy:border-2 border-borderSubtle bg-surface-subtle p-4 flex flex-col gap-3.5"
                                    >
                                        <div className="flex items-start justify-between gap-2 border-b border-borderSubtle pb-3">
                                            <div>
                                                <h3 className="font-black text-foreground text-base">
                                                    {period.name}
                                                </h3>
                                                <span className="text-xs font-bold text-muted-foreground font-number">
                                                    #{period.id}
                                                </span>
                                            </div>
                                            <span
                                                className={cn(
                                                    'inline-flex items-center px-2.5 py-0.5 rounded-badge border text-xs font-black',
                                                    period.status === 'open'
                                                        ? 'bg-success/15 text-success border-success/35'
                                                        : 'bg-card text-muted-foreground border-borderSubtle'
                                                )}
                                            >
                                                {period.status === 'open' ? 'مفتوحة' : 'مغلقة'}
                                            </span>
                                        </div>

                                        <div className="grid grid-cols-2 gap-2.5 text-xs font-bold">
                                            <div className="p-2.5 rounded-control bg-card border border-borderSubtle flex flex-col gap-0.5">
                                                <span className="text-muted-foreground">
                                                    تاريخ الفتح
                                                </span>
                                                <span className="font-black text-foreground font-number">
                                                    {formatShortDate(period.started_at)}
                                                </span>
                                            </div>
                                            <div className="p-2.5 rounded-control bg-card border border-borderSubtle flex flex-col gap-0.5">
                                                <span className="text-muted-foreground">
                                                    تاريخ الإغلاق
                                                </span>
                                                <span className="font-black text-foreground font-number">
                                                    {formatShortDate(period.closed_at)}
                                                </span>
                                            </div>
                                        </div>

                                        {(period.snapshot ||
                                            (period.status === 'closed' && period.snapshot)) && (
                                            <div className="flex items-center gap-2 pt-1">
                                                {period.snapshot && (
                                                    <Link
                                                        href={`/periods/${period.id}/snapshot`}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant: 'dashboard-soft',
                                                                size: 'dashboard-sm',
                                                            }),
                                                            'flex-1 cursor-pointer gap-1.5'
                                                        )}
                                                    >
                                                        <Eye className="w-3.5 h-3.5 shrink-0" />
                                                        <span>عرض Snapshot</span>
                                                    </Link>
                                                )}

                                                {period.status === 'closed' && period.snapshot && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setPurgeTarget(period)}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant: 'dashboard-destructive',
                                                                size: 'dashboard-sm',
                                                            }),
                                                            'flex-1 cursor-pointer gap-1.5'
                                                        )}
                                                    >
                                                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                                        <span>تطهير</span>
                                                    </button>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            <Pagination
                                links={periods.links}
                                currentPage={periods.current_page}
                                lastPage={periods.last_page}
                            />
                        </div>
                    )}
                </SpatialCard>
            </div>

            {purgeTarget && (
                <PurgePeriodModal period={purgeTarget} onClose={() => setPurgeTarget(null)} />
            )}
            {showStartModal && (
                <StartPeriodModal onClose={() => setShowStartModal(false)} />
            )}
        </AppShell>
    );
}
