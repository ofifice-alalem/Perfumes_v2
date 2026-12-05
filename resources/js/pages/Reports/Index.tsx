import React, { useMemo, useState } from 'react';
import { Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { AdminFlashAlert, AdminKpiCard } from '@/components/admin';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { matchesSearchText } from '@/lib/textUtils';
import { cn } from '@/lib/utils';
import {
  TrendingUp,
  Activity,
  Users,
  Truck,
  BarChart2,
  ShoppingBag,
  RotateCcw,
  ClipboardCheck,
  Archive,
  DollarSign,
  ChevronLeft,
  Search,
  X,
  Wallet,
  Boxes,
} from 'lucide-react';

type ReportCategoryKey = 'all' | 'finance' | 'trade' | 'inventory' | 'debts';

interface ReportStats {
  todaySales: number;
  todayCount: number;
  monthSales: number;
  monthPurchases: number;
  customerReceivables: number;
  supplierPayables: number;
  lowStockCount: number;
  productsCount: number;
  inventoryLogsCount: number;
}

interface ReportsIndexProps {
  stats?: ReportStats;
  flash?: { success?: string; error?: string };
}

interface ReportDefinition {
  href: string;
  category: Exclude<ReportCategoryKey, 'all'>;
  categoryLabel: string;
  accent: 'primary' | 'success' | 'warning' | 'info';
  icon: React.ReactNode;
  label: string;
  desc: string;
  getBadge?: (stats: ReportStats) => { text: string; tone: 'warning' | 'primary' | 'success' } | null;
}

const REPORT_CATEGORIES: { key: ReportCategoryKey; label: string }[] = [
  { key: 'all', label: 'جميع التقارير' },
  { key: 'finance', label: 'الأرباح والمالية' },
  { key: 'trade', label: 'المبيعات والمشتريات' },
  { key: 'inventory', label: 'المخزون والجرد' },
  { key: 'debts', label: 'الذمم والديون' },
];

const REPORTS: ReportDefinition[] = [
  {
    href: '/reports/profit-analysis',
    category: 'finance',
    categoryLabel: 'الأرباح والمالية',
    accent: 'success',
    icon: <DollarSign className="w-6 h-6" />,
    label: 'تحليل الأرباح الشامل',
    desc: 'تحليل صافي الربح الشهري واليومي للمتجر وأرباح الأصناف مقارنة بالتكلفة',
  },
  {
    href: '/reports/sales',
    category: 'trade',
    categoryLabel: 'المبيعات والمشتريات',
    accent: 'primary',
    icon: <TrendingUp className="w-6 h-6" />,
    label: 'تقارير المبيعات',
    desc: 'تحليل المبيعات اليومي والشهري والسنوي ووسائل الدفع وفواتير العملاء',
    getBadge: (s) =>
      s.todayCount > 0 ? { text: `${s.todayCount} اليوم`, tone: 'primary' } : null,
  },
  {
    href: '/reports/purchases',
    category: 'trade',
    categoryLabel: 'المبيعات والمشتريات',
    accent: 'info',
    icon: <ShoppingBag className="w-6 h-6" />,
    label: 'تقارير المشتريات',
    desc: 'تحليل المشتريات والمدفوعات ومستندات التوريد للموردين حسب الفترة',
  },
  {
    href: '/reports/returns',
    category: 'trade',
    categoryLabel: 'المبيعات والمشتريات',
    accent: 'warning',
    icon: <RotateCcw className="w-6 h-6" />,
    label: 'تقارير المرتجعات',
    desc: 'متابعة مرتجعات العملاء والموردين وتفاصيل الأصناف المرجعة مقارنة بالمبيعات',
  },
  {
    href: '/reports/stock-status',
    category: 'inventory',
    categoryLabel: 'المخزون والجرد',
    accent: 'warning',
    icon: <Boxes className="w-6 h-6" />,
    label: 'المخزون الحالي',
    desc: 'حالة المخزون التفصيلية وتكلفة الشراء وتنبيهات الحد الأدنى والأرصدة',
    getBadge: (s) =>
      s.lowStockCount > 0 ? { text: `${s.lowStockCount} نواقص`, tone: 'warning' } : null,
  },
  {
    href: '/reports/product-movement',
    category: 'inventory',
    categoryLabel: 'المخزون والجرد',
    accent: 'primary',
    icon: <Activity className="w-6 h-6" />,
    label: 'حركة المنتج',
    desc: 'تتبع حركة دخول وخروج المخزون لمنتج محدد من بداية الفترة حتى الرصيد الحالي',
  },
  {
    href: '/reports/inventory-count',
    category: 'inventory',
    categoryLabel: 'المخزون والجرد',
    accent: 'success',
    icon: <ClipboardCheck className="w-6 h-6" />,
    label: 'نموذج الجرد الفعلي',
    desc: 'تصدير أو إدخال الجرد الفعلي بالمطابقة مع النظام وتسوية الفروقات',
  },
  {
    href: '/inventory-logs',
    category: 'inventory',
    categoryLabel: 'المخزون والجرد',
    accent: 'info',
    icon: <Archive className="w-6 h-6" />,
    label: 'أرشيف الجرد',
    desc: 'عرض سجل عمليات الجرد المعتمدة سابقاً ومراجعة الفروقات وطباعة PDF',
    getBadge: (s) =>
      s.inventoryLogsCount > 0 ? { text: `${s.inventoryLogsCount} سجل`, tone: 'primary' } : null,
  },
  {
    href: '/reports/customer-aging',
    category: 'debts',
    categoryLabel: 'الذمم والديون',
    accent: 'warning',
    icon: <Users className="w-6 h-6" />,
    label: 'ديون وأعمار ذمم العملاء',
    desc: 'تصنيف المستحقات المالية على العملاء حسب العمر الزمني وحركة السداد',
  },
  {
    href: '/reports/supplier-aging',
    category: 'debts',
    categoryLabel: 'الذمم والديون',
    accent: 'info',
    icon: <Truck className="w-6 h-6" />,
    label: 'ديون وأعمار ذمم الموردين',
    desc: 'تصنيف الالتزامات المالية المستحقة للموردين حسب العمر الزمني وكشوف الحساب',
  },
];

const ACCENT_CLASSES: Record<ReportDefinition['accent'], string> = {
  primary: 'bg-primary/15 text-primary border-primary/25',
  success: 'bg-success/15 text-success border-success/25',
  warning: 'bg-warning/15 text-warning border-warning/25',
  info: 'bg-info/15 text-info border-info/25',
};

const BADGE_CLASSES: Record<'warning' | 'primary' | 'success', string> = {
  warning: 'bg-warning/15 text-warning border-warning/30',
  primary: 'bg-primary/15 text-primary border-primary/25',
  success: 'bg-success/15 text-success border-success/25',
};

export default function ReportsIndex({ stats, flash }: ReportsIndexProps) {
  const [activeCategory, setActiveCategory] = useState<ReportCategoryKey>('all');
  const [search, setSearch] = useState('');

  const safeStats: ReportStats = stats ?? {
    todaySales: 0,
    todayCount: 0,
    monthSales: 0,
    monthPurchases: 0,
    customerReceivables: 0,
    supplierPayables: 0,
    lowStockCount: 0,
    productsCount: 0,
    inventoryLogsCount: 0,
  };

  const filteredReports = useMemo(() => {
    return REPORTS.filter((report) => {
      if (activeCategory !== 'all' && report.category !== activeCategory) return false;
      if (
        search.trim() &&
        !matchesSearchText(report.label, search) &&
        !matchesSearchText(report.desc, search) &&
        !matchesSearchText(report.categoryLabel, search)
      ) {
        return false;
      }
      return true;
    });
  }, [activeCategory, search]);

  return (
    <AppShell pageTitle="التقارير التحليلية والمالية">
      <div className="flex flex-col gap-5 modern:gap-4" dir="rtl">
        <AdminFlashAlert flash={flash} />

        {/* Page Header + Search */}
        <SpatialCard hideHeader>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 modern:w-11 modern:h-11 rounded-control bg-primary/15 border border-primary/25 text-primary flex items-center justify-center shrink-0">
                <BarChart2 className="w-6 h-6 modern:w-5 modern:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-xl sm:text-2xl modern:text-xl font-black text-foreground">
                    التقارير التحليلية والمالية
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-badge bg-primary/15 text-primary border border-primary/25 font-number font-black text-xs">
                    {REPORTS.length} تقارير
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-muted-foreground mt-0.5">
                  مركز موحد لمتابعة أداء المتجر، الأرباح، المخزون، المبيعات، والذمم
                </p>
              </div>
            </div>

            {/* Live Search Box */}
            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-muted-foreground absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ابحث عن تقرير..."
                className="spatial-input w-full h-11 modern:h-10 rounded-control pr-10 pl-9 text-sm font-bold"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 rounded-badge text-muted-foreground hover:text-foreground hover:bg-surface-subtle cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </SpatialCard>

        {/* Live Overview KPIs */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 modern:gap-3">
          <AdminKpiCard
            title="مبيعات اليوم"
            value={formatMoney(safeStats.todaySales)}
            unit={CURRENCY_LABEL}
            icon={<TrendingUp className="w-4 h-4 text-primary" />}
            highlightColor="text-primary"
            subtitle={`${safeStats.todayCount} فاتورة مبيعات اليوم`}
          />
          <AdminKpiCard
            title="مبيعات الشهر الحالي"
            value={formatMoney(safeStats.monthSales)}
            unit={CURRENCY_LABEL}
            icon={<Wallet className="w-4 h-4 text-success" />}
            highlightColor="text-success"
            subtitle={`المشتريات: ${formatMoney(safeStats.monthPurchases)} ${CURRENCY_LABEL}`}
          />
          <AdminKpiCard
            title="نواقص المخزون"
            value={safeStats.lowStockCount}
            unit="صنف"
            icon={<Boxes className="w-4 h-4 text-warning" />}
            highlightColor={safeStats.lowStockCount > 0 ? 'text-warning' : 'text-success'}
            subtitle={`من إجمالي ${safeStats.productsCount} صنف مسجل`}
          />
          <AdminKpiCard
            title="ذمم العملاء"
            value={formatMoney(safeStats.customerReceivables)}
            unit={CURRENCY_LABEL}
            icon={<Users className="w-4 h-4 text-info" />}
            highlightColor="text-foreground"
            subtitle={`ديون الموردين: ${formatMoney(safeStats.supplierPayables)} ${CURRENCY_LABEL}`}
          />
        </div>

        {/* Category Filter Bar */}
        <SpatialCard hideHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              {REPORT_CATEGORIES.map((cat) => {
                const isActive = activeCategory === cat.key;
                const count =
                  cat.key === 'all'
                    ? REPORTS.length
                    : REPORTS.filter((r) => r.category === cat.key).length;

                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setActiveCategory(cat.key)}
                    className={cn(
                      'inline-flex items-center gap-2 px-4 py-2 modern:py-1.5 rounded-control text-sm font-black border transition-all cursor-pointer active:scale-95',
                      isActive
                        ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                        : 'legacy:bg-black/[0.03] dark:legacy:bg-white/[0.05] legacy:border-black/15 dark:legacy:border-white/15 modern:bg-surface-subtle modern:border-borderSubtle text-foreground hover:border-primary/40'
                    )}
                  >
                    <span>{cat.label}</span>
                    <span
                      className={cn(
                        'px-1.5 py-0.5 rounded-badge font-number text-[11px] font-black',
                        isActive
                          ? 'bg-primary-foreground/20 text-primary-foreground'
                          : 'bg-card border border-borderSubtle text-muted-foreground'
                      )}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <span className="text-xs font-bold text-muted-foreground font-number">
              عرض {filteredReports.length} من أصل {REPORTS.length}
            </span>
          </div>
        </SpatialCard>

        {/* Reports Grid */}
        {filteredReports.length === 0 ? (
          <SpatialCard hideHeader>
            <div className="py-14 text-center flex flex-col items-center gap-3">
              <div className="w-12 h-12 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                <Search className="w-6 h-6" />
              </div>
              <p className="text-base font-black text-muted-foreground">
                لا توجد تقارير مطابقة للبحث الحالي
              </p>
            </div>
          </SpatialCard>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredReports.map((r) => {
              const dynamicBadge = r.getBadge?.(safeStats);

              return (
                <Link
                  key={r.href}
                  href={r.href}
                  className={cn(
                    'group rounded-card p-5 sm:p-6 transition-all duration-200 flex flex-col justify-between gap-5 cursor-pointer active:scale-[0.99] shadow-sm hover:shadow-lg',
                    'legacy:bg-white/85 dark:legacy:bg-white/[0.05] legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20',
                    'modern:bg-card modern:border modern:border-borderSubtle hover:border-primary/50'
                  )}
                >
                  <div className="flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div
                        className={cn(
                          'w-12 h-12 rounded-control border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105',
                          ACCENT_CLASSES[r.accent]
                        )}
                      >
                        {r.icon}
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap justify-end">
                        {dynamicBadge && (
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-badge border font-number text-[11px] font-black',
                              BADGE_CLASSES[dynamicBadge.tone]
                            )}
                          >
                            {dynamicBadge.text}
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-badge legacy:bg-black/[0.04] dark:legacy:bg-white/[0.08] modern:bg-surface-subtle border border-borderSubtle text-[11px] font-bold text-muted-foreground">
                          {r.categoryLabel}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <h3 className="text-lg font-black text-foreground group-hover:text-primary transition-colors">
                        {r.label}
                      </h3>
                      <p className="text-xs sm:text-sm font-bold text-muted-foreground leading-relaxed">
                        {r.desc}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle flex items-center justify-between">
                    <span className="text-xs font-black text-muted-foreground group-hover:text-primary transition-colors">
                      عرض التقرير التفصيلي
                    </span>
                    <span className="w-8 h-8 legacy:rounded-full modern:rounded-control bg-surface-subtle border border-borderSubtle text-muted-foreground group-hover:bg-primary group-hover:text-primary-foreground group-hover:border-primary flex items-center justify-center transition-all group-hover:-translate-x-0.5">
                      <ChevronLeft className="w-4 h-4" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
