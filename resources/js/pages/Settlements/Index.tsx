import { useState } from 'react';
import { router, Link, useForm } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect, Pagination } from '@/components/ui/SpatialComponents';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { AmountRangeInput } from '@/components/ui/AmountRangeInput';
import { DashboardDataTable } from '@/components/dashboard';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatShortDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  Plus,
  RefreshCw,
  SlidersHorizontal,
  RotateCcw,
  User,
  CreditCard,
  Banknote,
  CalendarDays,
} from 'lucide-react';
import { SettlementActionButtons } from './components/SettlementActionButtons';
import {
  SettlementCreateCard,
  type SettlementCustomerOption,
  type SettlementMethodOption,
} from './components/SettlementCreateCard';

interface Settlement {
  id: number;
  customer: SettlementCustomerOption | null;
  invoice: { id: number; invoice_number?: string | null } | null;
  invoice_return: { id: number } | null;
  payment_method: { name: string };
  amount: string;
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
}
interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  links: { url: string | null; label: string; active: boolean }[];
}
interface Props {
  settlements: Paginated<Settlement>;
  counts?: { active: number; deleted: number };
  customers: SettlementCustomerOption[];
  paymentMethods: SettlementMethodOption[];
  canManageSettlements?: boolean;
  flash?: { success?: string; error?: string };
}

