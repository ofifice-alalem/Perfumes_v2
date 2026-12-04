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
        <DashboardCard bodyClassName="p-6 sm:p-8 modern:p-5">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 modern:gap-4">
            <div className="flex items-center gap-5 modern:gap-4">
              <div className="w-16 h-16 rounded-control bg-surface-subtle border border-borderSubtle flex items-center justify-center p-2 shrink-0 overflow-hidden modern:w-14 modern:h-14">
                <img
                  src={companyLogoSrc}
                  alt={storeBranding?.name || 'شعار الشركة'}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight modern:text-lg modern:sm:text-xl">
                  لوحة التحكم الرئيسية
                </h1>
                <p className="text-sm sm:text-base font-bold text-muted-foreground mt-1 modern:text-xs">
                  ملخص حركة المبيعات، التدفقات النقدية، المشتريات والديون اليوم والشهر الحالي
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto flex-wrap modern:gap-2.5">
              <Link
                href="/invoices/create"
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'flex-1 sm:flex-none'
                )}
              >
                <PlusCircle className="w-5 h-5 modern:w-4 modern:h-4" />
                <span>فاتورة بيع جديدة</span>
              </Link>
              <Link
                href="/reports/sales"
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                  'flex-1 sm:flex-none'
                )}
              >
                <FileText className="w-5 h-5 text-primary modern:w-4 modern:h-4" />
                <span>تقرير المبيعات</span>
              </Link>
            </div>
          </div>
        </DashboardCard>

        {/* Today Telemetry Metrics */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 modern:gap-3.5">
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
          </DashboardCard>
        )}
      </div>
    </AppShell>
  );
}
