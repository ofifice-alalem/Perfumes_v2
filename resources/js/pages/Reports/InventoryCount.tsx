import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { ExportButton } from '@/components/ui/ExportButton';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    InventoryCountFilterDrawer,
    InventoryCategoryOption,
    InventoryPriceTierOption,
} from './components/InventoryCountFilterDrawer';
import {
    ArrowRight,
    ClipboardCheck,
    SlidersHorizontal,
    Search,
    FileText,
    PackageOpen,
    CheckCircle2,
    AlertTriangle,
    Check,
    Calculator,
    TrendingUp,
    TrendingDown,
    Boxes,
    X,
} from 'lucide-react';

interface ProductStock {
    id: number;
    name: string;
    category: string;
    unit: string;
    stock: number;
}

interface Props {
    categories: InventoryCategoryOption[];
    priceTiers?: InventoryPriceTierOption[];
    filters: {
        categoryId: number | null;
        sellingType: string | null;
        priceTierId?: number | null;
        lowStockOnly: boolean;
    };
    data: ProductStock[];
}

const reasonOptions = [
    { label: 'كسر', value: 'broken' },
    { label: 'انسكاب', value: 'spilled' },
    { label: 'منتهي الصلاحية', value: 'expired' },
    { label: 'مفقود', value: 'lost' },
    { label: 'أخرى', value: 'other' },
];