export default function SettlementsIndex({
  settlements,
  counts,
  customers,
  paymentMethods,
  canManageSettlements = false,
  flash,
}: Props) {
  const [showCreate, setShowCreate] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [padConfig, setPadConfig] = useState<{ open: boolean; max?: number }>({ open: false });

  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('filter[tab]') === 'deleted' ? 'deleted' : 'active';
  const [activeTab, setActiveTab] = useState<'active' | 'deleted'>(initialTab);

  const [fCustomer, setFCustomer] = useState(params.get('filter[customer_id]') ?? '');
  const [fMethod, setFMethod] = useState(params.get('filter[payment_method_id]') ?? '');
  const [fDateFrom, setFDateFrom] = useState(params.get('filter[date_from]') ?? '');
  const [fDateTo, setFDateTo] = useState(params.get('filter[date_to]') ?? '');
  const [fAmountFrom, setFAmountFrom] = useState(params.get('filter[amount_from]') ?? '');
  const [fAmountTo, setFAmountTo] = useState(params.get('filter[amount_to]') ?? '');

  const activeFilterCount = [
    fCustomer,
    fMethod,
    fDateFrom,
    fDateTo,
    fAmountFrom,
    fAmountTo,
  ].filter(Boolean).length;
  const hasFilter = activeFilterCount > 0;

  const displaySettlements = settlements.data;
  const activeCount = counts?.active ?? (activeTab === 'active' ? settlements.total : 0);
  const deletedCount = counts?.deleted ?? (activeTab === 'deleted' ? settlements.total : 0);

  function getFilterParams(targetTab = activeTab) {
    const f: Record<string, string> = {};
    if (targetTab === 'deleted') f['filter[tab]'] = 'deleted';
    if (fCustomer) f['filter[customer_id]'] = fCustomer;
    if (fMethod) f['filter[payment_method_id]'] = fMethod;
    if (fDateFrom) f['filter[date_from]'] = fDateFrom;
    if (fDateTo) f['filter[date_to]'] = fDateTo;
    if (fAmountFrom) f['filter[amount_from]'] = fAmountFrom;
    if (fAmountTo) f['filter[amount_to]'] = fAmountTo;
    return f;
  }

  function applyFilter() {
    setFilterOpen(false);
    router.get('/settlements', getFilterParams(), { preserveScroll: true });
  }

  function resetFilter() {
    setFCustomer('');
    setFMethod('');
    setFDateFrom('');
    setFDateTo('');
    setFAmountFrom('');
    setFAmountTo('');
    setFilterOpen(false);
    const f: Record<string, string> = {};
    if (activeTab === 'deleted') f['filter[tab]'] = 'deleted';
    router.get('/settlements', f, { preserveScroll: true });
  }

  function switchTab(tab: 'active' | 'deleted') {
    setActiveTab(tab);
    router.get('/settlements', getFilterParams(tab), { preserveScroll: true });
  }

  const form = useForm({
    customer_id: '',
    payment_method_id: '',
    amount: '',
    notes: '',
  });

  function submitCreate() {
    form.post('/settlements', {
      preserveScroll: true,
      onSuccess: () => {
        form.reset();
        setShowCreate(false);
      },
    });
  }

  return (
    <>
      <AppShell pageTitle="تسويات العملاء">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <RefreshCw className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    تسويات العملاء
                  </h1>
                  <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    سجل وإدارة تسويات رصيد العملاء عند الدائنية
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowCreate((prev) => !prev)}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center'
                )}
              >
                <Plus className="w-5 h-5 modern:w-4 modern:h-4 stroke-[2.5]" />
                <span>تسوية جديدة</span>
              </button>
            </div>
          </SpatialCard>

          {flash?.success && (
            <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-success/15 border border-success/30 text-success font-bold text-base modern:text-sm">
              {flash.success}
            </div>
          )}
          {flash?.error && (
            <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-base modern:text-sm">
              {flash.error}
            </div>
          )}

          {/* Create Settlement Form */}
          {showCreate && (
            <SettlementCreateCard
              customers={customers}
              paymentMethods={paymentMethods}
              form={form}
              onOpenPad={(max) => setPadConfig({ open: true, max })}
              onSubmit={submitCreate}
              onCancel={() => {
                setShowCreate(false);
                form.reset();
              }}
            />
          )}

          {/* Tabs & Filter Trigger Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 modern:gap-3">
            <div className="flex flex-wrap gap-3 modern:gap-2">
              <button
                type="button"
                onClick={() => switchTab('active')}
                className={cn(
                  buttonVariants({
                    variant: activeTab === 'active' ? 'dashboard-primary' : 'dashboard-secondary',
                    size: 'dashboard',
                  }),
                  'font-number'
                )}
              >
                التسويات النشطة ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => switchTab('deleted')}
                className={cn(
                  buttonVariants({
                    variant: activeTab === 'deleted' ? 'dashboard-primary' : 'dashboard-secondary',
                    size: 'dashboard',
                  }),
                  'font-number'
                )}
              >
                التسويات المحذوفة ({deletedCount})
              </button>
            </div>

            <div className="flex items-center gap-3 modern:gap-2">
              {hasFilter && (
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
                onClick={() => setFilterOpen(true)}
                className={cn(
                  'h-14 px-5 modern:h-11 modern:px-4 rounded-control border legacy:border-2 font-black modern:font-bold text-base flex items-center gap-3 modern:gap-2.5 transition-all active:scale-95 cursor-pointer shadow-sm modern:shadow-none',
                  hasFilter
                    ? 'bg-primary/12 border-primary/45 text-primary hover:bg-primary/18'
                    : 'legacy:bg-black/5 dark:legacy:bg-white/[0.06] legacy:border-black/10 dark:legacy:border-white/15 modern:bg-card modern:border-borderSubtle text-foreground hover:border-primary/50 modern:hover:bg-surface-elevated'
                )}
              >
                <span className="w-8 h-8 modern:w-7 modern:h-7 rounded-badge bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <span>تصفية التسويات</span>
                {hasFilter && (
                  <span className="px-2 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-xs font-black">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Main Table / Mobile List */}
          <div className="w-full">
            <SpatialCard
              headerDot={false}
              title={`سجل التسويات (${displaySettlements.length})`}
              icon={<RefreshCw className="w-5 h-5 modern:w-4 modern:h-4" />}
            >
              {displaySettlements.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
                  <RefreshCw className="w-12 h-12 opacity-30 modern:w-10 modern:h-10" />
                  <span className="font-bold text-lg modern:text-base">
                    {activeTab === 'active' ? 'لا توجد تسويات نشطة' : 'لا توجد تسويات محذوفة'}
                  </span>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden lg:block">
                    <DashboardDataTable
                      minWidthClass="min-w-full"
                      headerRow={
                        <>
                          <th className="p-4 modern:px-3 modern:py-3.5 w-px whitespace-nowrap">#</th>
                          <th className="p-4 modern:px-3 modern:py-3.5">العميل</th>
                          <th className="p-4 modern:px-3 modern:py-3.5 text-center">المستند المرتبط</th>
                          <th className="p-4 modern:px-3 modern:py-3.5 text-center">وسيلة التسوية</th>
                          <th className="p-4 modern:px-3 modern:py-3.5 text-center">المبلغ</th>
                          <th className="p-4 modern:px-3 modern:py-3.5">ملاحظة</th>
                          <th className="p-4 modern:px-3 modern:py-3.5 text-center">التاريخ</th>
                          <th className="p-4 modern:px-3 modern:py-3.5 text-center w-px whitespace-nowrap">
                            الإجراءات
                          </th>
                        </>
                      }
                    >
                      {displaySettlements.map((s) => (
                        <tr
                          key={s.id}
                          className={cn(
                            'hover:bg-primary/5 transition-colors',
                            s.deleted_at && 'opacity-60'
                          )}
                        >
                          <td className="p-4 modern:px-3 modern:py-3.5 font-number font-black text-muted-foreground whitespace-nowrap">
                            #{s.id}
                          </td>
                          <td className="p-4 modern:px-3 modern:py-3.5 font-black text-foreground modern:text-base">
                            {s.customer?.name ?? '—'}
                          </td>
                          <td className="p-4 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                            {s.invoice_return ? (
                              <Link
                                href={`/invoice-returns/${s.invoice_return.id}`}
                                className="px-2.5 py-1 rounded-badge bg-warning/15 border border-warning/30 font-number font-black text-warning text-xs sm:text-sm hover:underline"
                              >
                                مرتجع #{s.invoice_return.id}
                              </Link>
                            ) : s.invoice ? (
                              <Link
                                href={`/invoices/${s.invoice.id}`}
                                className="px-2.5 py-1 rounded-badge bg-primary/10 border border-primary/25 font-number font-black text-primary text-xs sm:text-sm hover:underline"
                              >
                                فاتورة #{s.invoice.invoice_number || s.invoice.id}
                              </Link>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="p-4 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                            <span className="px-3 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-xs sm:text-sm modern:text-xs font-bold text-foreground">
                              {s.payment_method.name}
                            </span>
                          </td>
                          <td className="p-4 modern:px-3 modern:py-3.5 text-center font-number font-black text-info modern:text-base whitespace-nowrap">
                            {formatMoney(s.amount)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-3 modern:py-3.5 font-bold text-muted-foreground modern:text-sm">
                            {s.notes ?? '—'}
                          </td>
                          <td className="p-4 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                            <span className="px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-2 legacy:border-black/5 dark:legacy:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle text-sm font-number font-black text-foreground">
                              {formatShortDate(s.created_at)}
                            </span>
                          </td>
                          <td className="p-4 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                            <SettlementActionButtons
                              settlement={s}
                              canManageSettlements={canManageSettlements}
                              layout="table"
                            />
                          </td>
                        </tr>
                      ))}
                    </DashboardDataTable>
                  </div>

                  {/* Mobile Cards */}
                  <div className="flex flex-col gap-4 lg:hidden">
                    {displaySettlements.map((s) => (
                      <div
                        key={s.id}
                        className={cn(
                          'rounded-card border border-borderSubtle bg-card overflow-hidden',
                          s.deleted_at && 'opacity-60'
                        )}
                      >
                        <div className="px-5 py-4 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between">
                          <div>
                            <span className="font-black text-base text-foreground block">
                              {s.customer?.name ?? '—'}
                            </span>
                            <span className="text-xs font-number font-bold text-muted-foreground">
                              #{s.id}
                            </span>
                          </div>
                          {s.deleted_at && (
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-badge bg-destructive/15 text-destructive border border-destructive/25">
                              محذوف
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col divide-y divide-borderSubtle px-5 text-sm">
                          {s.invoice_return && (
                            <div className="flex items-center justify-between py-3">
                              <span className="font-bold text-muted-foreground">المرتجع</span>
                              <Link
                                href={`/invoice-returns/${s.invoice_return.id}`}
                                className="font-number font-black text-warning hover:underline text-base"
                              >
                                #{s.invoice_return.id}
                              </Link>
                            </div>
                          )}
                          {!s.invoice_return && s.invoice && (
                            <div className="flex items-center justify-between py-3">
                              <span className="font-bold text-muted-foreground">الفاتورة</span>
                              <Link
                                href={`/invoices/${s.invoice.id}`}
                                className="font-number font-black text-primary hover:underline text-base"
                              >
                                #{s.invoice.invoice_number || s.invoice.id}
                              </Link>
                            </div>
                          )}
                          <div className="flex items-center justify-between py-3">
                            <span className="font-bold text-muted-foreground">المبلغ</span>
                            <span className="font-number font-black text-base text-info">
                              {formatMoney(s.amount)}{' '}
                              <span className="text-xs font-normal text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          {s.notes && (
                            <div className="flex items-center justify-between py-3">
                              <span className="font-bold text-muted-foreground">ملاحظة</span>
                              <span className="font-bold text-foreground">{s.notes}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between py-3">
                            <span className="font-bold text-muted-foreground">وسيلة التسوية</span>
                            <span className="font-bold text-foreground">
                              {s.payment_method.name}
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-3">
                            <span className="font-bold text-muted-foreground">التاريخ</span>
                            <span className="font-number font-bold text-foreground">
                              {formatShortDate(s.created_at)}
                            </span>
                          </div>
                        </div>

                        <div className="px-5 py-3.5 border-t border-borderSubtle bg-surface-subtle">
                          <SettlementActionButtons
                            settlement={s}
                            canManageSettlements={canManageSettlements}
                            layout="card"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Pagination */}
                  <Pagination
                    links={settlements.links}
                    currentPage={settlements.current_page}
                    lastPage={settlements.last_page}
                  />
                </>
              )}
            </SpatialCard>
          </div>
        </div>
      </AppShell>

      <FilterDrawer
        isOpen={filterOpen}
        title="تصفية التسويات المتقدمة"
        subtitle="تخصيص نتائج البحث والفلترة بدقة"
        activeCount={activeFilterCount}
        onClose={() => setFilterOpen(false)}
        applyFilter={applyFilter}
        resetFilter={resetFilter}
        hasFilter={hasFilter}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* الصف 1 - يمين: العميل */}
          <div className="p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5">
            <h4 className="text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3">
              <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                <User className="w-4 h-4" />
              </span>
              <span className="text-foreground">العميل والمعلومات الأساسية</span>
            </h4>
            <ModernSelect
              compact
              label="العميل"
              placeholder="الكل"
              options={[{ label: 'الكل' }, ...customers.map((c) => ({ label: c.name }))]}
              defaultValue={
                fCustomer ? customers.find((c) => String(c.id) === fCustomer)?.name ?? '' : 'الكل'
              }
              onSelect={(val) =>
                setFCustomer(
                  val === 'الكل' ? '' : String(customers.find((c) => c.name === val)?.id ?? '')
                )
              }
            />
          </div>

          {/* الصف 1 - يسار: وسيلة التسوية */}
          <div className="p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5">
            <h4 className="text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3">
              <span className="w-7 h-7 rounded-control bg-info/15 text-info flex items-center justify-center shrink-0 border border-info/25">
                <CreditCard className="w-4 h-4" />
              </span>
              <span className="text-foreground">وسيلة التسوية</span>
            </h4>
            <ModernSelect
              compact
              label="طريقة التسوية"
              placeholder="الكل"
              options={[{ label: 'الكل' }, ...paymentMethods.map((m) => ({ label: m.name }))]}
              defaultValue={
                fMethod ? paymentMethods.find((m) => String(m.id) === fMethod)?.name ?? '' : 'الكل'
              }
              onSelect={(val) =>
                setFMethod(
                  val === 'الكل' ? '' : String(paymentMethods.find((m) => m.name === val)?.id ?? '')
                )
              }
            />
          </div>

          {/* الصف 2 - يمين: نطاق المبالغ */}
          <div className="p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5">
            <h4 className="text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3">
              <span className="w-7 h-7 rounded-control bg-success/15 text-success flex items-center justify-center shrink-0 border border-success/25">
                <Banknote className="w-4 h-4" />
              </span>
              <span className="text-foreground">نطاق المبالغ</span>
            </h4>
            <AmountRangeInput
              compact
              label="المبلغ (من — إلى)"
              valueFrom={fAmountFrom}
              valueTo={fAmountTo}
              onChange={(from, to) => {
                setFAmountFrom(from);
                setFAmountTo(to);
              }}
            />
          </div>

          {/* الصف 2 - يسار: نطاق التواريخ */}
          <div className="p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5">
            <h4 className="text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3">
              <span className="w-7 h-7 rounded-control bg-warning/15 text-warning flex items-center justify-center shrink-0 border border-warning/25">
                <CalendarDays className="w-4 h-4" />
              </span>
              <span className="text-foreground">نطاق التواريخ</span>
            </h4>
            <div className="flex flex-col gap-3.5">
              <DateFilterInput compact label="من تاريخ" value={fDateFrom} onChange={setFDateFrom} />
              <DateFilterInput compact label="إلى تاريخ" value={fDateTo} onChange={setFDateTo} />
            </div>
          </div>
        </div>
      </FilterDrawer>

      <NumberPadModal
        isOpen={padConfig.open}
        title="المبلغ"
        initialValue={form.data.amount || (padConfig.max ? String(padConfig.max) : '')}
        maxValue={padConfig.max}
        onClose={() => setPadConfig({ open: false })}
        onConfirm={(v) => {
          form.setData('amount', v);
          setPadConfig({ open: false });
        }}
      />
    </>
  );
}
