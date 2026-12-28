import { useState } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { DashboardDataTable, MobileRecordCard } from '@/components/dashboard';
import { buttonVariants } from '@/components/ui/button';
import {
  CURRENCY_LABEL,
  formatMoney,
  formatQuantity,
  formatQuantityUnitLabel,
  formatShortDate,
} from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  Package,
  RotateCcw,
  Wallet,
  TrendingDown,
  ClipboardList,
  Plus,
  SlidersHorizontal,
  CalendarDays,
} from 'lucide-react';
import { ConsumptionLogActionButtons } from './components/ConsumptionLogActionButtons';

interface ProductOption {
  id: number;
  name: string;
}

interface ConsumptionLog {
  id: number;
  items_count: number;
  total_qty: number;
  total_cost: number;
  notes: string | null;
  user_name: string;
  created_at: string;
}

interface ConsumedUnitEntry {
  unit: string;
  quantity: number;
}

interface Summary {
  totalOperationalValue: number;
  totalConsumedValue: number;
  remainingOperationalValue: number;
  totalConsumedQty: number;
  consumedByUnit?: ConsumedUnitEntry[];
  recordsCount: number;
}

function getUnitDisplayName(unit: string): string {
  if (unit === 'ml') return 'المليلتر';
  if (unit === 'g') return 'الجرام';
  if (unit === 'pcs') return 'القطع';
  return unit;
}

interface Props {
  filters: { searchName?: string; dateFrom?: string; dateTo?: string };
  products: ProductOption[];
  summary: Summary;
  logs: ConsumptionLog[];
  canManageConsumptionLogs?: boolean;
  flash?: { success?: string; error?: string };
}

const FILTER_BOX_CLS =
  'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 sidebar-section-glow modern:rounded-none modern:border modern:border-borderSubtle flex flex-col gap-3.5';

const FILTER_HEADING_CLS =
  'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

