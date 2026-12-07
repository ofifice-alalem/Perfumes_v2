import React, { useEffect, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    InventoryLogsFilterDrawer,
    InventoryUserOption,
} from './components/InventoryLogsFilterDrawer';
import {
    ArrowRight,
    Archive,
    PackageOpen,
    SlidersHorizontal,
    Eye,
    FileText,
    Trash2,
    AlertTriangle,
    ClipboardCheck,
    Layers,
    TrendingUp,
    TrendingDown,
    ChevronRight,
    ChevronLeft,
} from 'lucide-react';

interface User {
    id: number;
    name: string;
}

interface InventoryLogRow {
    id: number;
    notes: string | null;
    created_at: string;
    user: User | null;
    items_count?: number;
    shortage_count?: number;
    surplus_count?: number;
}

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface Props {
    logs: {
        data: InventoryLogRow[];
        links: PaginationLink[];
        current_page: number;
        last_page: number;
        total: number;
    };
    users?: InventoryUserOption[];
    filters: {
        search: string | null;
        userId: number | null;
        dateFrom: string | null;
        dateTo: string | null;
    };
    summary: {
        total_logs: number;
        total_items: number;
        total_shortages: number;
        total_surpluses: number;
    };
}

function formatLogDate(iso: string) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return { date: '—', time: '—' };
    const date = d
        .toLocaleDateString('en-GB', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
        })
        .replace(/\//g, '-');
    const time = d.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
    return { date, time };
}

