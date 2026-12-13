import React, { useMemo, useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { ExportButton } from '@/components/ui/ExportButton';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  TrendingUp,
  Search,
  FileText,
  ChevronLeft,
  SlidersHorizontal,
  ArrowRight,
  Wallet,
  Package,
  Minimize2,
} from 'lucide-react';
import { ProfitFilterDrawer } from './components/ProfitFilterDrawer';

interface Category {
  id: number;
  name: string;
}
interface Product {
  id: number;
  name: string;
}

interface DailyProfit {
  date: string;
  sales: number;
  returns: number;
  net_sales: number;
  profit: number;
}

interface MonthlyProfit {
  month: string;
  sales: number;
  returns: number;
  net_sales: number;
  profit: number;
  days: DailyProfit[];
}

interface ProfitSummary {
  total_profit: number;
  monthly: MonthlyProfit[];
  daily: DailyProfit[];
  included_products: Product[];
}

interface ProductStock {
  id: number;
  name: string;
  category: string;
  unit: string;
  stock: number;
  total_purchased: number | null;
  total_sold: number | null;
  total_wasted: number | null;
  total_return_in: number | null;
  avg_return_in_price: number | null;
  total_return_out: number | null;
  avg_return_out_price: number | null;
  net_sale_qty: number | null;
  avg_purchase_cost: number | null;
  avg_sale_price: number | null;
  profit: number | null;
}

interface Props {
  profitSummary: ProfitSummary;
  stockProfitData: ProductStock[];
  categories: Category[];
  products: Product[];
  filters: {
    dateFrom?: string;
    dateTo?: string;
    stockDateFrom?: string;
    stockDateTo?: string;
    stockCategoryId?: number | null;
    productIds?: number[];
    stockProductIds?: number[];
    searchName?: string;
    stockSearchName?: string;
    activeTab?: 'daily' | 'stock_profit';
  };
  hasDailySearched: boolean;
  hasStockSearched: boolean;
}

function fmtOpt(n: number | null): string {
  if (n === null || n === undefined) return '—';
  return formatQuantity(n);
}

