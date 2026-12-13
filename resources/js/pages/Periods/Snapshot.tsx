import React, { useMemo, useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import {
    CURRENCY_LABEL,
    formatMoney,
    formatQuantity,
    formatShortDate,
} from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    BarChart2,
    Calendar,
    ChevronLeft,
    ChevronRight,
    CreditCard,
    Package,
    TrendingUp,
    Truck,
    Users,
} from 'lucide-react';
import { StockEquationCard } from './components/StockEquationCard';
import type {
    DailyProfitRow,
    ProductProfitItem,
    StockEquationRowInput,
} from './types';

interface SnapshotItem {
    id: number;
    type: string;
    entity_id: number | null;
    entity_name: string | null;
    balance: number | string;
}

interface SnapshotData {
    id: number;
    snapshot_at: string;
    notes: string | null;
    created_by: { name: string } | null;
    items: SnapshotItem[];
    daily_profits: DailyProfitRow[];
    stock_profits: ProductProfitItem[];
}

interface PeriodSnapshotModel {
    id: number;
    name: string;
    started_at: string;
    closed_at: string | null;
    status: string;
    snapshot: SnapshotData;
}

interface Props {
    period: PeriodSnapshotModel;
}

export default function PeriodsSnapshot({ period }: Props) {
    const { snapshot } = period;
    const items = snapshot.items ?? [];

    const [activeTab, setActiveTab] = useState<'summary' | 'daily' | 'stock_profit'>('summary');
    const [expanded, setExpanded] = useState<Set<string>>(new Set());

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

    const dailyProfits = snapshot.daily_profits ?? [];
    const totalProfit = dailyProfits.reduce((s, d) => s + Number(d.profit), 0);

    const monthly = useMemo(() => {
        const grouped = dailyProfits.reduce<
            Record<string, { net_sales: number; profit: number; days: DailyProfitRow[] }>
        >((acc, d) => {
            const month = String(d.date).slice(0, 7);
            if (!acc[month]) acc[month] = { net_sales: 0, profit: 0, days: [] };
            acc[month].net_sales += Number(d.net_sales);
            acc[month].profit += Number(d.profit);
            acc[month].days.push(d);
            return acc;
        }, {});
        return Object.entries(grouped).map(([month, v]) => ({ month, ...v }));
    }, [dailyProfits]);

    const customers = items.filter((i) => i.type === 'customer');
    const suppliers = items.filter((i) => i.type === 'supplier');
    const products = items.filter((i) => i.type === 'product_stock');
    const openingStock = items.filter((i) => i.type === 'opening_stock');
    const wasteProducts = items.filter((i) => i.type === 'waste_product');
    const purchasedProducts = items.filter((i) => i.type === 'purchased_product');
    const soldProducts = items.filter((i) => i.type === 'sold_product');
    const customerReturnProducts = items.filter((i) => i.type === 'customer_return_product');
    const supplierReturnProducts = items.filter((i) => i.type === 'supplier_return_product');
    const paymentMethods = items.filter((i) => i.type === 'payment_method');

    const statLookup = useMemo(() => {
        const map = new Map<string, number>();
        items
            .filter((i) => i.entity_id === null)
            .forEach((i) => map.set(i.type, Number(i.balance ?? 0)));
        return map;
    }, [items]);

    const stockRows: StockEquationRowInput[] = useMemo(() => {
        const toMap = (arr: SnapshotItem[]) =>
            new Map(arr.filter((i) => i.entity_id !== null).map((i) => [i.entity_id!, i]));

        const pMap = toMap(products);
        const oMap = toMap(openingStock);
        const purMap = toMap(purchasedProducts);
        const sMap = toMap(soldProducts);
        const wMap = toMap(wasteProducts);
        const crMap = toMap(customerReturnProducts);
        const srMap = toMap(supplierReturnProducts);
        const costMap = new Map(
            (snapshot.stock_profits ?? []).map((p) => [
                p.product_id ?? p.id,
                p.avg_purchase_cost ?? null,
            ])
        );

        const allIds = Array.from(
            new Set([
                ...pMap.keys(),
                ...oMap.keys(),
                ...purMap.keys(),
                ...sMap.keys(),
                ...wMap.keys(),
                ...crMap.keys(),
                ...srMap.keys(),
            ])
        );

        return allIds.map((id) => ({
            id,
            name:
                pMap.get(id)?.entity_name ??
                oMap.get(id)?.entity_name ??
                purMap.get(id)?.entity_name ??
                sMap.get(id)?.entity_name ??
                wMap.get(id)?.entity_name ??
                crMap.get(id)?.entity_name ??
                srMap.get(id)?.entity_name ??
                '—',
            openingQty: Number(oMap.get(id)?.balance ?? 0),
            purchasedQty: Number(purMap.get(id)?.balance ?? 0),
            custRetQty: Number(crMap.get(id)?.balance ?? 0),
            soldQty: Number(sMap.get(id)?.balance ?? 0),
            wasteQty: Number(wMap.get(id)?.balance ?? 0),
            suppRetQty: Number(srMap.get(id)?.balance ?? 0),
            stockQty: Number(pMap.get(id)?.balance ?? 0),
            avgPurchaseCost: costMap.get(id) ?? null,
        }));
    }, [
        products,
        openingStock,
        purchasedProducts,
        soldProducts,
        wasteProducts,
        customerReturnProducts,
        supplierReturnProducts,
        snapshot.stock_profits,
    ]);

    const totalStockValue = useMemo(
        () =>
            stockRows.reduce((sum, row) => {
                if (row.avgPurchaseCost === null || row.avgPurchaseCost === undefined) {
                    return sum;
                }
                return sum + Math.max(0, row.stockQty) * Number(row.avgPurchaseCost);
            }, 0),
        [stockRows]
    );

    return (
        <AppShell pageTitle={`Snapshot — ${period.name}`}>
            <Head title={`Snapshot — ${period.name}`} />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6 select-none" dir="rtl">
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
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground tracking-tight truncate">
                                        Snapshot — {period.name}
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25">
                                        سجل دائم
                                    </span>
                                </div>
                                <p className="text-sm modern:text-xs sm:modern:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    الأرصدة والإحصائيات الموثقة لحظة إقفال الفترة
                                </p>
                            </div>
                        </div>
                    </div>
                </SpatialCard>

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
                        <span>ملخص الأرصدة والوثائق</span>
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
                        <span>التحليل اليومي المحفوظ</span>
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
                        <span>ربحية المنتجات المحفوظة</span>
                    </button>
                </div>

                {/* Tab: Daily Profits */}
                {activeTab === 'daily' && (
                    <div className="flex flex-col gap-5">
                        <SpatialCard hideHeader>
                            <div className="flex flex-col gap-1.5">
                                <span className="text-xs font-black text-primary">
                                    صافي الربح الإجمالي المحفوظ للفترة
                                </span>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-3xl sm:text-4xl font-black text-primary font-number">
                                        {formatMoney(totalProfit)}
                                    </span>
                                    <span className="text-sm font-bold text-muted-foreground">
                                        {CURRENCY_LABEL}
                                    </span>
                                </div>
                            </div>
                        </SpatialCard>

                        <SpatialCard
                            title={`التفصيل الشهري (${formatQuantity(monthly.length)} شهر)`}
                            icon={<TrendingUp className="w-5 h-5 text-primary" />}
                        >
                            {monthly.length === 0 ? (
                                <div className="py-12 text-center text-sm font-bold text-muted-foreground">
                                    لا توجد بيانات أرباح يومية محفوظة في هذا الـ Snapshot
                                </div>
                            ) : (
                                <div className="overflow-x-auto rounded-control border border-borderSubtle">
                                    <table className="w-full text-right border-collapse">
                                        <thead>
                                            <tr className="bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                                <th className="p-3.5">الشهر</th>
                                                <th className="p-3.5">صافي المبيعات</th>
                                                <th className="p-3.5">الربح المحفوظ</th>
                                                <th className="p-3.5 text-center">التفاصيل</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                            {monthly.map((m) => (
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
                                                                <span>تفاصيل الأيام</span>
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
                                                                            {m.days.map((d, idx) => (
                                                                                <tr
                                                                                    key={
                                                                                        d.id ?? idx
                                                                                    }
                                                                                    className="hover:bg-primary/[0.03]"
                                                                                >
                                                                                    <td className="py-2.5 px-4 text-foreground font-number">
                                                                                        {String(
                                                                                            d.date
                                                                                        ).slice(
                                                                                            0,
                                                                                            10
                                                                                        )}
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
                                                                                            Number(
                                                                                                d.profit
                                                                                            ) >= 0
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

                {/* Tab: Stock Profit */}
                {activeTab === 'stock_profit' && (
                    <SpatialCard
                        title={`تقرير ربحية المنتجات (${formatQuantity((snapshot.stock_profits ?? []).length)})`}
                        icon={<BarChart2 className="w-5 h-5 text-primary" />}
                    >
                        {(snapshot.stock_profits ?? []).length === 0 ? (
                            <div className="py-12 text-center text-sm font-bold text-muted-foreground">
                                لا توجد بيانات ربح منتجات محفوظة في هذا الـ Snapshot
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
                                        {snapshot.stock_profits.map((p) => (
                                            <tr
                                                key={p.id}
                                                className="hover:bg-primary/[0.04] transition-colors"
                                            >
                                                <td className="p-3.5 font-black text-foreground">
                                                    {p.product_name ?? p.name}
                                                </td>
                                                <td className="p-3.5 text-muted-foreground font-number">
                                                    {formatMoney(p.avg_purchase_cost || 0)}{' '}
                                                    {CURRENCY_LABEL}
                                                </td>
                                                <td className="p-3.5 text-muted-foreground font-number">
                                                    {formatMoney(p.avg_sale_price || 0)}{' '}
                                                    {CURRENCY_LABEL}
                                                </td>
                                                <td className="p-3.5 text-info font-number">
                                                    {formatQuantity(p.net_sale_qty || 0)} {p.unit}
                                                </td>
                                                <td className="p-3.5 font-number">
                                                    <span
                                                        className={
                                                            p.profit !== null
                                                                ? Number(p.profit) >= 0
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

                {/* Tab: Summary & Balances */}
                {activeTab === 'summary' && (() => {
                    const totalSales = statLookup.get('total_sales') ?? 0;
                    const totalPaidIn = statLookup.get('total_paid_in') ?? 0;
                    const invoicesCount = statLookup.get('invoices_count') ?? 0;
                    const salesCollectedPct =
                        totalSales > 0 ? Math.min(100, Math.max(0, (totalPaidIn / totalSales) * 100)) : 0;

                    const totalPurchases = statLookup.get('total_purchases') ?? 0;
                    const totalPaidOut = statLookup.get('total_paid_out') ?? 0;
                    const purchasesCount = statLookup.get('purchases_count') ?? 0;
                    const purchasesPaidPct =
                        totalPurchases > 0
                            ? Math.min(100, Math.max(0, (totalPaidOut / totalPurchases) * 100))
                            : 0;

                    const returnsIn = statLookup.get('total_returns_in') ?? 0;
                    const returnsOut = statLookup.get('total_returns_out') ?? 0;
                    const totalWaste = statLookup.get('total_waste') ?? 0;

                    return (
                    <div className="flex flex-col gap-5">
                        {/* Executive 7+5 Bento Grid */}
                        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                            {/* 7 columns: Financial Progress & Returns/Waste Summary */}
                            <SpatialCard hideHeader className="xl:col-span-7 flex flex-col justify-between">
                                <div className="flex flex-col justify-between h-full gap-5">
                                    {/* Card Header */}
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-9 h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                                <BarChart2 className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <h2 className="text-base font-black text-foreground">
                                                    الملخص المالي والتشغيلي للفترة
                                                </h2>
                                                <p className="text-xs font-semibold text-muted-foreground">
                                                    نسب التحصيل من المبيعات والسداد للموردين
                                                </p>
                                            </div>
                                        </div>
                                        <span className="text-xs font-black px-2.5 py-1 rounded-badge bg-primary/10 border border-primary/20 text-primary font-number">
                                            {formatQuantity(invoicesCount + purchasesCount)} عملية
                                        </span>
                                    </div>

                                    {/* Sales Collection & Purchases Payment Progress Cards */}
                                    <div className="grid grid-cols-1 gap-3.5">
                                        {/* Sales Collection Progress */}
                                        <div className="p-4 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm space-y-3">
                                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-black text-success">
                                                        المتحصل من إجمالي المبيعات
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground font-number">
                                                        ({formatQuantity(invoicesCount)} فاتورة بيع)
                                                    </span>
                                                </div>
                                                <span className="text-sm font-black bg-success text-success-foreground px-3 py-1 rounded-badge font-number shadow-sm">
                                                    {salesCollectedPct.toFixed(1)}%
                                                </span>
                                            </div>

                                            <div className="flex items-baseline justify-between gap-3 flex-wrap">
                                                <div className="flex items-baseline gap-1.5">
                                                    <span className="text-2xl sm:text-3xl font-black text-foreground font-number">
                                                        {formatMoney(totalPaidIn)}
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {CURRENCY_LABEL}
                                                    </span>
                                                </div>
                                                <span className="text-sm font-bold text-muted-foreground flex items-baseline gap-1.5 flex-wrap">
                                                    <span>من أصل</span>
                                                    <span className="text-2xl sm:text-3xl font-black text-foreground font-number">
                                                        {formatMoney(totalSales)}
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {CURRENCY_LABEL}
                                                    </span>
                                                </span>
                                            </div>

                                            <div className="w-full h-2.5 rounded-full bg-surface-subtle border border-borderSubtle overflow-hidden">
                                                <div
                                                    className="h-full bg-success rounded-full transition-all duration-500"
                                                    style={{ width: `${salesCollectedPct}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Purchases Payment Progress */}
                                        <div className="p-4 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm space-y-3">
                                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-black text-primary">
                                                        المدفوع من إجمالي المشتريات
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground font-number">
                                                        ({formatQuantity(purchasesCount)} فاتورة شراء)
                                                    </span>
                                                </div>
                                                <span className="text-sm font-black bg-primary text-primary-foreground px-3 py-1 rounded-badge font-number shadow-sm">
                                                    {purchasesPaidPct.toFixed(1)}%
                                                </span>
                                            </div>

                                            <div className="flex items-baseline justify-between gap-3 flex-wrap">
                                                <div className="flex items-baseline gap-1.5">
                                                    <span className="text-2xl sm:text-3xl font-black text-foreground font-number">
                                                        {formatMoney(totalPaidOut)}
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {CURRENCY_LABEL}
                                                    </span>
                                                </div>
                                                <span className="text-sm font-bold text-muted-foreground flex items-baseline gap-1.5 flex-wrap">
                                                    <span>من أصل</span>
                                                    <span className="text-2xl sm:text-3xl font-black text-foreground font-number">
                                                        {formatMoney(totalPurchases)}
                                                    </span>
                                                    <span className="text-xs font-bold text-muted-foreground">
                                                        {CURRENCY_LABEL}
                                                    </span>
                                                </span>
                                            </div>

                                            <div className="w-full h-2.5 rounded-full bg-surface-subtle border border-borderSubtle overflow-hidden">
                                                <div
                                                    className="h-full bg-primary rounded-full transition-all duration-500"
                                                    style={{ width: `${purchasesPaidPct}%` }}
                                                />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bottom 3-Card Returns & Waste Strip */}
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle">
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                            <span className="text-xs font-bold text-muted-foreground block mb-1">
                                                مرتجعات العملاء
                                            </span>
                                            <span className="text-base sm:text-lg font-black text-warning font-number">
                                                {formatMoney(returnsIn)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {CURRENCY_LABEL}
                                                </span>
                                            </span>
                                        </div>

                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                            <span className="text-xs font-bold text-muted-foreground block mb-1">
                                                مرتجعات الموردين
                                            </span>
                                            <span className="text-base sm:text-lg font-black text-info font-number">
                                                {formatMoney(returnsOut)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {CURRENCY_LABEL}
                                                </span>
                                            </span>
                                        </div>

                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle shadow-sm text-center">
                                            <span className="text-xs font-bold text-muted-foreground block mb-1">
                                                تكلفة الهالك والتالف
                                            </span>
                                            <span className="text-base sm:text-lg font-black text-destructive-text font-number">
                                                {formatMoney(totalWaste)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {CURRENCY_LABEL}
                                                </span>
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </SpatialCard>

                            {/* 5 columns: Period Documentation & Closure Metadata */}
                            <SpatialCard hideHeader className="xl:col-span-5 flex flex-col justify-between">
                                <div className="flex flex-col justify-between h-full gap-4">
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-9 h-9 rounded-control bg-primary/10 text-primary border border-primary/20 flex items-center justify-center shrink-0">
                                                <Calendar className="w-4 h-4" />
                                            </div>
                                            <h2 className="text-base font-black text-foreground">
                                                بيانات التوثيق والإقفال
                                            </h2>
                                        </div>
                                        <span className="text-xs font-extrabold px-2.5 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-muted-foreground font-number">
                                            Snapshot #{snapshot.id}
                                        </span>
                                    </div>

                                    <div className="flex-1 flex flex-col justify-evenly gap-2.5">
                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-3">
                                            <span className="text-xs font-bold text-muted-foreground shrink-0">
                                                اسم الفترة
                                            </span>
                                            <span className="text-sm font-black text-foreground truncate">
                                                {period.name}
                                            </span>
                                        </div>

                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-3">
                                            <span className="text-xs font-bold text-muted-foreground shrink-0">
                                                بداية الفترة
                                            </span>
                                            <span className="text-sm font-black text-foreground font-number">
                                                {formatShortDate(period.started_at)}
                                            </span>
                                        </div>

                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-3">
                                            <span className="text-xs font-bold text-muted-foreground shrink-0">
                                                تاريخ الإغلاق
                                            </span>
                                            <span className="text-sm font-black text-foreground font-number">
                                                {formatShortDate(period.closed_at)}
                                            </span>
                                        </div>

                                        <div className="p-3.5 rounded-control legacy:bg-white/75 dark:legacy:bg-white/[0.05] modern:bg-surface-subtle/70 border legacy:border-black/15 dark:legacy:border-white/15 modern:border-borderSubtle flex items-center justify-between gap-3">
                                            <span className="text-xs font-bold text-muted-foreground shrink-0">
                                                المستخدم الذي قام بالإغلاق
                                            </span>
                                            <span className="text-sm font-black text-primary truncate">
                                                {snapshot.created_by?.name ?? '—'}
                                            </span>
                                        </div>

                                        <div className="p-3.5 rounded-control bg-primary/[0.06] border legacy:border-2 border-primary/25 flex items-center justify-between gap-3">
                                            <span className="text-xs font-black text-primary shrink-0">
                                                سعر المخزون الكلي (بسعر التكلفة)
                                            </span>
                                            <span className="text-base font-black text-foreground font-number">
                                                {formatMoney(totalStockValue)}{' '}
                                                <span className="text-xs font-bold text-muted-foreground">
                                                    {CURRENCY_LABEL}
                                                </span>
                                            </span>
                                        </div>
                                    </div>

                                    {snapshot.notes && (
                                        <div className="p-3.5 rounded-control bg-primary/[0.06] border border-primary/25 text-xs sm:text-sm font-bold text-foreground">
                                            <span className="text-[11px] font-black text-primary block mb-1">
                                                الملاحظات المسجلة
                                            </span>
                                            <p className="leading-relaxed whitespace-pre-wrap">
                                                {snapshot.notes}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </SpatialCard>
                        </div>

                        {/* Balance Cards Grid */}
                        <div className="grid lg:grid-cols-2 gap-5">
                            <SpatialCard
                                title={`ديون العملاء المرحّلة (${formatQuantity(customers.length)})`}
                                icon={<Users className="w-5 h-5 text-primary" />}
                            >
                                <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-control border border-borderSubtle">
                                    <table className="w-full text-right border-collapse">
                                        <thead className="sticky top-0 bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                            <tr>
                                                <th className="p-3">العميل</th>
                                                <th className="p-3">الرصيد النهائي</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                            {customers.map((c) => (
                                                <tr key={c.id} className="hover:bg-primary/[0.04]">
                                                    <td className="p-3 font-black text-foreground">
                                                        {c.entity_name}
                                                    </td>
                                                    <td
                                                        className={cn(
                                                            'p-3 font-black font-number',
                                                            Number(c.balance) > 0
                                                                ? 'text-destructive-text'
                                                                : Number(c.balance) < 0
                                                                  ? 'text-success'
                                                                  : 'text-muted-foreground'
                                                        )}
                                                    >
                                                        {formatMoney(c.balance)} {CURRENCY_LABEL}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </SpatialCard>

                            <SpatialCard
                                title={`ديون الموردين المرحّلة (${formatQuantity(suppliers.length)})`}
                                icon={<Truck className="w-5 h-5 text-primary" />}
                            >
                                <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-control border border-borderSubtle">
                                    <table className="w-full text-right border-collapse">
                                        <thead className="sticky top-0 bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                            <tr>
                                                <th className="p-3">المورد</th>
                                                <th className="p-3">الرصيد النهائي</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                            {suppliers.map((s) => (
                                                <tr key={s.id} className="hover:bg-primary/[0.04]">
                                                    <td className="p-3 font-black text-foreground">
                                                        {s.entity_name}
                                                    </td>
                                                    <td
                                                        className={cn(
                                                            'p-3 font-black font-number',
                                                            Number(s.balance) > 0
                                                                ? 'text-destructive-text'
                                                                : Number(s.balance) < 0
                                                                  ? 'text-success'
                                                                  : 'text-muted-foreground'
                                                        )}
                                                    >
                                                        {formatMoney(s.balance)} {CURRENCY_LABEL}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </SpatialCard>

                            <SpatialCard
                                title={`كميات المخزون النهائي (${formatQuantity(products.length)})`}
                                icon={<Package className="w-5 h-5 text-primary" />}
                            >
                                <div className="overflow-x-auto max-h-72 overflow-y-auto rounded-control border border-borderSubtle">
                                    <table className="w-full text-right border-collapse">
                                        <thead className="sticky top-0 bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                            <tr>
                                                <th className="p-3">المنتج</th>
                                                <th className="p-3">الكمية المسجلة</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                            {products.map((p) => (
                                                <tr key={p.id} className="hover:bg-primary/[0.04]">
                                                    <td className="p-3 font-black text-foreground">
                                                        {p.entity_name}
                                                    </td>
                                                    <td className="p-3 font-black text-foreground font-number">
                                                        {formatQuantity(p.balance)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </SpatialCard>

                            <SpatialCard
                                title="أرصدة وسائل الدفع والخزينة"
                                icon={<CreditCard className="w-5 h-5 text-primary" />}
                            >
                                <div className="divide-y divide-borderSubtle rounded-control border border-borderSubtle overflow-hidden">
                                    {paymentMethods.map((pm) => (
                                        <div
                                            key={pm.id}
                                            className="flex items-center justify-between p-3.5 bg-card"
                                        >
                                            <span className="font-black text-foreground text-sm">
                                                {pm.entity_name}
                                            </span>
                                            <span
                                                className={cn(
                                                    'font-black text-base font-number',
                                                    Number(pm.balance) >= 0
                                                        ? 'text-success'
                                                        : 'text-destructive-text'
                                                )}
                                            >
                                                {formatMoney(pm.balance)} {CURRENCY_LABEL}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </SpatialCard>
                        </div>

                        <StockEquationCard
                            rows={stockRows}
                            stockValueLabel="إجمالي قيمة المخزون النهائي المحفوظ (بسعر التكلفة)"
                            balancedText="جميع كميات المخزون متوازنة ومطابقة تماماً."
                            mismatchWarningText="تنبيه: تم تسجيل فرق في كميات بعض المنتجات أثناء الإقفال."
                        />
                    </div>
                    );
                })()}
            </div>
        </AppShell>
    );
}
