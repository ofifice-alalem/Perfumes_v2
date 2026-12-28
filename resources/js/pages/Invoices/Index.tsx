import { useState } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect, Pagination } from '@/components/ui/SpatialComponents';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { AmountRangeInput } from '@/components/ui/AmountRangeInput';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { DashboardDataTable } from '@/components/dashboard';
import { cn } from '@/lib/utils';
import {
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Search,
  FileText,
  Hash,
  Banknote,
  CreditCard,
  CalendarDays,
} from 'lucide-react';
import { CancelInvoiceModal } from './components/CancelInvoiceModal';
import { InvoicesFilterDrawer } from './components/InvoicesFilterDrawer';
import { InvoiceActionButtons } from './components/InvoiceActionButtons';

interface Customer {
  id: number;
  name: string;
}
interface User {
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
interface Invoice {
  id: number;
  invoice_number: string | null;
  customer: Customer | null;
  user: { name: string } | null;
  total: string;
  paid_amount: string;
  due_amount: string;
  payment_status: 'unpaid' | 'partial' | 'paid';
  notes: string | null;
  created_at: string;
  deleted_at: string | null;
  settlements_total: string | null;
  customer_id: number | null;
}
interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  links: { url: string | null; label: string; active: boolean }[];
}
interface Props {
  invoices: Paginated<Invoice>;
  counts?: { active: number; deleted: number };
  customers: Customer[];
  users: User[];
  products: Product[];
  paymentMethods: PaymentMethod[];
  canManageInvoices?: boolean;
  flash?: { success?: string; error?: string };
}

const CURRENCY_LABEL = 'دينار';

