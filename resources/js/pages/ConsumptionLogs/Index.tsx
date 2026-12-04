import { useState } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect } from '@/components/ui/SpatialComponents';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { DashboardDataTable } from '@/components/dashboard';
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
  'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5';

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
                  <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    متابعة استهلاك المواد التشغيلية والقيمة الإجمالية والمستهلكة والمتبقية
                  </p>
                </div>
              </div>

              <Link
                href="/consumption-logs/create"
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center'
                )}
              >
                <Plus className="w-5 h-5 modern:w-4 modern:h-4 stroke-[2.5]" />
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

          {/* Unified KPI Overview (12-col Grid) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 modern:gap-3">
            {/* Financial Overview (7 cols) */}
            <div className="lg:col-span-7 flex flex-col">
              <SpatialCard
                className="h-full"
                title="الملخص العام للتشغيلي"
                icon={<Wallet className="w-5 h-5 text-primary" />}
              >
                <div className="flex flex-col gap-4 modern:gap-3.5 justify-between h-full">
                  {/* Total Operational Value Hero */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 rounded-control bg-primary/8 border border-primary/25">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs sm:text-sm font-black text-primary">
                        القيمة الإجمالية للتشغيلي
                      </span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl sm:text-4xl modern:text-3xl font-number font-black text-foreground">
                          {formatMoney(summary.totalOperationalValue)}
                        </span>
                        <span className="text-sm font-bold text-primary">{CURRENCY_LABEL}</span>
                      </div>
                    </div>
                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-1 border-t sm:border-t-0 sm:border-r border-primary/20 pt-3 sm:pt-0 sm:pr-5">
                      <span className="text-xs font-bold text-muted-foreground">عمليات الاستهلاك</span>
                      <span className="text-xl sm:text-2xl font-number font-black text-foreground">
                        {summary.recordsCount}{' '}
                        <span className="text-xs font-bold text-muted-foreground">عملية</span>
                      </span>
                    </div>
                  </div>

                  {/* Consumed vs Remaining Cards with Visual Percentage Progress */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 modern:gap-3">
                    <div className="p-4 rounded-control bg-destructive/8 border border-destructive/25 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-8 h-8 rounded-badge bg-destructive/15 text-destructive border border-destructive/25 flex items-center justify-center shrink-0">
                            <TrendingDown className="w-4 h-4" />
                          </span>
                          <span className="text-xs sm:text-sm font-black text-foreground truncate">
                            القيمة المستهلكة
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-badge bg-destructive text-destructive-foreground font-number text-xs sm:text-sm font-black shrink-0 shadow-xs">
                          {consumedPct}%
                        </span>
                      </div>

                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl sm:text-3xl modern:text-2xl font-number font-black text-destructive">
                          {formatMoney(summary.totalConsumedValue)}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">
                          {CURRENCY_LABEL}
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-destructive/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-destructive transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, Number(consumedPct)))}%` }}
                        />
                      </div>
                    </div>

                    <div className="p-4 rounded-control bg-success/8 border border-success/25 flex flex-col justify-between gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-8 h-8 rounded-badge bg-success/15 text-success border border-success/25 flex items-center justify-center shrink-0">
                            <Wallet className="w-4 h-4" />
                          </span>
                          <span className="text-xs sm:text-sm font-black text-foreground truncate">
                            القيمة المتبقية
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-badge bg-success text-success-foreground font-number text-xs sm:text-sm font-black shrink-0 shadow-xs">
                          {remainingPct}%
                        </span>
                      </div>

                      <div className="flex items-baseline gap-1.5">
                        <span className="text-2xl sm:text-3xl modern:text-2xl font-number font-black text-success">
                          {formatMoney(summary.remainingOperationalValue)}
                        </span>
                        <span className="text-xs font-bold text-muted-foreground">
                          {CURRENCY_LABEL}
                        </span>
                      </div>

                      <div className="w-full h-2 rounded-full bg-success/15 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-success transition-all duration-500"
                          style={{ width: `${Math.min(100, Math.max(0, Number(remainingPct)))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </SpatialCard>
            </div>

            {/* Consumed Quantities by Unit (5 cols) */}
            <div className="lg:col-span-5 flex flex-col">
              <SpatialCard
                className="h-full"
                title="الكميات المستهلكة حسب وحدة القياس"
                icon={<Package className="w-5 h-5 text-warning" />}
              >
                <div className="flex flex-col gap-3 justify-center h-full">
                  {summary.consumedByUnit && summary.consumedByUnit.length > 0 ? (
                    summary.consumedByUnit.map((entry) => {
                      const unitLabel = formatQuantityUnitLabel(entry.quantity, entry.unit);
                      const hasConsumption = entry.quantity > 0;
                      return (
                        <div
                          key={entry.unit}
                          className={cn(
                            'p-4 modern:p-3.5 rounded-control border flex items-center justify-between gap-3 transition-colors',
                            hasConsumption
                              ? 'bg-warning/10 border-warning/30'
                              : 'bg-surface-subtle border-borderSubtle'
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={cn(
                                'w-10 h-10 modern:w-9 modern:h-9 rounded-control border flex items-center justify-center shrink-0',
                                hasConsumption
                                  ? 'bg-warning/15 text-warning border-warning/30'
                                  : 'bg-card text-muted-foreground border-borderSubtle'
                              )}
                            >
                              <Package className="w-5 h-5 modern:w-4 modern:h-4" />
                            </span>
                            <div className="min-w-0">
                              <span className="block text-sm sm:text-base font-black text-foreground truncate">
                                {getUnitDisplayName(entry.unit)}
                              </span>
                              <span className="block text-xs font-bold text-muted-foreground">
                                إجمالي الاستهلاك
                              </span>
                            </div>
                          </div>

                          <div className="flex items-baseline gap-1.5 shrink-0">
                            <span
                              className={cn(
                                'text-2xl sm:text-3xl modern:text-2xl font-number font-black',
                                hasConsumption ? 'text-warning' : 'text-muted-foreground'
                              )}
                            >
                              {formatQuantity(entry.quantity)}
                            </span>
                            {unitLabel && (
                              <span className="text-xs sm:text-sm font-bold text-muted-foreground">
                                {unitLabel}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-sm font-bold text-muted-foreground text-center py-6">
                      لا توجد وحدات قياس مسجلة حالياً
                    </p>
                  )}
                </div>
              </SpatialCard>
            </div>
          </div>

          {/* Filter Action Bar */}
          <div className="flex flex-wrap items-center justify-end gap-3 modern:gap-2">
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilter}
                className={buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard' })}
              >
                <RotateCcw className="w-5 h-5 modern:w-4 modern:h-4" />
                <span>إعادة تعيين</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setFilterDrawerOpen(true)}
              className={cn(
                'h-14 px-5 modern:h-11 modern:px-4 rounded-control border legacy:border-2 font-black modern:font-bold text-base modern:text-base flex items-center gap-3 modern:gap-2.5 transition-all active:scale-95 cursor-pointer shadow-sm modern:shadow-none',
                hasFilters
                  ? 'bg-primary/12 border-primary/45 text-primary hover:bg-primary/18'
                  : 'legacy:bg-black/5 dark:legacy:bg-white/[0.06] legacy:border-black/10 dark:legacy:border-white/15 modern:bg-card modern:border-borderSubtle text-foreground hover:border-primary/50 modern:hover:bg-surface-elevated'
              )}
            >
              <span className="w-8 h-8 modern:w-7 modern:h-7 rounded-badge bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <SlidersHorizontal className="w-4 h-4" />
              </span>
              <span>تصفية السجلات</span>
              {hasFilters && (
                <span className="px-2 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-xs font-black">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Consumption Logs Table / Cards */}
          <SpatialCard
            title={`سجل عمليات الاستهلاك (${logs.length})`}
            icon={<ClipboardList className="w-5 h-5 text-primary" />}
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

                {/* Mobile Cards */}
                <div className="flex flex-col gap-4 lg:hidden">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="p-4 sm:p-5 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-2 legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="block font-black text-foreground text-lg truncate">
                            سجل استهلاك #{log.id}
                          </span>
                          <span className="block text-xs font-bold text-muted-foreground mt-0.5">
                            {log.user_name || '—'}
                          </span>
                        </div>
                        <span className="px-2.5 py-1 rounded-badge bg-primary/12 text-primary border border-primary/25 font-number font-black text-xs shrink-0">
                          {log.items_count} مادة
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-3 py-2.5 border-y border-borderSubtle">
                        <span className="font-number font-black text-destructive text-base">
                          {formatMoney(log.total_cost)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </span>
                        <span className="font-number text-xs font-bold text-muted-foreground" dir="ltr">
                          {formatShortDate(log.created_at)}
                        </span>
                      </div>

                      {log.notes && (
                        <p className="text-xs font-bold text-muted-foreground line-clamp-2">
                          {log.notes}
                        </p>
                      )}

                      <ConsumptionLogActionButtons
                        log={{ id: log.id, itemsCount: log.items_count }}
                        canManageConsumptionLogs={canManageConsumptionLogs}
                        layout="card"
                      />
                    </div>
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
