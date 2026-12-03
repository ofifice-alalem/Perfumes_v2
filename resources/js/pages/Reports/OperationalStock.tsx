import { router } from '@inertiajs/react';
import { useState, useMemo } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import {
    Package,
    Search,
    CheckCircle2,
    AlertTriangle,
    RotateCcw,
    Wallet,
    Save,
} from 'lucide-react';

interface OperationalProduct {
    id: number;
    name: string;
    category: string;
    unit: string;
    stock: number;
    avg_purchase_cost: number | null;
    last_purchase_cost: number | null;
    total_purchased: number | null;
    total_wasted: number | null;
}

interface Props {
    filters: { searchName?: string };
    data: OperationalProduct[];
    categoryFound: boolean;
}

function fmt(n: number | null | undefined): string {
    if (n === null || n === undefined) return '—';
    const isWhole = n % 1 === 0;
    return isWhole
        ? n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
        : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function OperationalStock({ filters, data, categoryFound }: Props) {
    const [searchName, setSearchName] = useState(filters.searchName ?? '');
    const [actualStocks, setActualStocks] = useState<Record<number, string>>({});
    const [notes, setNotes] = useState('');
    const [submitting, setSubmitting] = useState(false);

    function handleSearch(e?: React.FormEvent) {
        e?.preventDefault();
        router.get('/reports/operational-stock', {
            search_name: searchName || undefined,
        }, { preserveScroll: true });
    }

    function handleReset() {
        setSearchName('');
        setActualStocks({});
        router.get('/reports/operational-stock', {}, { preserveScroll: true });
    }

    const summary = useMemo(() => {
        let totalCurrentValue = 0;
        let totalConsumedQty = 0;
        let totalConsumedCost = 0;
        let changedCount = 0;

        data.forEach((p) => {
            const systemQty = Math.max(0, Number(p.stock) || 0);
            const cost = Number(p.avg_purchase_cost ?? p.last_purchase_cost ?? 0);
            totalCurrentValue += systemQty * cost;

            const rawActual = actualStocks[p.id];
            if (rawActual !== undefined && rawActual !== '') {
                const actualQty = Math.max(0, Number(rawActual) || 0);
                if (actualQty < systemQty) {
                    const diff = systemQty - actualQty;
                    totalConsumedQty += diff;
                    totalConsumedCost += diff * cost;
                    changedCount++;
                }
            }
        });

        return { totalCurrentValue, totalConsumedQty, totalConsumedCost, changedCount };
    }, [data, actualStocks]);

    function handleSubmit() {
        const items = data
            .filter((p) => actualStocks[p.id] !== undefined && actualStocks[p.id] !== '')
            .map((p) => ({
                product_id: p.id,
                system_stock: Math.max(0, Number(p.stock) || 0),
                actual_stock: Math.max(0, Number(actualStocks[p.id]) || 0),
            }));

        if (items.length === 0) return;

        setSubmitting(true);
        router.post('/reports/operational-stock/apply', {
            items,
            notes: notes || undefined,
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setActualStocks({});
                setNotes('');
            },
            onFinish: () => setSubmitting(false),
        });
    }

    return (
        <AppShell pageTitle="جرد واستهلاك المواد التشغيلية">
            <div className="flex flex-col gap-8 pb-32 lg:pb-8 dir-rtl">

                {/* Top Header Banner */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 bg-slate-100/80 dark:bg-slate-800/40 p-6 sm:p-8 rounded-[30px] border-2 border-slate-200/80 dark:border-slate-700/60 shadow-lg">
                    <div className="flex items-center gap-5">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-[26px] bg-amber-500/15 text-amber-600 dark:text-amber-400 border-2 border-amber-500/30 flex items-center justify-center font-black shrink-0 shadow-md">
                            <Package className="w-8 h-8 sm:w-10 sm:h-10" />
                        </div>
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                                جرد واستهلاك المواد التشغيلية
                            </h1>
                            <p className="text-sm sm:text-base font-bold text-slate-500 dark:text-slate-400 mt-1">
                                تسجيل الرصيد الفعلي المتبقي للمواد التشغيلية واحتساب الكميات المستهلكة تلقائياً
                            </p>
                        </div>
                    </div>

                    <form onSubmit={handleSearch} className="flex items-center gap-3 w-full sm:w-auto">
                        <div className="relative flex-1 sm:w-64">
                            <Search className="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchName}
                                onChange={(e) => setSearchName(e.target.value)}
                                placeholder="بحث باسم المادة..."
                                className="w-full h-12 pr-11 pl-4 rounded-[16px] bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:border-primary focus:outline-none"
                            />
                        </div>
                        <button
                            type="submit"
                            className="h-12 px-5 rounded-[16px] bg-primary text-white font-black text-sm hover:opacity-90 transition-all active:scale-95 shrink-0"
                        >
                            بحث
                        </button>
                        {searchName && (
                            <button
                                type="button"
                                onClick={handleReset}
                                className="h-12 w-12 rounded-[16px] bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:opacity-90 transition-all shrink-0"
                                title="إعادة تعيين"
                            >
                                <RotateCcw className="w-5 h-5" />
                            </button>
                        )}
                    </form>
                </div>

                {!categoryFound ? (
                    <SpatialCard headerDot={false} className="p-8 border-2 border-amber-500/30 bg-amber-500/5">
                        <div className="flex items-center gap-4 text-amber-700 dark:text-amber-300">
                            <AlertTriangle className="w-8 h-8 shrink-0" />
                            <div>
                                <h3 className="text-lg font-black">لا توجد تصنيفات تشغيلية مفعلة</h3>
                                <p className="text-sm font-bold opacity-80 mt-1">
                                    يرجى تفعيل خيار "تصنيف تشغيلي" على التصنيفات المطلوبة في قسم التصنيفات لعرض المواد التشغيلية هنا.
                                </p>
                            </div>
                        </div>
                    </SpatialCard>
                ) : (
                    <>
                        {/* Summary KPI Cards */}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            {/* 1. Unified Financial Overview Card (7 cols) */}
                            <div className="lg:col-span-7 flex flex-col">
                                <SpatialCard
                                    headerDot={false}
                                    className="p-6 sm:p-8 flex flex-col justify-between gap-6 border-2 border-slate-200/80 dark:border-slate-700/80 h-full"
                                    title="الملخص المالي للمواد التشغيلية"
                                    icon={<Wallet className="w-7 h-7 text-primary" />}
                                >
                                    <div className="flex flex-col gap-6">
                                        {/* Hero Section */}
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-6 rounded-[24px] bg-primary/10 dark:bg-primary/15 border-2 border-primary/25 shadow-sm">
                                            <div className="flex flex-col gap-1">
                                                <span className="text-sm sm:text-base font-black text-primary uppercase tracking-wider">
                                                    قيمة المخزون التشغيلي الحالي
                                                </span>
                                                <div className="flex items-baseline gap-2">
                                                    <span className="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight">
                                                        {fmt(summary.totalCurrentValue)}
                                                    </span>
                                                    <span className="text-xl font-black text-primary">د.ل</span>
                                                </div>
                                            </div>
                                            <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 border-t sm:border-t-0 sm:border-r-2 border-primary/20 pt-3 sm:pt-0 sm:pr-6">
                                                <span className="text-xs font-bold text-slate-500 dark:text-slate-400">إجمالي الأصناف</span>
                                                <span className="text-2xl font-black text-slate-900 dark:text-white">{data.length} صنف</span>
                                            </div>
                                        </div>

                                        {/* Consumed Cost vs Remaining Value */}
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="p-5 rounded-[22px] bg-rose-500/10 dark:bg-rose-500/15 border-2 border-rose-500/30 flex flex-col justify-between gap-3 shadow-sm">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-sm font-black text-rose-700 dark:text-rose-400">تكلفة الاستهلاك المقدر</span>
                                                    <div className="w-9 h-9 rounded-[14px] bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center font-bold">
                                                        <CheckCircle2 className="w-5 h-5" />
                                                    </div>
                                                </div>
                                                <div className="flex items-baseline justify-between">
                                                    <span className="text-2xl sm:text-3xl font-black text-rose-600 dark:text-rose-400">
                                                        {fmt(summary.totalConsumedCost)} <span className="text-sm font-bold">د.ل</span>
                                                    </span>
                                                    <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-black">
                                                        {summary.totalCurrentValue > 0 ? ((summary.totalConsumedCost / summary.totalCurrentValue) * 100).toFixed(1) : 0}%
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="p-5 rounded-[22px] bg-emerald-500/10 dark:bg-emerald-500/15 border-2 border-emerald-500/30 flex flex-col justify-between gap-3 shadow-sm">
                                                <div className="flex items-center justify-between">
                                                    <span className="text-sm font-black text-emerald-700 dark:text-emerald-400">المتبقي بعد الاستهلاك</span>
                                                    <div className="w-9 h-9 rounded-[14px] bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold">
                                                        <Wallet className="w-5 h-5" />
                                                    </div>
                                                </div>
                                                <div className="flex items-baseline justify-between">
                                                    <span className="text-2xl sm:text-3xl font-black text-emerald-600 dark:text-emerald-400">
                                                        {fmt(Math.max(0, summary.totalCurrentValue - summary.totalConsumedCost))} <span className="text-sm font-bold">د.ل</span>
                                                    </span>
                                                    <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-black">
                                                        {summary.totalCurrentValue > 0 ? (((Math.max(0, summary.totalCurrentValue - summary.totalConsumedCost)) / summary.totalCurrentValue) * 100).toFixed(1) : 100}%
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </SpatialCard>
                            </div>

                            {/* 2. Operational Count Status Card (5 cols) */}
                            <div className="lg:col-span-5 flex flex-col">
                                <SpatialCard
                                    headerDot={false}
                                    className="p-6 sm:p-8 flex flex-col justify-between gap-4 border-2 border-slate-200/80 dark:border-slate-700/80 h-full"
                                    title="ملخص الجرد والاستهلاك"
                                    icon={<Package className="w-7 h-7 text-primary" />}
                                >
                                    <div className="flex flex-col gap-3.5 justify-center flex-1">
                                        <div className="p-4 rounded-[20px] bg-amber-500/10 dark:bg-amber-500/15 border-2 border-amber-500/30 flex items-center justify-between shadow-sm">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-[14px] bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                                                    <Package className="w-5 h-5" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-black text-amber-700 dark:text-amber-400">الكمية المستهلكة (قيد الاعتماد)</span>
                                                    <span className="text-xs font-bold text-amber-600/80 dark:text-amber-400/80">مجموع الوحدات المستهلكة</span>
                                                </div>
                                            </div>
                                            <span className="text-3xl font-black text-amber-600 dark:text-amber-400">{fmt(summary.totalConsumedQty)}</span>
                                        </div>

                                        <div className="p-4 rounded-[20px] bg-primary/10 dark:bg-primary/15 border-2 border-primary/30 flex items-center justify-between shadow-sm">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-[14px] bg-primary/20 text-primary flex items-center justify-center">
                                                    <CheckCircle2 className="w-5 h-5" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="text-sm font-black text-primary">أصناف معدلة</span>
                                                    <span className="text-xs font-bold text-primary/80">
                                                        {data.length > 0 ? ((summary.changedCount / data.length) * 100).toFixed(1) : 0}% من الأصناف
                                                    </span>
                                                </div>
                                            </div>
                                            <span className="text-3xl font-black text-primary">{summary.changedCount}</span>
                                        </div>
                                    </div>
                                </SpatialCard>
                            </div>
                        </div>

                        {/* Operational Stock Table */}
                        <SpatialCard
                            headerDot={false}
                            title={`قائمة المواد التشغيلية (${data.length} صنف)`}
                            icon={<Package className="w-7 h-7 text-primary" />}
                            action={
                                <div className="flex items-center gap-3">
                                    <input
                                        type="text"
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        placeholder="ملاحظات الجرد (اختياري)..."
                                        className="hidden sm:block h-11 px-4 rounded-[14px] bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:border-primary"
                                    />
                                    <button
                                        type="button"
                                        disabled={summary.changedCount === 0 || submitting}
                                        onClick={handleSubmit}
                                        className="h-11 px-5 rounded-[14px] bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-black text-sm flex items-center gap-2 transition-all active:scale-95 shadow-sm"
                                    >
                                        <Save className="w-4 h-4" />
                                        <span>{submitting ? 'جاري الحفظ...' : `اعتماد الاستهلاك (${summary.changedCount})`}</span>
                                    </button>
                                </div>
                            }
                        >
                            <div className="overflow-x-auto">
                                <table className="w-full text-right border-collapse">
                                    <thead>
                                        <tr className="border-b-2 border-slate-200 dark:border-slate-700 text-xs font-black text-slate-500 dark:text-slate-400 uppercase">
                                            <th className="py-4 px-3">#</th>
                                            <th className="py-4 px-3">المادة التشغيلية</th>
                                            <th className="py-4 px-3">إجمالي المشتريات</th>
                                            <th className="py-4 px-3">الرصيد الدفتري الحالي</th>
                                            <th className="py-4 px-3">متوسط التكلفة</th>
                                            <th className="py-4 px-3 w-44">الرصيد الفعلي المتبقي</th>
                                            <th className="py-4 px-3">المستهلك المحسوب</th>
                                            <th className="py-4 px-3">تكلفة الاستهلاك</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200/70 dark:divide-slate-700/70 text-sm font-bold">
                                        {data.length === 0 ? (
                                            <tr>
                                                <td colSpan={8} className="py-12 text-center text-slate-400 font-bold">
                                                    لا توجد مواد تشغيلية مطابقة للبحث
                                                </td>
                                            </tr>
                                        ) : (
                                            data.map((p, idx) => {
                                                const systemQty = Math.max(0, Number(p.stock) || 0);
                                                const cost = Number(p.avg_purchase_cost ?? p.last_purchase_cost ?? 0);
                                                const rawActual = actualStocks[p.id];
                                                const hasInput = rawActual !== undefined && rawActual !== '';
                                                const actualQty = hasInput ? Math.max(0, Number(rawActual) || 0) : null;
                                                const consumedQty = actualQty !== null && actualQty < systemQty ? systemQty - actualQty : 0;
                                                const consumedCost = consumedQty * cost;

                                                return (
                                                    <tr key={p.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                                                        <td className="py-3.5 px-3 text-slate-400">{idx + 1}</td>
                                                        <td className="py-3.5 px-3 font-black text-slate-900 dark:text-white">{p.name}</td>
                                                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">
                                                            {fmt(p.total_purchased)} {p.unit}
                                                        </td>
                                                        <td className="py-3.5 px-3 font-black text-primary">
                                                            {fmt(systemQty)} {p.unit}
                                                        </td>
                                                        <td className="py-3.5 px-3 text-slate-600 dark:text-slate-300">
                                                            {fmt(cost)} د.ل
                                                        </td>
                                                        <td className="py-3.5 px-3">
                                                            <div className="flex items-center gap-2">
                                                                <input
                                                                    type="number"
                                                                    step="0.01"
                                                                    min="0"
                                                                    max={systemQty}
                                                                    value={actualStocks[p.id] ?? ''}
                                                                    onChange={(e) => setActualStocks((prev) => ({ ...prev, [p.id]: e.target.value }))}
                                                                    placeholder={String(systemQty)}
                                                                    className="w-28 h-10 px-3 rounded-[12px] bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-700 text-sm font-black text-slate-900 dark:text-white focus:border-primary focus:outline-none"
                                                                />
                                                                <span className="text-xs text-slate-400">{p.unit}</span>
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 px-3">
                                                            {consumedQty > 0 ? (
                                                                <span className="px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black">
                                                                    {fmt(consumedQty)} {p.unit}
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400">—</span>
                                                            )}
                                                        </td>
                                                        <td className="py-3.5 px-3">
                                                            {consumedCost > 0 ? (
                                                                <span className="font-black text-rose-600 dark:text-rose-400">
                                                                    {fmt(consumedCost)} د.ل
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-400">—</span>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </SpatialCard>
                    </>
                )}
            </div>
        </AppShell>
    );
}
