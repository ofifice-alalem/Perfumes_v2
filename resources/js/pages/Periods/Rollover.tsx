import React, { useMemo, useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, DraggableOnScreenKeyboard } from '@/components/ui/SpatialComponents';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    AlertTriangle,
    BarChart2,
    ChevronLeft,
    ChevronRight,
    CreditCard,
    Keyboard,
    RefreshCw,
    TrendingUp,
    Truck,
    Users,
} from 'lucide-react';
import { StockEquationCard } from './components/StockEquationCard';
import type { MonthlyProfitGroup, ProductProfitItem, StockEquationRowInput } from './types';

interface PeriodHeader {
    id: number;
    name: string;
    started_at: string;
}

interface PreviewData {
    customers: { id: number; name: string; balance: number }[];
    suppliers: { id: number; name: string; balance: number }[];
    products: { id: number; name: string; stock: number }[];
    opening_stock: { id: number; name: string; quantity: number }[];
    waste_products: { id: number; name: string; quantity: number }[];
    purchased_products: { id: number; name: string; quantity: number }[];
    sold_products: { id: number; name: string; quantity: number }[];
    customer_return_products: { id: number; name: string; quantity: number }[];
    supplier_return_products: { id: number; name: string; quantity: number }[];
    payment_methods: { id: number; name: string; balance: number }[];
    stock_profit_data: ProductProfitItem[];
}

interface ProfitSummary {
    total_profit: number;
    monthly: MonthlyProfitGroup[];
}

interface Props {
    currentPeriod: PeriodHeader;
    preview: PreviewData;
    profitSummary: ProfitSummary;
    periodDateFrom: string;
    periodDateTo: string;
    flash?: { success?: string; error?: string };
}

