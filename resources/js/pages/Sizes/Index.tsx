import { useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { AdminKpiCard, AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { matchesSearchText } from '@/lib/textUtils';
import { cn } from '@/lib/utils';
import { Plus, Ruler, Search, X, Layers, Receipt } from 'lucide-react';
import { SizeActionButtons, type SizeRecord } from './components/SizeActionButtons';
import { SizeDrawer } from './components/SizeDrawer';

interface Props {
  sizes: SizeRecord[];
  flash?: { success?: string; error?: string };
}

export default function SizesIndex({ sizes = [], flash }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingSize, setEditingSize] = useState<SizeRecord | null>(null);
  const [search, setSearch] = useState('');

  const usedInTiersCount = useMemo(
    () => sizes.filter((s) => (s.tier_prices_count ?? 0) > 0).length,
    [sizes]
  );

  const usedInInvoicesCount = useMemo(
    () => sizes.filter((s) => (s.invoice_items_count ?? 0) > 0).length,
    [sizes]
  );

  const filteredSizes = useMemo(() => {
    if (!search.trim()) return sizes;
    return sizes.filter((size) =>
      matchesSearchText(search, size.label, `${formatQuantity(size.value)} ملي`)
    );
  }, [sizes, search]);

  function openCreate() {
    setEditingSize(null);
    setDrawerOpen(true);
  }

  function openEdit(size: SizeRecord) {
    setEditingSize(size);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setEditingSize(null);
  }

  return (
    <>
      <AppShell pageTitle="أحجام التقسيم">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8 select-none dir-rtl">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <Ruler className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    أحجام التقسيم
                  </h1>
                  <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    إدارة أحجام العبوات بالمليلتر للعطور الزيتية والأصلية
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openCreate}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center'
                )}
              >
                <Plus className="w-5 h-5 modern:w-4 modern:h-4 stroke-[2.5]" />
                <span>إضافة حجم جديد</span>
              </button>
            </div>
          </SpatialCard>

          <AdminFlashAlert flash={flash} />

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 modern:gap-3">
            <AdminKpiCard
              title="إجمالي الأحجام"
              value={sizes.length}
              icon={<Ruler className="w-5 h-5 text-primary" />}
              subtitle="أحجام التقسيم المعتمدة"
            />
            <AdminKpiCard
              title="مرتبطة بفئات الأسعار"
              value={usedInTiersCount}
              icon={<Layers className="w-5 h-5 text-info" />}
              highlightColor="text-info"
              subtitle="أحجام مسعرة ضمن فئات البيع"
            />
            <AdminKpiCard
              title="مستخدمة في المبيعات"
              value={usedInInvoicesCount}
              icon={<Receipt className="w-5 h-5 text-success" />}
              highlightColor="text-success"
              subtitle="أحجام مسجلة في فواتير بيع"
            />
          </div>

          {/* Search Toolbar */}
          <div className="flex items-center justify-end">
            <div className="relative w-full lg:w-80">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="البحث بتسمية الحجم أو القيمة..."
                className="spatial-input h-14 modern:h-11 rounded-control px-4 pl-10 text-base modern:text-sm font-bold w-full"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-badge bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
            </div>
          </div>

          {/* Sizes Table / Cards */}
          <SpatialCard
            title={`قائمة الأحجام المعتمدة (${filteredSizes.length})`}
            icon={<Ruler className="w-5 h-5 text-primary" />}
          >
            {filteredSizes.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <Ruler className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  {search ? 'لا توجد أحجام تطابق بحثك' : 'لا توجد أحجام معرفة حتى الآن'}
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
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">التسمية</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">القيمة الحجمية</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">فئات الأسعار</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">بنود المبيعات</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                          الإجراءات
                        </th>
                      </>
                    }
                  >
                    {filteredSizes.map((size) => {
                      const unitLabel = formatQuantityUnitLabel(size.value, size.unit);
                      return (
                        <tr key={size.id} className="hover:bg-primary/5 transition-colors">
                          <td className="p-4 modern:px-4 modern:py-3.5 font-number font-black text-muted-foreground whitespace-nowrap">
                            #{size.id}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                            {size.label}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <span className="inline-flex items-center gap-1 px-3 py-1 rounded-badge bg-primary/12 text-primary border border-primary/25 font-number font-black text-xs sm:text-sm">
                              <span>{formatQuantity(size.value)}</span>
                              {unitLabel && <span>{unitLabel}</span>}
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-bold text-foreground whitespace-nowrap">
                            {size.tier_prices_count ?? 0}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-bold text-muted-foreground whitespace-nowrap">
                            {size.invoice_items_count ?? 0}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <SizeActionButtons
                              size={size}
                              onEdit={openEdit}
                              layout="table"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </DashboardDataTable>
                </div>

                {/* Mobile Cards */}
                <div className="flex flex-col gap-4 lg:hidden">
                  {filteredSizes.map((size) => {
                    const unitLabel = formatQuantityUnitLabel(size.value, size.unit);
                    return (
                      <div
                        key={size.id}
                        className="p-4 sm:p-5 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-2 legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-11 h-11 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center font-number font-black text-sm uppercase shrink-0">
                              {size.unit}
                            </span>
                            <div className="min-w-0">
                              <span className="block font-black text-foreground text-lg truncate">
                                {size.label}
                              </span>
                              <span className="font-number text-xs font-bold text-muted-foreground">
                                حجم #{size.id}
                              </span>
                            </div>
                          </div>

                          <span className="px-2.5 py-1 rounded-badge bg-primary/12 text-primary border border-primary/25 font-number font-black text-xs shrink-0">
                            {formatQuantity(size.value)} {unitLabel}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-3 py-2.5 border-y border-borderSubtle text-xs font-bold text-muted-foreground">
                          <span>
                            فئات الأسعار:{' '}
                            <span className="font-number font-black text-foreground">
                              {size.tier_prices_count ?? 0}
                            </span>
                          </span>
                          <span>
                            بنود المبيعات:{' '}
                            <span className="font-number font-black text-foreground">
                              {size.invoice_items_count ?? 0}
                            </span>
                          </span>
                        </div>

                        <SizeActionButtons size={size} onEdit={openEdit} layout="card" />
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </SpatialCard>
        </div>
      </AppShell>

      <SizeDrawer open={drawerOpen} editingSize={editingSize} onClose={closeDrawer} />
    </>
  );
}
