import { useState } from 'react';
import { router, Link } from '@inertiajs/react';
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
  ShoppingCart,
  RotateCcw,
  SlidersHorizontal,
  Search,
  Hash,
  CreditCard,
  Banknote,
  CalendarDays,
  X,
} from 'lucide-react';
import { CancelPurchaseModal, type CancelablePurchase } from './components/CancelPurchaseModal';
import { PurchaseActionButtons } from './components/PurchaseActionButtons';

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
interface Purchase extends CancelablePurchase {
  id: number;
  supplier: Supplier | null;
  total: string;
  paid_amount: string;
  due_amount: string;
  payment_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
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
  purchases: Paginated<Purchase>;
  counts?: { active: number; deleted: number };
  suppliers: Supplier[];
  products: Product[];
  paymentMethods: PaymentMethod[];
  canManagePurchases?: boolean;
  flash?: { success?: string; error?: string };
}

const statusLabel: Record<Purchase['payment_status'], string> = {
  unpaid: 'غير مدفوع',
  partial: 'جزئي',
  paid: 'مدفوع',
};

const statusClass: Record<Purchase['payment_status'], string> = {
  unpaid: 'bg-destructive/12 text-destructive border border-destructive/25',
  partial: 'bg-warning/15 text-warning border border-warning/30',
  paid: 'bg-success/15 text-success border border-success/30',
};

const FILTER_BOX_CLS =
  'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5';

const FILTER_HEADING_CLS =
  'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

