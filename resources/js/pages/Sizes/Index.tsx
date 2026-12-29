import { useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable, MobileRecordCard } from '@/components/dashboard';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { matchesSearchText } from '@/lib/textUtils';
import { cn } from '@/lib/utils';
import { Plus, Ruler, Search, X } from 'lucide-react';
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
        <div className="flex flex-col gap-4 sm:gap-5 modern:gap-4 pb-32 lg:pb-8 select-none dir-rtl">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                  <Ruler className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-foreground">
                    أحجام التقسيم
                  </h1>
                  <p className="hidden sm:block text-sm font-bold text-muted-foreground mt-0.5">
                    إدارة أحجام العبوات بالمليلتر للعطور الزيتية والأصلية
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={openCreate}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'w-full sm:w-auto justify-center !h-9 !px-3.5 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                )}
              >
                <Plus className="w-4 h-4 stroke-[2.5]" />
                <span>إضافة حجم جديد</span>
              </button>
            </div>
          </SpatialCard>

          <AdminFlashAlert flash={flash} />

          {/* Search Toolbar */}
          <div className="flex items-center justify-end">
            <div className="relative w-full lg:w-80">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="البحث بتسمية الحجم أو القيمة..."
                className="spatial-input h-9 sm:h-10 rounded-control modern:rounded-none px-4 pl-10 text-xs sm:text-sm font-bold w-full"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-badge modern:rounded-none bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer"
                  aria-label="مسح البحث"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              ) : (
                <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
            </div>
          </div>

          {/* Sizes Table / Cards */}
          <SpatialCard
            headerDot={false}
            title={`قائمة الأحجام المعتمدة (${filteredSizes.length})`}
            icon={<Ruler className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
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

                {/* Mobile Cards: powered by shared MobileRecordCard */}
                <div className="flex flex-col gap-3.5 py-1 lg:hidden">
                  {filteredSizes.map((size) => {
                    const unitLabel = formatQuantityUnitLabel(size.value, size.unit);
                    return (
                      <MobileRecordCard
                        key={size.id}
                        title={size.label}
                        subtitle={<span>#{size.id}</span>}
                        metrics={[
                          {
                            label: 'القيمة الحجمية',
                            value: formatQuantity(size.value),
                            unit: unitLabel || undefined,
                            tone: 'default',
                          },
                          {
                            label: 'فئات الأسعار',
                            value: String(size.tier_prices_count ?? 0),
                            tone: 'default',
                          },
                          {
                            label: 'بنود المبيعات',
                            value: String(size.invoice_items_count ?? 0),
                            tone: 'default',
                          },
                        ]}
                        actions={
                          <SizeActionButtons size={size} onEdit={openEdit} layout="card" />
                        }
                      />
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
