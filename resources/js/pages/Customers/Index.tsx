import { useState } from 'react';
import { router } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, Pagination } from '@/components/ui/SpatialComponents';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DashboardDataTable, MobileRecordCard } from '@/components/dashboard';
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
                  'w-full sm:w-auto justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                )}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>عميل جديد</span>
              </button>
            </div>
          </SpatialCard>

          <AdminFlashAlert flash={flash} />

          {/* KPI Summary Strip — clean numbers without extra subtitles */}
          <div className="grid grid-cols-2 lg:grid-cols-4 rounded-2xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden bg-white/90 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent">
            <div className="p-3.5 sm:p-4 border-b lg:border-b-0 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
              <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                إجمالي العملاء
              </span>
              <span className="text-lg sm:text-2xl font-number font-extrabold text-foreground leading-none">
                {kpi.total}
              </span>
            </div>

            <div className="p-3.5 sm:p-4 border-b lg:border-b-0 lg:border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
              <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                إجمالي المبيعات
              </span>
              <span className="text-lg sm:text-2xl font-number font-extrabold text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5] leading-none">
                {formatMoney(kpi.purchases)}{' '}
                <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
              </span>
            </div>

            <div className="p-3.5 sm:p-4 border-e border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
              <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                إجمالي التحصيلات
              </span>
              <span className="text-lg sm:text-2xl font-number font-extrabold text-emerald-600 dark:text-emerald-400 modern:text-success leading-none">
                {formatMoney(kpi.paid)}{' '}
                <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
              </span>
            </div>

            <div className="p-3.5 sm:p-4">
              <span className="block text-[11px] sm:text-xs font-bold text-muted-foreground mb-1">
                إجمالي الديون
              </span>
              <span
                className={cn(
                  'text-lg sm:text-2xl font-number font-extrabold leading-none',
                  kpi.debt > 0
                    ? 'text-amber-600 dark:text-amber-400 modern:text-warning'
                    : 'text-emerald-600 dark:text-emerald-400 modern:text-success'
                )}
              >
                {formatMoney(kpi.debt)}{' '}
                <span className="text-[11px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
              </span>
            </div>
          </div>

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
                النشطون ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => switchTab('inactive')}
                className={cn(
                  buttonVariants({
                    variant: activeTab === 'inactive' ? 'dashboard-primary' : 'dashboard-secondary',
                    size: 'dashboard',
                  }),
                  '!h-9 !px-2.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm font-number justify-center modern:rounded-none modern:shadow-none'
                )}
              >
                الموقوفون ({inactiveCount})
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
                onClick={() => setFilterOpen(true)}
                className={cn(
                  'h-9 sm:h-10 px-3 sm:px-4 flex-1 sm:flex-none justify-center rounded-control border font-bold text-xs sm:text-sm flex items-center gap-2 transition-all active:scale-95 cursor-pointer modern:rounded-none modern:shadow-none',
                  hasFilter
                    ? 'bg-primary/12 border-primary/45 text-primary hover:bg-primary/18'
                    : 'legacy:bg-black/5 dark:legacy:bg-white/[0.06] legacy:border-black/10 dark:legacy:border-white/15 modern:bg-transparent modern:border-borderSubtle text-foreground hover:border-primary/50'
                )}
              >
                <SlidersHorizontal className="w-4 h-4 text-primary shrink-0" />
                <span>تصفية العملاء</span>
                {hasFilter && (
                  <span className="px-1.5 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-[10px] font-black modern:rounded-none">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Customers List */}
          <SpatialCard
            headerDot={false}
            title={`${activeTab === 'active' ? 'العملاء النشطون' : 'العملاء الموقوفون'} (${customers.total})`}
            icon={<Users className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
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
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المبيعات</th>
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

                {/* Mobile Cards: powered by shared MobileRecordCard */}
                <div className="flex flex-col gap-3.5 py-1 lg:hidden">
                  {displayCustomers.map((customer) => {
                    const debt = parseFloat(customer.total_debt) || 0;
                    return (
                      <MobileRecordCard
                        key={customer.id}
                        title={customer.name}
                        statusLabel={customer.is_active ? 'نشط' : 'موقوف'}
                        subtitle={
                          customer.phone ? (
                            <span className="dir-ltr inline-block">{customer.phone}</span>
                          ) : undefined
                        }
                        accentBorder={debt > 0 ? 'warning' : 'none'}
                        isMuted={!customer.is_active}
                        metrics={[
                          {
                            label: 'المبيعات',
                            value: formatMoney(customer.total_purchases),
                            tone: 'default',
                          },
                          {
                            label: 'المدفوع',
                            value: formatMoney(customer.total_paid),
                            tone: 'success',
                          },
                          {
                            label: 'المرتجعات',
                            value: formatMoney(customer.total_returns),
                            tone: 'warning',
                          },
                          {
                            label: 'التسويات',
                            value: formatMoney(customer.total_settlements),
                            tone: 'info',
                          },
                          {
                            label: 'الرصيد الافتتاحي',
                            value: formatMoney(customer.opening_balance),
                            tone: 'muted',
                          },
                          {
                            label: 'الدين القائم',
                            value: formatMoney(customer.total_debt),
                            tone: debt > 0 ? 'warning' : debt < 0 ? 'info' : 'success',
                          },
                        ]}
                        actions={
                          <CustomerActionButtons
                            customer={customer}
                            onEdit={(c) => setFormModal({ open: true, customer: c })}
                            layout="card"
                          />
                        }
                      />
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
