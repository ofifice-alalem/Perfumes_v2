import { usePage, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { buttonVariants } from '@/components/ui/button';
import {
  DashboardCard,
  DashboardKpiCard,
  MetricSummaryList,
  StatActionCard,
  StatusBadge,
  DashboardDataTable,
  LowStockAlertList,
} from '@/components/dashboard';
import { cn } from '@/lib/utils';
import {
  TrendingUp,
  Truck,
  Users,
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ShoppingCart,
  FileText,
  ChevronRight,
  PlusCircle,
  CheckCircle2,
} from 'lucide-react';

interface DailyStatRow {
  day: number;
  date: string;
  sales: number;
  received: number;
  due: number;
  returns: number;
  count: number;
}

interface DashboardProps {
  today: { sales: number; received: number; due: number; count: number };
  month: {
    sales: number;
    received: number;
    due: number;
    purchases_total: number;
    purchases_paid: number;
    purchases_due: number;
    losses: number;
  };
  debts: { customers: number; suppliers: number };
  recent_invoices: Array<{
    id: number;
    customer: string;
    total: number;
    paid: number;
    status: string;
    created_at: string;
  }>;
  low_stock: Array<{
    id: number;
    name: string;
    stock: number;
    min_stock: number;
    ratio: number;
  }>;
  daily_stats: DailyStatRow[];
}

const CURRENCY_LABEL = 'دينار';

function fmt(n: number | null | undefined): string {
  if (n === null || n === undefined) return '—';
  const isWhole = n % 1 === 0;
  return isWhole
    ? n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
    : n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function Dashboard() {
  const page = usePage();
  const { today, month, debts, recent_invoices, low_stock, daily_stats } =
    page.props as unknown as DashboardProps;
  const storeBranding = (page.props as { storeBranding?: { name?: string; logo?: string | null } })
    .storeBranding;
  const companyLogoSrc = storeBranding?.logo || '/images/taqniya-logo.png';

  const collectPct = today.sales > 0 ? Math.min((today.received / today.sales) * 100, 100) : 0;
  const duePct =
    today.sales > 0 && today.due > 0
      ? Math.min((today.due / today.sales) * 100, 100)
      : today.due > 0
        ? 100
        : 0;
  const monthCollectPct = month.sales > 0 ? ((month.received / month.sales) * 100).toFixed(1) : '0';
  const monthPurchPaidPct =
    month.purchases_total > 0 ? ((month.purchases_paid / month.purchases_total) * 100).toFixed(1) : '0';

  const latestDay = daily_stats[daily_stats.length - 1]?.day;

  return (
    <AppShell pageTitle="لوحة التحكم">
      <div className="flex flex-col gap-6 pb-20 modern:gap-4 modern:pb-12">
        {/* Top Header Banner */}
        <DashboardCard bodyClassName="p-4 sm:p-8 modern:p-4 modern:sm:p-5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3.5 sm:gap-6 modern:gap-3">
            <div className="flex items-center gap-3 sm:gap-5 modern:gap-3">
              <div className="w-11 h-11 sm:w-16 sm:h-16 rounded-control bg-surface-subtle border border-borderSubtle flex items-center justify-center p-1.5 sm:p-2 shrink-0 overflow-hidden modern:w-10 modern:h-10 modern:sm:w-14 modern:sm:h-14">
                <img
                  src={companyLogoSrc}
                  alt={storeBranding?.name || 'شعار الشركة'}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-lg sm:text-3xl font-black text-foreground tracking-tight modern:text-base modern:sm:text-xl">
                  لوحة التحكم الرئيسية
                </h1>
                <p className="hidden sm:block text-sm sm:text-base font-bold text-muted-foreground mt-1 modern:text-xs">
                  ملخص حركة المبيعات، التدفقات النقدية، المشتريات والديون اليوم والشهر الحالي
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 w-full md:w-auto">
              <Link
                href="/invoices/create"
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'flex-1 sm:flex-none !h-8 !px-2.5 !text-[11px] sm:!h-9 sm:!px-4 sm:!text-xs lg:!h-11 lg:!px-5 lg:!text-sm gap-1.5 lg:gap-2 modern:rounded-none modern:shadow-none modern:bg-primary modern:hover:bg-primary/90 modern:text-primary-foreground'
                )}
              >
                <PlusCircle className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
                <span>فاتورة بيع جديدة</span>
              </Link>
              <Link
                href="/reports/sales"
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                  'flex-1 sm:flex-none !h-8 !px-2.5 !text-[11px] sm:!h-9 sm:!px-4 sm:!text-xs lg:!h-11 lg:!px-5 lg:!text-sm gap-1.5 lg:gap-2 modern:rounded-none modern:shadow-none modern:bg-transparent modern:border modern:border-borderSubtle modern:hover:border-[#0270ab] modern:hover:text-[#0270ab]'
                )}
              >
                <FileText className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-primary modern:text-[#0270ab]" />
                <span>تقرير المبيعات</span>
              </Link>
            </div>
          </div>
        </DashboardCard>

        {/* Today Telemetry Metrics:
            - Modern theme: exact MIRAGE editorial single flat strip with hairline dividers & right accent bar (2x2 on mobile, 4x1 on desktop)
            - Legacy theme: classic 4 DashboardKpiCards (2x2 on mobile, 4x1 on desktop) */}
        <div className="hidden modern:grid grid-cols-2 lg:grid-cols-4 bg-transparent border border-black/15 dark:border-white/15 border-s-[3px] border-s-[#0270ab] dark:border-s-[#2ab4f5]">
          <div className="p-3.5 sm:p-5 border-b lg:border-b-0 border-e border-black/10 dark:border-white/10">
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
              إجمالي البيع اليوم
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-extrabold font-number text-[#0270ab] dark:text-[#2ab4f5] leading-none">
                {fmt(today.sales)}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">{CURRENCY_LABEL}</span>
            </div>
          </div>

          <div className="p-3.5 sm:p-5 border-b lg:border-b-0 lg:border-e border-black/10 dark:border-white/10">
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
              تم استلامه اليوم
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-extrabold font-number text-[#e1116e] dark:text-[#ff167b] leading-none">
                {fmt(today.received)}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">{CURRENCY_LABEL}</span>
            </div>
          </div>

          <div className="p-3.5 sm:p-5 border-e border-black/10 dark:border-white/10">
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
              دين اليوم الآجل
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-extrabold font-number text-amber-600 dark:text-amber-400 leading-none">
                {fmt(today.due)}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">{CURRENCY_LABEL}</span>
            </div>
          </div>

          <div className="p-3.5 sm:p-5">
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 dark:text-slate-400 mb-1.5">
              فواتير اليوم
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl sm:text-2xl font-extrabold font-number text-slate-900 dark:text-slate-100 leading-none">
                {today.count}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">فاتورة</span>
            </div>
          </div>
        </div>

        <div className="grid modern:hidden grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          <DashboardKpiCard
            label="إجمالي البيع اليوم"
            value={fmt(today.sales)}
            unit={CURRENCY_LABEL}
            icon={<TrendingUp className="w-6 h-6 modern:w-4 modern:h-4" />}
            tone="primary"
            progressPct={today.sales > 0 ? Math.max(collectPct, 12) : 0}
            showProgressPct={today.sales > 0}
          />
          <DashboardKpiCard
            label="تم استلامه اليوم"
            value={fmt(today.received)}
            unit={CURRENCY_LABEL}
            icon={<CheckCircle2 className="w-6 h-6 modern:w-4 modern:h-4" />}
            tone="success"
            progressPct={today.sales > 0 ? collectPct : today.received > 0 ? 100 : 0}
            showProgressPct={today.sales > 0}
          />
          <DashboardKpiCard
            label="دين اليوم الآجل"
            value={fmt(today.due)}
            unit={CURRENCY_LABEL}
            icon={<Users className="w-6 h-6 modern:w-4 modern:h-4" />}
            tone="warning"
            progressPct={duePct}
            showProgressPct={today.sales > 0 && today.due > 0}
          />
          <DashboardKpiCard
            label="فواتير اليوم"
            value={today.count}
            unit="فاتورة"
            icon={<ShoppingCart className="w-6 h-6 modern:w-4 modern:h-4" />}
            tone="info"
            progressPct={today.count > 0 ? 100 : 0}
          />
        </div>

        {/* Monthly Summary & Debts */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 modern:gap-4">
          <DashboardCard
            title="مبيعات الشهر الحالي"
            subtitle="مؤشر الإيراد الشهري"
            icon={<TrendingUp className="w-6 h-6 text-primary modern:w-3.5 modern:h-3.5" />}
            badge={
              <span className="hidden modern:inline-block px-2 py-0.5 rounded-badge text-[10px] font-bold bg-primary/10 text-primary border border-primary/20">
                نشط
              </span>
            }
            footer={
              <>
                <span>التحصيل المالي</span>
                <span className="font-number font-bold text-primary">{monthCollectPct}% محصّل</span>
              </>
            }
          >
            <MetricSummaryList
              rows={[
                { label: 'الإجمالي الكلي', value: fmt(month.sales), unit: CURRENCY_LABEL, tone: 'default' },
                { label: 'المستلم والمحصّل', value: fmt(month.received), unit: CURRENCY_LABEL, tone: 'success' },
                { label: 'المتبقي (ديون جديدة)', value: fmt(month.due), unit: CURRENCY_LABEL, tone: 'warning' },
              ]}
            />
          </DashboardCard>

          <DashboardCard
            title="مشتريات الشهر الحالي"
            subtitle="توريدات ومشتريات الموردين"
            icon={<Truck className="w-6 h-6 text-primary modern:w-3.5 modern:h-3.5" />}
            badge={
              <span className="hidden modern:inline-block px-2 py-0.5 rounded-badge text-[10px] font-bold bg-info/10 text-info border border-info/20">
                مسجل
              </span>
            }
            footer={
              <>
                <span>حالة السداد للموردين</span>
                <span className="font-number font-bold text-info">{monthPurchPaidPct}% مسدّد</span>
              </>
            }
          >
            <MetricSummaryList
              rows={[
                { label: 'إجمالي المشتريات', value: fmt(month.purchases_total), unit: CURRENCY_LABEL, tone: 'default' },
                { label: 'المدفوع للموردين', value: fmt(month.purchases_paid), unit: CURRENCY_LABEL, tone: 'success' },
                { label: 'المتبقي للموردين', value: fmt(month.purchases_due), unit: CURRENCY_LABEL, tone: 'destructive' },
              ]}
            />
          </DashboardCard>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 modern:gap-4">
          <StatActionCard
            title="ديون العملاء الإجمالية"
            icon={<Users className="w-6 h-6 text-primary modern:w-4 modern:h-4" />}
            value={fmt(debts.customers)}
            unit={CURRENCY_LABEL}
            href="/reports/customer-aging"
            actionLabel="تفاصيل أعمار الديون"
          />
          <StatActionCard
            title="ديون الموردين الإجمالية"
            icon={<Truck className="w-6 h-6 text-primary modern:w-4 modern:h-4" />}
            value={fmt(debts.suppliers)}
            unit={CURRENCY_LABEL}
            href="/reports/supplier-aging"
            actionLabel="تفاصيل ديون الموردين"
          />
          <StatActionCard
            title="عناصر تالفة هذا الشهر"
            icon={<AlertTriangle className="w-6 h-6 text-warning modern:w-4 modern:h-4" />}
            value={month.losses}
            unit="عنصر مسجل"
            valueTone="destructive"
            actionVariant="dashboard-secondary"
            href="/waste-logs"
            actionLabel="سجل الهالك والفاقد"
          />
        </div>

        {/* Recent Invoices & Low Stock */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 modern:gap-4">
          <DashboardCard
            title="آخر فواتير اليوم"
            icon={<ShoppingCart className="w-6 h-6 text-primary modern:w-4 modern:h-4" />}
            className="lg:col-span-2"
            action={
              <Link
                href="/invoices"
                className={buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-xs' })}
              >
                <span>جميع الفواتير</span>
                <ArrowLeft className="w-4 h-4 modern:w-3 modern:h-3" />
              </Link>
            }
          >
            <DashboardDataTable
              isEmpty={recent_invoices.length === 0}
              emptyState={
                <div className="flex flex-col items-center justify-center py-12 text-muted-foreground gap-2 modern:py-10">
                  <ShoppingCart className="w-12 h-12 opacity-30 modern:w-10 modern:h-10" />
                  <p className="font-bold text-lg modern:text-xs">لا توجد فواتير صادرة اليوم حتى الآن</p>
                </div>
              }
              headerRow={
                <>
                  <th className="p-4 modern:p-2.5">العميل</th>
                  <th className="p-4 text-center modern:p-2.5">المبلغ</th>
                  <th className="p-4 text-center modern:p-2.5">الحالة</th>
                  <th className="p-4 text-center modern:p-2.5">التفاصيل</th>
                </>
              }
            >
              {recent_invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-primary/5 transition-colors">
                  <td className="p-4 modern:p-2.5">
                    <div className="font-black text-foreground text-lg modern:text-xs">{inv.customer}</div>
                    <div className="text-xs font-bold font-number text-muted-foreground mt-0.5 modern:text-[10px]">
                      #{inv.id} · {inv.created_at}
                    </div>
                  </td>
                  <td className="p-4 text-center font-black font-number text-foreground text-xl whitespace-nowrap modern:p-2.5 modern:text-xs">
                    {fmt(inv.total)}{' '}
                    <span className="text-xs font-bold text-muted-foreground modern:text-[10px] modern:font-normal">
                      {CURRENCY_LABEL}
                    </span>
                  </td>
                  <td className="p-4 text-center whitespace-nowrap modern:p-2.5">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="p-4 text-center whitespace-nowrap modern:p-2.5">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className={cn(
                        buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-xs' }),
                        'hover:bg-primary hover:text-primary-foreground'
                      )}
                    >
                      <span>عرض</span>
                      <ChevronRight className="w-4 h-4 rotate-180 modern:w-3 modern:h-3" />
                    </Link>
                  </td>
                </tr>
              ))}
            </DashboardDataTable>
          </DashboardCard>

          <DashboardCard
            title="تنبيه المخزون المنخفض"
            icon={<AlertTriangle className="w-6 h-6 text-warning modern:w-4 modern:h-4" />}
            iconTone="warning"
            action={
              <Link
                href="/reports/stock-status"
                className={buttonVariants({ variant: 'dashboard-warning', size: 'dashboard-xs' })}
              >
                <span>تقرير المخزون</span>
                <ArrowLeft className="w-4 h-4 modern:w-3 modern:h-3" />
              </Link>
            }
          >
            <LowStockAlertList items={low_stock} />
          </DashboardCard>
        </div>

        {/* Monthly Daily Stats Table */}
        {daily_stats.length > 0 && (
          <DashboardCard
            title="إحصائيات وحركة أيام الشهر الحالي"
            icon={<CalendarDays className="w-7 h-7 text-primary modern:w-4 modern:h-4" />}
            badge={
              <span className="hidden modern:inline-block text-[10px] font-bold text-muted-foreground">
                تم تسجيل {daily_stats.length} يوماً
              </span>
            }
          >
            {/* Mobile view: adapts between legacy rounded glass cards & modern flat KPI strips */}
            <div className="md:hidden flex flex-col gap-3.5 px-1 py-2">
              {/* Month totals summary */}
              <div className="rounded-2xl border border-primary/25 bg-primary/10 dark:bg-primary/15 backdrop-blur-xl overflow-hidden modern:rounded-none modern:border-black/15 dark:modern:border-white/15 modern:border-s-[3px] modern:border-s-[#0270ab] dark:modern:border-s-[#2ab4f5] modern:bg-transparent modern:backdrop-blur-none">
                <div className="flex items-center justify-between px-4 py-3 border-b border-primary/15 modern:px-3 modern:py-2 modern:border-black/10 dark:modern:border-white/10">
                  <span className="text-sm font-black text-foreground modern:text-xs">الإجمالي الكلي للشهر</span>
                  <span className="px-3 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 font-number font-black text-xs modern:p-0 modern:rounded-none modern:bg-transparent modern:border-0 modern:text-[#0270ab] dark:modern:text-[#2ab4f5] modern:font-extrabold">
                    {daily_stats.reduce((s, r) => s + r.count, 0)} فاتورة
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 p-4 modern:gap-0 modern:p-0">
                  <div className="rounded-xl bg-white/50 dark:bg-white/[0.05] p-3 modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-b modern:border-e modern:border-black/10 dark:modern:border-white/10">
                    <div className="text-[11px] font-bold text-muted-foreground mb-1 modern:text-[10px]">
                      إجمالي البيع
                    </div>
                    <div className="flex items-baseline gap-1 flex-wrap">
                      <span className="text-lg font-black font-number text-foreground leading-none modern:text-base modern:font-extrabold modern:text-[#0270ab] dark:modern:text-[#2ab4f5]">
                        {fmt(daily_stats.reduce((s, r) => s + r.sales, 0))}
                      </span>
                      <span className="text-[11px] font-bold text-muted-foreground modern:text-[10px] modern:font-normal">{CURRENCY_LABEL}</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/50 dark:bg-white/[0.05] p-3 modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-b modern:border-black/10 dark:modern:border-white/10">
                    <div className="text-[11px] font-bold text-muted-foreground mb-1 modern:text-[10px]">
                      المستلم المحصل
                    </div>
                    <div className="flex items-baseline gap-1 flex-wrap">
                      <span className="text-lg font-black font-number text-success leading-none modern:text-base modern:font-extrabold modern:text-[#e1116e] dark:modern:text-[#ff167b]">
                        {fmt(daily_stats.reduce((s, r) => s + r.received, 0))}
                      </span>
                      <span className="text-[11px] font-bold text-muted-foreground modern:text-[10px] modern:font-normal">{CURRENCY_LABEL}</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/50 dark:bg-white/[0.05] p-3 modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-e modern:border-black/10 dark:modern:border-white/10">
                    <div className="text-[11px] font-bold text-muted-foreground mb-1 modern:text-[10px]">
                      الدين الآجل
                    </div>
                    <div className="flex items-baseline gap-1 flex-wrap">
                      <span className="text-lg font-black font-number text-warning leading-none modern:text-base modern:font-extrabold modern:text-amber-600 dark:modern:text-amber-400">
                        {fmt(daily_stats.reduce((s, r) => s + r.due, 0))}
                      </span>
                      <span className="text-[11px] font-bold text-muted-foreground modern:text-[10px] modern:font-normal">{CURRENCY_LABEL}</span>
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/50 dark:bg-white/[0.05] p-3 modern:rounded-none modern:bg-transparent dark:modern:bg-transparent">
                    <div className="text-[11px] font-bold text-muted-foreground mb-1 modern:text-[10px]">
                      المرتجع
                    </div>
                    <div className="flex items-baseline gap-1 flex-wrap">
                      <span className="text-lg font-black font-number text-destructive leading-none modern:text-base modern:font-extrabold">
                        {fmt(daily_stats.reduce((s, r) => s + r.returns, 0))}
                      </span>
                      <span className="text-[11px] font-bold text-muted-foreground modern:text-[10px] modern:font-normal">{CURRENCY_LABEL}</span>
                    </div>
                  </div>
                </div>
              </div>

              {[...daily_stats].reverse().map((row) => {
                const isToday = row.day === latestDay;
                const hasData = row.count > 0;
                return (
                  <div
                    key={row.date}
                    className={cn(
                      'rounded-2xl border border-slate-300/70 dark:border-white/[0.14] bg-white/85 dark:bg-[#1a2238]/75 backdrop-blur-xl shadow-sm overflow-hidden modern:rounded-none modern:border-black/15 dark:modern:border-white/15 modern:bg-transparent dark:modern:bg-transparent modern:backdrop-blur-none modern:shadow-none',
                      isToday && 'border-primary/50 bg-primary/[0.08] dark:bg-[#1d2e54]/85 modern:border-s-[3px] modern:border-s-primary'
                    )}
                  >
                    <div
                      className={cn(
                        'flex items-center justify-between gap-2 px-4 py-3 bg-slate-100/70 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent modern:px-3 modern:py-2',
                        hasData && 'border-b border-slate-200/80 dark:border-white/10 modern:border-black/10 dark:modern:border-white/10'
                      )}
                    >
                      <div className="flex items-center gap-2.5 modern:gap-2">
                        <span
                          className={cn(
                            'w-8 h-8 rounded-xl flex items-center justify-center font-number font-black text-xs shrink-0 modern:w-6 modern:h-6 modern:rounded-none modern:font-extrabold modern:text-[11px]',
                            isToday
                              ? 'bg-primary text-primary-foreground'
                              : 'bg-black/[0.06] dark:bg-white/[0.1] text-muted-foreground'
                          )}
                        >
                          {row.day}
                        </span>
                        <span className="font-black text-foreground text-sm font-number modern:text-xs modern:font-bold">{row.date}</span>
                        {isToday && (
                          <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-black modern:p-0 modern:rounded-none modern:bg-transparent modern:text-primary">
                            اليوم
                          </span>
                        )}
                      </div>
                      {hasData ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/25 font-number font-black text-xs modern:p-0 modern:rounded-none modern:bg-transparent modern:border-0 modern:text-foreground modern:font-extrabold">
                          {row.count} <span className="text-[10px] font-normal text-muted-foreground">فاتورة</span>
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted-foreground/60">لا توجد حركة</span>
                      )}
                    </div>

                    {hasData && (
                      <div className="grid grid-cols-2 gap-3 p-4 modern:gap-0 modern:p-0">
                        <div className="rounded-xl bg-slate-100/90 dark:bg-white/[0.07] border border-slate-200/70 dark:border-white/10 p-3 modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-0 modern:border-b modern:border-e modern:border-black/10 dark:modern:border-white/10">
                          <div className="text-[11px] font-bold text-slate-500 dark:text-slate-300 mb-1 modern:text-[10px] modern:text-muted-foreground">
                            إجمالي البيع
                          </div>
                          <div className="flex items-baseline gap-1 flex-wrap">
                            <span className="text-lg font-black font-number text-slate-900 dark:text-white leading-none modern:text-base modern:font-extrabold modern:text-[#0270ab] dark:modern:text-[#2ab4f5]">
                              {fmt(row.sales)}
                            </span>
                            <span className="text-[11px] font-bold text-muted-foreground modern:text-[10px] modern:font-normal">{CURRENCY_LABEL}</span>
                          </div>
                        </div>
                        <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-400/20 p-3 modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-0 modern:border-b modern:border-black/10 dark:modern:border-white/10">
                          <div className="text-[11px] font-bold text-emerald-700/80 dark:text-emerald-300/80 mb-1 modern:text-[10px] modern:text-muted-foreground">
                            المستلم المحصل
                          </div>
                          <div className="flex items-baseline gap-1 flex-wrap">
                            <span className="text-lg font-black font-number text-emerald-700 dark:text-emerald-300 leading-none modern:text-base modern:font-extrabold modern:text-[#e1116e] dark:modern:text-[#ff167b]">
                              {fmt(row.received)}
                            </span>
                            <span className="text-[11px] font-bold text-muted-foreground modern:text-[10px] modern:font-normal">{CURRENCY_LABEL}</span>
                          </div>
                        </div>
                        <div className="rounded-xl bg-amber-50/90 dark:bg-amber-500/15 border border-amber-200/70 dark:border-amber-400/20 p-3 modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-0 modern:border-e modern:border-black/10 dark:modern:border-white/10">
                          <div className="text-[11px] font-bold text-amber-700/80 dark:text-amber-300/80 mb-1 modern:text-[10px] modern:text-muted-foreground">
                            الدين الآجل
                          </div>
                          <div className="flex items-baseline gap-1 flex-wrap">
                            <span className="text-lg font-black font-number text-amber-700 dark:text-amber-300 leading-none modern:text-base modern:font-extrabold modern:text-amber-600 dark:modern:text-amber-400">
                              {fmt(row.due)}
                            </span>
                            <span className="text-[11px] font-bold text-muted-foreground modern:text-[10px] modern:font-normal">{CURRENCY_LABEL}</span>
                          </div>
                        </div>
                        <div className="rounded-xl bg-rose-50/90 dark:bg-rose-500/15 border border-rose-200/70 dark:border-rose-400/20 p-3 modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-0">
                          <div className="text-[11px] font-bold text-rose-700/80 dark:text-rose-300/80 mb-1 modern:text-[10px] modern:text-muted-foreground">
                            المرتجع
                          </div>
                          <div className="flex items-baseline gap-1 flex-wrap">
                            <span className="text-lg font-black font-number text-rose-700 dark:text-rose-300 leading-none modern:text-base modern:font-extrabold modern:text-destructive">
                              {row.returns > 0 ? fmt(row.returns) : '—'}
                            </span>
                            {row.returns > 0 && (
                              <span className="text-[11px] font-bold text-muted-foreground modern:text-[10px] modern:font-normal">{CURRENCY_LABEL}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop view: full table */}
            <div className="hidden md:block">
              <DashboardDataTable
                minWidthClass="min-w-[650px]"
                headerRow={
                  <>
                    <th className="p-4 modern:p-2.5">اليوم والتاريخ</th>
                    <th className="p-4 text-center modern:p-2.5">إجمالي البيع</th>
                    <th className="p-4 text-center modern:p-2.5">المستلم المحصل</th>
                    <th className="p-4 text-center modern:p-2.5">الدين الآجل</th>
                    <th className="p-4 text-center modern:p-2.5">المرتجع</th>
                    <th className="p-4 text-center modern:p-2.5">عدد الفواتير</th>
                  </>
                }
                footerRow={
                  <>
                    <td className="p-5 text-foreground modern:p-3">الإجمالي الكلي للشهر</td>
                    <td className="p-5 text-center font-number text-foreground whitespace-nowrap modern:p-3">
                      {fmt(daily_stats.reduce((s, r) => s + r.sales, 0))} {CURRENCY_LABEL}
                    </td>
                    <td className="p-5 text-center font-number text-success whitespace-nowrap modern:p-3">
                      {fmt(daily_stats.reduce((s, r) => s + r.received, 0))} {CURRENCY_LABEL}
                    </td>
                    <td className="p-5 text-center font-number text-warning whitespace-nowrap modern:p-3">
                      {fmt(daily_stats.reduce((s, r) => s + r.due, 0))} {CURRENCY_LABEL}
                    </td>
                    <td className="p-5 text-center font-number text-destructive whitespace-nowrap modern:p-3">
                      {fmt(daily_stats.reduce((s, r) => s + r.returns, 0))} {CURRENCY_LABEL}
                    </td>
                    <td className="p-5 text-center font-number text-primary whitespace-nowrap modern:p-3">
                      {daily_stats.reduce((s, r) => s + r.count, 0)} فاتورة
                    </td>
                  </>
                }
              >
                {[...daily_stats].reverse().map((row) => {
                  const isToday = row.day === latestDay;
                  const hasData = row.count > 0;
                  return (
                    <tr
                      key={row.date}
                      className={cn(
                        'transition-colors hover:bg-primary/5',
                        isToday && 'bg-primary/10 border-s-4 border-primary modern:border-s-[3px]'
                      )}
                    >
                      <td className="p-4 modern:p-2.5">
                        <div className="flex items-center gap-3 modern:gap-2">
                          <span
                            className={cn(
                              'w-10 h-10 rounded-control flex items-center justify-center font-number font-black text-lg modern:w-6 modern:h-6 modern:text-xs',
                              isToday ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                            )}
                          >
                            {row.day}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-foreground text-lg modern:text-xs modern:font-bold">
                              {row.date}
                            </span>
                            {isToday && (
                              <span className="text-xs font-black text-primary modern:text-[10px]">
                                [اليوم]
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="p-4 text-center font-number font-black text-foreground whitespace-nowrap modern:p-2.5">
                        {hasData ? `${fmt(row.sales)} ${CURRENCY_LABEL}` : <span className="text-muted-foreground/40">—</span>}
                      </td>
                      <td className="p-4 text-center font-number font-black text-success whitespace-nowrap modern:p-2.5">
                        {hasData ? `${fmt(row.received)} ${CURRENCY_LABEL}` : <span className="text-muted-foreground/40">—</span>}
                      </td>
                      <td className="p-4 text-center font-number font-black text-warning whitespace-nowrap modern:p-2.5">
                        {hasData ? `${fmt(row.due)} ${CURRENCY_LABEL}` : <span className="text-muted-foreground/40">—</span>}
                      </td>
                      <td className="p-4 text-center font-number font-black text-destructive whitespace-nowrap modern:p-2.5">
                        {row.returns > 0 ? `${fmt(row.returns)} ${CURRENCY_LABEL}` : <span className="text-muted-foreground/40">—</span>}
                      </td>
                      <td className="p-4 text-center whitespace-nowrap modern:p-2.5">
                        {hasData ? (
                          <span className="px-4 py-1.5 rounded-badge bg-primary/15 text-primary font-number font-black text-base border border-primary/30 modern:px-2 modern:py-0.5 modern:text-xs">
                            {row.count}
                          </span>
                        ) : (
                          <span className="text-muted-foreground/40">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </DashboardDataTable>
            </div>
          </DashboardCard>
        )}
      </div>
    </AppShell>
  );
}
