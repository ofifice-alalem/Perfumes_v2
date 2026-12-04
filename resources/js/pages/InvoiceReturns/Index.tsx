import { useState } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect, Pagination } from '@/components/ui/SpatialComponents';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { AmountRangeInput } from '@/components/ui/AmountRangeInput';
import { DashboardDataTable } from '@/components/dashboard';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatShortDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  Plus,
  RotateCcw,
  SlidersHorizontal,
  User,
  CreditCard,
  Banknote,
  CalendarDays,
} from 'lucide-react';
import { CancelReturnModal, type CancelableReturn } from './components/CancelReturnModal';
import { ReturnActionButtons } from './components/ReturnActionButtons';

interface Customer {
  id: number;
  name: string;
}
interface Product {
  id: number;
  name: string;
}
interface PaymentMethod {
  id: number;
  name: string;
}
interface InvoiceReturn extends CancelableReturn {
  id: number;
  customer_id: number | null;
  customer: Customer | null;
  invoice: { id: number; invoice_number?: string | null; deleted_at?: string | null } | null;
  total: string;
  recovered_amount: string;
  due_recovery: string;
  recovery_status: 'unpaid' | 'partial' | 'paid';
  created_at: string;
  deleted_at: string | null;
  settlements_total: string | null;
}
interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  links: { url: string | null; label: string; active: boolean }[];
}
interface Props {
  returns: Paginated<InvoiceReturn>;
  counts?: { active: number; deleted: number };
  customers: Customer[];
  products: Product[];
  paymentMethods: PaymentMethod[];
  canManageReturns?: boolean;
  flash?: { success?: string; error?: string };
}

const recoveryLabel: Record<InvoiceReturn['recovery_status'], string> = {
  unpaid: 'لم يُسترد',
  partial: 'مسترد جزئياً',
  paid: 'مسترد بالكامل',
};

const recoveryClass: Record<InvoiceReturn['recovery_status'], string> = {
  unpaid: 'bg-destructive/12 text-destructive border border-destructive/25',
  partial: 'bg-warning/15 text-warning border border-warning/30',
  paid: 'bg-success/15 text-success border border-success/30',
};

const FILTER_BOX_CLS =
  'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5';

const FILTER_HEADING_CLS =
  'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