export default function PurchasesIndex({
  purchases,
  counts,
  suppliers = [],
  products = [],
  paymentMethods = [],
  canManagePurchases = false,
  flash,
}: Props) {
  const [cancelTarget, setCancelTarget] = useState<Purchase | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  const [showIdPad, setShowIdPad] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('filter[tab]') === 'deleted' ? 'deleted' : 'active';
  const [activeTab, setActiveTab] = useState<'active' | 'deleted'>(initialTab);

  const [fPurchaseId, setFPurchaseId] = useState(params.get('filter[id]') ?? '');
  const [fSupplier, setFSupplier] = useState(params.get('filter[supplier_id]') ?? '');
  const [fStatus, setFStatus] = useState(params.get('filter[payment_status]') ?? '');
  const [fProduct, setFProduct] = useState(params.get('filter[product_id]') ?? '');
  const [fDateFrom, setFDateFrom] = useState(params.get('filter[date_from]') ?? '');
  const [fDateTo, setFDateTo] = useState(params.get('filter[date_to]') ?? '');
  const [fAmountFrom, setFAmountFrom] = useState(params.get('filter[amount_from]') ?? '');
  const [fAmountTo, setFAmountTo] = useState(params.get('filter[amount_to]') ?? '');
  const [fPayMethod, setFPayMethod] = useState(params.get('filter[payment_method_id]') ?? '');

  const activeFilterCount = [
    fPurchaseId,
    fSupplier,
    fStatus,
    fProduct,
    fDateFrom,
    fDateTo,
    fAmountFrom,
    fAmountTo,
    fPayMethod,
  ].filter(Boolean).length;
  const hasFilter = activeFilterCount > 0;

  const displayPurchases = purchases.data;
  const activeCount = counts?.active ?? (activeTab === 'active' ? purchases.total : 0);
  const deletedCount = counts?.deleted ?? (activeTab === 'deleted' ? purchases.total : 0);

  function getFilterParams(targetTab = activeTab) {
    const f: Record<string, string> = {};
    if (targetTab === 'deleted') f['filter[tab]'] = 'deleted';
    if (fPurchaseId) f['filter[id]'] = fPurchaseId;
    if (fSupplier) f['filter[supplier_id]'] = fSupplier;
    if (fStatus) f['filter[payment_status]'] = fStatus;
    if (fProduct) f['filter[product_id]'] = fProduct;
    if (fDateFrom) f['filter[date_from]'] = fDateFrom;
    if (fDateTo) f['filter[date_to]'] = fDateTo;
    if (fAmountFrom) f['filter[amount_from]'] = fAmountFrom;
    if (fAmountTo) f['filter[amount_to]'] = fAmountTo;
    if (fPayMethod) f['filter[payment_method_id]'] = fPayMethod;
    return f;
  }

  function applyFilter() {
    setFilterDrawerOpen(false);
    router.get('/purchases', getFilterParams(), { preserveScroll: true });
  }

  function resetFilter() {
    setFPurchaseId('');
    setFSupplier('');
    setFStatus('');
    setFProduct('');
    setFDateFrom('');
    setFDateTo('');
    setFAmountFrom('');
    setFAmountTo('');
    setFPayMethod('');
    setFilterDrawerOpen(false);
    const f: Record<string, string> = {};
    if (activeTab === 'deleted') f['filter[tab]'] = 'deleted';
    router.get('/purchases', f, { preserveScroll: true });
  }

  function switchTab(tab: 'active' | 'deleted') {
    setActiveTab(tab);
    router.get('/purchases', getFilterParams(tab), { preserveScroll: true });
  }

  return (
    <>
      <AppShell pageTitle="المشتريات">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <ShoppingCart className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    فواتير الشراء
                  </h1>
                  <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    سجل وإدارة فواتير الشراء ومتابعة حسابات الموردين
                  </p>
                </div>
              </div>

              <Link
                href="/purchases/create"
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center'
                )}
              >
                <Plus className="w-5 h-5 modern:w-4 modern:h-4 stroke-[2.5]" />
                <span>فاتورة شراء جديدة</span>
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
                الفواتير النشطة ({activeCount})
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
                الفواتير الملغاة ({deletedCount})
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
                <span>تصفية المشتريات</span>
                {hasFilter && (
                  <span className="px-2 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-xs font-black">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Purchases Table / Cards */}
          <SpatialCard
            title={
              activeTab === 'active'
                ? `الفواتير النشطة (${purchases.total})`
                : `الفواتير الملغاة (${purchases.total})`
            }
            icon={<ShoppingCart className="w-5 h-5 text-primary" />}
          >
            {displayPurchases.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <ShoppingCart className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  {activeTab === 'active'
                    ? 'لا توجد فواتير شراء نشطة مطابقة'
                    : 'لا توجد فواتير شراء ملغاة مطابقة'}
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
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">الإجمالي</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المدفوع</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المتبقي</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">الحالة</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">التاريخ</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                          الإجراءات
                        </th>
                      </>
                    }
                  >
                    {displayPurchases.map((p) => {
                      const due = parseFloat(p.due_amount);
                      return (
                        <tr
                          key={p.id}
                          className={cn(
                            'hover:bg-primary/5 transition-colors',
                            p.deleted_at && 'opacity-70'
                          )}
                        >
                          <td className="p-4 modern:px-4 modern:py-3.5 font-number font-black text-muted-foreground modern:text-sm">
                            #{p.id}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                            {p.supplier?.name ?? 'مورد غير معروف'}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-foreground modern:text-base whitespace-nowrap">
                            {formatMoney(p.total)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-success modern:text-base whitespace-nowrap">
                            {formatMoney(p.paid_amount)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td
                            className={cn(
                              'p-4 modern:px-4 modern:py-3.5 text-center font-number font-black modern:text-base whitespace-nowrap',
                              due > 0 ? 'text-warning' : 'text-muted-foreground'
                            )}
                          >
                            {formatMoney(p.due_amount)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            {p.deleted_at ? (
                              <span className="px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge text-xs font-black bg-destructive/12 text-destructive border border-destructive/25">
                                ملغي
                              </span>
                            ) : (
                              <span
                                className={cn(
                                  'px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge text-xs font-black',
                                  statusClass[p.payment_status]
                                )}
                              >
                                {statusLabel[p.payment_status]}
                              </span>
                            )}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <span className="px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-sm font-number font-black text-foreground dir-ltr">
                              {formatShortDate(p.created_at)}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                            <PurchaseActionButtons
                              purchase={p}
                              canManagePurchases={canManagePurchases}
                              onCancel={() => setCancelTarget(p)}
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
                  {displayPurchases.map((p) => {
                    const due = parseFloat(p.due_amount);
                    return (
                      <div
                        key={p.id}
                        className={cn(
                          'rounded-card border legacy:border-black/10 dark:legacy:border-white/12 modern:border-borderSubtle legacy:bg-black/[0.02] dark:legacy:bg-white/[0.03] modern:bg-card overflow-hidden shadow-sm',
                          p.deleted_at && 'opacity-70'
                        )}
                      >
                        <div className="px-5 py-4 modern:px-4 modern:py-3.5 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between gap-3">
                          <div className="flex flex-col gap-1">
                            <span className="font-black text-lg modern:text-base text-foreground">
                              {p.supplier?.name ?? 'مورد غير معروف'}
                            </span>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-number font-bold text-muted-foreground">
                                #{p.id}
                              </span>
                              <span className="text-xs font-number font-bold text-muted-foreground dir-ltr">
                                {formatShortDate(p.created_at)}
                              </span>
                            </div>
                          </div>
                          {p.deleted_at ? (
                            <span className="px-2.5 py-1 rounded-badge text-xs font-black bg-destructive/12 text-destructive border border-destructive/25 shrink-0">
                              ملغي
                            </span>
                          ) : (
                            <span
                              className={cn(
                                'px-2.5 py-1 rounded-badge text-xs font-black shrink-0',
                                statusClass[p.payment_status]
                              )}
                            >
                              {statusLabel[p.payment_status]}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-3 px-5 py-4 modern:px-4 modern:py-3.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">الإجمالي</span>
                            <span className="font-number font-black text-base text-foreground">
                              {formatMoney(p.total)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">المدفوع</span>
                            <span className="font-number font-black text-base text-success">
                              {formatMoney(p.paid_amount)}{' '}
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
                                due > 0 ? 'text-warning' : 'text-muted-foreground'
                              )}
                            >
                              {formatMoney(p.due_amount)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="px-5 py-4 modern:px-4 modern:py-3 border-t border-borderSubtle bg-surface-subtle/50">
                          <PurchaseActionButtons
                            purchase={p}
                            canManagePurchases={canManagePurchases}
                            onCancel={() => setCancelTarget(p)}
                            layout="card"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Pagination links={purchases.links} lastPage={purchases.last_page} />
              </>
            )}
          </SpatialCard>
        </div>
      </AppShell>

      {cancelTarget && (
        <CancelPurchaseModal purchase={cancelTarget} onClose={() => setCancelTarget(null)} />
      )}

      <FilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="تصفية فواتير الشراء المتقدمة"
        subtitle="تخصيص نتائج البحث والفلترة بدقة"
        activeCount={activeFilterCount}
        applyFilter={applyFilter}
        resetFilter={resetFilter}
        hasFilter={hasFilter}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* البحث والموردين */}
          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                <Search className="w-4 h-4" />
              </span>
              <span className="text-foreground">البحث والمعلومات الأساسية</span>
            </h4>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-bold text-foreground">رقم فاتورة الشراء</label>
              <button
                type="button"
                onClick={() => setShowIdPad(true)}
                className={cn(
                  'spatial-input h-11 rounded-control px-3.5 text-[15px] font-number font-bold cursor-pointer hover:border-primary/40 transition-all active:scale-95 flex items-center justify-between gap-2 border',
                  fPurchaseId ? 'text-foreground' : 'text-muted-foreground/60'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Hash className="w-4 h-4 text-primary shrink-0" />
                  <span className="truncate">
                    {fPurchaseId ? `#${fPurchaseId}` : 'ادخل رقم الفاتورة...'}
                  </span>
                </div>
                {fPurchaseId && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setFPurchaseId('');
                    }}
                    className="w-6 h-6 rounded-badge bg-muted flex items-center justify-center text-xs text-foreground hover:bg-destructive hover:text-destructive-foreground transition-colors shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </span>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                label="حالة الدفع"
                placeholder="الكل"
                options={[
                  { label: 'الكل' },
                  { label: 'غير مدفوع' },
                  { label: 'جزئي' },
                  { label: 'مدفوع' },
                ]}
                defaultValue={fStatus ? statusLabel[fStatus as keyof typeof statusLabel] : 'الكل'}
                onSelect={(val) =>
                  setFStatus(
                    val === 'غير مدفوع'
                      ? 'unpaid'
                      : val === 'جزئي'
                        ? 'partial'
                        : val === 'مدفوع'
                          ? 'paid'
                          : ''
                  )
                }
              />
            </div>
          </div>

          {/* طريقة الدفع والمنتجات */}
          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-info/15 text-info flex items-center justify-center shrink-0 border border-info/25">
                <CreditCard className="w-4 h-4" />
              </span>
              <span className="text-foreground">طريقة الدفع والمنتجات</span>
            </h4>

            <ModernSelect
              compact
              label="طريقة الدفع"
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
              label="الإجمالي (من — إلى)"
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

      <NumberPadModal
        isOpen={showIdPad}
        title="البحث برقم فاتورة الشراء"
        initialValue={fPurchaseId}
        onClose={() => setShowIdPad(false)}
        onConfirm={(v) => {
          setFPurchaseId(v);
          setShowIdPad(false);
        }}
      />
    </>
  );
}