function fmt(v: string | number) {
  const n = typeof v === 'number' ? v : parseFloat(v);
  return isNaN(n)
    ? '0'
    : n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

function fmtDate(v: string | null) {
  if (!v) return '—';
  const d = new Date(v.replace(' ', 'T'));
  return isNaN(d.getTime())
    ? '—'
    : d
        .toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit' })
        .replace(/\//g, '-');
}

export default function InvoicesIndex({
  invoices,
  counts,
  customers,
  users,
  products,
  paymentMethods,
  canManageInvoices = false,
  flash,
}: Props) {
  const [cancelTarget, setCancelTarget] = useState<Invoice | null>(null);
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const currentTab = params.get('filter[tab]') === 'deleted' ? 'deleted' : 'active';
  const [activeTab, setActiveTab] = useState<'active' | 'deleted'>(currentTab);

  const [fInvoiceId, setFInvoiceId] = useState(params.get('filter[id]') ?? '');
  const [showIdPad, setShowIdPad] = useState(false);
  const [fCustomer, setFCustomer] = useState(params.get('filter[customer_id]') ?? '');
  const [fUser, setFUser] = useState(params.get('filter[user_id]') ?? '');
  const [fProduct, setFProduct] = useState(params.get('filter[product_id]') ?? '');
  const [fDateFrom, setFDateFrom] = useState(params.get('filter[date_from]') ?? '');
  const [fDateTo, setFDateTo] = useState(params.get('filter[date_to]') ?? '');
  const [fAmountFrom, setFAmountFrom] = useState(params.get('filter[amount_from]') ?? '');
  const [fAmountTo, setFAmountTo] = useState(params.get('filter[amount_to]') ?? '');
  const [fPayMethod, setFPayMethod] = useState(params.get('filter[payment_method_id]') ?? '');

  const activeFilterCount = [
    fInvoiceId,
    fCustomer,
    fUser,
    fProduct,
    fDateFrom,
    fDateTo,
    fAmountFrom,
    fAmountTo,
    fPayMethod,
  ].filter(Boolean).length;
  const hasFilter = activeFilterCount > 0;

  const displayInvoices = invoices.data;
  const activeCount = counts?.active ?? (activeTab === 'active' ? invoices.total : 0);
  const deletedCount = counts?.deleted ?? (activeTab === 'deleted' ? invoices.total : 0);

  function getFilterParams(targetTab = activeTab) {
    const f: Record<string, string> = {};
    if (targetTab === 'deleted') f['filter[tab]'] = 'deleted';
    if (fInvoiceId) f['filter[id]'] = fInvoiceId;
    if (fCustomer) f['filter[customer_id]'] = fCustomer;
    if (fUser) f['filter[user_id]'] = fUser;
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
    router.get('/invoices', getFilterParams(), { preserveScroll: true });
  }

  function resetFilter() {
    setFInvoiceId('');
    setFCustomer('');
    setFUser('');
    setFProduct('');
    setFDateFrom('');
    setFDateTo('');
    setFAmountFrom('');
    setFAmountTo('');
    setFPayMethod('');
    setFilterDrawerOpen(false);
    const f: Record<string, string> = {};
    if (activeTab === 'deleted') f['filter[tab]'] = 'deleted';
    router.get('/invoices', f, { preserveScroll: true });
  }

  function switchTab(tab: 'active' | 'deleted') {
    setActiveTab(tab);
    router.get('/invoices', getFilterParams(tab), { preserveScroll: true });
  }

  return (
    <AppShell pageTitle="فواتير البيع">
      <div className="flex flex-col gap-4 sm:gap-6 modern:gap-3.5 pb-28 lg:pb-8">
        {/* Page Header */}
        <SpatialCard hideHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10 modern:rounded-none modern:bg-transparent">
                <FileText className="w-5 h-5 sm:w-6 sm:h-6 modern:w-5 modern:h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-3xl modern:text-lg modern:sm:text-2xl font-black text-foreground">
                  فواتير البيع
                </h1>
                <p className="hidden sm:block text-sm sm:text-base modern:text-xs font-bold text-muted-foreground mt-0.5">
                  إدارة مبيعات العملاء والمخزون
                </p>
              </div>
            </div>

            <Link
              href="/invoices/create"
              className={cn(
                buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                'w-full sm:w-auto justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
              )}
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>فاتورة بيع جديدة</span>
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <div className="grid grid-cols-2 sm:flex gap-2">
            <button
              type="button"
              onClick={() => switchTab('active')}
              className={cn(
                buttonVariants({
                  variant: activeTab === 'active' ? 'dashboard-primary' : 'dashboard-secondary',
                  size: 'dashboard',
                }),
                '!h-9 !px-2.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm font-number justify-center modern:rounded-none modern:shadow-none'
              )}
            >
              النشطة ({activeCount})
            </button>
            <button
              type="button"
              onClick={() => switchTab('deleted')}
              className={cn(
                buttonVariants({
                  variant: activeTab === 'deleted' ? 'dashboard-primary' : 'dashboard-secondary',
                  size: 'dashboard',
                }),
                '!h-9 !px-2.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm font-number justify-center modern:rounded-none modern:shadow-none'
              )}
            >
              الملغية ({deletedCount})
            </button>
          </div>

          <div className="flex items-center gap-2">
            {hasFilter && (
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
                hasFilter
                  ? 'bg-primary/12 border-primary/45 text-primary hover:bg-primary/18'
                  : 'legacy:bg-black/5 dark:legacy:bg-white/[0.06] legacy:border-black/10 dark:legacy:border-white/15 modern:bg-transparent modern:border-borderSubtle text-foreground hover:border-primary/50'
              )}
            >
              <SlidersHorizontal className="w-4 h-4 text-primary shrink-0" />
              <span>تصفية الفواتير</span>
              {hasFilter && (
                <span className="px-1.5 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-[10px] font-black modern:rounded-none">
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
            title={`الفواتير (${displayInvoices.length})`}
            icon={<FileText className="w-5 h-5 modern:w-4 modern:h-4" />}
          >
            {displayInvoices.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
                <FileText className="w-12 h-12 opacity-30 modern:w-10 modern:h-10" />
                <span className="font-bold text-lg modern:text-sm">
                  {activeTab === 'active' ? 'لا توجد فواتير بيع' : 'لا توجد فواتير ملغية'}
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
                        <th className="p-4 modern:px-3 modern:py-3.5">البائع</th>
                        <th className="p-4 text-center modern:px-3 modern:py-3.5">الإجمالي</th>
                        <th className="p-4 text-center modern:px-3 modern:py-3.5">المدفوع</th>
                        <th className="p-4 text-center modern:px-3 modern:py-3.5">المتبقي</th>
                        <th className="p-4 text-center modern:px-3 modern:py-3.5">التاريخ</th>
                        <th className="p-4 text-center modern:px-3 modern:py-3.5 w-px whitespace-nowrap">الإجراءات</th>
                      </>
                    }
                  >
                    {displayInvoices.map((inv) => (
                      <tr
                        key={inv.id}
                        className={cn(
                          'hover:bg-primary/5 transition-colors',
                          inv.deleted_at && 'opacity-60'
                        )}
                      >
                        <td className="p-4 modern:px-3 modern:py-3.5 font-number font-black text-muted-foreground whitespace-nowrap">
                          #{inv.invoice_number || inv.id}
                        </td>
                        <td className="p-4 modern:px-3 modern:py-3.5 font-black text-foreground modern:text-base">
                          {inv.customer?.name ?? 'زبون نقدي'}
                        </td>
                        <td className="p-4 modern:px-3 modern:py-3.5 font-bold text-muted-foreground modern:text-sm">
                          {inv.user?.name ?? '—'}
                        </td>
                        <td className="p-4 modern:px-3 modern:py-3.5 text-center font-number font-black text-foreground modern:text-base whitespace-nowrap">
                          {fmt(inv.total)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </td>
                        <td className="p-4 modern:px-3 modern:py-3.5 text-center font-number font-black text-success modern:text-base whitespace-nowrap">
                          {fmt(inv.paid_amount)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </td>
                        <td className="p-4 modern:px-3 modern:py-3.5 text-center font-number font-black text-warning modern:text-base whitespace-nowrap">
                          {fmt(inv.due_amount)}{' '}
                          <span className="text-xs font-bold text-muted-foreground">
                            {CURRENCY_LABEL}
                          </span>
                        </td>
                        <td className="p-4 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                          <span className="px-3 py-1.5 rounded-badge legacy:bg-black/5 dark:legacy:bg-white/10 legacy:border-2 legacy:border-black/5 dark:legacy:border-white/10 modern:p-0 modern:rounded-none modern:bg-transparent modern:border-0 text-sm font-number font-black text-foreground modern:text-muted-foreground">
                            {fmtDate(inv.created_at)}
                          </span>
                        </td>
                        <td className="p-4 modern:px-3 modern:py-3.5 text-center whitespace-nowrap">
                          <InvoiceActionButtons
                            invoice={inv}
                            canManageInvoices={canManageInvoices}
                            layout="table"
                            onRequestCancel={() => setCancelTarget(inv)}
                          />
                        </td>
                      </tr>
                    ))}
                  </DashboardDataTable>
                </div>

                {/* Mobile Cards: unified predictable layout across both themes (legacy rounded vs modern flat 0px) */}
                <div className="flex flex-col gap-3.5 py-1 lg:hidden">
                  {displayInvoices.map((inv) => {
                    const dueNum = parseFloat(inv.due_amount) || 0;
                    const paidNum = parseFloat(inv.paid_amount) || 0;
                    const statusLabel = inv.deleted_at
                      ? 'ملغية'
                      : dueNum <= 0
                        ? 'مدفوعة'
                        : paidNum > 0
                          ? 'دفع جزئي'
                          : 'آجلة';

                    return (
                      <div
                        key={inv.id}
                        className={cn(
                          'rounded-2xl bg-white/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.12] shadow-[0_2px_12px_-6px_rgba(15,23,42,0.1)] dark:shadow-none overflow-hidden',
                          'modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 modern:shadow-none',
                          dueNum > 0 && 'border-s-[3px] border-s-warning',
                          inv.deleted_at && 'opacity-60'
                        )}
                      >
                        {/* Top row: Customer & Seller + Date & Status */}
                        <div className="px-4 py-3.5 border-b border-slate-100 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10 flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-black text-sm text-foreground truncate">
                                {inv.customer?.name ?? 'زبون نقدي'}
                              </span>
                              <span className="text-[10px] font-bold text-muted-foreground shrink-0">
                                {statusLabel}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 text-[11px] font-number font-bold text-muted-foreground">
                              <span>#{inv.invoice_number || inv.id}</span>
                              {inv.user?.name && (
                                <>
                                  <span>·</span>
                                  <span className="truncate text-foreground/75">{inv.user.name}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <span className="text-xs font-number font-extrabold text-foreground/85 shrink-0 pt-0.5">
                            {fmtDate(inv.created_at)}
                          </span>
                        </div>

                        {/* Middle row: unified 3-column KPI strip */}
                        <div className="grid grid-cols-3">
                          <div className="px-4 py-3.5 border-e border-slate-100 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                            <span className="block text-[10px] font-bold text-muted-foreground mb-1">الفاتورة</span>
                            <span className="font-number font-extrabold text-sm text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5] leading-none">
                              {fmt(inv.total)}
                            </span>
                          </div>
                          <div className="px-4 py-3.5 border-e border-slate-100 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                            <span className="block text-[10px] font-bold text-muted-foreground mb-1">المدفوع</span>
                            <span className="font-number font-extrabold text-sm text-emerald-600 dark:text-emerald-400 modern:text-success leading-none">
                              {fmt(inv.paid_amount)}
                            </span>
                          </div>
                          <div className="px-4 py-3.5">
                            <span className="block text-[10px] font-bold text-muted-foreground mb-1">المتبقي</span>
                            <span
                              className={cn(
                                'font-number font-extrabold text-sm leading-none',
                                dueNum > 0
                                  ? 'text-amber-600 dark:text-amber-400 modern:text-warning'
                                  : 'text-muted-foreground/60'
                              )}
                            >
                              {fmt(inv.due_amount)}
                            </span>
                          </div>
                        </div>

                        {/* Bottom row: quiet action buttons */}
                        <div className="px-4 py-3 border-t border-slate-100 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                          <InvoiceActionButtons
                            invoice={inv}
                            canManageInvoices={canManageInvoices}
                            layout="card"
                            onRequestCancel={() => setCancelTarget(inv)}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Pagination */}
                <Pagination
                  links={invoices.links}
                  currentPage={invoices.current_page}
                  lastPage={invoices.last_page}
                />
              </>
            )}
          </SpatialCard>
        </div>
      </div>

      {cancelTarget && (
        <CancelInvoiceModal
          invoice={cancelTarget}
          currencyLabel={CURRENCY_LABEL}
          formatAmount={fmt}
          onClose={() => setCancelTarget(null)}
        />
      )}

      <InvoicesFilterDrawer
        isOpen={filterDrawerOpen}
        activeCount={activeFilterCount}
        onClose={() => setFilterDrawerOpen(false)}
        applyFilter={applyFilter}
        resetFilter={resetFilter}
        hasFilter={hasFilter}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* الصف 1 - يمين: البحث والمعلومات الأساسية */}
          <div className="p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 sidebar-section-glow modern:rounded-none modern:border modern:border-borderSubtle flex flex-col gap-3.5">
            <h4 className="text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3">
              <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                <Search className="w-4 h-4" />
              </span>
              <span className="text-foreground">البحث والمعلومات الأساسية</span>
            </h4>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-bold text-foreground">
                رقم الفاتورة
              </label>
              <button
                type="button"
                onClick={() => setShowIdPad(true)}
                className={cn(
                  'spatial-input h-11 rounded-control px-3.5 text-[15px] font-number font-bold cursor-pointer hover:border-primary/40 transition-all active:scale-95 flex items-center justify-between gap-2 border',
                  fInvoiceId ? 'text-foreground' : 'text-muted-foreground/60'
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Hash className="w-4 h-4 text-primary shrink-0" />
                  <span className="truncate">{fInvoiceId ? `#${fInvoiceId}` : 'ادخل رقم الفاتورة...'}</span>
                </div>
                {fInvoiceId && (
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      setFInvoiceId('');
                    }}
                    className="w-6 h-6 rounded-badge bg-muted flex items-center justify-center text-xs text-foreground hover:bg-destructive hover:text-destructive-foreground transition-colors shrink-0"
                  >
                    ✕
                  </span>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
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
                label="البائع"
                placeholder="الكل"
                options={[{ label: 'الكل' }, ...users.map((u) => ({ label: u.name }))]}
                defaultValue={
                  fUser ? users.find((u) => String(u.id) === fUser)?.name ?? '' : 'الكل'
                }
                onSelect={(val) =>
                  setFUser(val === 'الكل' ? '' : String(users.find((u) => u.name === val)?.id ?? ''))
                }
              />
            </div>
          </div>

          {/* الصف 1 - يسار: طريقة الدفع والمنتجات */}
          <div className="p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 sidebar-section-glow modern:rounded-none modern:border modern:border-borderSubtle flex flex-col gap-3.5">
            <h4 className="text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3">
              <span className="w-7 h-7 rounded-control bg-info/15 text-info flex items-center justify-center shrink-0 border border-info/25">
                <CreditCard className="w-4 h-4" />
              </span>
              <span className="text-foreground">طريقة الدفع والمنتجات</span>
            </h4>

            <div className="flex flex-col gap-3.5">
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
          </div>

          {/* الصف 2 - يمين: نطاق المبالغ */}
          <div className="p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 sidebar-section-glow modern:rounded-none modern:border modern:border-borderSubtle flex flex-col gap-3.5">
            <h4 className="text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3">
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

          {/* الصف 2 - يسار: نطاق التواريخ */}
          <div className="p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 sidebar-section-glow modern:rounded-none modern:border modern:border-borderSubtle flex flex-col gap-3.5">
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
      </InvoicesFilterDrawer>

      <NumberPadModal
        isOpen={showIdPad}
        title="البحث برقم الفاتورة"
        initialValue={fInvoiceId}
        onClose={() => setShowIdPad(false)}
        onConfirm={(v) => {
          setFInvoiceId(v);
          setShowIdPad(false);
        }}
      />
    </AppShell>
  );
}
