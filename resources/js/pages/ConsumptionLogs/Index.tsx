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
} from 'lucide-react';

interface ConsumptionLog {
    id: number;
    product_name: string;
    unit: string;
    quantity: number;
    unit_cost: number;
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

export default function ConsumptionLogsIndex({ filters, summary, logs }: Props) {
    const [filterOpen, setFilterOpen] = useState(false);
    const [searchName, setSearchName] = useState(filters.searchName ?? '');
    const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
    const [dateTo, setDateTo] = useState(filters.dateTo ?? '');

    const productOptions = Array.from(new Set(logs.map((l) => l.product_name))).map((name) => ({ label: name }));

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

                {/* KPI Cards (matching WasteLogs/Index.tsx) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <SpatialCard>
                        <div className="flex items-center gap-4 p-2">
                            <div className="w-14 h-14 rounded-[20px] bg-primary/10 border-2 border-primary/20 flex items-center justify-center shrink-0">
                                <Wallet className="w-7 h-7 text-primary" />
                            </div>
                            <div>
                                <div className="text-sm font-black text-slate-400 dark:text-white/40">القيمة الإجمالية للتشغيلي</div>
                                <div className="text-2xl sm:text-3xl font-black text-slate-800 dark:text-white mt-0.5">
                                    {fmt(summary.totalOperationalValue)} <span className="text-sm font-bold text-primary">د.ل</span>
                                </div>
                            </div>
                        </div>
                    </SpatialCard>

                    <SpatialCard>
                        <div className="flex items-center gap-4 p-2">
                            <div className="w-14 h-14 rounded-[20px] bg-rose-500/10 border-2 border-rose-500/20 flex items-center justify-center shrink-0">
                                <TrendingDown className="w-7 h-7 text-rose-500" />
                            </div>
                            <div>
                                <div className="text-sm font-black text-slate-400 dark:text-white/40">القيمة المستهلكة</div>
                                <div className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400 mt-0.5">
                                    {fmt(summary.totalConsumedValue)} <span className="text-sm font-bold">د.ل</span>
                                </div>
                            </div>
                        </div>
                    </SpatialCard>

                    <SpatialCard>
                        <div className="flex items-center gap-4 p-2">
                            <div className="w-14 h-14 rounded-[20px] bg-emerald-500/10 border-2 border-emerald-500/20 flex items-center justify-center shrink-0">
                                <Package className="w-7 h-7 text-emerald-500" />
                            </div>
                            <div>
                                <div className="text-sm font-black text-slate-400 dark:text-white/40">المتبقي</div>
                                <div className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">
                                    {fmt(summary.remainingOperationalValue)} <span className="text-sm font-bold">د.ل</span>
                                </div>
                            </div>
                        </div>
                    </SpatialCard>
                </div>

                {/* Consumption Logs Table */}
                <SpatialCard
                    headerDot={false}
                    title={`سجل عمليات الاستهلاك (${logs.length})`}
                    icon={<ClipboardList className="w-7 h-7 text-primary" />}
                >
                    <div className="overflow-x-auto">
                        <table className="w-full text-right border-collapse">
                            <thead>
                                <tr className="border-b-2 border-slate-200 dark:border-slate-700 text-xs font-black text-slate-500 dark:text-slate-400 uppercase">
                                    <th className="py-4 px-3">#</th>
                                    <th className="py-4 px-3">التاريخ</th>
                                    <th className="py-4 px-3">المادة التشغيلية</th>
                                    <th className="py-4 px-3">الكمية المستهلكة</th>
                                    <th className="py-4 px-3">متوسط التكلفة</th>
                                    <th className="py-4 px-3">القيمة المستهلكة</th>
                                    <th className="py-4 px-3">المسؤول</th>
                                    <th className="py-4 px-3">ملاحظات</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70 text-sm font-bold">
                                {logs.length === 0 ? (
                                    <tr>
                                        <td colSpan={8} className="py-12 text-center text-slate-400 font-bold">
                                            لا توجد سجلات استهلاك مسجلة حتى الآن
                                        </td>
                                    </tr>
                                ) : (
                                    logs.map((log, idx) => (
                                        <tr key={log.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="py-3.5 px-3 text-slate-400">{idx + 1}</td>
                                            <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300" dir="ltr">
                                                {new Date(log.created_at).toLocaleString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                            </td>
                                            <td className="py-3.5 px-3 font-black text-slate-900 dark:text-white">{log.product_name}</td>
                                            <td className="py-3.5 px-3">
                                                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black">
                                                    {fmt(log.quantity)} {log.unit}
                                                </span>
                                            </td>
                                            <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">{fmt(log.unit_cost)} د.ل</td>
                                            <td className="py-3.5 px-3 font-black text-rose-600 dark:text-rose-400">{fmt(log.total_cost)} د.ل</td>
                                            <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">{log.user_name}</td>
                                            <td className="py-3.5 px-3 text-slate-500 dark:text-slate-400">{log.notes || '—'}</td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </SpatialCard>
            </div>
        </AppShell>
    );
}