export default function PeriodsRollover({
    currentPeriod,
    preview,
    profitSummary,
    periodDateFrom,
    periodDateTo,
    flash: propFlash,
}: Props) {
    const pageProps = usePage().props as {
        flash?: { success?: string; error?: string };
    };
    const flash = propFlash ?? pageProps.flash;

    const [activeTab, setActiveTab] = useState<'summary' | 'daily' | 'stock_profit'>('summary');
    const [expanded, setExpanded] = useState<Set<string>>(new Set());
    const [confirmed, setConfirmed] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [activeField, setActiveField] = useState<'new_period_name' | 'notes'>(
        'new_period_name'
    );

    const { data, setData, post, processing, errors } = useForm({
        new_period_name: '',
        notes: '',
    });

    const stockRows: StockEquationRowInput[] = useMemo(() => {
        const allIds = Array.from(
            new Set([
                ...preview.products.map((p) => p.id),
                ...preview.opening_stock.map((p) => p.id),
                ...preview.purchased_products.map((p) => p.id),
                ...preview.sold_products.map((p) => p.id),
                ...preview.waste_products.map((p) => p.id),
                ...preview.customer_return_products.map((p) => p.id),
                ...preview.supplier_return_products.map((p) => p.id),
            ])
        );

        const openingMap = new Map(preview.opening_stock.map((p) => [p.id, p]));
        const purchasedMap = new Map(preview.purchased_products.map((p) => [p.id, p]));
        const soldMap = new Map(preview.sold_products.map((p) => [p.id, p]));
        const wasteMap = new Map(preview.waste_products.map((p) => [p.id, p]));
        const custRetMap = new Map(preview.customer_return_products.map((p) => [p.id, p]));
        const suppRetMap = new Map(preview.supplier_return_products.map((p) => [p.id, p]));
        const stockMap = new Map(preview.products.map((p) => [p.id, p]));
        const costMap = new Map(
            (preview.stock_profit_data ?? []).map((p) => [
                p.id,
                p.avg_purchase_cost ?? p.last_purchase_cost ?? null,
            ])
        );

        return allIds.map((id) => ({
            id,
            name:
                stockMap.get(id)?.name ??
                openingMap.get(id)?.name ??
                purchasedMap.get(id)?.name ??
                soldMap.get(id)?.name ??
                wasteMap.get(id)?.name ??
                custRetMap.get(id)?.name ??
                suppRetMap.get(id)?.name ??
                '—',
            openingQty: openingMap.get(id)?.quantity ?? 0,
            purchasedQty: purchasedMap.get(id)?.quantity ?? 0,
            custRetQty: custRetMap.get(id)?.quantity ?? 0,
            soldQty: soldMap.get(id)?.quantity ?? 0,
            wasteQty: wasteMap.get(id)?.quantity ?? 0,
            suppRetQty: suppRetMap.get(id)?.quantity ?? 0,
            stockQty: stockMap.get(id)?.stock ?? 0,
            avgPurchaseCost: costMap.get(id) ?? null,
        }));
    }, [preview]);

    const sortedStockProfit = useMemo(() => {
        return [...(preview.stock_profit_data ?? [])].sort((a, b) => {
            if (a.profit === null && b.profit === null) return 0;
            if (a.profit === null) return 1;
            if (b.profit === null) return -1;
            return Number(b.profit) - Number(a.profit);
        });
    }, [preview.stock_profit_data]);

    const toggleExpand = (month: string) => {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(month)) {
                next.delete(month);
            } else {
                next.add(month);
            }
            return next;
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setLocalError(null);

        if (!data.new_period_name.trim()) {
            setLocalError('يرجى إدخال اسم الفترة المحاسبية الجديدة.');
            return;
        }
        if (!confirmed) {
            setLocalError('يرجى تحديد مربع تأكيد التدوير قبل المتابعة.');
            return;
        }

        post('/periods/execute');
    };

    return (
        <AppShell pageTitle="تنفيذ التدوير المحاسبي">
            <Head title="تنفيذ التدوير المحاسبي" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6 select-none" dir="rtl">
                <AdminFlashAlert flash={flash} />

                {/* Top Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <Link
                                href="/periods"
                                aria-label="العودة لسجل الفترات"
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-secondary',
                                        size: 'dashboard-sm',
                                    }),
                                    'w-11 h-11 px-0 shrink-0 cursor-pointer'
                                )}
                            >
                                <ChevronRight className="w-5 h-5" />
                            </Link>

                            <div className="min-w-0">
                                <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground tracking-tight truncate">
                                    تنفيذ التدوير المحاسبي
                                </h1>
                                <p className="text-sm modern:text-xs sm:modern:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    إغلاق فترة{' '}
                                    <strong className="text-primary font-black">
                                        {currentPeriod.name}
                                    </strong>{' '}
                                    وترحيل الأرصدة للفترة الجديدة
                                </p>
                            </div>
                        </div>
                    </div>
                </SpatialCard>

                {/* Warning Banner */}
                <div className="p-4 sm:p-5 rounded-control border legacy:border-2 border-warning/35 bg-warning/10 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
                    <p className="text-xs sm:text-sm font-bold text-foreground leading-relaxed">
                        تنبيه هام: سيتم إغلاق الفترة المالية الحالية وتأمين بياناتها في{' '}
                        <span className="font-black">Snapshot</span> دائم، وترحيل أرصدة العملاء
                        والموردين والمخزون كأرصدة افتتاحية للفترة الجديدة.
                    </p>
                </div>

                {/* Tab Strip */}
                <div className="flex items-center gap-2 overflow-x-auto p-1.5 rounded-control bg-surface-subtle border border-borderSubtle w-fit max-w-full">
                    <button
                        type="button"
                        onClick={() => setActiveTab('summary')}
                        className={cn(
                            'h-10 px-4 rounded-control text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer shrink-0',
                            activeTab === 'summary'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                        )}
                    >
                        <BarChart2 className="w-4 h-4 shrink-0" />
                        <span>ملخص الفترة وتأكيد التدوير</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('daily')}
                        className={cn(
                            'h-10 px-4 rounded-control text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer shrink-0',
                            activeTab === 'daily'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                        )}
                    >
                        <TrendingUp className="w-4 h-4 shrink-0" />
                        <span>التحليل اليومي للمبيعات والربح</span>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveTab('stock_profit')}
                        className={cn(
                            'h-10 px-4 rounded-control text-xs sm:text-sm font-black flex items-center gap-2 transition-all cursor-pointer shrink-0',
                            activeTab === 'stock_profit'
                                ? 'bg-primary text-primary-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                        )}
                    >
                        <BarChart2 className="w-4 h-4 shrink-0" />
                        <span>تقرير ربحية المنتجات</span>
                    </button>
                </div>

                {/* Tab: Daily Analysis */}
                {activeTab === 'daily' && (
                    <div className="flex flex-col gap-5">
                        <SpatialCard hideHeader>
                            <div className="flex flex-col gap-1.5">
                                <span className="text-xs font-black text-primary">
                                    صافي الربح الإجمالي للفترة ({periodDateFrom} إلى {periodDateTo})
                                </span>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-3xl sm:text-4xl font-black text-primary font-number">
                                        {formatMoney(profitSummary.total_profit)}
                                    </span>
                                    <span className="text-sm font-bold text-muted-foreground">
                                        {CURRENCY_LABEL}
                                    </span>
                                </div>
                            </div>
                        </SpatialCard>

                        <SpatialCard
                            title={`التفصيل الشهري (${formatQuantity(profitSummary.monthly.length)} شهر)`}
                            icon={<TrendingUp className="w-5 h-5 text-primary" />}
                        >
                            {profitSummary.monthly.length === 0 ? (
                                <div className="py-12 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                                    <TrendingUp className="w-8 h-8 opacity-40" />
                                    <p className="font-bold text-sm">لا توجد مبيعات في هذه الفترة</p>
                                </div>
                            ) : (
                                <div className="overflow-x-auto rounded-control border border-borderSubtle">
                                    <table className="w-full text-right border-collapse">
                                        <thead>
                                            <tr className="bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                                <th className="p-3.5">الشهر</th>
                                                <th className="p-3.5">صافي المبيعات</th>
                                                <th className="p-3.5">الربح</th>
                                                <th className="p-3.5 text-center">التفاصيل</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                            {profitSummary.monthly.map((m) => (
                                                <React.Fragment key={m.month}>
                                                    <tr className="hover:bg-primary/[0.04] transition-colors">
                                                        <td className="p-3.5 font-black text-foreground font-number">
                                                            {m.month}
                                                        </td>
                                                        <td className="p-3.5 text-foreground font-number">
                                                            {formatMoney(m.net_sales)}{' '}
                                                            {CURRENCY_LABEL}
                                                        </td>
                                                        <td
                                                            className={cn(
                                                                'p-3.5 font-black font-number',
                                                                m.profit >= 0
                                                                    ? 'text-success'
                                                                    : 'text-destructive-text'
                                                            )}
                                                        >
                                                            {formatMoney(m.profit)} {CURRENCY_LABEL}
                                                        </td>
                                                        <td className="p-3.5 text-center">
                                                            <button
                                                                type="button"
                                                                onClick={() => toggleExpand(m.month)}
                                                                className={cn(
                                                                    buttonVariants({
                                                                        variant: 'dashboard-soft',
                                                                        size: 'dashboard-xs',
                                                                    }),
                                                                    'cursor-pointer gap-1.5 mx-auto'
                                                                )}
                                                            >
                                                                <ChevronLeft
                                                                    className={cn(
                                                                        'w-3.5 h-3.5 transition-transform',
                                                                        expanded.has(m.month) &&
                                                                            '-rotate-90'
                                                                    )}
                                                                />
                                                                <span>عرض الأيام</span>
                                                            </button>
                                                        </td>
                                                    </tr>

                                                    {expanded.has(m.month) && (
                                                        <tr>
                                                            <td
                                                                colSpan={4}
                                                                className="p-4 bg-surface-subtle"
                                                            >
                                                                <div className="rounded-control border border-borderSubtle bg-card overflow-x-auto">
                                                                    <table className="w-full text-right">
                                                                        <thead>
                                                                            <tr className="border-b border-borderSubtle text-xs font-black text-muted-foreground bg-surface-subtle">
                                                                                <th className="py-2.5 px-4">
                                                                                    التاريخ
                                                                                </th>
                                                                                <th className="py-2.5 px-4">
                                                                                    المبيعات
                                                                                </th>
                                                                                <th className="py-2.5 px-4">
                                                                                    المرتجعات
                                                                                </th>
                                                                                <th className="py-2.5 px-4">
                                                                                    صافي البيع
                                                                                </th>
                                                                                <th className="py-2.5 px-4">
                                                                                    الربح
                                                                                </th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y divide-borderSubtle text-xs sm:text-sm font-bold">
                                                                            {m.days.map((d, i) => (
                                                                                <tr
                                                                                    key={i}
                                                                                    className="hover:bg-primary/[0.03]"
                                                                                >
                                                                                    <td className="py-2.5 px-4 text-foreground font-number">
                                                                                        {d.date}
                                                                                    </td>
                                                                                    <td className="py-2.5 px-4 text-muted-foreground font-number">
                                                                                        {formatMoney(
                                                                                            d.sales
                                                                                        )}
                                                                                    </td>
                                                                                    <td className="py-2.5 px-4 text-warning font-number">
                                                                                        {formatMoney(
                                                                                            d.returns
                                                                                        )}
                                                                                    </td>
                                                                                    <td className="py-2.5 px-4 text-foreground font-black font-number">
                                                                                        {formatMoney(
                                                                                            d.net_sales
                                                                                        )}
                                                                                    </td>
                                                                                    <td
                                                                                        className={cn(
                                                                                            'py-2.5 px-4 font-black font-number',
                                                                                            d.profit >=
                                                                                                0
                                                                                                ? 'text-success'
                                                                                                : 'text-destructive-text'
                                                                                        )}
                                                                                    >
                                                                                        {formatMoney(
                                                                                            d.profit
                                                                                        )}
                                                                                    </td>
                                                                                </tr>
                                                                            ))}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </SpatialCard>
                    </div>
                )}

                {/* Tab: Product Profit Report */}
                {activeTab === 'stock_profit' && (
                    <SpatialCard
                        title={`تقرير ربحية المنتجات (${formatQuantity(preview.stock_profit_data.length)})`}
                        icon={<BarChart2 className="w-5 h-5 text-primary" />}
                    >
                        {preview.stock_profit_data.length === 0 ? (
                            <div className="py-12 text-center text-sm font-bold text-muted-foreground">
                                لا توجد بيانات منتجات متاحة لهذه الفترة
                            </div>
                        ) : (
                            <div className="overflow-x-auto rounded-control border border-borderSubtle">
                                <table className="w-full text-right border-collapse">
                                    <thead>
                                        <tr className="bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                            <th className="p-3.5">المنتج</th>
                                            <th className="p-3.5">متوسط كلفة الشراء</th>
                                            <th className="p-3.5">متوسط سعر البيع</th>
                                            <th className="p-3.5">صافي الكمية المباعة</th>
                                            <th className="p-3.5">إجمالي الربح</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                        {sortedStockProfit.map((p) => (
                                            <tr
                                                key={p.id}
                                                className="hover:bg-primary/[0.04] transition-colors"
                                            >
                                                <td className="p-3.5 font-black text-foreground">
                                                    {p.name}
                                                </td>
                                                <td className="p-3.5 text-muted-foreground font-number">
                                                    {p.avg_purchase_cost !== null
                                                        ? `${formatMoney(p.avg_purchase_cost)} ${CURRENCY_LABEL}`
                                                        : '—'}
                                                </td>
                                                <td className="p-3.5 text-muted-foreground font-number">
                                                    {p.avg_sale_price !== null
                                                        ? `${formatMoney(p.avg_sale_price)} ${CURRENCY_LABEL}`
                                                        : '—'}
                                                </td>
                                                <td className="p-3.5 text-info font-number">
                                                    {formatQuantity(p.net_sale_qty || 0)} {p.unit}
                                                </td>
                                                <td className="p-3.5 font-number">
                                                    <span
                                                        className={
                                                            p.profit !== null
                                                                ? p.profit >= 0
                                                                    ? 'font-black text-success'
                                                                    : 'font-black text-destructive-text'
                                                                : 'text-muted-foreground'
                                                        }
                                                    >
                                                        {p.profit !== null
                                                            ? `${formatMoney(p.profit)} ${CURRENCY_LABEL}`
                                                            : '—'}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </SpatialCard>
                )}

                {/* Tab: Main Summary & Rollover Form */}
                {activeTab === 'summary' && (
                    <div className="flex flex-col gap-5">
                        <div className="grid lg:grid-cols-[1fr_420px] gap-5 items-start">
                            {/* Left Column: Customer, Supplier & Payment Method Balances */}
                            <div className="flex flex-col gap-5">
                                <SpatialCard
                                    title={`ديون العملاء المرحّلة (${formatQuantity(preview.customers.length)})`}
                                    icon={<Users className="w-5 h-5 text-primary" />}
                                >
                                    {preview.customers.length === 0 ? (
                                        <p className="py-6 text-center text-sm font-bold text-muted-foreground">
                                            لا توجد حسابات عملاء
                                        </p>
                                    ) : (
                                        <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-control border border-borderSubtle">
                                            <table className="w-full text-right border-collapse">
                                                <thead className="sticky top-0 bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                                    <tr>
                                                        <th className="p-3">العميل</th>
                                                        <th className="p-3">الرصيد المرحّل</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                                    {preview.customers.map((c) => (
                                                        <tr
                                                            key={c.id}
                                                            className="hover:bg-primary/[0.04]"
                                                        >
                                                            <td className="p-3 font-black text-foreground">
                                                                {c.name}
                                                            </td>
                                                            <td
                                                                className={cn(
                                                                    'p-3 font-black font-number',
                                                                    c.balance > 0
                                                                        ? 'text-destructive-text'
                                                                        : c.balance < 0
                                                                          ? 'text-success'
                                                                          : 'text-muted-foreground'
                                                                )}
                                                            >
                                                                {formatMoney(c.balance)}{' '}
                                                                {CURRENCY_LABEL}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </SpatialCard>

                                <SpatialCard
                                    title={`ديون الموردين المرحّلة (${formatQuantity(preview.suppliers.length)})`}
                                    icon={<Truck className="w-5 h-5 text-primary" />}
                                >
                                    {preview.suppliers.length === 0 ? (
                                        <p className="py-6 text-center text-sm font-bold text-muted-foreground">
                                            لا توجد حسابات موردين
                                        </p>
                                    ) : (
                                        <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-control border border-borderSubtle">
                                            <table className="w-full text-right border-collapse">
                                                <thead className="sticky top-0 bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                                    <tr>
                                                        <th className="p-3">المورد</th>
                                                        <th className="p-3">الرصيد المرحّل</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                                    {preview.suppliers.map((s) => (
                                                        <tr
                                                            key={s.id}
                                                            className="hover:bg-primary/[0.04]"
                                                        >
                                                            <td className="p-3 font-black text-foreground">
                                                                {s.name}
                                                            </td>
                                                            <td
                                                                className={cn(
                                                                    'p-3 font-black font-number',
                                                                    s.balance > 0
                                                                        ? 'text-destructive-text'
                                                                        : s.balance < 0
                                                                          ? 'text-success'
                                                                          : 'text-muted-foreground'
                                                                )}
                                                            >
                                                                {formatMoney(s.balance)}{' '}
                                                                {CURRENCY_LABEL}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    )}
                                </SpatialCard>

                                <SpatialCard
                                    title="أرصدة وسائل الدفع والخزينة"
                                    icon={<CreditCard className="w-5 h-5 text-primary" />}
                                >
                                    {preview.payment_methods.length === 0 ? (
                                        <p className="py-6 text-center text-sm font-bold text-muted-foreground">
                                            لا توجد وسائل دفع مسجلة
                                        </p>
                                    ) : (
                                        <div className="divide-y divide-borderSubtle rounded-control border border-borderSubtle overflow-hidden">
                                            {preview.payment_methods.map((pm) => (
                                                <div
                                                    key={pm.id}
                                                    className="flex items-center justify-between p-3.5 bg-card"
                                                >
                                                    <span className="font-black text-foreground text-sm">
                                                        {pm.name}
                                                    </span>
                                                    <span
                                                        className={cn(
                                                            'font-black text-base font-number',
                                                            pm.balance >= 0
                                                                ? 'text-success'
                                                                : 'text-destructive-text'
                                                        )}
                                                    >
                                                        {formatMoney(pm.balance)} {CURRENCY_LABEL}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </SpatialCard>
                            </div>

                            {/* Right Column: Rollover Confirmation Form */}
                            <SpatialCard
                                title="إعدادات وتأكيد التدوير"
                                icon={<RefreshCw className="w-5 h-5 text-primary" />}
                            >
                                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                                    {/* New Period Name */}
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <label
                                                htmlFor="new-period-name"
                                                className="text-xs sm:text-sm font-black text-foreground"
                                            >
                                                اسم الفترة المحاسبية الجديدة{' '}
                                                <span className="text-destructive-text">*</span>
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setActiveField('new_period_name');
                                                    setShowKeyboard(
                                                        (prev) =>
                                                            !(
                                                                prev &&
                                                                activeField === 'new_period_name'
                                                            )
                                                    );
                                                }}
                                                className={cn(
                                                    'h-8 px-2.5 rounded-control border flex items-center gap-1.5 text-xs font-black transition-all cursor-pointer shrink-0',
                                                    showKeyboard &&
                                                        activeField === 'new_period_name'
                                                        ? 'bg-warning text-warning-foreground border-warning'
                                                        : 'bg-warning/10 hover:bg-warning/20 text-warning border-warning/30'
                                                )}
                                            >
                                                <Keyboard className="w-3.5 h-3.5 shrink-0" />
                                                <span>لوحة المفاتيح</span>
                                            </button>
                                        </div>
                                        <input
                                            id="new-period-name"
                                            type="text"
                                            value={data.new_period_name}
                                            onChange={(e) => {
                                                setLocalError(null);
                                                setData('new_period_name', e.target.value);
                                            }}
                                            placeholder="مثال: الفترة المالية 2027"
                                            className="spatial-input rounded-control h-11 px-4 font-bold text-sm w-full"
                                        />
                                        {errors.new_period_name && (
                                            <p className="text-xs font-bold text-destructive-text">
                                                {errors.new_period_name}
                                            </p>
                                        )}
                                    </div>

                                    {/* Notes */}
                                    <div className="flex flex-col gap-1.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <label
                                                htmlFor="rollover-notes"
                                                className="text-xs sm:text-sm font-black text-foreground"
                                            >
                                                ملاحظات إضافية (اختياري)
                                            </label>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setActiveField('notes');
                                                    setShowKeyboard(
                                                        (prev) =>
                                                            !(prev && activeField === 'notes')
                                                    );
                                                }}
                                                className={cn(
                                                    'h-8 px-2.5 rounded-control border flex items-center gap-1.5 text-xs font-black transition-all cursor-pointer shrink-0',
                                                    showKeyboard && activeField === 'notes'
                                                        ? 'bg-warning text-warning-foreground border-warning'
                                                        : 'bg-warning/10 hover:bg-warning/20 text-warning border-warning/30'
                                                )}
                                            >
                                                <Keyboard className="w-3.5 h-3.5 shrink-0" />
                                                <span>لوحة المفاتيح</span>
                                            </button>
                                        </div>
                                        <textarea
                                            id="rollover-notes"
                                            value={data.notes}
                                            onChange={(e) => setData('notes', e.target.value)}
                                            placeholder="أضف أي ملاحظات تود حفظها في الـ Snapshot..."
                                            rows={3}
                                            className="spatial-input rounded-control p-3.5 font-bold text-sm resize-none w-full"
                                        />
                                        {errors.notes && (
                                            <p className="text-xs font-bold text-destructive-text">
                                                {errors.notes}
                                            </p>
                                        )}
                                    </div>

                                    {/* Confirmation Checkbox */}
                                    <label className="flex items-start gap-3 p-3.5 rounded-control bg-warning/10 border border-warning/35 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            checked={confirmed}
                                            onChange={(e) => {
                                                setLocalError(null);
                                                setConfirmed(e.target.checked);
                                            }}
                                            className="mt-0.5 w-5 h-5 rounded accent-primary cursor-pointer shrink-0"
                                        />
                                        <span className="text-xs sm:text-sm font-bold text-foreground leading-relaxed">
                                            أقر وأؤكد رغبتي بتنفيذ عملية الإقفال وتدوير الأرصدة
                                            للفترة الجديدة.
                                        </span>
                                    </label>

                                    {localError && (
                                        <p className="text-xs font-bold text-destructive-text">
                                            {localError}
                                        </p>
                                    )}

                                    <button
                                        type="submit"
                                        disabled={
                                            !data.new_period_name.trim() || !confirmed || processing
                                        }
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-primary',
                                                size: 'dashboard',
                                            }),
                                            'w-full cursor-pointer gap-2'
                                        )}
                                    >
                                        <RefreshCw
                                            className={cn('w-4 h-4', processing && 'animate-spin')}
                                        />
                                        <span>
                                            {processing
                                                ? 'جاري تنفيذ التدوير...'
                                                : 'تنفيذ التدوير الآن'}
                                        </span>
                                    </button>
                                </form>
                            </SpatialCard>
                        </div>

                        <StockEquationCard
                            rows={stockRows}
                            balancedText="جميع معادلات المخزون متطابقة ولا توجد فروقات."
                            mismatchWarningText="تنبيه: توجد فروقات في كميات بعض المنتجات — يرجى المراجعة قبل التدوير."
                        />
                    </div>
                )}
            </div>

            {showKeyboard && (
                <DraggableOnScreenKeyboard
                    value={data[activeField]}
                    onKeyPress={(char) => setData(activeField, `${data[activeField]}${char}`)}
                    onBackspace={() => setData(activeField, data[activeField].slice(0, -1))}
                    onClear={() => setData(activeField, '')}
                    onSpace={() => setData(activeField, `${data[activeField]} `)}
                    onClose={() => setShowKeyboard(false)}
                />
            )}
        </AppShell>
    );
}
