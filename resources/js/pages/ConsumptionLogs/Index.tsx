import { router, Link } from '@inertiajs/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import {
    Package,
    Search,
    RotateCcw,
    Wallet,
    TrendingDown,
    ClipboardList,
    Plus,
    SlidersHorizontal,
    X,
    Eye,
    Trash2,
    AlertTriangle,
} from 'lucide-react';

interface ProductOption {
    id: number;
    name: string;
}

interface ConsumptionLog {
    id: number;
    items_count: number;
    total_qty: number;
    total_cost: number;
    notes: string | null;
    user_name: string;
    created_at: string;
}

interface Summary {
    totalOperationalValue: number;
    totalConsumedValue: number;
    remainingOperationalValue: number;
    totalConsumedQty: number;
    recordsCount: number;
}

interface Props {
    filters: { searchName?: string; dateFrom?: string; dateTo?: string };
    products: ProductOption[];
    summary: Summary;
    logs: ConsumptionLog[];
}

function fmt(n: number | null | undefined): string {
    if (n === null || n === undefined) return '—';
    const isWhole = n % 1 === 0;
    return isWhole
        ? n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
        : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function DeleteConsumptionLogModal({ log, onClose }: { log: ConsumptionLog; onClose: () => void }) {
    function confirmDelete() {
        router.delete(`/consumption-logs/${log.id}`, {
            preserveScroll: true,
            onSuccess: onClose,
        });
    }

    return createPortal(
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 dir-rtl">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={onClose} />
            <div className="relative w-full sm:max-w-md rounded-[28px] p-8 flex flex-col gap-6 animate-in fade-in zoom-in-95 duration-200 border-2 border-red-500/30 bg-white dark:bg-slate-900 shadow-2xl shadow-black/40">
                <div className="flex items-center justify-between">
                    <div className="w-12 h-12 rounded-[16px] bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500">
                        <AlertTriangle className="w-6 h-6" />
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-10 h-10 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 text-slate-400 dark:text-white/40 flex items-center justify-center transition-all"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="flex flex-col gap-2">
                    <h3 className="text-2xl font-black text-slate-800 dark:text-white">حذف سجل الاستهلاك #{log.id}</h3>
                    <p className="text-base font-bold text-slate-500 dark:text-white/60 leading-relaxed">
                        سيتم حذف السجل واستعادة المخزون لجميع المواد المسجلة ({log.items_count} مواد).
                    </p>
                </div>

                <div className="flex items-center gap-3 pt-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 h-14 rounded-[18px] bg-black/5 dark:bg-white/10 text-slate-600 dark:text-white/70 font-black text-base transition-all hover:bg-black/10 active:scale-95"
                    >
                        إلغاء
                    </button>
                    <button
                        type="button"
                        onClick={confirmDelete}
                        className="flex-1 h-14 rounded-[18px] bg-red-500 hover:bg-red-600 text-white font-black text-base transition-all flex items-center justify-center gap-2.5 shadow-lg active:scale-95"
                    >
                        <Trash2 className="w-5 h-5" /> تأكيد الحذف
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
}

export default function ConsumptionLogsIndex({ filters, products, summary, logs }: Props) {
    const [filterOpen, setFilterOpen] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<ConsumptionLog | null>(null);
    const [searchName, setSearchName] = useState(filters.searchName ?? '');
    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');

    const productOptions = products.map((p) => ({ label: p.name }));

    function handleSearch(e?: React.FormEvent) {
        e?.preventDefault();
        router.get('/consumption-logs', {
            search_name: searchName || undefined,
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
        }, { preserveScroll: true });
        setFilterOpen(false);
    }

    function handleReset() {
        setSearchName('');
        setDateFrom('');
        setDateTo('');
        router.get('/consumption-logs', {}, { preserveScroll: true });
        setFilterOpen(false);
    }

    const hasFilters = Boolean(searchName || dateFrom || dateTo);

    return (
        <AppShell pageTitle="سجل الاستهلاك">
            <div className="flex flex-col gap-6 pb-32 lg:pb-0 dir-rtl">

                {/* Header (matching WasteLogs/Index.tsx) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <h1 className="text-3xl font-black text-slate-800 dark:text-white tracking-tight">سجل الاستهلاك</h1>
                        <p className="text-base font-bold text-slate-400 dark:text-white/40 mt-1">
                            متابعة استهلاك المواد التشغيلية والقيمة الإجمالية والمستهلكة والمتبقية
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setFilterOpen(true)}
                            className="spatial-button h-14 px-6 rounded-[20px] font-black text-base flex items-center gap-2.5 bg-black/5 dark:bg-white/10 hover:bg-black/10 text-slate-700 dark:text-white active:scale-95"
                        >
                            <SlidersHorizontal className="w-5 h-5" />
                            <span>الفلاتر</span>
                            {hasFilters && <span className="w-2.5 h-2.5 rounded-full bg-primary" />}
                        </button>
                        <Link
                            href="/consumption-logs/create"
                            className="spatial-button h-14 px-8 rounded-[20px] font-black text-base sm:text-lg flex items-center gap-2.5 bg-primary hover:opacity-90 text-white shadow-lg shadow-primary/20 active:scale-95"
                        >
                            <Plus className="w-6 h-6" /> تسجيل استهلاك
                        </Link>
                    </div>
                </div>

                {/* Side Filter Drawer (matching WasteLogs/Index.tsx) */}
                {filterOpen && createPortal(
                    <div className="fixed inset-0 z-[1000]">
                        <div className="absolute inset-0 bg-black/60 backdrop-blur-md animate-in fade-in duration-200" onClick={() => setFilterOpen(false)} />
                        <div className="absolute top-0 right-0 w-full max-w-md h-full bg-white dark:bg-slate-900 shadow-2xl p-6 flex flex-col justify-between gap-6 overflow-y-auto animate-in slide-in-from-right duration-300 border-l-2 border-black/10 dark:border-white/10 z-10" dir="rtl">
                            <div className="flex flex-col gap-6">
                                <div className="flex items-center justify-between border-b-2 border-slate-100 dark:border-slate-800 pb-4">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-[14px] bg-primary/10 text-primary flex items-center justify-center">
                                            <SlidersHorizontal className="w-5 h-5" />
                                        </div>
                                        <h2 className="text-xl font-black text-slate-800 dark:text-white">فلترة سجل الاستهلاك</h2>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => setFilterOpen(false)}
                                        className="w-10 h-10 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 text-slate-500 flex items-center justify-center"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>

                                <div className="flex flex-col gap-5">
                                    <div>
                                        <label className="block text-xs font-black text-slate-500 dark:text-white/50 uppercase tracking-widest mb-2">المادة التشغيلية</label>
                                        <ModernSelect
                                            label=""
                                            placeholder="اختر المادة التشغيلية..."
                                            options={productOptions}
                                            defaultValue={searchName}
                                            onSelect={(val) => setSearchName(val)}
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-black text-slate-500 dark:text-white/50 uppercase tracking-widest mb-2">من تاريخ</label>
                                        <DateFilterInput value={dateFrom} onChange={setDateFrom} placeholder="من تاريخ" />
                                    </div>

                                    <div>
                                        <label className="block text-xs font-black text-slate-500 dark:text-white/50 uppercase tracking-widest mb-2">إلى تاريخ</label>
                                        <DateFilterInput value={dateTo} onChange={setDateTo} placeholder="إلى تاريخ" />
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 pt-6 border-t-2 border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={handleReset}
                                    className="spatial-button flex-1 h-14 rounded-[18px] bg-black/5 dark:bg-white/10 text-slate-700 dark:text-white font-black text-base flex items-center justify-center gap-2"
                                >
                                    <RotateCcw className="w-5 h-5" /> إعادة تعيين
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleSearch()}
                                    className="spatial-button flex-1 h-14 rounded-[18px] bg-primary text-white font-black text-base flex items-center justify-center gap-2 shadow-lg shadow-primary/20"
                                >
                                    <Search className="w-5 h-5" /> تطبيق الفلتر
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

                {/* KPI Cards (matching StockStatus.tsx 12-col Unified Layout) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* 1. Unified Financial Overview Card (7 cols) */}
                    <div className="lg:col-span-7 flex flex-col">
                        <SpatialCard
                            headerDot={false}
                            className="p-6 sm:p-8 flex flex-col justify-between gap-6 border-2 border-slate-200/80 dark:border-slate-700/80 h-full"
                            title="الملخص العام للتشغيلي"
                            icon={<Wallet className="w-7 h-7 text-primary" />}
                        >
                            <div className="flex flex-col gap-6">
                                {/* Total Operational Value Hero */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-[24px] bg-primary/10 dark:bg-primary/15 border-2 border-primary/25 shadow-sm">
                                    <div className="flex flex-col gap-1">
                                        <span className="text-sm sm:text-base font-black text-primary uppercase tracking-wider">
                                            القيمة الإجمالية للتشغيلي
                                        </span>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
                                                {fmt(summary.totalOperationalValue)}
                                            </span>
                                            <span className="text-xl font-black text-primary">د.ل</span>
                                        </div>
                                    </div>
                                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 border-t sm:border-t-0 sm:border-r-2 border-primary/20 pt-3 sm:pt-0 sm:pr-6">
                                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">عمليات الاستهلاك</span>
                                        <span className="text-2xl font-black text-slate-900 dark:text-white">{summary.recordsCount} عملية</span>
                                    </div>
                                </div>

                                {/* Consumed vs Remaining */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="p-5 rounded-[22px] bg-rose-500/10 dark:bg-rose-500/15 border-2 border-rose-500/30 flex flex-col justify-between gap-3 shadow-sm">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-black text-rose-700 dark:text-rose-400">القيمة المستهلكة</span>
                                            <div className="w-9 h-9 rounded-[14px] bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                                                <TrendingDown className="w-5 h-5" />
                                            </div>
                                        </div>
                                        <div className="flex items-baseline justify-between">
                                            <span className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400">
                                                {fmt(summary.totalConsumedValue)} <span className="text-sm font-bold">د.ل</span>
                                            </span>
                                            <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-black">
                                                {summary.totalOperationalValue > 0 ? ((summary.totalConsumedValue / summary.totalOperationalValue) * 100).toFixed(1) : 0}%
                                            </span>
                                        </div>
                                    </div>

                                    <div className="p-5 rounded-[22px] bg-emerald-500/10 dark:bg-emerald-500/15 border-2 border-emerald-500/30 flex flex-col justify-between gap-3 shadow-sm">
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-black text-emerald-700 dark:text-emerald-400">المتبقي</span>
                                            <div className="w-9 h-9 rounded-[14px] bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                                                <Wallet className="w-5 h-5" />
                                            </div>
                                        </div>
                                        <div className="flex items-baseline justify-between">
                                            <span className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
                                                {fmt(summary.remainingOperationalValue)} <span className="text-sm font-bold">د.ل</span>
                                            </span>
                                            <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                                                {summary.totalOperationalValue > 0 ? ((summary.remainingOperationalValue / summary.totalOperationalValue) * 100).toFixed(1) : 0}%
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </SpatialCard>
                    </div>

                    {/* 2. Consumption Records Summary (5 cols) */}
                    <div className="lg:col-span-5 flex flex-col">
                        <SpatialCard
                            headerDot={false}
                            className="p-6 sm:p-8 flex flex-col justify-between gap-4 border-2 border-slate-200/80 dark:border-slate-700/80 h-full"
                            title="ملخص السجلات"
                            icon={<ClipboardList className="w-7 h-7 text-primary" />}
                        >
                            <div className="flex flex-col gap-3.5 justify-center flex-1">
                                <div className="p-4 rounded-[20px] bg-amber-500/10 dark:bg-amber-500/15 border-2 border-amber-500/30 flex items-center justify-between shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-[14px] bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                                            <Package className="w-5 h-5" />
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-sm font-black text-amber-700 dark:text-amber-400">إجمالي الكميات المستهلكة</span>
                                            <span className="text-xs font-bold text-amber-600/80 dark:text-amber-400/80">مجموع الوحدات المسجلة</span>
                                        </div>
                                    </div>
                                    <span className="text-3xl font-black text-amber-600 dark:text-amber-400">{fmt(summary.totalConsumedQty)}</span>
                                </div>

                                <div className="p-4 rounded-[20px] bg-primary/10 dark:bg-primary/15 border-2 border-primary/30 flex items-center justify-between shadow-sm">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-[14px] bg-primary/20 text-primary flex items-center justify-center">
                                            <ClipboardList className="w-5 h-5" />
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-sm font-black text-primary">عدد سجلات الاستهلاك</span>
                                            <span className="text-xs font-bold text-primary/80">السجلات المعتمدة في الفترة</span>
                                        </div>
                                    </div>
                                    <span className="text-3xl font-black text-primary">{summary.recordsCount}</span>
                                </div>
                            </div>
                        </SpatialCard>
                    </div>
                </div>

                {/* Consumption Logs Table */}
                <SpatialCard
                    headerDot={false}
                    title={`سجل عمليات الاستهلاك (${logs.length})`}
                    icon={<ClipboardList className="w-7 h-7 text-primary" />}
                >
                    <div className="hidden lg:block overflow-x-auto">
                        <table className="w-full text-lg sm:text-xl">
                            <thead>
                                <tr className="bg-black/3 dark:bg-white/3 border-b border-black/5 dark:border-white/5">
                                    {['#', 'التاريخ', 'عدد المواد', 'القيمة المستهلكة', 'المسؤول', 'ملاحظات', 'الإجراءات'].map((h) => (
                                        <th
                                            key={h}
                                            className={`px-5 py-6 text-base sm:text-xl font-black text-slate-600 dark:text-white/60 uppercase tracking-wider whitespace-nowrap ${h === 'الإجراءات' ? 'text-center' : 'text-right'}`}
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-black/5 dark:divide-white/5">
                                {logs.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="py-16 text-center text-slate-400 font-black text-xl">
                                            لا توجد سجلات استهلاك مسجلة حتى الآن
                                        </td>
                                    </tr>
                                ) : (
                                    logs.map((log) => (
                                        <tr key={log.id} className="hover:bg-primary/5 dark:hover:bg-primary/20 transition-colors group">
                                            <td className="px-5 py-6 font-black text-slate-400 dark:text-white/40 text-xl">#{log.id}</td>
                                            <td className="px-5 py-6 text-slate-700 dark:text-white/80 whitespace-nowrap font-black text-xl">
                                                <span className="px-4 sm:px-6 py-2.5 rounded-[16px] bg-black/5 dark:bg-white/10 border-2 border-black/5 dark:border-white/10 text-xl sm:text-2xl font-black text-slate-800 dark:text-white" dir="ltr">
                                                    {new Date(log.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' }).replace(/\//g, '-')}
                                                </span>
                                            </td>
                                            <td className="px-5 py-6">
                                                <span className="px-4 py-2 rounded-full bg-primary/10 text-primary font-black text-lg">
                                                    {log.items_count} مواد
                                                </span>
                                            </td>
                                            <td className="px-5 py-6 font-black text-rose-600 dark:text-rose-400 text-2xl sm:text-3xl whitespace-nowrap">
                                                {fmt(log.total_cost)} <span className="text-sm font-bold">د.ل</span>
                                            </td>
                                            <td className="px-5 py-6 font-bold text-slate-600 dark:text-white/70 text-lg sm:text-xl">{log.user_name}</td>
                                            <td className="px-5 py-6 font-bold text-slate-500 dark:text-white/50 text-lg">{log.notes || '—'}</td>
                                            <td className="px-5 py-6 text-center">
                                                <div className="flex items-center justify-center gap-3">
                                                    <Link
                                                        href={`/consumption-logs/${log.id}`}
                                                        className="flex items-center gap-2.5 px-7 sm:px-9 h-14 sm:h-16 rounded-[20px] border-2 border-primary/30 bg-primary/10 text-primary hover:bg-primary hover:text-white transition-all font-black text-base sm:text-xl active:scale-95 shadow-md"
                                                    >
                                                        <Eye className="w-6 h-6 sm:w-7 sm:h-7" /> عرض
                                                    </Link>
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(log)}
                                                        className="flex items-center gap-2.5 px-7 sm:px-9 h-14 sm:h-16 rounded-[20px] border-2 border-red-500/30 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all font-black text-base sm:text-xl active:scale-95 shadow-md"
                                                    >
                                                        <Trash2 className="w-6 h-6 sm:w-7 sm:h-7" /> حذف
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile Cards (matching Invoices/Index.tsx) */}
                    <div className="flex flex-col gap-4 lg:hidden">
                        {logs.length === 0 ? (
                            <div className="py-12 text-center text-slate-400 font-black text-lg">
                                لا توجد سجلات استهلاك مسجلة حتى الآن
                            </div>
                        ) : (
                            logs.map((log) => (
                                <div key={log.id} className="rounded-[28px] border border-black/8 dark:border-white/12 overflow-hidden">
                                    <div className="px-6 py-5 bg-black/3 dark:bg-white/6 flex items-center justify-between">
                                        <div>
                                            <span className="font-black text-lg text-slate-800 dark:text-white">سجل استهلاك #{log.id}</span>
                                            <div className="text-xs font-bold text-slate-400 mt-1">{log.user_name}</div>
                                        </div>
                                        <span className="px-3 py-1 rounded-full bg-primary/10 text-primary font-black text-sm">
                                            {log.items_count} مواد
                                        </span>
                                    </div>
                                    <div className="flex flex-col divide-y divide-black/5 dark:divide-white/8 px-6">
                                        <div className="flex items-center justify-between py-4">
                                            <span className="text-base font-bold text-slate-400">القيمة المستهلكة</span>
                                            <span className="font-black text-xl text-rose-600 dark:text-rose-400">{fmt(log.total_cost)} <span className="text-xs font-normal">د.ل</span></span>
                                        </div>
                                        <div className="flex items-center justify-between py-4">
                                            <span className="text-base font-bold text-slate-400">التاريخ</span>
                                            <span className="font-black text-base text-slate-700 dark:text-white" dir="ltr">
                                                {new Date(log.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' }).replace(/\//g, '-')}
                                            </span>
                                        </div>
                                        <div className="flex items-center gap-3 py-4">
                                            <Link
                                                href={`/consumption-logs/${log.id}`}
                                                className="flex-1 flex items-center justify-center gap-2 h-12 rounded-[16px] border-2 border-primary/30 bg-primary/10 text-primary font-black text-base"
                                            >
                                                <Eye className="w-5 h-5" /> عرض
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => setDeleteTarget(log)}
                                                className="flex-1 flex items-center justify-center gap-2 h-12 rounded-[16px] border-2 border-red-500/30 bg-red-500/10 text-red-500 font-black text-base"
                                            >
                                                <Trash2 className="w-5 h-5" /> حذف
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </SpatialCard>
            </div>

            {deleteTarget && (
                <DeleteConsumptionLogModal log={deleteTarget} onClose={() => setDeleteTarget(null)} />
            )}
        </AppShell>
    );
}
