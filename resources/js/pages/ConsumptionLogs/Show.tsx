import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import {
    ArrowRight,
    Package,
    Trash2,
    UserCheck,
    Clock,
    FileText,
    AlertTriangle,
    X,
} from 'lucide-react';

interface WasteItem {
    id: number;
    quantity: string;
    notes: string | null;
    product: {
        id: number;
        name: string;
        category: {
            id: number;
            name: string;
            unit: string;
        };
    };
}

interface ConsumptionLogDetail {
    id: number;
    notes: string | null;
    created_at: string;
    user: { id: number; name: string } | null;
    items: WasteItem[];
}

function fmt(v: string | number) {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return isNaN(n) ? '0' : n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function formatDate(dStr: string) {
    if (!dStr) return '—';
    try {
        const d = new Date(dStr);
        if (isNaN(d.getTime())) return dStr;
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const dd = String(d.getDate()).padStart(2, '0');
        let hours = d.getHours();
        const minutes = String(d.getMinutes()).padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12;
        return `${yyyy}-${mm}-${dd} | ${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;
    } catch {
        return dStr;
    }
}

export default function ConsumptionLogsShow({ log }: { log: ConsumptionLogDetail }) {
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    const totalQty = log.items.reduce((sum, item) => sum + (parseFloat(item.quantity) || 0), 0);

    function confirmDelete() {
        router.delete(`/consumption-logs/${log.id}`);
    }

    return (
        <AppShell pageTitle={`سجل استهلاك #${log.id}`}>
            <div className="flex flex-col gap-6 pb-32 lg:pb-0 dir-rtl">

                {/* Header Top Bar (matching Invoices/Show.tsx) */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <Link
                            href="/consumption-logs"
                            className="flex items-center justify-center p-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-white/10 dark:hover:bg-white/20 text-slate-700 dark:text-white transition-all active:scale-95 border border-slate-200 dark:border-white/10 shadow-sm shrink-0"
                            title="رجوع لسجل الاستهلاك"
                        >
                            <ArrowRight className="w-6 h-6" />
                        </Link>

                        <div className="flex items-center gap-2.5">
                            <span className="px-4 py-2 rounded-2xl bg-slate-950 text-white dark:bg-blue-600/30 dark:text-blue-200 border border-slate-700/30 dark:border-blue-500/40 font-black text-xl shadow-md">
                                #{log.id}
                            </span>
                            <span className="text-sm sm:text-base font-black px-3.5 py-1.5 rounded-xl border bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20">
                                استهلاك تشغيلي
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={() => setShowDeleteModal(true)}
                            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-3 rounded-2xl border-2 border-red-500/30 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all font-black text-sm sm:text-base shadow-sm active:scale-95"
                        >
                            <Trash2 className="w-5 h-5" /> حذف السجل
                        </button>
                    </div>
                </div>

                {/* Native Spatial Metadata Bar (matching Invoices/Show.tsx) */}
                <div className="spatial-card p-4 sm:p-6 flex flex-wrap items-center justify-between gap-5">
                    <div className="flex items-center gap-3">
                        <UserCheck className="w-6 h-6 text-primary shrink-0" />
                        <span className="text-sm sm:text-base font-bold text-slate-500 dark:text-slate-400">المسؤول:</span>
                        <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                            {log.user?.name ?? '—'}
                        </span>
                    </div>

                    <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-700/80 hidden sm:block" />

                    <div className="flex items-center gap-3">
                        <Clock className="w-6 h-6 text-slate-400 shrink-0" />
                        <span className="text-sm sm:text-base font-bold text-slate-500 dark:text-slate-400">تاريخ الإنشاء:</span>
                        <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white" dir="ltr">
                            {formatDate(log.created_at)}
                        </span>
                    </div>

                    <div className="h-6 w-[1px] bg-slate-200 dark:bg-slate-700/80 hidden sm:block" />

                    <div className="flex items-center gap-3">
                        <FileText className="w-6 h-6 text-slate-400 shrink-0" />
                        <span className="text-sm sm:text-base font-bold text-slate-500 dark:text-slate-400">ملاحظات:</span>
                        <span className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
                            {log.notes || '—'}
                        </span>
                    </div>
                </div>

                {/* Native Spatial Totals Summary Strip (matching Invoices/Show.tsx) */}
                <div className="spatial-card p-4 sm:p-5 grid grid-cols-2 gap-4 text-right">
                    <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-bold text-slate-500 dark:text-white/60">عدد المواد التشغيلية</span>
                        <span className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                            {log.items.length} <span className="text-xs font-bold text-slate-400">مواد</span>
                        </span>
                    </div>

                    <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-bold text-slate-500 dark:text-white/60">إجمالي الكميات المستهلكة</span>
                        <span className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400">
                            {fmt(totalQty)} <span className="text-xs font-bold text-slate-400">وحدة</span>
                        </span>
                    </div>
                </div>

                {/* Items Table (matching Invoices/Index.tsx & Show.tsx) */}
                <SpatialCard
                    headerDot={false}
                    title={`الأصناف المستهلكة (${log.items.length})`}
                    icon={<Package className="w-6 h-6 text-primary" />}
                >
                    <div className="overflow-x-auto">
                        <table className="w-full text-lg sm:text-xl">
                            <thead>
                                <tr className="bg-black/3 dark:bg-white/3 border-b border-black/5 dark:border-white/5">
                                    {['#', 'المادة التشغيلية', 'التصنيف', 'الكمية المستهلكة', 'ملاحظات الصنف'].map((h) => (
                                        <th
                                            key={h}
                                            className="px-5 py-6 text-base sm:text-xl font-black text-slate-600 dark:text-white/60 uppercase tracking-wider whitespace-nowrap text-right"
                                        >
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-black/5 dark:divide-white/5">
                                {log.items.map((item, idx) => (
                                    <tr key={item.id} className="hover:bg-primary/5 dark:hover:bg-primary/20 transition-colors">
                                        <td className="px-5 py-6 font-black text-slate-400 dark:text-white/40 text-xl">{idx + 1}</td>
                                        <td className="px-5 py-6 font-black text-slate-800 dark:text-white text-xl sm:text-2xl">{item.product.name}</td>
                                        <td className="px-5 py-6 font-bold text-slate-600 dark:text-white/70 text-lg sm:text-xl">{item.product.category.name}</td>
                                        <td className="px-5 py-6 whitespace-nowrap">
                                            <span className="px-4 py-2 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 font-black text-lg sm:text-xl">
                                                {fmt(item.quantity)} {item.product.category.unit}
                                            </span>
                                        </td>
                                        <td className="px-5 py-6 font-bold text-slate-500 dark:text-white/50 text-lg">{item.notes || '—'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </SpatialCard>
            </div>

            {showDeleteModal && createPortal(
                <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 dir-rtl">
                    <div className="absolute inset-0 bg-black/60 backdrop-blur-md" onClick={() => setShowDeleteModal(false)} />
                    <div className="relative w-full sm:max-w-md rounded-[28px] p-8 flex flex-col gap-6 animate-in fade-in zoom-in-95 duration-200 border-2 border-red-500/30 bg-white dark:bg-slate-900 shadow-2xl shadow-black/40">
                        <div className="flex items-center justify-between">
                            <div className="w-12 h-12 rounded-[16px] bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-500">
                                <AlertTriangle className="w-6 h-6" />
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowDeleteModal(false)}
                                className="w-10 h-10 rounded-full bg-black/5 dark:bg-white/10 hover:bg-black/10 text-slate-400 dark:text-white/40 flex items-center justify-center transition-all"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="flex flex-col gap-2">
                            <h3 className="text-2xl font-black text-slate-800 dark:text-white">حذف سجل الاستهلاك #{log.id}</h3>
                            <p className="text-base font-bold text-slate-500 dark:text-white/60 leading-relaxed">
                                سيتم حذف السجل واستعادة المخزون لجميع المواد المسجلة ({log.items.length} مواد).
                            </p>
                        </div>

                        <div className="flex items-center gap-3 pt-2">
                            <button
                                type="button"
                                onClick={() => setShowDeleteModal(false)}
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
            )}
        </AppShell>
    );
}