export default function InvoiceReturnsIndex({
  returns: data,
  counts,
  customers,
  products,
  paymentMethods,
  canManageReturns = false,
  flash,
}: Props) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<InvoiceReturn | null>(null);

  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('filter[tab]') === 'deleted' ? 'deleted' : 'active';
  const [activeTab, setActiveTab] = useState<'active' | 'deleted'>(initialTab);

  const [fCustomer, setFCustomer] = useState(params.get('filter[customer_id]') ?? '');
  const [fProduct, setFProduct] = useState(params.get('filter[product_id]') ?? '');
  const [fStatus, setFStatus] = useState(params.get('filter[recovery_status]') ?? '');
  const [fPayMethod, setFPayMethod] = useState(params.get('filter[payment_method_id]') ?? '');
  const [fDateFrom, setFDateFrom] = useState(params.get('filter[date_from]') ?? '');
  const [fDateTo, setFDateTo] = useState(params.get('filter[date_to]') ?? '');
  const [fAmountFrom, setFAmountFrom] = useState(params.get('filter[amount_from]') ?? '');
  const [fAmountTo, setFAmountTo] = useState(params.get('filter[amount_to]') ?? '');

  const activeFilterCount = [
    fCustomer,
    fProduct,
    fStatus,
    fPayMethod,
    fDateFrom,
    fDateTo,
    fAmountFrom,
    fAmountTo,
  ].filter(Boolean).length;
  const hasFilter = activeFilterCount > 0;

  const displayReturns = data.data;
  const activeCount = counts?.active ?? (activeTab === 'active' ? data.total : 0);
  const deletedCount = counts?.deleted ?? (activeTab === 'deleted' ? data.total : 0);

  function getFilterParams(targetTab = activeTab) {
    const f: Record<string, string> = {};
    if (targetTab === 'deleted') f['filter[tab]'] = 'deleted';
    if (fCustomer) f['filter[customer_id]'] = fCustomer;
    if (fProduct) f['filter[product_id]'] = fProduct;
    if (fStatus) f['filter[recovery_status]'] = fStatus;
    if (fPayMethod) f['filter[payment_method_id]'] = fPayMethod;
    if (fDateFrom) f['filter[date_from]'] = fDateFrom;
    if (fDateTo) f['filter[date_to]'] = fDateTo;
    if (fAmountFrom) f['filter[amount_from]'] = fAmountFrom;
    if (fAmountTo) f['filter[amount_to]'] = fAmountTo;
    return f;
  }

  function applyFilter() {
    setFilterOpen(false);
    router.get('/invoice-returns', getFilterParams(), { preserveScroll: true });
  }

  function resetFilter() {
    setFCustomer('');
    setFProduct('');
    setFStatus('');
    setFPayMethod('');
    setFDateFrom('');
    setFDateTo('');
    setFAmountFrom('');
    setFAmountTo('');
    setFilterOpen(false);
    const f: Record<string, string> = {};
    if (activeTab === 'deleted') f['filter[tab]'] = 'deleted';
    router.get('/invoice-returns', f, { preserveScroll: true });
  }

  function switchTab(tab: 'active' | 'deleted') {
    setActiveTab(tab);
    router.get('/invoice-returns', getFilterParams(tab), { preserveScroll: true });
  }

  return (
    <>
      <AppShell pageTitle="المرتجعات">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <RotateCcw className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    المرتجعات
                  </h1>
                  <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    إدارة مرتجعات العملاء واسترداد المبالغ
                  </p>
                </div>
              </div>

              <Link
                href="/invoice-returns/create"
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center'
                )}
              >
                <Plus className="w-5 h-5 modern:w-4 modern:h-4 stroke-[2.5]" />
                <span>مرتجع جديد</span>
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

          {/* Header Action Bar: Tabs & Filter Button */}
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
                المرتجعات النشطة ({activeCount})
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
                المرتجعات الملغاة ({deletedCount})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 modern:gap-2">
              <button
                type="button"
                onClick={() => setFilterOpen(true)}
                className={cn(
                  buttonVariants({
                    variant: hasFilter ? 'dashboard-primary' : 'dashboard-secondary',
                    size: 'dashboard',
                  })
                )}
              >
                <SlidersHorizontal className="w-5 h-5 modern:w-4 modern:h-4" />
                <span>تصفية المرتجعات</span>
                {hasFilter && (
                  <span className="px-2 py-0.5 rounded-badge bg-primary-foreground text-primary font-number text-xs font-black">
                    {activeFilterCount}
                  </span>
                )}
              </button>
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
            </div>
          </div>

          {/* Returns Table / Cards */}
          <SpatialCard
            title={
              activeTab === 'active'
                ? `المرتجعات النشطة (${data.total})`
                : `المرتجعات الملغاة (${data.total})`
            }
          >
            {displayReturns.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <RotateCcw className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  لا توجد مرتجعات مطابقة في هذا التصنيف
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
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">العميل</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">الفاتورة</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المرتجع</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المسترد</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المتبقي</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">الحالة</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">التاريخ</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                          الإجراءات
                        </th>
                      </>
                    }
                  >
                    {displayReturns.map((ret) => {
                      const due = parseFloat(ret.due_recovery);
                      return (
                        <tr
                          key={ret.id}
                          className={cn(
                            'hover:bg-primary/5 transition-colors',
                            ret.deleted_at && 'opacity-70'
                          )}
                        >
                          <td className="p-4 modern:px-4 modern:py-3.5 font-number font-black text-muted-foreground modern:text-sm">
                            #{ret.id}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                            {ret.customer?.name ?? 'زبون نقدي'}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number">
                            {ret.invoice ? (
                              <Link
                                href={`/invoices/${ret.invoice.id}`}
                                className="font-black text-primary hover:underline text-base modern:text-sm"
                              >
                                #{ret.invoice.invoice_number || ret.invoice.id}
                              </Link>
                            ) : (
                              <span className="text-muted-foreground font-bold">—</span>
                            )}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-warning modern:text-base whitespace-nowrap">
                            {formatMoney(ret.total)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-info modern:text-base whitespace-nowrap">
                            {formatMoney(ret.recovered_amount)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td
                            className={cn(
                              'p-4 modern:px-4 modern:py-3.5 text-center font-number font-black modern:text-base whitespace-nowrap',
                              due > 0 ? 'text-destructive' : 'text-muted-foreground'
                            )}
                          >
                            {formatMoney(ret.due_recovery)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            {ret.deleted_at ? (
                              <span className="px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge text-xs font-black bg-destructive/12 text-destructive border border-destructive/25">
                                ملغي
                              </span>
                            ) : (
                              <span
                                className={cn(
                                  'px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge text-xs font-black',
                                  recoveryClass[ret.recovery_status]
                                )}
                              >
                                {recoveryLabel[ret.recovery_status]}
                              </span>
                            )}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <span className="px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-sm font-number font-black text-foreground dir-ltr">
                              {formatShortDate(ret.created_at)}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                            <ReturnActionButtons
                              invoiceReturn={ret}
                              canManageReturns={canManageReturns}
                              onCancel={() => setCancelTarget(ret)}
                              layout="table"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </DashboardDataTable>
                </div>

                {/* Mobile Cards */}
                <div className="flex flex-col gap-4 modern:gap-3 lg:hidden">
                  {displayReturns.map((ret) => {
                    const due = parseFloat(ret.due_recovery);
                    return (
                      <div
                        key={ret.id}
                        className={cn(
                          'rounded-card border legacy:border-black/10 dark:legacy:border-white/12 modern:border-borderSubtle legacy:bg-black/[0.02] dark:legacy:bg-white/[0.03] modern:bg-card overflow-hidden shadow-sm',
                          ret.deleted_at && 'opacity-70'
                        )}
                      >
                        <div className="px-5 py-4 modern:px-4 modern:py-3.5 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between gap-3">
                          <div className="flex flex-col gap-1">
                            <span className="font-black text-lg modern:text-base text-foreground">
                              {ret.customer?.name ?? 'زبون نقدي'}
                            </span>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-number font-bold text-muted-foreground">
                                #{ret.id}
                              </span>
                              {ret.deleted_at ? (
                                <span className="text-xs font-black px-2.5 py-0.5 rounded-badge bg-destructive/12 text-destructive border border-destructive/25">
                                  ملغي
                                </span>
                              ) : (
                                <span
                                  className={cn(
                                    'text-xs font-black px-2.5 py-0.5 rounded-badge',
                                    recoveryClass[ret.recovery_status]
                                  )}
                                >
                                  {recoveryLabel[ret.recovery_status]}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col divide-y divide-borderSubtle px-5 modern:px-4">
                          {ret.invoice && (
                            <div className="flex items-center justify-between py-3">
                              <span className="text-sm font-bold text-muted-foreground">الفاتورة</span>
                              <Link
                                href={`/invoices/${ret.invoice.id}`}
                                className="font-number font-black text-base text-primary hover:underline"
                              >
                                #{ret.invoice.invoice_number || ret.invoice.id}
                              </Link>
                            </div>
                          )}
                          <div className="flex items-center justify-between py-3">
                            <span className="text-sm font-bold text-muted-foreground">المرتجع</span>
                            <span className="font-number font-black text-lg text-warning">
                              {formatMoney(ret.total)}{' '}
                              <span className="text-xs font-bold text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-3">
                            <span className="text-sm font-bold text-muted-foreground">المسترد</span>
                            <span className="font-number font-black text-lg text-info">
                              {formatMoney(ret.recovered_amount)}{' '}
                              <span className="text-xs font-bold text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-3">
                            <span className="text-sm font-bold text-muted-foreground">المتبقي</span>
                            <span
                              className={cn(
                                'font-number font-black text-lg',
                                due > 0 ? 'text-destructive' : 'text-muted-foreground'
                              )}
                            >
                              {formatMoney(ret.due_recovery)}{' '}
                              <span className="text-xs font-bold text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-3">
                            <span className="text-sm font-bold text-muted-foreground">التاريخ</span>
                            <span className="text-sm font-number font-black text-foreground dir-ltr">
                              {formatShortDate(ret.created_at)}
                            </span>
                          </div>
                        </div>

                        <div className="px-5 py-4 modern:px-4 modern:py-3 border-t border-borderSubtle bg-surface-subtle/50">
                          <ReturnActionButtons
                            invoiceReturn={ret}
                            canManageReturns={canManageReturns}
                            onCancel={() => setCancelTarget(ret)}
                            layout="card"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Pagination links={data.links} lastPage={data.last_page} />
              </>
            )}
          </SpatialCard>
        </div>
      </AppShell>

      <FilterDrawer
        isOpen={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="تصفية المرتجعات المتقدمة"
        subtitle="تخصيص نتائج البحث والفلترة بدقة"
        activeCount={activeFilterCount}
        applyFilter={applyFilter}
        resetFilter={resetFilter}
        hasFilter={hasFilter}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* العميل والمنتج */}
          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                <User className="w-4 h-4" />
              </span>
              <span className="text-foreground">العميل والمنتج</span>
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
            <ModernSelect
              compact
              label="المنتج"
              placeholder="الكل"
              options={[{ label: 'الكل' }, ...products.map((p) => ({ label: p.name }))]}
              defaultValue={
                fProduct ? products.find((p) => String(p.id) === fProduct)?.name ?? '' : 'الكل'
              }
              onSelect={(val) =>
                setFProduct(
                  val === 'الكل' ? '' : String(products.find((p) => p.name === val)?.id ?? '')
                )
              }
            />
          </div>

          {/* حالة الاسترداد ووسيلة التسوية */}
          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-info/15 text-info flex items-center justify-center shrink-0 border border-info/25">
                <CreditCard className="w-4 h-4" />
              </span>
              <span className="text-foreground">حالة الاسترداد والتسوية</span>
            </h4>
            <ModernSelect
              compact
              label="حالة الاسترداد"
              placeholder="الكل"
              options={[
                { label: 'الكل' },
                { label: 'لم يُسترد' },
                { label: 'مسترد جزئياً' },
                { label: 'مسترد بالكامل' },
              ]}
              defaultValue={fStatus ? recoveryLabel[fStatus as keyof typeof recoveryLabel] : 'الكل'}
              onSelect={(val) =>
                setFStatus(
                  val === 'لم يُسترد'
                    ? 'unpaid'
                    : val === 'مسترد جزئياً'
                      ? 'partial'
                      : val === 'مسترد بالكامل'
                        ? 'paid'
                        : ''
                )
              }
            />
            <ModernSelect
              compact
              label="وسيلة التسوية"
              placeholder="الكل"
              options={[
                { label: 'الكل' },
                { label: 'هجين' },
                ...paymentMethods.map((m) => ({ label: m.name })),
              ]}
              defaultValue={
                fPayMethod === 'hybrid'
                  ? 'هجين'
                  : fPayMethod
                    ? paymentMethods.find((m) => String(m.id) === fPayMethod)?.name ?? ''
                    : 'الكل'
              }
              onSelect={(val) =>
                setFPayMethod(
                  val === 'الكل'
                    ? ''
                    : val === 'هجين'
                      ? 'hybrid'
                      : String(paymentMethods.find((m) => m.name === val)?.id ?? '')
                )
              }
            />
          </div>

          {/* نطاق المبالغ */}
          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-success/15 text-success flex items-center justify-center shrink-0 border border-success/25">
                <Banknote className="w-4 h-4" />
              </span>
              <span className="text-foreground">نطاق المبالغ</span>
            </h4>
            <AmountRangeInput
              compact
              label="إجمالي المرتجع (من — إلى)"
              valueFrom={fAmountFrom}
              valueTo={fAmountTo}
              onChange={(from, to) => {
                setFAmountFrom(from);
                setFAmountTo(to);
              }}
            />
          </div>

          {/* نطاق التواريخ */}
          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-warning/15 text-warning flex items-center justify-center shrink-0 border border-warning/25">
                <CalendarDays className="w-4 h-4" />
              </span>
              <span className="text-foreground">نطاق التواريخ</span>
            </h4>
            <DateFilterInput compact label="من تاريخ" value={fDateFrom} onChange={setFDateFrom} />
            <DateFilterInput compact label="إلى تاريخ" value={fDateTo} onChange={setFDateTo} />
          </div>
        </div>
      </FilterDrawer>

      {cancelTarget && (
        <CancelReturnModal invoiceReturn={cancelTarget} onClose={() => setCancelTarget(null)} />
      )}
    </>
  );
}
