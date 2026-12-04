import { useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { AdminKpiCard, AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { matchesSearchText } from '@/lib/textUtils';
import { cn } from '@/lib/utils';
import { Plus, Pencil, Tags, Search, X, Ruler, Package } from 'lucide-react';
import {
  TierActionButtons,
  type SizeRecord,
  type TierRecord,
} from './components/TierActionButtons';
import { TierDrawer } from './components/TierDrawer';
import { TierPricesDrawer } from './components/TierPricesDrawer';

interface Props {
  tiers: TierRecord[];
  sizes: SizeRecord[];
  flash?: { success?: string; error?: string };
}

function formatOptionalMoney(val?: string | null): string | null {
  if (!val) return null;
  const n = parseFloat(val);
  if (isNaN(n) || n <= 0) return null;
  return formatMoney(n);
}

export default function PriceTiersIndex({
  tiers = [],
  sizes = [],
  flash,
}: Props) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<TierRecord | null>(null);
  const [pricesDrawerOpen, setPricesDrawerOpen] = useState(false);
  const [pricingTier, setPricingTier] = useState<TierRecord | null>(null);
  const [search, setSearch] = useState('');

  const linkedProductsCount = useMemo(
    () => tiers.reduce((sum, t) => sum + (t.products_count ?? 0), 0),
    [tiers]
  );

  const filteredTiers = useMemo(() => {
    if (!search.trim()) return tiers;
    return tiers.filter((tier) =>
      matchesSearchText(search, tier.name, tier.description ?? undefined)
    );
  }, [tiers, search]);

  function openCreate() {
    setEditingTier(null);
    setDrawerOpen(true);
  }

  function openEdit(tier: TierRecord) {
    setEditingTier(tier);
    setDrawerOpen(true);
  }

  function closeDrawer() {
    setDrawerOpen(false);
    setEditingTier(null);
  }

  function openPricesDrawer(tier: TierRecord) {
    setPricingTier(tier);
    setPricesDrawerOpen(true);
  }

  function closePricesDrawer() {
    setPricesDrawerOpen(false);
    setPricingTier(null);
  }

  return (
    <>
      <AppShell pageTitle="التيرات والأسعار">
        <div className="flex flex-col gap-6 modern:gap-4 pb-32 lg:pb-8 select-none dir-rtl">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0 modern:w-10 modern:h-10">
                  <Tags className="w-6 h-6 modern:w-5 modern:h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground">
                    التيرات والأسعار
                  </h1>
                  <p className="text-sm sm:text-base modern:text-[15px] font-bold text-muted-foreground mt-0.5">
                    مستويات جودة العطور الزيتية مع السعر العادي وأقل سعر مسموح به ({CURRENCY_LABEL})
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
                <span>إضافة تير جديد</span>
              </button>
            </div>
          </SpatialCard>

          <AdminFlashAlert flash={flash} />

          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 modern:gap-3">
            <AdminKpiCard
              title="إجمالي التيرات"
              value={tiers.length}
              icon={<Tags className="w-5 h-5 text-primary" />}
              subtitle="مستويات التسعير المعرفة"
            />
            <AdminKpiCard
              title="أحجام التقسيم (ملي)"
              value={sizes.length}
              icon={<Ruler className="w-5 h-5 text-info" />}
              highlightColor="text-info"
              subtitle="الأحجام المشمولة بالتسعير"
            />
            <AdminKpiCard
              title="المنتجات المرتبطة بالتيرات"
              value={linkedProductsCount}
              icon={<Package className="w-5 h-5 text-success" />}
              highlightColor="text-success"
              subtitle="منتجات عطرية مسعرة حسب التير"
            />
          </div>

          {/* Search Bar */}
          <div className="flex items-center justify-end">
            <div className="relative w-full lg:w-80">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="البحث باسم التير أو الوصف..."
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

          {/* Tiers Cards */}
          {filteredTiers.length === 0 ? (
            <SpatialCard
              title={`التيرات (${filteredTiers.length})`}
              icon={<Tags className="w-5 h-5 text-primary" />}
            >
              <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
                <div className="w-16 h-16 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                  <Tags className="w-7 h-7" />
                </div>
                <p className="text-lg modern:text-base font-bold text-muted-foreground">
                  {search ? 'لا توجد تيرات تطابق بحثك' : 'لا توجد تيرات معرفة حتى الآن'}
                </p>
              </div>
            </SpatialCard>
          ) : (
            <div className="flex flex-col gap-5 modern:gap-4">
              {filteredTiers.map((tier) => {
                const count = tier.products_count ?? 0;

                return (
                  <SpatialCard key={tier.id} hideHeader>
                    <div className="flex flex-col gap-4">
                      {/* Tier Card Header */}
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-borderSubtle">
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="px-3.5 py-1.5 rounded-control bg-primary text-primary-foreground font-black text-lg modern:text-base shadow-sm shrink-0">
                            {tier.name}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-lg modern:text-base text-foreground truncate">
                                {tier.description || `تير ${tier.name}`}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-badge bg-surface-subtle border border-borderSubtle font-number text-xs font-bold text-muted-foreground">
                                {count} منتج
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                          <TierActionButtons tier={tier} onEdit={openEdit} layout="header" />
                        </div>
                      </div>

                      {/* Tier Prices Table / Mobile Cards */}
                      {sizes.length === 0 ? (
                        <div className="py-8 text-center font-bold text-muted-foreground text-sm">
                          أضف أحجاماً أولاً من صفحة الأحجام والتقسيم
                        </div>
                      ) : (
                        <>
                          <div className="hidden lg:block">
                            <DashboardDataTable
                              minWidthClass="min-w-full"
                              headerRow={
                                <>
                                  <th className="p-4 modern:px-4 modern:py-3 text-start">الحجم</th>
                                  <th className="p-4 modern:px-4 modern:py-3 text-center">القيمة</th>
                                  <th className="p-4 modern:px-4 modern:py-3 text-center">
                                    السعر العادي
                                  </th>
                                  <th className="p-4 modern:px-4 modern:py-3 text-center text-primary">
                                    أقل سعر
                                  </th>
                                </>
                              }
                            >
                              {sizes.map((size) => {
                                const existing = tier.tier_prices.find(
                                  (p) => p.size_id === size.id
                                );
                                const regFormatted = formatOptionalMoney(existing?.price_regular);
                                const vipFormatted = formatOptionalMoney(existing?.price_vip);

                                return (
                                  <tr key={size.id} className="hover:bg-primary/5 transition-colors">
                                    <td className="p-4 modern:px-4 modern:py-3 font-black text-foreground modern:text-base">
                                      {size.label}
                                    </td>
                                    <td className="p-4 modern:px-4 modern:py-3 text-center font-number font-bold text-muted-foreground whitespace-nowrap">
                                      {formatQuantity(size.value)} ملي
                                    </td>
                                    <td className="p-4 modern:px-4 modern:py-3 text-center font-number font-black text-foreground whitespace-nowrap">
                                      {regFormatted ? (
                                        <>
                                          {regFormatted}{' '}
                                          <span className="text-xs font-bold text-muted-foreground">
                                            {CURRENCY_LABEL}
                                          </span>
                                        </>
                                      ) : (
                                        <span className="text-muted-foreground/50">—</span>
                                      )}
                                    </td>
                                    <td className="p-4 modern:px-4 modern:py-3 text-center font-number font-black text-primary whitespace-nowrap">
                                      {vipFormatted ? (
                                        <>
                                          {vipFormatted}{' '}
                                          <span className="text-xs font-bold text-primary/75">
                                            {CURRENCY_LABEL}
                                          </span>
                                        </>
                                      ) : (
                                        <span className="text-muted-foreground/50">—</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </DashboardDataTable>
                          </div>

                          {/* Mobile Size Price Rows */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:hidden">
                            {sizes.map((size) => {
                              const existing = tier.tier_prices.find(
                                (p) => p.size_id === size.id
                              );
                              const regFormatted = formatOptionalMoney(existing?.price_regular);
                              const vipFormatted = formatOptionalMoney(existing?.price_vip);

                              return (
                                <div
                                  key={size.id}
                                  className="p-3.5 rounded-control bg-surface-subtle border border-borderSubtle flex flex-col gap-2"
                                >
                                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-borderSubtle">
                                    <span className="font-black text-foreground text-base">
                                      {size.label}
                                    </span>
                                    <span className="font-number text-xs font-bold text-muted-foreground">
                                      {formatQuantity(size.value)} ملي
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-xs font-bold">
                                    <span className="text-muted-foreground">السعر العادي</span>
                                    <span className="font-number font-black text-foreground text-sm">
                                      {regFormatted ? `${regFormatted} ${CURRENCY_LABEL}` : '—'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between text-xs font-bold">
                                    <span className="text-primary">أقل سعر</span>
                                    <span className="font-number font-black text-primary text-sm">
                                      {vipFormatted ? `${vipFormatted} ${CURRENCY_LABEL}` : '—'}
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}

                      {/* Edit Prices Trigger */}
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          onClick={() => openPricesDrawer(tier)}
                          className={cn(
                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                            'w-full sm:w-auto justify-center'
                          )}
                        >
                          <Pencil className="w-4 h-4" />
                          <span>تعديل الأسعار بالأرقام</span>
                        </button>
                      </div>
                    </div>
                  </SpatialCard>
                );
              })}
            </div>
          )}
        </div>
      </AppShell>

      <TierDrawer open={drawerOpen} editingTier={editingTier} onClose={closeDrawer} />

      <TierPricesDrawer
        open={pricesDrawerOpen}
        tier={pricingTier}
        sizes={sizes}
        onClose={closePricesDrawer}
      />
    </>
  );
}