export default function InventoryCount({
    categories,
    priceTiers = [],
    filters,
    data,
}: Props) {
    const [isFilterOpen, setIsFilterOpen] = useState(false);

    const [categoryId, setCategoryId] = useState(
        filters.categoryId ? String(filters.categoryId) : ''
    );
    const [priceTierId, setPriceTierId] = useState(
        filters.priceTierId ? String(filters.priceTierId) : ''
    );
    const [lowStockOnly, setLowStockOnly] = useState(Boolean(filters.lowStockOnly));

    const [activeTab, setActiveTab] = useState<'paper' | 'app'>('paper');
    const [quickSearch, setQuickSearch] = useState('');
    const [items, setItems] = useState<
        Record<number, { actual_stock: string; reason: string }>
    >({});
    const [processing, setProcessing] = useState(false);
    const [formError, setFormError] = useState<string | null>(null);

    const [showPad, setShowPad] = useState(false);
    const [padProductId, setPadProductId] = useState<number | null>(null);

    const [showConfirm, setShowConfirm] = useState(false);
    const [purchasedItems, setPurchasedItems] = useState<ProductStock[]>([]);

    useEffect(() => {
        setCategoryId(filters.categoryId ? String(filters.categoryId) : '');
        setPriceTierId(filters.priceTierId ? String(filters.priceTierId) : '');
        setLowStockOnly(Boolean(filters.lowStockOnly));
    }, [filters.categoryId, filters.priceTierId, filters.lowStockOnly]);

    useEffect(() => {
        const initial: Record<number, { actual_stock: string; reason: string }> = {};
        data.forEach((p) => {
            initial[p.id] = { actual_stock: String(p.stock), reason: 'other' };
        });
        setItems(initial);
        setFormError(null);
    }, [data]);

    useEffect(() => {
        if (!showConfirm) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !processing) setShowConfirm(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [showConfirm]);

    const activeFilterCount = [categoryId, priceTierId, lowStockOnly].filter(Boolean).length;

    const applyFilter = () => {
        const query: Record<string, string | number> = {};
        if (categoryId) query.category_id = categoryId;
        if (priceTierId) query.price_tier_id = priceTierId;
        if (lowStockOnly) query.low_stock_only = 1;

        router.get('/reports/inventory-count', query, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const resetFilter = () => {
        setCategoryId('');
        setPriceTierId('');
        setLowStockOnly(false);
        router.get('/reports/inventory-count', {}, { preserveState: true, preserveScroll: true });
    };

    const buildExportUrl = (format: 'excel' | 'pdf') => {
        const params = new URLSearchParams();
        if (categoryId) params.set('category_id', categoryId);
        if (priceTierId) params.set('price_tier_id', priceTierId);
        if (lowStockOnly) params.set('low_stock_only', '1');
        const qs = params.toString();
        return `/reports/inventory-count/${format}${qs ? `?${qs}` : ''}`;
    };

    const parseActualStock = (raw: string | undefined): number | null => {
        if (raw === undefined) return null;
        const trimmed = raw.trim();
        if (trimmed === '') return null;
        const parsed = Number(trimmed);
        if (!Number.isFinite(parsed) || parsed < 0) return null;
        return parsed;
    };

    const handleActualStockChange = (id: number, val: string) => {
        setFormError(null);
        setItems((prev) => ({
            ...prev,
            [id]: { actual_stock: val, reason: prev[id]?.reason ?? 'other' },
        }));
    };

    const handleReasonChange = (id: number, val: string) => {
        setItems((prev) => ({
            ...prev,
            [id]: { actual_stock: prev[id]?.actual_stock ?? '', reason: val },
        }));
    };

    const filteredData = useMemo(() => {
        const q = quickSearch.trim().toLowerCase();
        if (!q) return data;
        return data.filter(
            (p) =>
                p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
        );
    }, [data, quickSearch]);

    const stats = useMemo(() => {
        let matched = 0;
        let shortage = 0;
        let surplus = 0;
        let invalidCount = 0;

        data.forEach((p) => {
            const actual = parseActualStock(items[p.id]?.actual_stock);
            if (actual === null) {
                invalidCount++;
                return;
            }
            const diff = Math.round((actual - p.stock) * 10000) / 10000;
            if (Math.abs(diff) <= 0.0001) matched++;
            else if (diff < 0) shortage++;
            else surplus++;
        });

        const total = data.length;
        const discrepancy = surplus + shortage;

        return {
            total,
            matched,
            shortage,
            surplus,
            discrepancy,
            invalidCount,
            matchPct: total > 0 ? (matched / total) * 100 : 0,
            discrepancyPct: total > 0 ? (discrepancy / total) * 100 : 0,
        };
    }, [data, items]);

    const innerCardCls =
        'rounded-control p-3.5 shadow-sm border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle';

    const handleSubmit = () => {
        if (data.length === 0) {
            setFormError('لا توجد أصناف لإتمام عملية الجرد.');
            return;
        }
        if (stats.invalidCount > 0) {
            setFormError(
                `يوجد ${formatQuantity(stats.invalidCount)} صنف بقيمة فعلية فارغة أو غير صالحة. يرجى التأكد من إدخال قيم صحيحة (صفر فأكثر).`
            );
            return;
        }

        const extraItems = data.filter((p) => {
            const actual = parseActualStock(items[p.id]?.actual_stock);
            return actual !== null && actual - p.stock > 0.0001;
        });

        if (extraItems.length > 0) {
            setPurchasedItems(extraItems);
            setShowConfirm(true);
        } else {
            submitData();
        }
    };

    const submitData = () => {
        setShowConfirm(false);
        setProcessing(true);
        setFormError(null);

        const payload = data.map((p) => {
            const actual = parseActualStock(items[p.id]?.actual_stock) ?? p.stock;
            return {
                product_id: p.id,
                system_stock: p.stock,
                actual_stock: actual,
                reason: items[p.id]?.reason || 'other',
            };
        });

        router.post(
            '/reports/inventory-count/apply',
            { items: payload },
            {
                onFinish: () => setProcessing(false),
            }
        );
    };

    return (
        <AppShell pageTitle="الجرد">
            <Head title="إقفال والجرد - التقارير" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6" dir="rtl">
                {/* Top Action Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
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
                                <ClipboardCheck className="w-6 h-6 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight truncate">
                                        إقفال والجرد
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(stats.total)} صنف
                                    </span>
                                </div>
                                <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    مطابقة المخزون الفعلي بالمخزون النظامي، طباعة كشوف الجرد، وتسوية الفروقات
                                </p>
                            </div>
                        </div>

                        {activeFilterCount > 0 && (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-control bg-primary/10 border border-primary/20 text-primary text-xs font-black shrink-0 self-start sm:self-center font-number">
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>{formatQuantity(activeFilterCount)} فلتر نشط</span>
                            </span>
                        )}
                    </div>
                </SpatialCard>

                {/* Executive KPI Bento Grid (7 Right KPI Summary + 5 Left Stacked Controls) */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Right Side (7 cols): Unified Executive KPI Card */}
                    <div className="lg:col-span-7 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col justify-between">
                            <div className="flex flex-col gap-5 h-full justify-between">
                                <div className="flex items-start justify-between gap-4 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                                    <div>
                                        <div className="flex items-center gap-2 text-muted-foreground text-xs font-bold mb-1.5">
                                            <Boxes className="w-4 h-4 text-primary" />
                                            <span>إجمالي الأصناف المشمولة بالجرد</span>
                                        </div>
                                        <div className="flex items-baseline gap-2">
                                            <span className="text-3xl sm:text-4xl font-black text-foreground tracking-tight font-number">
                                                {formatQuantity(stats.total)}
                                            </span>
                                            <span className="text-sm font-extrabold text-muted-foreground">
                                                صنف مسجل
                                            </span>
                                        </div>
                                    </div>

                                    <div className="px-3 py-1.5 rounded-control bg-primary/10 border border-primary/20 text-primary text-xs font-black shrink-0 font-number">
                                        {stats.discrepancy === 0
                                            ? 'كشف مطابق بالكامل'
                                            : `${formatQuantity(stats.discrepancy)} فروقات قيد التسوية`}
                                    </div>
                                </div>

                                {/* Matched vs Discrepancies Highlight Cards */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                    <div className="rounded-control p-4 bg-success/[0.04] dark:bg-success/[0.06] border-2 border-success/60 dark:border-success/70 shadow-sm flex flex-col justify-between gap-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 text-sm font-black text-success">
                                                <CheckCircle2 className="w-4 h-4 shrink-0" />
                                                <span>أصناف مطابقة</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-success text-success-foreground font-number">
                                                {stats.matchPct.toFixed(1)}%
                                            </span>
                                        </div>

                                        <div>
                                            <div className="flex items-baseline gap-1.5">
                                                <span className="text-2xl font-black text-foreground font-number">
                                                    {formatQuantity(stats.matched)}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    صنف
                                                </span>
                                            </div>
                                            <p className="text-xs font-bold text-muted-foreground mt-1">
                                                الرصيد الفعلي يطابق النظامي
                                            </p>
                                        </div>
                                    </div>

                                    <div className="rounded-control p-4 bg-warning/[0.04] dark:bg-warning/[0.06] border-2 border-warning/60 dark:border-warning/70 shadow-sm flex flex-col justify-between gap-3">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="flex items-center gap-1.5 text-sm font-black text-warning">
                                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                                <span>فروقات الجرد</span>
                                            </span>
                                            <span className="px-2 py-0.5 rounded-badge text-[11px] font-black bg-warning text-warning-foreground font-number">
                                                {stats.discrepancyPct.toFixed(1)}%
                                            </span>
                                        </div>

                                        <div>
                                            <div className="flex items-baseline gap-1.5">
                                                <span className="text-2xl font-black text-foreground font-number">
                                                    {formatQuantity(stats.discrepancy)}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    صنف
                                                </span>
                                            </div>
                                            <p className="text-xs font-bold text-muted-foreground mt-1">
                                                أصناف بها زيادة أو نقص فعلي
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Bottom 2 Compact Metric Boxes */}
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

                    {/* Left Side (5 cols): Filter + Stacked Excel + PDF Export Buttons */}
                    <div className="lg:col-span-5 flex flex-col">
                        <SpatialCard hideHeader className="h-full flex flex-col">
                            <div className="flex flex-col gap-4 h-full">
                                <div className="flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3.5">
                                    <span className="w-8 h-8 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                                        <SlidersHorizontal className="w-4 h-4" />
                                    </span>
                                    <div>
                                        <h2 className="text-base font-black text-foreground">
                                            أدوات التصفية والتصدير
                                        </h2>
                                        <p className="text-xs font-semibold text-muted-foreground">
                                            تخصيص أصناف الجرد وتصدير النماذج الورقية
                                        </p>
                                    </div>
                                </div>

                                <div className="flex-1 flex flex-col justify-center gap-3.5">
                                    <button
                                        type="button"
                                        onClick={() => setIsFilterOpen(true)}
                                        className={cn(
                                            buttonVariants({
                                                variant:
                                                    activeFilterCount > 0
                                                        ? 'dashboard-soft'
                                                        : 'dashboard-primary',
                                                size: 'dashboard',
                                            }),
                                            'w-full h-12 modern:h-11 px-5 text-base modern:text-[15px] justify-center cursor-pointer whitespace-nowrap gap-2.5'
                                        )}
                                    >
                                        <SlidersHorizontal className="w-5 h-5 shrink-0" />
                                        <span>تصفية وفلترة</span>
                                        {activeFilterCount > 0 && (
                                            <span className="px-2.5 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-xs font-black">
                                                {activeFilterCount}
                                            </span>
                                        )}
                                    </button>

                                    <ExportButton
                                        format="excel"
                                        href={buildExportUrl('excel')}
                                        hideLabelOnMobile={false}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-success',
                                                size: 'dashboard',
                                            }),
                                            'w-full h-12 modern:h-11 px-5 text-base modern:text-[15px] justify-center cursor-pointer whitespace-nowrap gap-2.5'
                                        )}
                                    />

                                    <ExportButton
                                        format="pdf"
                                        href={buildExportUrl('pdf')}
                                        hideLabelOnMobile={false}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-destructive',
                                                size: 'dashboard',
                                            }),
                                            'w-full h-12 modern:h-11 px-5 text-base modern:text-[15px] justify-center cursor-pointer whitespace-nowrap gap-2.5'
                                        )}
                                    />
                                </div>
                            </div>
                        </SpatialCard>
                    </div>
                </div>

                {/* Main Content Card with Tabs & Quick Search */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-5">
                        {/* Controls Bar */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                            <div className="inline-flex p-1 rounded-control bg-black/[0.05] dark:bg-white/[0.06] modern:bg-surface-subtle border border-borderSubtle self-start">
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('paper')}
                                    className={cn(
                                        'px-4 sm:px-5 h-10 rounded-control font-black text-sm transition-all cursor-pointer flex items-center gap-2',
                                        activeTab === 'paper'
                                            ? 'bg-card text-primary shadow-sm border border-borderSubtle'
                                            : 'text-muted-foreground hover:text-foreground'
                                    )}
                                >
                                    <FileText className="w-4 h-4 shrink-0" />
                                    <span>النموذج الورقي</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setActiveTab('app')}
                                    className={cn(
                                        'px-4 sm:px-5 h-10 rounded-control font-black text-sm transition-all cursor-pointer flex items-center gap-2',
                                        activeTab === 'app'
                                            ? 'bg-card text-primary shadow-sm border border-borderSubtle'
                                            : 'text-muted-foreground hover:text-foreground'
                                    )}
                                >
                                    <PackageOpen className="w-4 h-4 shrink-0" />
                                    <span>إدخال الجرد الفعلي</span>
                                </button>
                            </div>

                            <div className="relative w-full md:w-72">
                                <Search className="w-4 h-4 text-muted-foreground absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={quickSearch}
                                    onChange={(e) => setQuickSearch(e.target.value)}
                                    placeholder="بحث سريع باسم الصنف أو التصنيف..."
                                    className="w-full h-11 ps-10 pe-3.5 rounded-control spatial-input text-sm font-bold"
                                />
                            </div>
                        </div>

                        {formError && (
                            <div className="p-3.5 rounded-card bg-destructive/10 border border-destructive/30 text-destructive text-sm font-black flex items-center gap-2.5">
                                <AlertTriangle className="w-5 h-5 shrink-0" />
                                <span>{formError}</span>
                            </div>
                        )}

                        {activeTab === 'paper' ? (
                            <DashboardDataTable
                                minWidthClass="min-w-[680px]"
                                isEmpty={filteredData.length === 0}
                                emptyState={
                                    <div className="py-12 text-center flex flex-col items-center gap-2">
                                        <ClipboardCheck className="w-10 h-10 text-muted-foreground/50" />
                                        <p className="text-base font-black text-foreground">
                                            لا توجد منتجات مطابقة
                                        </p>
                                    </div>
                                }
                                headerRow={
                                    <>
                                        <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                            الصنف والتصنيف
                                        </th>
                                        <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                            المخزون النظامي
                                        </th>
                                        <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                            المخزون الفعلي
                                        </th>
                                        <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                            ملاحظات
                                        </th>
                                    </>
                                }
                            >
                                {filteredData.map((p) => (
                                    <tr
                                        key={p.id}
                                        className="border-t border-borderSubtle hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors"
                                    >
                                        <td className="py-3.5 px-4 align-middle">
                                            <div className="flex flex-col gap-0.5">
                                                <span className="text-[15px] font-black text-foreground">
                                                    {p.name}
                                                </span>
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {p.category}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                            <span className="text-base font-black text-foreground font-number">
                                                {formatQuantity(p.stock)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {formatQuantityUnitLabel(p.stock, p.unit) ||
                                                        'قطعة'}
                                                </span>
                                            </span>
                                        </td>
                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle">
                                            <div className="h-7 w-28 border-b-2 border-dashed border-borderSubtle" />
                                        </td>
                                        <td className="py-3.5 px-4 align-middle border-s border-borderSubtle">
                                            <div className="h-7 w-full min-w-[140px] border-b-2 border-dashed border-borderSubtle" />
                                        </td>
                                    </tr>
                                ))}
                            </DashboardDataTable>
                        ) : (
                            <>
                                <DashboardDataTable
                                    minWidthClass="min-w-[820px]"
                                    isEmpty={filteredData.length === 0}
                                    emptyState={
                                        <div className="py-12 text-center flex flex-col items-center gap-2">
                                            <PackageOpen className="w-10 h-10 text-muted-foreground/50" />
                                            <p className="text-base font-black text-foreground">
                                                لا توجد منتجات مطابقة
                                            </p>
                                        </div>
                                    }
                                    headerRow={
                                        <>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground whitespace-nowrap">
                                                الصنف والتصنيف
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                المخزون النظامي
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                المخزون الفعلي
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                الفارق
                                            </th>
                                            <th className="py-3.5 px-4 text-start text-xs font-black text-muted-foreground border-s border-borderSubtle whitespace-nowrap">
                                                سبب العجز / التلف
                                            </th>
                                        </>
                                    }
                                >
                                    {filteredData.map((p) => {
                                        const rawVal = items[p.id]?.actual_stock ?? '';
                                        const actual = parseActualStock(rawVal);
                                        const isInvalid = actual === null;
                                        const diff =
                                            actual !== null
                                                ? Math.round((actual - p.stock) * 10000) / 10000
                                                : 0;
                                        const isWaste = !isInvalid && diff < -0.0001;
                                        const isGain = !isInvalid && diff > 0.0001;
                                        const sysUnit =
                                            formatQuantityUnitLabel(p.stock, p.unit) || 'قطعة';
                                        const diffUnit =
                                            formatQuantityUnitLabel(Math.abs(diff), p.unit) ||
                                            'قطعة';

                                        return (
                                            <tr
                                                key={p.id}
                                                className="border-t border-borderSubtle hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors"
                                            >
                                                <td className="py-3.5 px-4 align-middle">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="text-[15px] font-black text-foreground">
                                                            {p.name}
                                                        </span>
                                                        <span className="text-xs font-bold text-muted-foreground">
                                                            {p.category}
                                                        </span>
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                    <span className="text-base font-black text-foreground font-number">
                                                        {formatQuantity(p.stock)}{' '}
                                                        <span className="text-xs font-bold text-muted-foreground">
                                                            {sysUnit}
                                                        </span>
                                                    </span>
                                                </td>

                                                <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                    <div className="flex items-center gap-2">
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            step="any"
                                                            value={rawVal}
                                                            onChange={(e) =>
                                                                handleActualStockChange(
                                                                    p.id,
                                                                    e.target.value
                                                                )
                                                            }
                                                            className={cn(
                                                                'w-28 h-10 rounded-control spatial-input text-center text-base font-black font-number',
                                                                isInvalid &&
                                                                    'border-destructive ring-2 ring-destructive/20'
                                                            )}
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setPadProductId(p.id);
                                                                setShowPad(true);
                                                            }}
                                                            className={cn(
                                                                buttonVariants({
                                                                    variant: 'dashboard-secondary',
                                                                    size: 'dashboard-xs',
                                                                }),
                                                                'h-10 w-10 px-0 cursor-pointer shrink-0'
                                                            )}
                                                            title="لوحة الأرقام"
                                                        >
                                                            <Calculator className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </td>

                                                <td className="py-3.5 px-4 align-middle border-s border-borderSubtle whitespace-nowrap">
                                                    {isInvalid ? (
                                                        <span className="text-xs font-black text-destructive">
                                                            قيمة غير صالحة
                                                        </span>
                                                    ) : !isGain && !isWaste ? (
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
                                                        <ModernSelect
                                                            compact
                                                            label=""
                                                            defaultValue={
                                                                reasonOptions.find(
                                                                    (r) =>
                                                                        r.value ===
                                                                        (items[p.id]?.reason ??
                                                                            'other')
                                                                )?.label
                                                            }
                                                            onSelect={(label) => {
                                                                const val =
                                                                    reasonOptions.find(
                                                                        (r) => r.label === label
                                                                    )?.value ?? 'other';
                                                                handleReasonChange(p.id, val);
                                                            }}
                                                            options={reasonOptions.map((r) => ({
                                                                label: r.label,
                                                            }))}
                                                            className="w-44"
                                                        />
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

                                {data.length > 0 && (
                                    <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-borderSubtle">
                                        <p className="text-xs sm:text-sm font-bold text-muted-foreground font-number">
                                            الملخص قبل التسوية: {formatQuantity(stats.matched)}{' '}
                                            مطابق • {formatQuantity(stats.surplus)} زيادة •{' '}
                                            {formatQuantity(stats.shortage)} عجز
                                        </p>

                                        <button
                                            type="button"
                                            onClick={handleSubmit}
                                            disabled={processing}
                                            className={cn(
                                                buttonVariants({
                                                    variant: 'dashboard-primary',
                                                    size: 'dashboard',
                                                }),
                                                'w-full sm:w-auto min-w-[260px] cursor-pointer gap-2 disabled:opacity-50'
                                            )}
                                        >
                                            <CheckCircle2 className="w-5 h-5 shrink-0" />
                                            <span>
                                                {processing
                                                    ? 'جاري الحفظ والتسوية...'
                                                    : 'إقفال الجرد وتسوية المخزون'}
                                            </span>
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </SpatialCard>
            </div>

            <InventoryCountFilterDrawer
                isOpen={isFilterOpen}
                onClose={() => setIsFilterOpen(false)}
                activeCount={activeFilterCount}
                categoryId={categoryId}
                setCategoryId={setCategoryId}
                priceTierId={priceTierId}
                setPriceTierId={setPriceTierId}
                lowStockOnly={lowStockOnly}
                setLowStockOnly={setLowStockOnly}
                categories={categories}
                priceTiers={priceTiers}
                onApply={applyFilter}
                onReset={resetFilter}
            />

            {showPad && padProductId !== null && (
                <NumberPadModal
                    isOpen={showPad && padProductId !== null}
                    title="إدخال الكمية الفعلية"
                    initialValue={items[padProductId]?.actual_stock || ''}
                    onConfirm={(val) => {
                        handleActualStockChange(padProductId, val);
                        setShowPad(false);
                    }}
                    onClose={() => setShowPad(false)}
                />
            )}

            {showConfirm &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[1000] flex items-center justify-center p-4 select-none"
                        dir="rtl"
                    >
                        <div
                            className="fixed inset-0 bg-black/60 backdrop-blur-md modern:backdrop-blur-sm transition-opacity animate-in fade-in duration-200"
                            onClick={() => !processing && setShowConfirm(false)}
                        />

                        <div
                            onClick={(e) => e.stopPropagation()}
                            className="relative z-10 w-full max-w-lg bg-card border legacy:border-2 border-warning/40 modern:border-borderSubtle text-foreground rounded-card shadow-2xl p-6 modern:p-5 animate-in fade-in zoom-in-95 duration-200 flex flex-col gap-5"
                        >
                            {/* Header */}
                            <div className="flex items-start justify-between gap-3 border-b border-borderSubtle pb-4">
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <span className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-warning/15 border legacy:border-2 border-warning/35 text-warning flex items-center justify-center shrink-0">
                                        <AlertTriangle className="w-6 h-6 modern:w-5 modern:h-5" />
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="text-lg font-black text-foreground">
                                            تنبيه: وجود زيادة في المخزون الفعلي
                                        </h3>
                                        <p className="text-xs font-bold text-muted-foreground mt-0.5 leading-relaxed">
                                            سيقوم النظام بإنشاء فاتورة مشتريات (بتكلفة صفر) لتسوية
                                            الزيادة تلقائياً
                                        </p>
                                    </div>
                                </div>

                                <button
                                    type="button"
                                    onClick={() => !processing && setShowConfirm(false)}
                                    disabled={processing}
                                    aria-label="إغلاق"
                                    className={cn(
                                        buttonVariants({
                                            variant: 'dashboard-secondary',
                                            size: 'dashboard-sm',
                                        }),
                                        'w-10 h-10 px-0 shrink-0 cursor-pointer'
                                    )}
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Surplus Items List */}
                            <div className="rounded-control bg-surface-subtle border border-borderSubtle divide-y divide-borderSubtle max-h-56 overflow-y-auto">
                                {purchasedItems.map((p) => {
                                    const actual =
                                        parseActualStock(items[p.id]?.actual_stock) ?? p.stock;
                                    const diff = Math.round((actual - p.stock) * 10000) / 10000;
                                    const unitLabel = formatQuantityUnitLabel(diff, p.unit) || 'قطعة';
                                    return (
                                        <div
                                            key={p.id}
                                            className="flex items-center justify-between gap-3 text-sm px-4 py-3"
                                        >
                                            <span className="font-bold text-foreground">
                                                {p.name}
                                            </span>
                                            <span className="font-black text-success font-number shrink-0 inline-flex items-center gap-1">
                                                <span dir="ltr">+{formatQuantity(diff)}</span>
                                                <span>{unitLabel}</span>
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Footer Actions */}
                            <div className="flex items-center gap-3 pt-1 border-t border-borderSubtle">
                                <button
                                    type="button"
                                    onClick={submitData}
                                    disabled={processing}
                                    className={cn(
                                        buttonVariants({
                                            variant: 'dashboard-warning',
                                            size: 'dashboard-sm',
                                        }),
                                        'flex-1 bg-warning text-warning-foreground border-warning hover:bg-warning/90 cursor-pointer gap-2 shadow-sm'
                                    )}
                                >
                                    {processing ? (
                                        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin shrink-0" />
                                    ) : (
                                        <Check className="w-4 h-4 shrink-0" />
                                    )}
                                    <span>
                                        {processing ? 'جاري التسوية والحفظ...' : 'تأكيد التسوية والحفظ'}
                                    </span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => setShowConfirm(false)}
                                    disabled={processing}
                                    className={cn(
                                        buttonVariants({
                                            variant: 'dashboard-secondary',
                                            size: 'dashboard-sm',
                                        }),
                                        'flex-1 cursor-pointer'
                                    )}
                                >
                                    إلغاء ومراجعة
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </AppShell>
    );
}
