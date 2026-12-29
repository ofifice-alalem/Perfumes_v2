import { useState, useMemo } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable, MobileRecordCard } from '@/components/dashboard';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { matchesSearchText } from '@/lib/textUtils';
import { cn } from '@/lib/utils';
import { Plus, Layers, Search, X, FolderOpen } from 'lucide-react';
import {
  getUnitMeta,
  type CategoryRecord,
} from './components/categoryConstants';
import { CategoryActionButtons } from './components/CategoryActionButtons';
import { CategoryDrawer } from './components/CategoryDrawer';

interface Props {
  categories: CategoryRecord[];
  flash?: { success?: string; error?: string };
}

export default function CategoriesIndex({ categories = [], flash }: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryRecord | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'operational' | 'standard'>('all');

  const operationalCount = useMemo(
    () => categories.filter((c) => c.is_operational).length,
    [categories]
  );
  const standardCount = categories.length - operationalCount;

  const filteredCategories = useMemo(() => {
    return categories.filter((cat) => {
      if (typeFilter === 'operational' && !cat.is_operational) return false;
      if (typeFilter === 'standard' && cat.is_operational) return false;
      if (!search.trim()) return true;
      const meta = getUnitMeta(cat.unit);
      return matchesSearchText(search, cat.name, `${meta.label} ${cat.unit}`);
    });
  }, [categories, search, typeFilter]);

  function openCreate() {
    setEditingCategory(null);
    setDrawerOpen(true);
  }

  function openEdit(cat: CategoryRecord) {
    setEditingCategory(cat);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setEditingCategory(null);
  }

  return (
    <>
      <AppShell pageTitle="إدارة التصنيفات">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8 select-none dir-rtl">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <Layers className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    إدارة التصنيفات
                  </h1>
                  <p className="hidden sm:block text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    تحديد تصنيفات المنتجات ووحدات القياس والنواحي التشغيلية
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
                <span>إضافة تصنيف جديد</span>
              </button>
            </div>
          </SpatialCard>

          <AdminFlashAlert flash={flash} />

          {/* Editorial KPI Summary Card */}
          <SpatialCard hideHeader>
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10">
                <div className="col-span-2 sm:col-span-1 pb-3 sm:pb-0 sm:pe-5 flex items-center justify-between sm:flex-col sm:items-start sm:justify-start gap-2 sm:gap-1">
                  <span className="text-xs font-bold text-muted-foreground">
                    إجمالي التصنيفات
                  </span>
                  <span className="text-2xl sm:text-3xl font-number font-black text-foreground leading-none">
                    {categories.length}
                  </span>
                </div>

                <div className="pt-3 sm:pt-0 pe-3 sm:px-5 flex flex-col gap-1 border-e sm:border-e-0 border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span className="text-[11px] sm:text-xs font-bold text-muted-foreground truncate">
                      القياسية
                    </span>
                    {categories.length > 0 && (
                      <span className="font-number text-[10px] sm:text-xs font-black text-foreground bg-black/[0.06] dark:bg-white/[0.1] px-1.5 py-0.5 rounded-md modern:rounded-none">
                        {Math.round((standardCount / categories.length) * 100)}%
                      </span>
                    )}
                  </div>
                  <span className="text-2xl sm:text-3xl font-number font-black text-foreground leading-none">
                    {standardCount}
                  </span>
                </div>

                <div className="pt-3 sm:pt-0 ps-3 sm:ps-5 flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <span className="text-[11px] sm:text-xs font-bold text-muted-foreground truncate">
                      التشغيلية
                    </span>
                    {categories.length > 0 && (
                      <span className="font-number text-[10px] sm:text-xs font-black text-foreground bg-black/[0.06] dark:bg-white/[0.1] px-1.5 py-0.5 rounded-md modern:rounded-none">
                        {Math.round((operationalCount / categories.length) * 100)}%
                      </span>
                    )}
                  </div>
                  <span className="text-2xl sm:text-3xl font-number font-black text-foreground leading-none">
                    {operationalCount}
                  </span>
                </div>
              </div>

              {categories.length > 0 && (
                <div className="w-full h-2 rounded-full modern:rounded-none bg-slate-200 dark:bg-white/[0.1] overflow-hidden flex">
                  <div
                    className="h-full bg-slate-800 dark:bg-white/90 modern:bg-primary transition-all duration-500"
                    style={{ width: `${(standardCount / categories.length) * 100}%` }}
                  />
                </div>
              )}
            </div>
          </SpatialCard>

          {/* Tabs & Quick Search Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3">
            <div className="grid grid-cols-3 sm:flex gap-2">
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className={cn(
                  buttonVariants({
                    variant: typeFilter === 'all' ? 'dashboard-primary' : 'dashboard-secondary',
                    size: 'dashboard',
                  }),
                  '!h-9 !px-2 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm font-number justify-center modern:rounded-none modern:shadow-none'
                )}
              >
                الكل ({categories.length})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('standard')}
                className={cn(
                  buttonVariants({
                    variant:
                      typeFilter === 'standard' ? 'dashboard-primary' : 'dashboard-secondary',
                    size: 'dashboard',
                  }),
                  '!h-9 !px-2 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm font-number justify-center modern:rounded-none modern:shadow-none'
                )}
              >
                القياسية ({standardCount})
              </button>
              <button
                type="button"
                onClick={() => setTypeFilter('operational')}
                className={cn(
                  buttonVariants({
                    variant:
                      typeFilter === 'operational' ? 'dashboard-primary' : 'dashboard-secondary',
                    size: 'dashboard',
                  }),
                  '!h-9 !px-2 !text-xs sm:!h-10 sm:!px-4 sm:!text-sm font-number justify-center modern:rounded-none modern:shadow-none'
                )}
              >
                التشغيلية ({operationalCount})
              </button>
            </div>

            <div className="relative w-full lg:w-80">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="البحث باسم التصنيف أو الوحدة..."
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

          {/* Categories Table / Cards */}
          <SpatialCard
            headerDot={false}
            title={`قائمة التصنيفات (${filteredCategories.length})`}
            icon={<Layers className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
          >
            {filteredCategories.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <FolderOpen className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  {search || typeFilter !== 'all'
                    ? 'لا توجد تصنيفات تطابق معايير البحث الحالية'
                    : 'لا توجد تصنيفات معرفة حتى الآن'}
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
                        <th className="p-4 modern:px-4 modern:py-3.5 text-start">اسم التصنيف</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">وحدة القياس</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">النوع</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center">المنتجات المرتبطة</th>
                        <th className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                          الإجراءات
                        </th>
                      </>
                    }
                  >
                    {filteredCategories.map((cat) => {
                      const unitMeta = getUnitMeta(cat.unit);
                      const count = cat.products_count ?? 0;

                      return (
                        <tr key={cat.id} className="hover:bg-primary/5 transition-colors">
                          <td className="p-4 modern:px-4 modern:py-3.5 font-number font-black text-muted-foreground whitespace-nowrap">
                            #{cat.id}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                            {cat.name}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1.5 px-3 py-1 rounded-badge font-black text-xs sm:text-sm',
                                unitMeta.badgeClass
                              )}
                            >
                              <span>{unitMeta.label}</span>
                              <span className="font-number uppercase opacity-80">({cat.unit})</span>
                            </span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            {cat.is_operational ? (
                              <span className="inline-flex items-center px-3 py-1 rounded-badge bg-success/15 text-success border border-success/30 font-black text-xs sm:text-sm">
                                تشغيلي
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-3 py-1 rounded-badge bg-surface-subtle text-muted-foreground border border-borderSubtle font-bold text-xs sm:text-sm">
                                قياسي
                              </span>
                            )}
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-foreground whitespace-nowrap">
                            {count}{' '}
                            <span className="text-xs font-bold text-muted-foreground">منتج</span>
                          </td>
                          <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                            <CategoryActionButtons
                              category={cat}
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
                  {filteredCategories.map((cat) => {
                    const unitMeta = getUnitMeta(cat.unit);
                    const count = cat.products_count ?? 0;

                    return (
                      <MobileRecordCard
                        key={cat.id}
                        title={cat.name}
                        statusLabel={cat.is_operational ? 'تشغيلي' : 'قياسي'}
                        subtitle={<span>#{cat.id}</span>}
                        metrics={[
                          {
                            label: 'وحدة القياس',
                            value: `${unitMeta.label} (${cat.unit})`,
                            tone: 'default',
                            isCurrency: false,
                          },
                          {
                            label: 'المنتجات المرتبطة',
                            value: `${count} منتج`,
                            tone: 'default',
                            isCurrency: false,
                          },
                        ]}
                        actions={
                          <CategoryActionButtons
                            category={cat}
                            onEdit={openEdit}
                            layout="card"
                          />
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

      <CategoryDrawer
        open={drawerOpen}
        editingCategory={editingCategory}
        onClose={closeDrawer}
      />
    </>
  );
}
