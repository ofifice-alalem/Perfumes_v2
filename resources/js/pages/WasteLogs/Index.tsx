import { useState, useMemo } from 'react';
import { router, Link } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, ModernSelect, Pagination } from '@/components/ui/SpatialComponents';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { DashboardDataTable, MobileRecordCard } from '@/components/dashboard';
import { buttonVariants } from '@/components/ui/button';
import { formatShortDate } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
  Plus,
  AlertTriangle,
  SlidersHorizontal,
  RotateCcw,
  User as UserIcon,
  CalendarDays,
  Tag,
} from 'lucide-react';
import { WasteLogActionButtons } from './components/WasteLogActionButtons';
import { WASTE_REASONS, getWasteReasonMeta } from './components/wasteReasons';

interface User {
  id: number;
  name: string;
}
interface Category {
  id: number;
  name: string;
  unit: string;
}
interface Product {
  id: number;
  name: string;
  stock: string;
  category_id: number;
  category?: Category | null;
}
interface WasteItem {
  id: number;
  product: (Product & { category?: Category | null }) | null;
  quantity: string;
  reason: string;
  notes: string | null;
}
interface WasteLog {
  id: number;
  user: User | null;
  notes: string | null;
  created_at: string;
  items: WasteItem[];
}
interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  total: number;
  links: { url: string | null; label: string; active: boolean }[];
}
interface Props {
  wasteLogs: Paginated<WasteLog>;
  users: User[];
  products: Product[];
  canManageWasteLogs?: boolean;
  flash?: { success?: string; error?: string };
}

const FILTER_BOX_CLS =
  'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 sidebar-section-glow modern:rounded-none modern:border modern:border-borderSubtle flex flex-col gap-3.5';

const FILTER_HEADING_CLS =
  'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