export default function ProfitAnalysis({
  profitSummary,
  stockProfitData,
  categories,
  products,
  filters,
  hasDailySearched,
  hasStockSearched,
}: Props) {
  const [activeTab, setActiveTab] = useState<'daily' | 'stock_profit'>(
    filters.activeTab ?? 'daily'
  );
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Tab 1 filters
  const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
  const [dateTo, setDateTo] = useState(filters.dateTo ?? '');
  const initMultiSearch = [
    ...(filters.productIds?.map(String) || []),
    ...(filters.searchName ? filters.searchName.split(',') : []),
  ].filter(Boolean);
  const [multiSearch, setMultiSearch] = useState<string[]>(initMultiSearch);

  // Tab 2 filters
  const [stockDateFrom, setStockDateFrom] = useState(filters.stockDateFrom ?? '');
  const [stockDateTo, setStockDateTo] = useState(filters.stockDateTo ?? '');
  const [stockCategoryId, setStockCategoryId] = useState(
    filters.stockCategoryId ? String(filters.stockCategoryId) : ''
  );
  const initStockMultiSearch = [
    ...(filters.stockProductIds?.map(String) || []),
    ...(filters.stockSearchName ? filters.stockSearchName.split(',') : []),
  ].filter(Boolean);
  const [stockMultiSearch, setStockMultiSearch] = useState<string[]>(initStockMultiSearch);
  const [compactView, setCompactView] = useState(false);
  const [stockPage, setStockPage] = useState(1);
  const stockPerPage = 50;

  const displayData = useMemo(() => {
    const base = compactView
      ? stockProfitData.filter((p) => p.avg_sale_price !== null)
      : [...stockProfitData];

    return base.sort((a, b) => {
      if (a.profit === null && b.profit === null) return 0;
      if (a.profit === null) return 1;
      if (b.profit === null) return -1;
      return Number(b.profit) - Number(a.profit);
    });
  }, [stockProfitData, compactView]);
  const totalStockPages = Math.max(1, Math.ceil(displayData.length / stockPerPage));
  const safeStockPage = Math.min(stockPage, totalStockPages);
  const paginatedStockData = displayData.slice(
    (safeStockPage - 1) * stockPerPage,
    safeStockPage * stockPerPage
  );

  const activeFilterCount =
    activeTab === 'daily'
      ? (dateFrom ? 1 : 0) + (dateTo ? 1 : 0) + (multiSearch.length ? 1 : 0)
      : (stockDateFrom ? 1 : 0) +
        (stockDateTo ? 1 : 0) +
        (stockCategoryId ? 1 : 0) +
        (stockMultiSearch.length ? 1 : 0) +
        (compactView ? 1 : 0);

  function toggleExpand(month: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(month) ? next.delete(month) : next.add(month);
      return next;
    });
  }

  function searchDaily() {
    const pIds = multiSearch.filter((v) => !isNaN(Number(v)));
    const sNames = multiSearch.filter((v) => isNaN(Number(v)));
    const stockPIds = stockMultiSearch.filter((v) => !isNaN(Number(v)));
    const stockSNames = stockMultiSearch.filter((v) => isNaN(Number(v)));

    const query: Record<string, string | number | undefined> = {
      daily_ran: 1,
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      product_ids: pIds.length ? pIds.join(',') : undefined,
      search_name: sNames.length ? sNames.join(',') : undefined,
      active_tab: 'daily',
    };

    if (hasStockSearched) {
      query.stock_ran = 1;
      query.stock_date_from = stockDateFrom || undefined;
      query.stock_date_to = stockDateTo || undefined;
      query.stock_category_id = stockCategoryId || undefined;
      query.stock_product_ids = stockPIds.length ? stockPIds.join(',') : undefined;
      query.stock_search_name = stockSNames.length ? stockSNames.join(',') : undefined;
    }

    router.get('/reports/profit-analysis', query, { preserveScroll: true });
  }

  function resetDaily() {
    setDateFrom('');
    setDateTo('');
    setMultiSearch([]);
    const query: Record<string, string | number | undefined> = {
      active_tab: 'daily',
    };
    if (hasStockSearched) {
      query.stock_ran = 1;
      query.stock_date_from = stockDateFrom || undefined;
      query.stock_date_to = stockDateTo || undefined;
      query.stock_category_id = stockCategoryId || undefined;
      query.stock_product_ids =
        stockMultiSearch.filter((v) => !isNaN(Number(v))).join(',') || undefined;
      query.stock_search_name =
        stockMultiSearch.filter((v) => isNaN(Number(v))).join(',') || undefined;
    }
    router.get('/reports/profit-analysis', query);
  }

  function searchStock() {
    setStockPage(1);
    const pIds = multiSearch.filter((v) => !isNaN(Number(v)));
    const sNames = multiSearch.filter((v) => isNaN(Number(v)));
    const stockPIds = stockMultiSearch.filter((v) => !isNaN(Number(v)));
    const stockSNames = stockMultiSearch.filter((v) => isNaN(Number(v)));

    const query: Record<string, string | number | undefined> = {
      stock_ran: 1,
      stock_date_from: stockDateFrom || undefined,
      stock_date_to: stockDateTo || undefined,
      stock_category_id: stockCategoryId || undefined,
      stock_product_ids: stockPIds.length ? stockPIds.join(',') : undefined,
      stock_search_name: stockSNames.length ? stockSNames.join(',') : undefined,
      active_tab: 'stock_profit',
    };

    if (hasDailySearched) {
      query.daily_ran = 1;
      query.date_from = dateFrom || undefined;
      query.date_to = dateTo || undefined;
      query.product_ids = pIds.length ? pIds.join(',') : undefined;
      query.search_name = sNames.length ? sNames.join(',') : undefined;
    }

    router.get('/reports/profit-analysis', query, { preserveScroll: true });
  }

  function resetStock() {
    setStockDateFrom('');
    setStockDateTo('');
    setStockCategoryId('');
    setStockMultiSearch([]);
    setCompactView(false);
    setStockPage(1);
    const query: Record<string, string | number | undefined> = {
      active_tab: 'stock_profit',
    };
    if (hasDailySearched) {
      query.daily_ran = 1;
      query.date_from = dateFrom || undefined;
      query.date_to = dateTo || undefined;
      query.product_ids = multiSearch.filter((v) => !isNaN(Number(v))).join(',') || undefined;
      query.search_name = multiSearch.filter((v) => isNaN(Number(v))).join(',') || undefined;
    }
    router.get('/reports/profit-analysis', query);
  }

  function buildDailyExportUrl(format: 'excel' | 'pdf') {
    const pIds = multiSearch.filter((v) => !isNaN(Number(v)));
    const sNames = multiSearch.filter((v) => isNaN(Number(v)));

    const p = new URLSearchParams();
    if (dateFrom) p.set('date_from', dateFrom);
    if (dateTo) p.set('date_to', dateTo);
    if (pIds.length) p.set('product_ids', pIds.join(','));
    if (sNames.length) p.set('search_name', sNames.join(','));
    return `/reports/profit-analysis/${format}?${p.toString()}`;
  }

  function buildStockExportUrl(format: 'excel' | 'pdf') {
    const stockPIds = stockMultiSearch.filter((v) => !isNaN(Number(v)));
    const stockSNames = stockMultiSearch.filter((v) => isNaN(Number(v)));

    const p = new URLSearchParams();
    if (stockCategoryId) p.set('category_id', stockCategoryId);
    if (stockDateFrom) p.set('date_from', stockDateFrom);
    if (stockDateTo) p.set('date_to', stockDateTo);
    if (stockPIds.length) p.set('product_ids', stockPIds.join(','));
    if (stockSNames.length) p.set('search_name', stockSNames.join(','));
    p.set('show_purchased', '1');
    p.set('show_sold', '1');
    p.set('show_wasted', '1');
    if (compactView) p.set('compact_view', '1');
    return `/reports/stock-status/${format}?${p.toString()}`;
  }

  const dailyNetSalesTotal = profitSummary.monthly.reduce((a, b) => a + b.net_sales, 0);
  const stockTotalProfit = displayData.reduce((sum, p) => sum + (p.profit ?? 0), 0);

  return (
    <AppShell pageTitle="تحليل الأرباح الشامل">
      <div className="flex flex-col gap-5 modern:gap-4" dir="rtl">
        {/* Top Header */}
        <SpatialCard hideHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <Link
                href="/reports"
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                  'modern:h-10 modern:w-10 modern:px-0 shrink-0'
                )}
                title="العودة إلى التقارير"
                aria-label="العودة إلى التقارير"
              >
                <ArrowRight className="w-5 h-5 modern:w-4 modern:h-4" />
              </Link>
              <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                <TrendingUp className="w-6 h-6 modern:w-5 modern:h-5" />
              </div>
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl modern:text-xl font-black text-foreground truncate">
                  تحليل الأرباح الشامل
                </h1>
                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5 truncate">
                  تحليل تفصيلي لصافي الأرباح الشهري واليومي وأرباح المنتجات
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              {activeTab === 'stock_profit' && hasStockSearched && (
                <button
                  type="button"
                  onClick={() => {
                    setCompactView((v) => !v);
                    setStockPage(1);
                  }}
                  className={cn(
                    buttonVariants({
                      variant: compactView ? 'dashboard-soft' : 'dashboard-secondary',
                      size: 'dashboard-sm',
                    }),
                    'cursor-pointer'
                  )}
                >
                  <Minimize2 className="w-4 h-4" />
                  <span>عرض مختصر للربح</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setIsFilterOpen(true)}
                className={cn(
                  buttonVariants({
                    variant: activeFilterCount > 0 ? 'dashboard-soft' : 'dashboard-primary',
                    size: 'dashboard-sm',
                  }),
                  'cursor-pointer'
                )}
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>تصفية وفلترة</span>
                {activeFilterCount > 0 && (
                  <span className="px-2 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-xs font-black">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </SpatialCard>

        {/* Tab Switcher */}
        <SpatialCard hideHeader>
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={cn(
                'inline-flex items-center gap-2.5 px-5 py-2.5 modern:py-2 rounded-control font-black text-sm sm:text-base transition-all cursor-pointer border',
                activeTab === 'daily'
                  ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                  : 'legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-surface-subtle modern:border-borderSubtle text-foreground hover:border-primary/40'
              )}
            >
              <TrendingUp className="w-4 h-4" />
              <span>التحليل اليومي للمبيعات والربح</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stock_profit')}
              className={cn(
                'inline-flex items-center gap-2.5 px-5 py-2.5 modern:py-2 rounded-control font-black text-sm sm:text-base transition-all cursor-pointer border',
                activeTab === 'stock_profit'
                  ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                  : 'legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-surface-subtle modern:border-borderSubtle text-foreground hover:border-primary/40'
              )}
            >
              <Package className="w-4 h-4" />
              <span>تقرير أرباح المنتجات (بالتاريخ)</span>
            </button>
          </div>
        </SpatialCard>

        {/* Tab 1: Daily Profit Analysis */}
        {activeTab === 'daily' && (
          <div className="flex flex-col gap-5 modern:gap-4">
            {!hasDailySearched ? (
              <SpatialCard hideHeader>
                <div className="py-14 px-4 flex flex-col items-center justify-center gap-4 text-center">
                  <div className="w-16 h-16 rounded-card bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                    <Search className="w-8 h-8" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-black text-xl text-foreground">
                      الرجاء تحديد الفلاتر وعرض التقرير
                    </h2>
                    <p className="text-sm font-bold text-muted-foreground max-w-md">
                      اضغط على «تصفية وفلترة» لتحديد الفترة الزمنية أو المنتجات المطلوب تحليل أرباحها.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(true)}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                      'cursor-pointer mt-1'
                    )}
                  >
                    <SlidersHorizontal className="w-5 h-5" />
                    <span>فتح فلاتر البحث</span>
                  </button>
                </div>
              </SpatialCard>
            ) : (
              <>
                {/* Executive Summary Strip */}
                <SpatialCard hideHeader>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 modern:gap-3">
                    <div className="p-4 sm:p-5 rounded-control bg-primary/8 border border-primary/25 flex items-center gap-3.5">
                      <span className="w-11 h-11 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                        <Wallet className="w-5 h-5" />
                      </span>
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <span className="text-xs font-black text-primary">
                          صافي الربح للفترة المحددة
                        </span>
                        <div className="flex items-baseline gap-1.5 flex-wrap">
                          <span
                            className={cn(
                              'text-2xl sm:text-3xl modern:text-2xl font-number font-black',
                              profitSummary.total_profit >= 0 ? 'text-success' : 'text-destructive'
                            )}
                          >
                            {formatMoney(profitSummary.total_profit)}
                          </span>
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 rounded-control legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] modern:bg-surface-subtle border border-borderSubtle flex flex-col justify-center gap-1">
                      <span className="text-xs font-bold text-muted-foreground">
                        صافي المبيعات
                      </span>
                      <div className="flex items-baseline gap-1.5 flex-wrap">
                        <span className="text-2xl sm:text-3xl modern:text-2xl font-number font-black text-foreground">
                          {formatMoney(dailyNetSalesTotal)}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">
                          {CURRENCY_LABEL}
                        </span>
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 rounded-control legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] modern:bg-surface-subtle border border-borderSubtle flex flex-col justify-center gap-1">
                      <span className="text-xs font-bold text-muted-foreground">
                        عدد الأشهر المشمولة
                      </span>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl sm:text-3xl modern:text-2xl font-number font-black text-foreground">
                          {profitSummary.monthly.length}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">شهر</span>
                      </div>
                    </div>
                  </div>
                </SpatialCard>

                {/* Included Products */}
                {profitSummary.included_products && profitSummary.included_products.length > 0 && (
                  <SpatialCard
                    title={`المنتجات المشمولة في الحساب (${profitSummary.included_products.length})`}
                    icon={<FileText className="w-5 h-5 text-primary" />}
                  >
                    <div className="flex flex-wrap gap-2">
                      {profitSummary.included_products.map((p) => (
                        <span
                          key={p.id}
                          className="px-3 py-1 rounded-badge bg-primary/15 border border-primary/25 text-primary font-black text-xs sm:text-sm"
                        >
                          {p.name}
                        </span>
                      ))}
                    </div>
                  </SpatialCard>
                )}

                {/* Monthly & Daily Table */}
                <SpatialCard
                  title={`التفصيل الشهري للأرباح (${profitSummary.monthly.length} شهر)`}
                  icon={<TrendingUp className="w-5 h-5 text-primary" />}
                  action={
                    <div className="flex items-center gap-2">
                      <ExportButton href={buildDailyExportUrl('excel')} format="excel" />
                      <ExportButton href={buildDailyExportUrl('pdf')} format="pdf" />
                    </div>
                  }
                >
                  {profitSummary.monthly.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-14 text-muted-foreground gap-2">
                      <TrendingUp className="w-10 h-10 opacity-40" />
                      <p className="font-bold text-base">لا توجد مبيعات في هذه الفترة</p>
                    </div>
                  ) : (
                    <DashboardDataTable
                      minWidthClass="min-w-[680px]"
                      headerRow={
                        <>
                          <th className="p-4 modern:px-4 modern:py-3 text-start">الشهر</th>
                          <th className="p-4 modern:px-4 modern:py-3 text-center">صافي المبيعات</th>
                          <th className="p-4 modern:px-4 modern:py-3 text-center">الربح</th>
                          <th className="p-4 modern:px-4 modern:py-3 text-center">التفاصيل</th>
                        </>
                      }
                    >
                      {profitSummary.monthly.map((m) => (
                        <React.Fragment key={m.month}>
                          <tr className="hover:bg-primary/5 transition-colors border-b border-borderSubtle">
                            <td className="p-4 modern:px-4 modern:py-3 font-number font-black text-foreground text-base">
                              {m.month}
                            </td>
                            <td className="p-4 modern:px-4 modern:py-3 text-center font-number font-black text-foreground text-base whitespace-nowrap">
                              {formatMoney(m.net_sales)}{' '}
                              <span className="text-xs font-bold text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </td>
                            <td
                              className={cn(
                                'p-4 modern:px-4 modern:py-3 text-center font-number font-black text-base whitespace-nowrap',
                                m.profit >= 0 ? 'text-success' : 'text-destructive'
                              )}
                            >
                              {formatMoney(m.profit)}{' '}
                              <span className="text-xs font-bold text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </td>
                            <td className="p-4 modern:px-4 modern:py-3 text-center">
                              <button
                                type="button"
                                onClick={() => toggleExpand(m.month)}
                                className={cn(
                                  buttonVariants({
                                    variant: expanded.has(m.month)
                                      ? 'dashboard-primary'
                                      : 'dashboard-soft',
                                    size: 'dashboard-xs',
                                  }),
                                  'cursor-pointer mx-auto'
                                )}
                              >
                                <ChevronLeft
                                  className={cn(
                                    'w-4 h-4 transition-transform',
                                    expanded.has(m.month) && '-rotate-90'
                                  )}
                                />
                                <span>{expanded.has(m.month) ? 'إخفاء الأيام' : 'عرض الأيام'}</span>
                              </button>
                            </td>
                          </tr>

                          {expanded.has(m.month) && (
                            <tr>
                              <td
                                colSpan={4}
                                className="p-4 legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] modern:bg-surface-subtle border-b border-borderSubtle"
                              >
                                <DashboardDataTable
                                  minWidthClass="min-w-full"
                                  headerRow={
                                    <>
                                      <th className="py-3 px-4 text-start">التاريخ</th>
                                      <th className="py-3 px-4 text-center">المبيعات</th>
                                      <th className="py-3 px-4 text-center text-warning">
                                        المرتجعات
                                      </th>
                                      <th className="py-3 px-4 text-center">صافي البيع</th>
                                      <th className="py-3 px-4 text-center">الربح</th>
                                    </>
                                  }
                                >
                                  {m.days.map((d, i) => (
                                    <tr
                                      key={i}
                                      className="hover:bg-primary/5 border-b border-borderSubtle last:border-none"
                                    >
                                      <td
                                        className="py-3 px-4 font-number font-bold text-foreground text-sm"
                                        dir="ltr"
                                      >
                                        {d.date}
                                      </td>
                                      <td className="py-3 px-4 text-center font-number font-bold text-foreground text-sm">
                                        {formatMoney(d.sales)}
                                      </td>
                                      <td className="py-3 px-4 text-center font-number font-bold text-warning text-sm">
                                        {formatMoney(d.returns)}
                                      </td>
                                      <td className="py-3 px-4 text-center font-number font-black text-foreground text-sm">
                                        {formatMoney(d.net_sales)}
                                      </td>
                                      <td
                                        className={cn(
                                          'py-3 px-4 text-center font-number font-black text-sm',
                                          d.profit >= 0 ? 'text-success' : 'text-destructive'
                                        )}
                                      >
                                        {formatMoney(d.profit)}
                                      </td>
                                    </tr>
                                  ))}
                                </DashboardDataTable>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}

                      {/* Total Row */}
                      <tr className="legacy:bg-black/[0.04] dark:legacy:bg-white/[0.06] modern:bg-surface-subtle font-black text-base border-t-2 border-borderSubtle">
                        <td className="p-4 text-muted-foreground">الإجمالي العام</td>
                        <td className="p-4 text-center font-number text-foreground whitespace-nowrap">
                          {formatMoney(dailyNetSalesTotal)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </td>
                        <td
                          className={cn(
                            'p-4 text-center font-number whitespace-nowrap',
                            profitSummary.total_profit >= 0 ? 'text-success' : 'text-destructive'
                          )}
                        >
                          {formatMoney(profitSummary.total_profit)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </td>
                        <td />
                      </tr>
                    </DashboardDataTable>
                  )}
                </SpatialCard>
              </>
            )}
          </div>
        )}

        {/* Tab 2: Stock Product Profit */}
        {activeTab === 'stock_profit' && (
          <div className="flex flex-col gap-5 modern:gap-4">
            {!hasStockSearched ? (
              <SpatialCard hideHeader>
                <div className="py-14 px-4 flex flex-col items-center justify-center gap-4 text-center">
                  <div className="w-16 h-16 rounded-card bg-primary/10 border border-primary/25 flex items-center justify-center text-primary">
                    <Search className="w-8 h-8" />
                  </div>
                  <div className="space-y-1">
                    <h2 className="font-black text-xl text-foreground">
                      الرجاء تحديد الفلاتر وعرض التقرير
                    </h2>
                    <p className="text-sm font-bold text-muted-foreground max-w-md">
                      اضغط على «تصفية وفلترة» لتحديد الفترة أو التصنيف أو المنتجات المطلوب تحليل أرباحها.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsFilterOpen(true)}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                      'cursor-pointer mt-1'
                    )}
                  >
                    <SlidersHorizontal className="w-5 h-5" />
                    <span>فتح فلاتر البحث</span>
                  </button>
                </div>
              </SpatialCard>
            ) : (
              <>
                {/* Executive Summary Strip */}
                <SpatialCard hideHeader>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-control bg-primary/8 border border-primary/25">
                    <div className="flex items-center gap-3.5">
                      <span className="w-12 h-12 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                        <Wallet className="w-6 h-6" />
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs sm:text-sm font-black text-primary">
                          إجمالي ربح المنتجات المحددة
                        </span>
                        <div className="flex items-baseline gap-2">
                          <span
                            className={cn(
                              'text-3xl sm:text-4xl modern:text-3xl font-number font-black',
                              stockTotalProfit >= 0 ? 'text-success' : 'text-destructive'
                            )}
                          >
                            {formatMoney(stockTotalProfit)}
                          </span>
                          <span className="text-sm font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 border-t sm:border-t-0 sm:border-r border-primary/20 pt-3 sm:pt-0 sm:pr-6">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-xs font-bold text-muted-foreground">
                          المنتجات المعروضة
                        </span>
                        <span className="text-xl sm:text-2xl font-number font-black text-foreground">
                          {displayData.length}{' '}
                          <span className="text-xs font-bold text-muted-foreground">صنف</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </SpatialCard>

                {/* Product Profit Table */}
                <SpatialCard
                  title={`تقرير أرباح المنتجات (${displayData.length})`}
                  icon={<Package className="w-5 h-5 text-primary" />}
                  action={
                    <div className="flex items-center gap-2">
                      <ExportButton href={buildStockExportUrl('excel')} format="excel" />
                      <ExportButton href={buildStockExportUrl('pdf')} format="pdf" />
                    </div>
                  }
                >
                  {displayData.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-14 text-muted-foreground gap-2">
                      <Package className="w-10 h-10 opacity-40" />
                      <p className="font-bold text-base">
                        لا توجد منتجات تطابق معايير البحث المحددة
                      </p>
                    </div>
                  ) : (
                    <>
                      <DashboardDataTable
                        minWidthClass="min-w-[900px]"
                        headerRow={
                          <>
                            {(compactView
                              ? ['المنتج', 'متوسط شراء', 'متوسط بيع', 'صافي كمية المبيعات', 'الربح']
                              : [
                                  'المنتج',
                                  'إجمالي المشتراه',
                                  'المخزون الحالي',
                                  'إجمالي المبيعات',
                                  'إجمالي التالف',
                                  'مرتجع مورد',
                                  'متوسط إرجاع المورد',
                                  'مرتجع زبائن',
                                  'متوسط إرجاع الزبائن',
                                  'متوسط شراء',
                                  'متوسط بيع',
                                  'الربح',
                                ]
                            ).map((h) => (
                              <th
                                key={h}
                                className="p-3.5 modern:px-3 modern:py-3 whitespace-nowrap text-start"
                              >
                                {h}
                              </th>
                            ))}
                          </>
                        }
                      >
                        {paginatedStockData.map((p) => (
                          <tr
                            key={p.id}
                            className="hover:bg-primary/5 transition-colors border-b border-borderSubtle last:border-none"
                          >
                            <td className="p-3.5 modern:px-3 modern:py-3 font-black text-foreground text-sm sm:text-base">
                              {p.name}
                            </td>
                            {compactView ? (
                              <>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-muted-foreground whitespace-nowrap">
                                  {fmtOpt(p.avg_purchase_cost)}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-muted-foreground whitespace-nowrap">
                                  {fmtOpt(p.avg_sale_price)}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-black text-primary whitespace-nowrap">
                                  {fmtOpt(p.net_sale_qty)} {p.unit}
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-primary whitespace-nowrap">
                                  {fmtOpt(p.total_purchased)} {p.unit}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-black text-foreground whitespace-nowrap">
                                  {fmtOpt(p.stock)} {p.unit}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-black text-success whitespace-nowrap">
                                  {fmtOpt(p.total_sold)} {p.unit}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-destructive whitespace-nowrap">
                                  {fmtOpt(p.total_wasted)} {p.unit}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-warning whitespace-nowrap">
                                  {fmtOpt(p.total_return_out)} {p.unit}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-muted-foreground whitespace-nowrap">
                                  {fmtOpt(p.avg_return_out_price)}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-warning whitespace-nowrap">
                                  {fmtOpt(p.total_return_in)} {p.unit}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-muted-foreground whitespace-nowrap">
                                  {fmtOpt(p.avg_return_in_price)}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-muted-foreground whitespace-nowrap">
                                  {fmtOpt(p.avg_purchase_cost)}
                                </td>
                                <td className="p-3.5 modern:px-3 modern:py-3 font-number font-bold text-muted-foreground whitespace-nowrap">
                                  {fmtOpt(p.avg_sale_price)}
                                </td>
                              </>
                            )}
                            <td className="p-3.5 modern:px-3 modern:py-3 font-number font-black whitespace-nowrap">
                              {p.profit !== null ? (
                                <span
                                  className={p.profit >= 0 ? 'text-success' : 'text-destructive'}
                                >
                                  {formatMoney(p.profit)} {CURRENCY_LABEL}
                                </span>
                              ) : (
                                <span className="text-muted-foreground/45">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </DashboardDataTable>

                      {/* Pagination */}
                      {totalStockPages > 1 && (
                        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 mt-4 border-t border-borderSubtle">
                          <div className="text-xs sm:text-sm font-bold text-muted-foreground font-number">
                            عرض {(safeStockPage - 1) * stockPerPage + 1} إلى{' '}
                            {Math.min(safeStockPage * stockPerPage, displayData.length)} من أصل{' '}
                            {displayData.length} منتج
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setStockPage((p) => Math.max(1, p - 1))}
                              disabled={safeStockPage === 1}
                              className={cn(
                                buttonVariants({
                                  variant: 'dashboard-secondary',
                                  size: 'dashboard-xs',
                                }),
                                'cursor-pointer disabled:opacity-40'
                              )}
                            >
                              السابق
                            </button>
                            <span className="text-sm font-number font-black text-primary px-2">
                              {safeStockPage} / {totalStockPages}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setStockPage((p) => Math.min(totalStockPages, p + 1))
                              }
                              disabled={safeStockPage === totalStockPages}
                              className={cn(
                                buttonVariants({
                                  variant: 'dashboard-secondary',
                                  size: 'dashboard-xs',
                                }),
                                'cursor-pointer disabled:opacity-40'
                              )}
                            >
                              التالي
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </SpatialCard>
              </>
            )}
          </div>
        )}
      </div>

      {/* Filter Drawer */}
      <ProfitFilterDrawer
        isOpen={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        activeTab={activeTab}
        products={products}
        categories={categories}
        dateFrom={dateFrom}
        setDateFrom={setDateFrom}
        dateTo={dateTo}
        setDateTo={setDateTo}
        multiSearch={multiSearch}
        setMultiSearch={setMultiSearch}
        onSearchDaily={searchDaily}
        onResetDaily={resetDaily}
        stockDateFrom={stockDateFrom}
        setStockDateFrom={setStockDateFrom}
        stockDateTo={stockDateTo}
        setStockDateTo={setStockDateTo}
        stockCategoryId={stockCategoryId}
        setStockCategoryId={setStockCategoryId}
        stockMultiSearch={stockMultiSearch}
        setStockMultiSearch={setStockMultiSearch}
        compactView={compactView}
        setCompactView={(val) => {
          setCompactView(val);
          setStockPage(1);
        }}
        onSearchStock={searchStock}
        onResetStock={resetStock}
      />
    </AppShell>
  );
}