export default function InventoryLogsIndex({
    logs,
    users = [],
    filters,
    summary,
}: Props) {
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    const [search, setSearch] = useState(filters.search ?? '');
    const [userId, setUserId] = useState(filters.userId ? String(filters.userId) : '');
    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');

    const [confirmId, setConfirmId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    useEffect(() => {
        setSearch(filters.search ?? '');
        setUserId(filters.userId ? String(filters.userId) : '');
        setDateFrom(filters.dateFrom ?? '');
        setDateTo(filters.dateTo ?? '');
    }, [filters.search, filters.userId, filters.dateFrom, filters.dateTo]);

    useEffect(() => {
        if (confirmId === null) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !deleting) setConfirmId(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [confirmId, deleting]);

    const activeFilterCount = [search.trim(), userId, dateFrom, dateTo].filter(Boolean).length;

    const applyFilter = () => {
        const query: Record<string, string | number> = {};
        if (search.trim()) query.search = search.trim();
        if (userId) query.user_id = userId;
        if (dateFrom) query.date_from = dateFrom;
        if (dateTo) query.date_to = dateTo;

        router.get('/inventory-logs', query, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const resetFilter = () => {
        setSearch('');
        setUserId('');
        setDateFrom('');
        setDateTo('');
        router.get('/inventory-logs', {}, { preserveState: true, preserveScroll: true });
    };

    const handleDelete = () => {
        if (!confirmId) return;
        setDeleting(true);
        router.delete(`/inventory-logs/${confirmId}`, {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setConfirmId(null);
            },
        });
    };

    const pageNumbers = logs.links.slice(1, -1);
    const prevLink = logs.links[0]?.url;
    const nextLink = logs.links[logs.links.length - 1]?.url;

    return (
        <AppShell pageTitle="أرشيف الجرد">
            <Head title="أرشيف الجرد الفعلي" />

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
                                <Archive className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight truncate">
                                        أرشيف الجرد الفعلي
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(summary.total_logs)} سجل
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    عرض ومتابعة جميع عمليات الجرد والإقفال وحركات التسوية السابقة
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

                            <Link
                                href="/reports/inventory-count"
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-secondary',
                                        size: 'dashboard-sm',
                                    }),
                                    'cursor-pointer whitespace-nowrap gap-2'
                                )}
                            >
                                <ClipboardCheck className="w-4 h-4 shrink-0" />
                                <span>جلسة جرد جديدة</span>
                            </Link>
                        </div>
                    </div>
                </SpatialCard>

                {/* Summary KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                    <SpatialCard hideHeader>
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <div className="text-xs font-bold text-muted-foreground mb-1">
                                    إجمالي السجلات
                                </div>
                                <div className="text-2xl font-black text-foreground font-number">
                                    {formatQuantity(summary.total_logs)}
                                </div>
                            </div>
                            <span className="w-10 h-10 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                                <PackageOpen className="w-5 h-5" />
                            </span>
                        </div>
                    </SpatialCard>

                    <SpatialCard hideHeader>
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <div className="text-xs font-bold text-muted-foreground mb-1">
                                    الأصناف المسجلة
                                </div>
                                <div className="text-2xl font-black text-foreground font-number">
                                    {formatQuantity(summary.total_items)}
                                </div>
                            </div>
                            <span className="w-10 h-10 rounded-control bg-info/15 text-info border border-info/25 flex items-center justify-center shrink-0">
                                <Layers className="w-5 h-5" />
                            </span>
                        </div>
                    </SpatialCard>

                    <SpatialCard hideHeader>
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <div className="text-xs font-bold text-success mb-1">
                                    بنود زيادة (فائض)
                                </div>
                                <div className="text-2xl font-black text-success font-number">
                                    {formatQuantity(summary.total_surpluses)}
                                </div>
                            </div>
                            <span className="w-10 h-10 rounded-control bg-success/15 text-success border border-success/25 flex items-center justify-center shrink-0">
                                <TrendingUp className="w-5 h-5" />
                            </span>
                        </div>
                    </SpatialCard>

                    <SpatialCard hideHeader>
                        <div className="flex items-center justify-between gap-2">
                            <div>
                                <div className="text-xs font-bold text-destructive mb-1">
                                    بنود نقص (عجز)
                                </div>
                                <div className="text-2xl font-black text-destructive font-number">
                                    {formatQuantity(summary.total_shortages)}
                                </div>
                            </div>
                            <span className="w-10 h-10 rounded-control bg-destructive/15 text-destructive border border-destructive/25 flex items-center justify-center shrink-0">
                                <TrendingDown className="w-5 h-5" />
                            </span>
                        </div>
                    </SpatialCard>
                </div>

                {/* Logs Table Card */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-4">
                        <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5">
                                <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                    <PackageOpen className="w-4 h-4" />
                                </span>
                                <div>
                                    <h2 className="text-base font-black text-foreground">
                                        سجل عمليات الجرد والتسويات
                                    </h2>
                                    <p className="text-xs font-semibold text-muted-foreground font-number">
                                        عرض {formatQuantity(logs.data.length)} من أصل{' '}
                                        {formatQuantity(logs.total)} سجل
                                    </p>
                                </div>
                            </div>
                        </div>

                        <DashboardDataTable
                            minWidthClass="min-w-[820px]"
                            isEmpty={logs.data.length === 0}
                            emptyState={
                                <div className="py-12 text-center flex flex-col items-center gap-2">
                                    <PackageOpen className="w-10 h-10 text-muted-foreground/50" />
                                    <p className="text-base font-black text-foreground">
                                        لا توجد عمليات جرد مطابقة لمعايير البحث
                                    </p>
                                    <p className="text-xs font-semibold text-muted-foreground">
                                        يمكنك بدء جلسة جرد جديدة أو إعادة ضبط الفلاتر لعرض جميع السجلات
                                    </p>
                                </div>
                            }
                            headerRow={
                                <>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                        رقم السجل
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        التاريخ والوقت
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        المسؤول
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        الملاحظات / البيان
                                    </th>
                                    <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        الأصناف والفروقات
                                    </th>
                                    <th className="py-3.5 px-4 text-center text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                        الإجراءات
                                    </th>
                                </>
                            }
                        >
                            {logs.data.map((log) => {
                                const { date, time } = formatLogDate(log.created_at);
                                const itemsCount = log.items_count ?? 0;
                                const surplusCount = log.surplus_count ?? 0;
                                const shortageCount = log.shortage_count ?? 0;

                                return (
                                    <tr
                                        key={log.id}
                                        className="border-t border-borderSubtle hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors"
                                    >
                                        <td className="py-3.5 px-4 align-middle whitespace-nowrap">
                                            <span className="text-base font-black text-primary font-number">
                                                #{log.id}
                                            </span>
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <div className="flex flex-col gap-0.5 font-number">
                                                <span className="text-sm font-black text-foreground">
                                                    {date}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {time}
                                                </span>
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap text-sm font-black text-foreground">
                                            {log.user?.name ?? 'غير محدد'}
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle text-sm font-bold text-foreground max-w-xs">
                                            <span className="line-clamp-2">
                                                {log.notes || 'لا توجد ملاحظات'}
                                            </span>
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <div className="flex flex-col gap-0.5 font-number">
                                                <span className="text-sm font-black text-foreground">
                                                    {formatQuantity(itemsCount)} صنف
                                                </span>
                                                <div className="flex items-center gap-2 text-xs font-bold">
                                                    {surplusCount > 0 && (
                                                        <span className="text-success">
                                                            +{formatQuantity(surplusCount)} زيادة
                                                        </span>
                                                    )}
                                                    {shortageCount > 0 && (
                                                        <span className="text-destructive">
                                                            -{formatQuantity(shortageCount)} عجز
                                                        </span>
                                                    )}
                                                    {surplusCount === 0 && shortageCount === 0 && (
                                                        <span className="text-muted-foreground">
                                                            مطابق بالكامل
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>

                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <div className="flex items-center justify-center gap-2">
                                                <Link
                                                    href={`/inventory-logs/${log.id}`}
                                                    className={cn(
                                                        buttonVariants({
                                                            variant: 'dashboard-secondary',
                                                            size: 'dashboard-xs',
                                                        }),
                                                        'cursor-pointer gap-1.5'
                                                    )}
                                                >
                                                    <Eye className="w-3.5 h-3.5" />
                                                    <span>التفاصيل</span>
                                                </Link>

                                                <a
                                                    href={`/inventory-logs/${log.id}/pdf`}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className={cn(
                                                        buttonVariants({
                                                            variant: 'dashboard-destructive',
                                                            size: 'dashboard-xs',
                                                        }),
                                                        'cursor-pointer gap-1.5'
                                                    )}
                                                    title="طباعة PDF"
                                                >
                                                    <FileText className="w-3.5 h-3.5" />
                                                    <span>PDF</span>
                                                </a>

                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmId(log.id)}
                                                    className={cn(
                                                        buttonVariants({
                                                            variant: 'dashboard-destructive',
                                                            size: 'dashboard-xs',
                                                        }),
                                                        'w-9 px-0 cursor-pointer shrink-0'
                                                    )}
                                                    title="حذف السجل"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </DashboardDataTable>

                        {/* Pagination */}
                        {logs.last_page > 1 && (
                            <div className="flex items-center justify-between gap-3 pt-2 border-t border-borderSubtle flex-wrap">
                                <span className="text-xs font-bold text-muted-foreground font-number">
                                    صفحة {formatQuantity(logs.current_page)} من{' '}
                                    {formatQuantity(logs.last_page)}
                                </span>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                    {prevLink && (
                                        <Link
                                            href={prevLink}
                                            preserveScroll
                                            className={cn(
                                                buttonVariants({
                                                    variant: 'dashboard-secondary',
                                                    size: 'dashboard-xs',
                                                }),
                                                'px-2.5'
                                            )}
                                        >
                                            <ChevronRight className="w-4 h-4" />
                                        </Link>
                                    )}

                                    {pageNumbers.map((link, idx) =>
                                        link.url ? (
                                            <Link
                                                key={`${link.label}-${idx}`}
                                                href={link.url}
                                                preserveScroll
                                                className={cn(
                                                    buttonVariants({
                                                        variant: link.active
                                                            ? 'dashboard-primary'
                                                            : 'dashboard-secondary',
                                                        size: 'dashboard-xs',
                                                    }),
                                                    'min-w-[34px] font-number'
                                                )}
                                            >
                                                {link.label}
                                            </Link>
                                        ) : (
                                            <span
                                                key={`${link.label}-${idx}`}
                                                className="px-2 text-xs font-bold text-muted-foreground"
                                            >
                                                {link.label}
                                            </span>
                                        )
                                    )}

                                    {nextLink && (
                                        <Link
                                            href={nextLink}
                                            preserveScroll
                                            className={cn(
                                                buttonVariants({
                                                    variant: 'dashboard-secondary',
                                                    size: 'dashboard-xs',
                                                }),
                                                'px-2.5'
                                            )}
                                        >
                                            <ChevronLeft className="w-4 h-4" />
                                        </Link>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                </SpatialCard>
            </div>

            <InventoryLogsFilterDrawer
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                activeCount={activeFilterCount}
                search={search}
                setSearch={setSearch}
                userId={userId}
                setUserId={setUserId}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                users={users}
                onApply={applyFilter}
                onReset={resetFilter}
            />

            {/* Confirm Delete Modal */}
            {confirmId !== null && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/40 dark:bg-background/80 backdrop-blur-sm p-4"
                    onClick={() => !deleting && setConfirmId(null)}
                >
                    <div
                        dir="rtl"
                        onClick={(e) => e.stopPropagation()}
                        className="bg-card border border-borderSubtle rounded-card shadow-2xl p-6 w-full max-w-sm flex flex-col gap-4 animate-in fade-in zoom-in-95 duration-200"
                    >
                        <div className="flex items-center gap-3">
                            <span className="w-11 h-11 rounded-control bg-destructive/15 border border-destructive/30 text-destructive flex items-center justify-center shrink-0">
                                <AlertTriangle className="w-5 h-5" />
                            </span>
                            <div>
                                <h3 className="font-black text-foreground text-lg font-number">
                                    حذف السجل #{confirmId}
                                </h3>
                                <p className="text-xs font-bold text-muted-foreground mt-0.5">
                                    هذا الإجراء نهائي ولا يمكن التراجع عنه
                                </p>
                            </div>
                        </div>

                        <p className="text-sm text-destructive font-bold bg-destructive/10 border border-destructive/20 rounded-control p-3">
                            سيتم حذف جميع بيانات هذا الجرد وجميع بنوده المسجلة نهائياً.
                        </p>

                        <div className="flex items-center gap-2.5 pt-1">
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting}
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-destructive-solid',
                                        size: 'dashboard-sm',
                                    }),
                                    'flex-1 cursor-pointer gap-2 disabled:opacity-60'
                                )}
                            >
                                <Trash2 className="w-4 h-4" />
                                <span>{deleting ? 'جارٍ الحذف...' : 'تأكيد الحذف'}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setConfirmId(null)}
                                disabled={deleting}
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-secondary',
                                        size: 'dashboard-sm',
                                    }),
                                    'flex-1 cursor-pointer'
                                )}
                            >
                                إلغاء
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </AppShell>
    );
}