export default function WasteLogsIndex({
  wasteLogs,
  users = [],
  products = [],
  canManageWasteLogs = false,
  flash,
}: Props) {
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const params = new URLSearchParams(window.location.search);
  const [fUser, setFUser] = useState(params.get('filter[user_id]') ?? '');
  const [fProduct, setFProduct] = useState(params.get('filter[product_id]') ?? '');
  const [fReason, setFReason] = useState(params.get('filter[reason]') ?? '');
  const [fDateFrom, setFDateFrom] = useState(params.get('filter[date_from]') ?? '');
  const [fDateTo, setFDateTo] = useState(params.get('filter[date_to]') ?? '');

  const activeFilterCount = [fUser, fProduct, fReason, fDateFrom, fDateTo].filter(Boolean).length;
  const hasFilter = activeFilterCount > 0;

  function applyFilter() {
    setFilterDrawerOpen(false);
    const f: Record<string, string> = {};
    if (fUser) f['filter[user_id]'] = fUser;
    if (fProduct) f['filter[product_id]'] = fProduct;
    if (fReason) f['filter[reason]'] = fReason;
    if (fDateFrom) f['filter[date_from]'] = fDateFrom;
    if (fDateTo) f['filter[date_to]'] = fDateTo;
    router.get('/waste-logs', f, { preserveScroll: true });
  }

  function resetFilter() {
    setFUser('');
    setFProduct('');
    setFReason('');
    setFDateFrom('');
    setFDateTo('');
    setFilterDrawerOpen(false);
    router.get('/waste-logs', {}, { preserveScroll: true });
  }

  const pageItemEntriesCount = useMemo(() => {
    return wasteLogs.data.reduce((acc, log) => acc + (log.items?.length ?? 0), 0);
  }, [wasteLogs.data]);

  const userOptions = [
    { label: 'الكل' },
    ...users.map((u) => ({ label: u.name })),
  ];

  const productOptions = [
    { label: 'الكل' },
    ...products.map((p) => ({ label: p.name })),
  ];

  const reasonOptions = [
    { label: 'الكل' },
    ...WASTE_REASONS.map((r) => ({ label: r.label })),
  ];

  const selectedReasonLabel =
    WASTE_REASONS.find((r) => r.value === fReason)?.label ?? 'الكل';

  return (
    <>
      <AppShell pageTitle="التالف والخسائر">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-destructive/12 text-destructive border border-destructive/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <AlertTriangle className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    التالف والخسائر
                  </h1>
                  <p className="hidden sm:block text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    تسجيل وتتبع المنتجات التالفة وتحديث المخزون تلقائياً
                  </p>
                </div>
              </div>

              <Link
                href="/waste-logs/create"
                className={cn(
                  buttonVariants({ variant: 'dashboard-destructive-solid', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                )}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>تسجيل تالف جديد</span>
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

          {/* KPI Summary Strip — unified flat strip */}
          <div className="grid grid-cols-3 rounded-2xl modern:rounded-none border border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 overflow-hidden bg-white/90 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent divide-x divide-x-reverse divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10">
            <div className="p-3 sm:p-4">
              <span className="block text-[10px] sm:text-xs font-bold text-muted-foreground mb-1 truncate">
                إجمالي العمليات
              </span>
              <span className="text-lg sm:text-2xl font-number font-extrabold text-foreground leading-none">
                {wasteLogs.total}
              </span>
            </div>

            <div className="p-3 sm:p-4">
              <span className="block text-[10px] sm:text-xs font-bold text-muted-foreground mb-1 truncate">
                الأصناف بالصفحة
              </span>
              <span className="text-lg sm:text-2xl font-number font-extrabold text-amber-600 dark:text-amber-400 modern:text-warning leading-none">
                {pageItemEntriesCount}
              </span>
            </div>

            <div className="p-3 sm:p-4">
              <span className="block text-[10px] sm:text-xs font-bold text-muted-foreground mb-1 truncate">
                صفحة السجلات
              </span>
              <span className="text-lg sm:text-2xl font-number font-extrabold text-foreground leading-none">
                {wasteLogs.current_page} / {Math.max(1, wasteLogs.last_page)}
              </span>
            </div>
          </div>

          {/* Filter Action Bar */}
          <div className="flex items-center justify-end gap-2">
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
              <span>تصفية السجلات</span>
              {hasFilter && (
                <span className="px-1.5 py-0.5 rounded-badge bg-primary text-primary-foreground font-number text-[10px] font-black modern:rounded-none">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>

          {/* Waste Logs Table / Cards */}
          <SpatialCard
            headerDot={false}
            title={`سجلات التالف (${wasteLogs.total})`}
            icon={<AlertTriangle className="w-5 h-5 modern:w-4 modern:h-4 text-destructive" />}
          >
            {wasteLogs.data.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <AlertTriangle className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  لا توجد سجلات تالف مطابقة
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
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">المسجِّل</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">عدد المواد</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">أسباب التلف</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">ملاحظات</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">التاريخ</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                          الإجراءات
                        </th>
                      </>
                    }
                  >
                    {wasteLogs.data.map((log) => {
                      const uniqueReasons = Array.from(
                        new Set((log.items ?? []).map((item) => item.reason))
                      );

                      return (
                        <tr key={log.id} className="hover:bg-primary/5 transition-colors">
                          <td className="p-4 modern:px-4 modern:py-3.5 font-number font-black text-muted-foreground whitespace-nowrap">
                            #{log.id}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base whitespace-nowrap">
                            {log.user?.name ?? '—'}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-warning whitespace-nowrap">
                            {log.items.length}{' '}
                            <span className="text-xs font-bold text-muted-foreground">صنف</span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center">
                            <div className="inline-flex items-center justify-center divide-x divide-x-reverse divide-slate-300/80 dark:divide-white/[0.15] modern:divide-black/15 dark:modern:divide-white/20">
                              {uniqueReasons.map((reason) => {
                                const meta = getWasteReasonMeta(reason);
                                return (
                                  <span
                                    key={reason}
                                    className="px-2.5 text-xs font-black text-foreground whitespace-nowrap"
                                  >
                                    {meta.label}
                                  </span>
                                );
                              })}
                            </div>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 font-bold text-muted-foreground text-sm max-w-[240px] truncate">
                            {log.notes || '—'}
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
                            <WasteLogActionButtons
                              wasteLog={{ id: log.id, itemsCount: log.items.length }}
                              canManageWasteLogs={canManageWasteLogs}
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
                  {wasteLogs.data.map((log) => {
                    const uniqueReasons = Array.from(
                      new Set((log.items ?? []).map((item) => item.reason))
                    );
                    const reasonsText = uniqueReasons
                      .map((r) => getWasteReasonMeta(r).label)
                      .join(' | ');

                    return (
                      <MobileRecordCard
                        key={log.id}
                        title={log.user?.name ?? '—'}
                        subtitle={<span>#{log.id}</span>}
                        date={formatShortDate(log.created_at)}
                        accentBorder="danger"
                        metrics={[
                          {
                            label: 'عدد المواد',
                            value: `${log.items.length} صنف`,
                            tone: 'warning',
                            isCurrency: false,
                          },
                          {
                            label: 'الأسباب',
                            value: reasonsText || '—',
                            tone: 'danger',
                            isCurrency: false,
                          },
                        ]}
                        details={log.notes ? [{ label: 'ملاحظات', value: log.notes }] : undefined}
                        actions={
                          <WasteLogActionButtons
                            wasteLog={{ id: log.id, itemsCount: log.items.length }}
                            canManageWasteLogs={canManageWasteLogs}
                            layout="card"
                          />
                        }
                      />
                    );
                  })}
                </div>

                <Pagination links={wasteLogs.links} lastPage={wasteLogs.last_page} />
              </>
            )}
          </SpatialCard>
        </div>
      </AppShell>

      <FilterDrawer
        isOpen={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="تصفية سجلات التالف"
        subtitle="حدد المسجِّل أو المنتج أو سبب التلف أو النطاق الزمني"
        activeCount={activeFilterCount}
        applyFilter={applyFilter}
        resetFilter={resetFilter}
        hasFilter={hasFilter}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className={FILTER_BOX_CLS}>
            <h3 className={cn(FILTER_HEADING_CLS, 'text-primary')}>
              <span className="w-7 h-7 rounded-badge bg-primary/15 text-primary flex items-center justify-center shrink-0">
                <UserIcon className="w-4 h-4" />
              </span>
              <span>المسجِّل والمنتج</span>
            </h3>
            <ModernSelect
              compact
              label="المسجِّل"
              placeholder="الكل"
              options={userOptions}
              defaultValue={
                fUser ? (users.find((u) => String(u.id) === fUser)?.name ?? 'الكل') : 'الكل'
              }
              onSelect={(val) =>
                setFUser(
                  val === 'الكل'
                    ? ''
                    : String(users.find((u) => u.name === val)?.id ?? '')
                )
              }
            />
            <ModernSelect
              compact
              label="المنتج"
              placeholder="الكل"
              options={productOptions}
              defaultValue={
                fProduct
                  ? (products.find((p) => String(p.id) === fProduct)?.name ?? 'الكل')
                  : 'الكل'
              }
              onSelect={(val) =>
                setFProduct(
                  val === 'الكل'
                    ? ''
                    : String(products.find((p) => p.name === val)?.id ?? '')
                )
              }
            />
          </div>

          <div className={FILTER_BOX_CLS}>
            <h3 className={cn(FILTER_HEADING_CLS, 'text-destructive')}>
              <span className="w-7 h-7 rounded-badge bg-destructive/15 text-destructive flex items-center justify-center shrink-0">
                <Tag className="w-4 h-4" />
              </span>
              <span>سبب التلف والفترة الزمنية</span>
            </h3>
            <ModernSelect
              compact
              label="سبب التلف"
              placeholder="الكل"
              options={reasonOptions}
              defaultValue={selectedReasonLabel}
              onSelect={(val) => {
                const match = WASTE_REASONS.find((r) => r.label === val);
                setFReason(match ? match.value : '');
              }}
            />
          </div>

          <div className={cn(FILTER_BOX_CLS, 'lg:col-span-2')}>
            <h4 className={cn(FILTER_HEADING_CLS, 'text-foreground')}>
              <span className="w-7 h-7 rounded-control bg-warning/15 text-warning flex items-center justify-center shrink-0 border border-warning/25">
                <CalendarDays className="w-4 h-4" />
              </span>
              <span>نطاق التواريخ</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <DateFilterInput compact label="من تاريخ" value={fDateFrom} onChange={setFDateFrom} />
              <DateFilterInput compact label="إلى تاريخ" value={fDateTo} onChange={setFDateTo} />
            </div>
          </div>
        </div>
      </FilterDrawer>
    </>
  );
}
