import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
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
import {
  CancelPurchaseReturnModal,
  type CancelablePurchaseReturn,
} from './components/CancelPurchaseReturnModal';
import { PurchaseReturnActionButtons } from './components/PurchaseReturnActionButtons';

interface Supplier {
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
interface PurchaseReturn extends CancelablePurchaseReturn {
  id: number;
  supplier: Supplier | null;
  purchase: { id: number; deleted_at?: string | null } | null;
  total: string;
  recovered_amount: string;
  due_recovery: string;
  recovery_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
  settlements_total: string | null;
}
interface Paginated<T> {
  data: T[];
  total: number;
  current_page: number;
  last_page: number;
  links: { url: string | null; label: string; active: boolean }[];
}
interface Props {
  returns: Paginated<PurchaseReturn>;
  counts?: { active: number; deleted: number };
  suppliers: Supplier[];
  products: Product[];
  paymentMethods: PaymentMethod[];
  canManageReturns?: boolean;
  flash?: { success?: string; error?: string };
}

const recoveryLabel: Record<PurchaseReturn['recovery_status'], string> = {
  unpaid: 'لم يُسترد',
  partial: 'جزئي',
  paid: 'مسترد',
};

const recoveryClass: Record<PurchaseReturn['recovery_status'], string> = {
  unpaid: 'bg-destructive/12 text-destructive border border-destructive/25',
  partial: 'bg-warning/15 text-warning border border-warning/30',
  paid: 'bg-success/15 text-success border border-success/30',
};

const FILTER_BOX_CLS =
  'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5';

const FILTER_HEADING_CLS =
  'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

export default function PurchaseReturnsIndex({
  returns: data,
  counts,
  suppliers = [],
  products = [],
  paymentMethods = [],
  canManageReturns = false,
  flash,
}: Props) {
  const [cancelTarget, setCancelTarget] = useState<PurchaseReturn | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('filter[tab]') === 'deleted' ? 'deleted' : 'active';
  const [activeTab, setActiveTab] = useState<'active' | 'deleted'>(initialTab);

  const [fSupplier, setFSupplier] = useState(params.get('filter[supplier_id]') ?? '');
  const [fStatus, setFStatus] = useState(params.get('filter[recovery_status]') ?? '');
  const [fDateFrom, setFDateFrom] = useState(params.get('filter[date_from]') ?? '');
  const [fDateTo, setFDateTo] = useState(params.get('filter[date_to]') ?? '');
  const [fAmountFrom, setFAmountFrom] = useState(params.get('filter[amount_from]') ?? '');
  const [fAmountTo, setFAmountTo] = useState(params.get('filter[amount_to]') ?? '');
  const [fProduct, setFProduct] = useState(params.get('filter[product_id]') ?? '');
  const [fPayMethod, setFPayMethod] = useState(params.get('filter[payment_method_id]') ?? '');

  const activeFilterCount = [
    fSupplier,
    fStatus,
    fDateFrom,
    fDateTo,
    fAmountFrom,
    fAmountTo,
    fProduct,
    fPayMethod,
  ].filter(Boolean).length;
  const hasFilter = activeFilterCount > 0;

  const displayReturns = data.data;
  const activeCount = counts?.active ?? (activeTab === 'active' ? data.total : 0);
  const deletedCount = counts?.deleted ?? (activeTab === 'deleted' ? data.total : 0);

  function getFilterParams(targetTab = activeTab) {
    const f: Record<string, string> = {};
    if (targetTab === 'deleted') f['filter[tab]'] = 'deleted';
    if (fSupplier) f['filter[supplier_id]'] = fSupplier;
    if (fStatus) f['filter[recovery_status]'] = fStatus;
    if (fDateFrom) f['filter[date_from]'] = fDateFrom;
    if (fDateTo) f['filter[date_to]'] = fDateTo;
    if (fAmountFrom) f['filter[amount_from]'] = fAmountFrom;
    if (fAmountTo) f['filter[amount_to]'] = fAmountTo;
    if (fProduct) f['filter[product_id]'] = fProduct;
    if (fPayMethod) f['filter[payment_method_id]'] = fPayMethod;
    return f;
  }

  function applyFilter() {
    setFilterDrawerOpen(false);
    router.get('/purchase-returns', getFilterParams(), { preserveScroll: true });
  }

  function resetFilter() {
    setFSupplier('');
    setFStatus('');
    setFDateFrom('');
    setFDateTo('');
    setFAmountFrom('');
    setFAmountTo('');
    setFProduct('');
    setFPayMethod('');
    setFilterDrawerOpen(false);
    const f: Record<string, string> = {};
    if (activeTab === 'deleted') f['filter[tab]'] = 'deleted';
    router.get('/purchase-returns', f, { preserveScroll: true });
  }

  function switchTab(tab: 'active' | 'deleted') {
    setActiveTab(tab);
    router.get('/purchase-returns', getFilterParams(tab), { preserveScroll: true });
  }

  return (
    <>
      <AppShell pageTitle="مرتجع الشراء">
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
                    مرتجعات الموردين
                  </h1>
                  <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    سجل إرجاع البضاعة للموردين وتسوية المستحقات المالية
                  </p>
                </div>
              </div>

              <Link
                href="/purchase-returns/create"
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
                onClick={() => setFilterDrawerOpen(true)}
                className={cn(
                  'h-14 px-5 modern:h-11 modern:px-4 rounded-control border legacy:border-2 font-black modern:font-bold text-base modern:text-base flex items-center gap-3 modern:gap-2.5 transition-all active:scale-95 cursor-pointer shadow-sm modern:shadow-none',
                  hasFilter
                    ? 'bg-primary/12 border-primary/45 text-primary hover:bg-primary/18'
                    : 'legacy:bg-black/5 dark:legacy:bg-white/[0.06] legacy:border-black/10 dark:legacy:border-white/15 modern:bg-card modern:border-borderSubtle text-foreground hover:border-primary/50 modern:hover:bg-surface-elevated'
                )}
              >
                <span className="w-8 h-8 modern:w-7 modern:h-7 rounded-badge bg-primary/15 text-primary flex items-center justify-center shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <span>تصفية المرتجعات</span>
                {hasFilter && (
                  <span className="px-2 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-xs font-black">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Returns Table / Cards */}
          <SpatialCard
            title={
              activeTab === 'active'
                ? `المرتجعات النشطة (${data.total})`
                : `المرتجعات الملغاة (${data.total})`
            }
            icon={<RotateCcw className="w-5 h-5 text-primary" />}
          >
            {displayReturns.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <RotateCcw className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  {activeTab === 'active'
                    ? 'لا توجد مرتجعات نشطة مطابقة'
                    : 'لا توجد مرتجعات ملغاة مطابقة'}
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
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">المورد</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">
                          الفاتورة المرجعية
                        </th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">قيمة المرتجع</th>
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
                    {displayReturns.map((r) => {
                      const due = parseFloat(r.due_recovery);
                      return (
                        <tr
                          key={r.id}
                          className={cn(
                            'hover:bg-primary/5 transition-colors',
                            r.deleted_at && 'opacity-70'
                          )}
                        >
                          <td className="p-4 modern:px-4 modern:py-3.5 font-number font-black text-muted-foreground modern:text-sm">
                            #{r.id}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                            <Link
                              href={`/purchase-returns/${r.id}`}
                              className="hover:text-primary transition-colors"
                            >
                              {r.supplier?.name ?? 'مورد غير معروف'}
                            </Link>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number">
                            {r.purchase ? (
                              <Link
                                href={`/purchases/${r.purchase.id}`}
                                className="font-black text-primary hover:underline text-base modern:text-sm"
                              >
                                فاتورة #{r.purchase.id}
                              </Link>
                            ) : (
                              <span className="px-2.5 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-xs font-bold text-muted-foreground">
                                مستقل
                              </span>
                            )}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-warning modern:text-base whitespace-nowrap">
                            {formatMoney(r.total)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-info modern:text-base whitespace-nowrap">
                            {formatMoney(r.recovered_amount)}{' '}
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
                            {formatMoney(r.due_recovery)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            {r.deleted_at ? (
                              <span className="px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge text-xs font-black bg-destructive/12 text-destructive border border-destructive/25">
                                ملغي
                              </span>
                            ) : (
                              <span
                                className={cn(
                                  'px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge text-xs font-black',
                                  recoveryClass[r.recovery_status]
                                )}
                              >
                                {recoveryLabel[r.recovery_status]}
                              </span>
                            )}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <span className="px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-sm font-number font-black text-foreground dir-ltr">
                              {formatShortDate(r.created_at)}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                            <PurchaseReturnActionButtons
                              purchaseReturn={r}
                              canManageReturns={canManageReturns}
                              onCancel={() => setCancelTarget(r)}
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
                  {displayReturns.map((r) => {
                    const due = parseFloat(r.due_recovery);
                    return (
                      <div
                        key={r.id}
                        className={cn(
                          'rounded-card border legacy:border-black/10 dark:legacy:border-white/12 modern:border-borderSubtle legacy:bg-black/[0.02] dark:legacy:bg-white/[0.03] modern:bg-card overflow-hidden shadow-sm',
                          r.deleted_at && 'opacity-70'
                        )}
                      >
                        <div className="px-5 py-4 modern:px-4 modern:py-3.5 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between gap-3">
                          <div className="flex flex-col gap-1">
                            <span className="font-black text-lg modern:text-base text-foreground">
                              {r.supplier?.name ?? 'مورد غير معروف'}
                            </span>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-number font-bold text-muted-foreground">
                                #{r.id}
                              </span>
                              <span className="text-xs font-number font-bold text-muted-foreground dir-ltr">
                                {formatShortDate(r.created_at)}
                              </span>
                            </div>
                          </div>
                          {r.deleted_at ? (
                            <span className="px-2.5 py-1 rounded-badge text-xs font-black bg-destructive/12 text-destructive border border-destructive/25 shrink-0">
                              ملغي
                            </span>
                          ) : (
                            <span
                              className={cn(
                                'px-2.5 py-1 rounded-badge text-xs font-black shrink-0',
                                recoveryClass[r.recovery_status]
                              )}
                            >
                              {recoveryLabel[r.recovery_status]}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-3 px-5 py-4 modern:px-4 modern:py-3.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">المرتجع</span>
                            <span className="font-number font-black text-base text-warning">
                              {formatMoney(r.total)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">المسترد</span>
                            <span className="font-number font-black text-base text-info">
                              {formatMoney(r.recovered_amount)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">المتبقي</span>
                            <span
                              className={cn(
                                'font-number font-black text-base',
                                due > 0 ? 'text-destructive' : 'text-muted-foreground'
                              )}
                            >
                              {formatMoney(r.due_recovery)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                        </div>

                        {r.purchase && (
                          <div className="px-5 pb-3 modern:px-4 flex items-center justify-between text-xs font-bold">
                            <span className="text-muted-foreground">الفاتورة المرجعية:</span>
                            <Link
                              href={`/purchases/${r.purchase.id}`}
                              className="text-primary font-number font-black hover:underline"
                            >
                              #{r.purchase.id}
                            </Link>
                          </div>
                        )}

                        <div className="px-5 py-4 modern:px-4 modern:py-3 border-t border-borderSubtle bg-surface-subtle/50">
                          <PurchaseReturnActionButtons
                            purchaseReturn={r}
                            canManageReturns={canManageReturns}
                            onCancel={() => setCancelTarget(r)}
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
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="تصفية مرتجعات الموردين"
        subtitle="تخصيص نتائج البحث والفلترة بدقة"
        activeCount={activeFilterCount}
        applyFilter={applyFilter}
        resetFilter={resetFilter}
        hasFilter={hasFilter}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                <User className="w-4 h-4" />
              </span>
              <span className="text-foreground">المورد والمنتج</span>
            </h4>

            <ModernSelect
              compact
              label="المورد"
              placeholder="الكل"
              options={[{ label: 'الكل' }, ...suppliers.map((s) => ({ label: s.name }))]}
              defaultValue={
                fSupplier ? suppliers.find((s) => String(s.id) === fSupplier)?.name ?? '' : 'الكل'
              }
              onSelect={(val) =>
                setFSupplier(
                  val === 'الكل' ? '' : String(suppliers.find((s) => s.name === val)?.id ?? '')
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

          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-info/15 text-info flex items-center justify-center shrink-0 border border-info/25">
                <CreditCard className="w-4 h-4" />
              </span>
              <span className="text-foreground">الحالة ووسيلة الاسترداد</span>
            </h4>

            <ModernSelect
              compact
              label="حالة الاسترداد"
              placeholder="الكل"
              options={[
                { label: 'الكل' },
                { label: 'لم يُسترد' },
                { label: 'جزئي' },
                { label: 'مسترد' },
              ]}
              defaultValue={fStatus ? recoveryLabel[fStatus as keyof typeof recoveryLabel] : 'الكل'}
              onSelect={(val) =>
                setFStatus(
                  val === 'لم يُسترد'
                    ? 'unpaid'
                    : val === 'جزئي'
                      ? 'partial'
                      : val === 'مسترد'
                        ? 'paid'
                        : ''
                )
              }
            />

            <ModernSelect
              compact
              label="وسيلة الاسترداد"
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

          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-success/15 text-success flex items-center justify-center shrink-0 border border-success/25">
                <Banknote className="w-4 h-4" />
              </span>
              <span className="text-foreground">نطاق المبالغ</span>
            </h4>
            <AmountRangeInput
              compact
              label="قيمة المرتجع (من — إلى)"
              valueFrom={fAmountFrom}
              valueTo={fAmountTo}
              onChange={(from, to) => {
                setFAmountFrom(from);
                setFAmountTo(to);
              }}
            />
          </div>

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
        <CancelPurchaseReturnModal
          purchaseReturn={cancelTarget}
          onClose={() => setCancelTarget(null)}
        />
      )}
    </>
  );
}