export default function ConsumptionLogsIndex({
  filters = {},
  products = [],
  summary,
  logs = [],
  canManageConsumptionLogs = false,
  flash,
}: Props) {
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [searchName, setSearchName] = useState(filters.searchName ?? '');
  const [dateFrom, setDateFrom] = useState(filters.dateFrom ?? '');
  const [dateTo, setDateTo] = useState(filters.dateTo ?? '');

  const productOptions = [{ label: 'الكل' }, ...products.map((p) => ({ label: p.name }))];
  const activeFilterCount = [searchName, dateFrom, dateTo].filter(Boolean).length;
  const hasFilters = activeFilterCount > 0;

  function applyFilter() {
    setFilterDrawerOpen(false);
    router.get(
      '/consumption-logs',
      {
        search_name: searchName || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      },
      { preserveScroll: true }
    );
  }

  function resetFilter() {
    setSearchName('');
    setDateFrom('');
    setDateTo('');
    setFilterDrawerOpen(false);
    router.get('/consumption-logs', {}, { preserveScroll: true });
  }

  const consumedPct =
    summary.totalOperationalValue > 0
      ? ((summary.totalConsumedValue / summary.totalOperationalValue) * 100).toFixed(1)
      : '0';
  const remainingPct =
    summary.totalOperationalValue > 0
      ? ((summary.remainingOperationalValue / summary.totalOperationalValue) * 100).toFixed(1)
      : '0';

  return (
    <>
      <AppShell pageTitle="سجل الاستهلاك">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8 dir-rtl">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <ClipboardList className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    سجل الاستهلاك التشغيلي
                  </h1>
                  <p className="hidden sm:block text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    متابعة استهلاك المواد التشغيلية والقيمة الإجمالية والمستهلكة والمتبقية
                  </p>
                </div>
              </div>

              <Link
                href="/consumption-logs/create"
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                )}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>تسجيل استهلاك</span>
              </Link>
            </div>
          </SpatialCard>

          {flash?.success && (
            <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-success/15 border border-success/30 text-success font-bold text-base modern:text-xs">
              {flash.success}
            </div>
          )}
          {flash?.error && (
            <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-base modern:text-xs">
              {flash.error}
            </div>
          )}

          {/* Editorial Graphic-Design KPI Overview (8 / 4 Split) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            {/* Financial Summary (8 cols) */}
            <div className="lg:col-span-8 flex flex-col">
              <SpatialCard
                headerDot={false}
                className="h-full"
                title="الملخص المالي للتشغيلي"
                icon={<Wallet className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
              >
                <div className="flex flex-col gap-5 h-full justify-between">
                  {/* Top Row: Primary Total + Quiet Records Count */}
                  <div className="flex items-end justify-between gap-4">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-bold text-muted-foreground">
                        القيمة الإجمالية
                      </span>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl sm:text-4xl font-number font-black tracking-tight text-foreground leading-none">
                          {formatMoney(summary.totalOperationalValue)}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">
                          {CURRENCY_LABEL}
                        </span>
                      </div>
                    </div>

                    <div className="text-end shrink-0">
                      <span className="block text-xs font-bold text-muted-foreground mb-1">
                        العمليات
                      </span>
                      <span className="text-2xl sm:text-3xl font-number font-black text-foreground leading-none">
                        {summary.recordsCount}
                      </span>
                    </div>
                  </div>

                  {/* Single Clean Segmented Ratio Bar */}
                  <div className="flex flex-col gap-2">
                    <div className="w-full h-2.5 rounded-full modern:rounded-none bg-slate-200 dark:bg-white/[0.1] overflow-hidden flex">
                      <div
                        className="h-full bg-slate-800 dark:bg-white/90 modern:bg-primary transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(0, Number(consumedPct)))}%` }}
                      />
                    </div>
                  </div>

                  {/* Bottom Ledger: Consumed vs Remaining separated by single hairline */}
                  <div className="grid grid-cols-2 pt-4 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 divide-x divide-x-reverse divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10">
                    <div className="pe-3 sm:pe-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-foreground">
                          <span className="w-2.5 h-2.5 rounded-full modern:rounded-none bg-slate-800 dark:bg-white/90 modern:bg-primary shrink-0" />
                          <span>المستهلكة</span>
                        </span>
                        <span className="font-number text-xs sm:text-sm font-black text-foreground bg-black/[0.06] dark:bg-white/[0.1] px-2 py-0.5 rounded-md modern:rounded-none">
                          {consumedPct}%
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl sm:text-3xl font-number font-black text-foreground leading-none">
                          {formatMoney(summary.totalConsumedValue)}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">
                          {CURRENCY_LABEL}
                        </span>
                      </div>
                    </div>

                    <div className="ps-3 sm:ps-4 flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-foreground">
                          <span className="w-2.5 h-2.5 rounded-full modern:rounded-none bg-slate-300 dark:bg-white/30 shrink-0" />
                          <span>المتبقية</span>
                        </span>
                        <span className="font-number text-xs sm:text-sm font-black text-foreground bg-black/[0.06] dark:bg-white/[0.1] px-2 py-0.5 rounded-md modern:rounded-none">
                          {remainingPct}%
                        </span>
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl sm:text-3xl font-number font-black text-foreground leading-none">
                          {formatMoney(summary.remainingOperationalValue)}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">
                          {CURRENCY_LABEL}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </SpatialCard>
            </div>

            {/* Quantities by Unit Ledger (4 cols) */}
            <div className="lg:col-span-4 flex flex-col">
              <SpatialCard
                headerDot={false}
                className="h-full"
                title="الكميات حسب الوحدة"
                icon={<Package className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
              >
                {summary.consumedByUnit && summary.consumedByUnit.length > 0 ? (
                  <div className="grid grid-cols-3 lg:flex lg:flex-col lg:justify-center h-full divide-x divide-x-reverse lg:divide-x-0 lg:divide-y divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10">
                    {summary.consumedByUnit.map((entry) => {
                      const unitLabel = formatQuantityUnitLabel(entry.quantity, entry.unit);
                      const hasConsumption = entry.quantity > 0;
                      return (
                        <div
                          key={entry.unit}
                          className="px-2 py-2 lg:px-0 lg:py-3.5 lg:first:pt-1 lg:last:pb-1 flex flex-col items-center text-center lg:flex-row lg:items-baseline lg:justify-between lg:text-start gap-1 lg:gap-3"
                        >
                          <span className="text-[11px] lg:text-sm font-bold text-muted-foreground truncate max-w-full">
                            {getUnitDisplayName(entry.unit)}
                          </span>
                          <div className="flex items-baseline gap-1 lg:gap-1.5 shrink-0">
                            <span
                              className={cn(
                                'text-lg sm:text-xl lg:text-2xl font-number font-extrabold leading-none',
                                hasConsumption ? 'text-foreground' : 'text-muted-foreground/60'
                              )}
                            >
                              {formatQuantity(entry.quantity)}
                            </span>
                            {unitLabel && (
                              <span className="text-[10px] lg:text-[11px] font-bold text-muted-foreground">
                                {unitLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm font-bold text-muted-foreground text-center py-6">
                    لا توجد وحدات قياس مسجلة حالياً
                  </p>
                )}
              </SpatialCard>
            </div>
          </div>

          {/* Filter Action Bar */}
          <div className="flex items-center justify-end gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilter}
                className={cn(
                  buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' }),
                  '!h-9 !px-3 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm flex-1 sm:flex-none justify-center modern:rounded-none modern:shadow-none'
                )}
              >
                <RotateCcw className="w-4 h-4" />
                <span>إعادة تعيين</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setFilterDrawerOpen(true)}
              className={cn(
                'h-9 sm:h-10 px-3 sm:px-4 flex-1 sm:flex-none justify-center rounded-control border font-bold text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 cursor-pointer modern:rounded-none modern:shadow-none',
                hasFilters
                  ? 'bg-primary/12 border-primary/45 text-primary hover:bg-primary/18'
                  : 'legacy:bg-black/5 dark:legacy:bg-white/[0.06] legacy:border-black/10 dark:legacy:border-white/15 modern:bg-transparent modern:border-borderSubtle text-foreground hover:border-primary/50'
              )}
            >
              <SlidersHorizontal className="w-4 h-4 text-primary shrink-0" />
              <span>تصفية السجلات</span>
              {hasFilters && (
                <span className="px-1.5 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-[10px] font-black modern:rounded-none">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Consumption Logs Table / Cards */}
          <SpatialCard
            headerDot={false}
            title={`سجل عمليات الاستهلاك (${logs.length})`}
            icon={<ClipboardList className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            {logs.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <ClipboardList className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  لا توجد سجلات استهلاك مسجلة حتى الآن
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden lg:block">
                  <DashboardDataTable
                    minWidthClass="min-w-full"
                    headerRow={
                      <>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start w-20">#</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">التاريخ</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">عدد المواد</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">القيمة المستهلكة</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">المسؤول</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">ملاحظات</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                          الإجراءات
                        </th>
                      </>
                    }
                  >
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-primary/5 transition-colors">
                        <td className="p-4 modern:px-4 modern:py-3.5 font-number font-black text-muted-foreground whitespace-nowrap">
                          #{log.id}
                        </td>
                        <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                          <span
                            className="font-number font-bold text-sm text-muted-foreground"
                            dir="ltr"
                          >
                            {formatShortDate(log.created_at)}
                          </span>
                        </td>
                        <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                          <span className="px-3 py-1 rounded-badge bg-primary/12 text-primary border border-primary/25 font-number font-black text-xs sm:text-sm">
                            {log.items_count} مادة
                          </span>
                        </td>
                        <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-destructive whitespace-nowrap">
                          {formatMoney(log.total_cost)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </td>
                        <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base whitespace-nowrap">
                          {log.user_name || '—'}
                        </td>
                        <td className="p-4 modern:px-4 modern:py-3.5 font-bold text-muted-foreground text-sm max-w-[240px] truncate">
                          {log.notes || '—'}
                        </td>
                        <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                          <ConsumptionLogActionButtons
                            log={{ id: log.id, itemsCount: log.items_count }}
                            canManageConsumptionLogs={canManageConsumptionLogs}
                            layout="table"
                          />
                        </td>
                      </tr>
                    ))}
                  </DashboardDataTable>
                </div>

                {/* Mobile Cards: powered by shared MobileRecordCard */}
                <div className="flex flex-col gap-3.5 py-1 lg:hidden">
                  {logs.map((log) => (
                    <MobileRecordCard
                      key={log.id}
                      title={`سجل استهلاك #${log.id}`}
                      subtitle={<span>{log.user_name || '—'}</span>}
                      date={formatShortDate(log.created_at)}
                      metrics={[
                        {
                          label: 'عدد المواد',
                          value: `${log.items_count} مادة`,
                          tone: 'default',
                          isCurrency: false,
                        },
                        {
                          label: 'القيمة المستهلكة',
                          value: formatMoney(log.total_cost),
                          tone: 'danger',
                        },
                      ]}
                      details={log.notes ? [{ label: 'ملاحظات', value: log.notes }] : undefined}
                      actions={
                        <ConsumptionLogActionButtons
                          log={{ id: log.id, itemsCount: log.items_count }}
                          canManageConsumptionLogs={canManageConsumptionLogs}
                          layout="card"
                        />
                      }
                    />
                  ))}
                </div>
              </>
            )}
          </SpatialCard>
        </div>
      </AppShell>

      <FilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="فلترة سجل الاستهلاك"
        subtitle="حدد المادة التشغيلية أو النطاق الزمني للاستهلاك"
        activeCount={activeFilterCount}
        applyFilter={applyFilter}
        resetFilter={resetFilter}
        hasFilter={hasFilters}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={FILTER_BOX_CLS}>
            <h3 className={cn(FILTER_HEADING_CLS, 'text-primary')}>
              <span className="w-7 h-7 rounded-badge bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <Package className="w-4 h-4" />
              </span>
              <span>المادة التشغيلية</span>
            </h3>
            <ModernSelect
              compact
              label="المادة"
              placeholder="الكل"
              options={productOptions}
              defaultValue={searchName || 'الكل'}
              onSelect={(val) => setSearchName(val === 'الكل' ? '' : val)}
            />
          </div>

          <div className={FILTER_BOX_CLS}>
            <h4 className={cn(FILTER_HEADING_CLS, 'text-foreground')}>
              <span className="w-7 h-7 rounded-control bg-warning/15 text-warning flex items-center justify-center shrink-0 border border-warning/25">
                <CalendarDays className="w-4 h-4" />
              </span>
              <span>نطاق التواريخ</span>
            </h4>
            <DateFilterInput compact label="من تاريخ" value={dateFrom} onChange={setDateFrom} />
            <DateFilterInput compact label="إلى تاريخ" value={dateTo} onChange={setDateTo} />
          </div>
        </div>
      </FilterDrawer>
    </>
  );
}
