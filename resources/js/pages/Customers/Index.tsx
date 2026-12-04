import { useState } from 'react';
import { router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, Pagination } from '@/components/ui/SpatialComponents';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DashboardDataTable } from '@/components/dashboard';
import { AdminKpiCard, AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  Plus,
  Users,
  SlidersHorizontal,
  RotateCcw,
  Wallet,
  ShoppingBag,
  ArrowDownLeft,
  Search,
} from 'lucide-react';
import { CustomerFormModal, type CustomerFormTarget } from './components/CustomerFormModal';
import { CustomerActionButtons } from './components/CustomerActionButtons';

interface Customer extends CustomerFormTarget {
  total_purchases: string;
  total_paid: string;
  total_returns: string;
  total_settlements: string;
  total_debt: string;
  opening_balance: string;
}

interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  links: { url: string | null; label: string; active: boolean }[];
}

interface Props {
  customers: Paginated<Customer>;
  counts?: { active: number; inactive: number };
  summary?: {
    total: number;
    purchases: number;
    paid: number;
    debt: number;
    indebted_count: number;
  };
  flash?: { success?: string; error?: string };
}

const FILTER_BOX_CLS =
  'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5';

const FILTER_HEADING_CLS =
  'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

export default function CustomersIndex({ customers, counts, summary, flash }: Props) {
  const params = new URLSearchParams(window.location.search);
  const initialTab = params.get('filter[tab]') === 'inactive' ? 'inactive' : 'active';
  const initialSearch = params.get('filter[search]') ?? '';
  const initialDebt = (params.get('filter[debt]') as 'indebted' | 'clear') || 'all';

  const [activeTab, setActiveTab] = useState<'active' | 'inactive'>(initialTab);
  const [filterOpen, setFilterOpen] = useState(false);
  const [fSearch, setFSearch] = useState(initialSearch);
  const [fDebt, setFDebt] = useState<'all' | 'indebted' | 'clear'>(initialDebt);

  const [formModal, setFormModal] = useState<{ open: boolean; customer: CustomerFormTarget | null }>({
    open: false,
    customer: null,
  });

  const activeFilterCount = [fSearch.trim(), fDebt !== 'all' ? fDebt : ''].filter(Boolean).length;
  const hasFilter = activeFilterCount > 0;

  const displayCustomers = customers.data;
  const activeCount = counts?.active ?? (activeTab === 'active' ? customers.total : 0);
  const inactiveCount = counts?.inactive ?? (activeTab === 'inactive' ? customers.total : 0);

  const kpi = summary ?? {
    total: activeCount + inactiveCount,
    purchases: 0,
    paid: 0,
    debt: 0,
    indebted_count: 0,
  };

  function getFilterParams(targetTab = activeTab) {
    const f: Record<string, string> = {};
    if (targetTab === 'inactive') f['filter[tab]'] = 'inactive';
    if (fSearch.trim()) f['filter[search]'] = fSearch.trim();
    if (fDebt !== 'all') f['filter[debt]'] = fDebt;
    return f;
  }

  function applyFilter() {
    setFilterOpen(false);
    router.get('/customers', getFilterParams(), { preserveScroll: true });
  }

  function resetFilter() {
    setFSearch('');
    setFDebt('all');
    setFilterOpen(false);
    const f: Record<string, string> = {};
    if (activeTab === 'inactive') f['filter[tab]'] = 'inactive';
    router.get('/customers', f, { preserveScroll: true });
  }

  function switchTab(tab: 'active' | 'inactive') {
    setActiveTab(tab);
    router.get('/customers', getFilterParams(tab), { preserveScroll: true });
  }

  return (
    <>
      <AppShell pageTitle="العملاء">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <Users className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    إدارة العملاء
                  </h1>
                  <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    سجل وإدارة بيانات العملاء ومتابعة الحسابات والديون
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setFormModal({ open: true, customer: null })}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center'
                )}
              >
                <Plus className="w-5 h-5 modern:w-4 modern:h-4 stroke-[2.5]" />
                <span>عميل جديد</span>
              </button>
            </div>
          </SpatialCard>

          <AdminFlashAlert flash={flash} />

          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 modern:gap-3">
            <AdminKpiCard
              title="إجمالي العملاء"
              value={kpi.total}
              icon={<Users className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
              subtitle="العملاء المسجلين بالنظام"
            />
            <AdminKpiCard
              title="إجمالي المشتريات"
              value={formatMoney(kpi.purchases)}
              unit={CURRENCY_LABEL}
              icon={<ShoppingBag className="w-5 h-5 modern:w-4 modern:h-4 text-info" />}
              subtitle="المبيعات التراكمية"
            />
            <AdminKpiCard
              title="إجمالي التحصيلات"
              value={formatMoney(kpi.paid)}
              unit={CURRENCY_LABEL}
              icon={<ArrowDownLeft className="w-5 h-5 modern:w-4 modern:h-4 text-success" />}
              highlightColor="text-success"
              subtitle="المدفوعات المستلمة"
            />
            <AdminKpiCard
              title="إجمالي الديون القائمة"
              value={formatMoney(kpi.debt)}
              unit={CURRENCY_LABEL}
              icon={
                <Wallet
                  className={cn(
                    'w-5 h-5 modern:w-4 modern:h-4',
                    kpi.debt > 0 ? 'text-warning' : 'text-success'
                  )}
                />
              }
              highlightColor={kpi.debt > 0 ? 'text-warning' : 'text-success'}
              subtitle={`${kpi.indebted_count} عميل مدين`}
            />
          </div>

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
                العملاء النشطون ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => switchTab('inactive')}
                className={cn(
                  buttonVariants({
                    variant: activeTab === 'inactive' ? 'dashboard-primary' : 'dashboard-secondary',
                    size: 'dashboard',
                  }),
                  'font-number'
                )}
              >
                العملاء الموقوفون ({inactiveCount})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 modern:gap-2">
              <button
                type="button"
                onClick={() => setFilterOpen(true)}
                className={buttonVariants({
                  variant: hasFilter ? 'dashboard-primary' : 'dashboard-secondary',
                  size: 'dashboard',
                })}
              >
                <SlidersHorizontal className="w-5 h-5 modern:w-4 modern:h-4" />
                <span>تصفية العملاء</span>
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

          {/* Customers List */}
          <SpatialCard
            title={`${activeTab === 'active' ? 'العملاء النشطون' : 'العملاء الموقوفون'} (${customers.total})`}
            icon={<Users className="w-5 h-5 text-primary" />}
          >
            {displayCustomers.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <Users className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  لا يوجد عملاء يطابقون محددات العرض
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
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">الاسم</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">الهاتف</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المشتريات</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المدفوع</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المرتجعات</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">التسويات</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">
                          الرصيد الافتتاحي
                        </th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">الدين القائم</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">الحالة</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                          الإجراءات
                        </th>
                      </>
                    }
                  >
                    {displayCustomers.map((customer) => {
                      const debt = parseFloat(customer.total_debt) || 0;
                      return (
                        <tr key={customer.id} className="hover:bg-primary/5 transition-colors">
                          <td className="p-4 modern:px-4 modern:py-3.5">
                            <span className="font-black text-foreground modern:text-base block">
                              {customer.name}
                            </span>
                            {customer.address && (
                              <span className="text-xs font-bold text-muted-foreground mt-0.5 block">
                                {customer.address}
                              </span>
                            )}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 font-number font-bold text-muted-foreground whitespace-nowrap dir-ltr text-right">
                            {customer.phone ?? '—'}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-foreground modern:text-sm whitespace-nowrap">
                            {formatMoney(customer.total_purchases)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-success modern:text-sm whitespace-nowrap">
                            {formatMoney(customer.total_paid)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-warning modern:text-sm whitespace-nowrap">
                            {formatMoney(customer.total_returns)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-info modern:text-sm whitespace-nowrap">
                            {formatMoney(customer.total_settlements)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-bold text-muted-foreground modern:text-sm whitespace-nowrap">
                            {formatMoney(customer.opening_balance)}{' '}
                            <span className="text-xs font-bold text-muted-foreground">
                              {CURRENCY_LABEL}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <span
                              className={cn(
                                'font-number font-black text-lg modern:text-base',
                                debt > 0
                                  ? 'text-warning'
                                  : debt < 0
                                    ? 'text-info'
                                    : 'text-success'
                              )}
                            >
                              {formatMoney(customer.total_debt)}{' '}
                              <span className="text-xs font-bold text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <span
                              className={cn(
                                'px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge text-xs font-black border',
                                customer.is_active
                                  ? 'bg-success/15 text-success border-success/30'
                                  : 'bg-surface-subtle text-muted-foreground border-borderSubtle'
                              )}
                            >
                              {customer.is_active ? 'نشط' : 'موقوف'}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                            <CustomerActionButtons
                              customer={customer}
                              onEdit={(c) => setFormModal({ open: true, customer: c })}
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
                  {displayCustomers.map((customer) => {
                    const debt = parseFloat(customer.total_debt) || 0;
                    return (
                      <div
                        key={customer.id}
                        className="rounded-card border legacy:border-black/10 dark:legacy:border-white/12 modern:border-borderSubtle legacy:bg-black/[0.02] dark:legacy:bg-white/[0.03] modern:bg-card overflow-hidden shadow-sm"
                      >
                        <div className="px-5 py-4 modern:px-4 modern:py-3.5 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="font-black text-lg modern:text-base text-foreground block truncate">
                              {customer.name}
                            </span>
                            {customer.phone && (
                              <span className="text-sm font-number font-bold text-muted-foreground dir-ltr inline-block mt-0.5">
                                {customer.phone}
                              </span>
                            )}
                          </div>
                          <span
                            className={cn(
                              'px-2.5 py-1 rounded-badge text-xs font-black border shrink-0',
                              customer.is_active
                                ? 'bg-success/15 text-success border-success/30'
                                : 'bg-surface-elevated text-muted-foreground border-borderSubtle'
                            )}
                          >
                            {customer.is_active ? 'نشط' : 'موقوف'}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-3 px-5 py-4 modern:px-4 modern:py-3.5">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">
                              المشتريات
                            </span>
                            <span className="font-number font-black text-base text-foreground">
                              {formatMoney(customer.total_purchases)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">
                              المدفوع
                            </span>
                            <span className="font-number font-black text-base text-success">
                              {formatMoney(customer.total_paid)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">
                              المرتجعات
                            </span>
                            <span className="font-number font-black text-base text-warning">
                              {formatMoney(customer.total_returns)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs font-bold text-muted-foreground">
                              الدين الحالي
                            </span>
                            <span
                              className={cn(
                                'font-number font-black text-base',
                                debt > 0
                                  ? 'text-warning'
                                  : debt < 0
                                    ? 'text-info'
                                    : 'text-success'
                              )}
                            >
                              {formatMoney(customer.total_debt)}{' '}
                              <span className="text-xs text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </span>
                          </div>
                        </div>

                        <div className="px-5 py-4 modern:px-4 modern:py-3 border-t border-borderSubtle bg-surface-subtle/50">
                          <CustomerActionButtons
                            customer={customer}
                            onEdit={(c) => setFormModal({ open: true, customer: c })}
                            layout="card"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Pagination links={customers.links} lastPage={customers.last_page} />
              </>
            )}
          </SpatialCard>
        </div>
      </AppShell>

      <FilterDrawer
        isOpen={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="تصفية العملاء"
        subtitle="البحث بالاسم أو الهاتف وتحديد حالة الرصيد والديون"
        activeCount={activeFilterCount}
        applyFilter={applyFilter}
        resetFilter={resetFilter}
        hasFilter={hasFilter}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                <Search className="w-4 h-4" />
              </span>
              <span className="text-foreground">البحث السريع</span>
            </h4>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-black text-muted-foreground">
                الاسم أو الهاتف أو البريد أو العنوان
              </label>
              <div className="relative">
                <input
                  value={fSearch}
                  onChange={(e) => setFSearch(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && applyFilter()}
                  placeholder="ابحث عن عميل..."
                  className="spatial-input h-11 rounded-control px-4 pl-10 text-sm font-bold border w-full"
                />
                <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          <div className={FILTER_BOX_CLS}>
            <h4 className={FILTER_HEADING_CLS}>
              <span className="w-7 h-7 rounded-control bg-warning/15 text-warning flex items-center justify-center shrink-0 border border-warning/25">
                <Wallet className="w-4 h-4" />
              </span>
              <span className="text-foreground">حالة الدين</span>
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'all', label: 'الكل' },
                { id: 'indebted', label: 'مدينون فقط' },
                { id: 'clear', label: 'بدون ديون' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFDebt(opt.id as 'all' | 'indebted' | 'clear')}
                  className={cn(
                    'h-11 rounded-control font-black text-sm transition-all border cursor-pointer',
                    fDebt === opt.id
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-card text-muted-foreground border-borderSubtle hover:text-foreground hover:border-primary/40'
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </FilterDrawer>

      <CustomerFormModal
        isOpen={formModal.open}
        customer={formModal.customer}
        onClose={() => setFormModal({ open: false, customer: null })}
      />
    </>
  );
}
