import { useMemo, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DashboardDataTable } from '@/components/dashboard';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatMoney, formatQuantity } from '@/lib/formatters';
import { matchesSearchText } from '@/lib/textUtils';
import { cn } from '@/lib/utils';
import { Plus, Pencil, Tags, Search, X } from 'lucide-react';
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
        <div className="flex flex-col gap-4 sm:gap-5 modern:gap-4 pb-32 lg:pb-8 select-none dir-rtl">
          {/* Page Header */}
          <SpatialCard hideHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                  <Tags className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-xl sm:text-2xl font-black text-foreground">
                    التيرات والأسعار
                  </h1>
                  <p className="hidden sm:block text-sm font-bold text-muted-foreground mt-0.5">
                    مستويات جودة العطور الزيتية مع السعر العادي وأقل سعر مسموح به ({CURRENCY_LABEL})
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
                <span>إضافة تير جديد</span>
              </button>
            </div>
          </SpatialCard>

          <AdminFlashAlert flash={flash} />

          {/* Search Bar */}
          <div className="flex items-center justify-end">
            <div className="relative w-full lg:w-80">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="البحث باسم التير أو الوصف..."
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

          {/* Tiers Cards */}
          {filteredTiers.length === 0 ? (
            <SpatialCard
              headerDot={false}
              title={`التيرات (${filteredTiers.length})`}
              icon={<Tags className="w-5 h-5 modern:w-4 modern:h-4 text-primary" />}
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
                    <div className="flex flex-col">
                      {/* Tier Card Header: single clean RTL row on mobile & desktop */}
                      <div className="flex items-center justify-between gap-3 pb-3.5 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                        <div className="min-w-0 flex flex-col gap-0.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-black text-xl text-primary leading-tight shrink-0">
                              {tier.name}
                            </span>
                            <span className="w-px h-4 bg-slate-300 dark:bg-white/20 shrink-0" />
                            <span className="font-number text-xs sm:text-sm font-bold text-foreground/80 whitespace-nowrap tabular-nums">
                              {count} منتج
                            </span>
                          </div>

                          {tier.description && tier.description.trim() !== tier.name.trim() && (
                            <span className="text-xs font-bold text-muted-foreground truncate">
                              {tier.description}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center shrink-0">
                          <TierActionButtons tier={tier} onEdit={openEdit} layout="header" />
                        </div>
                      </div>

                      {/* Tier Prices Table / Mobile Flush Ledger */}
                      {sizes.length === 0 ? (
                        <div className="py-10 text-center font-bold text-muted-foreground text-sm">
                          أضف أحجاماً أولاً من صفحة الأحجام والتقسيم
                        </div>
                      ) : (
                        <>
                          {/* Desktop Table: aligned tabular columns */}
                          <div className="hidden lg:block pt-2">
                            <DashboardDataTable
                              minWidthClass="min-w-full"
                              headerRow={
                                <>
                                  <th className="px-4 py-3 text-start w-1/3">الحجم</th>
                                  <th className="px-4 py-3 text-start">القيمة</th>
                                  <th className="px-4 py-3 text-end">السعر العادي</th>
                                  <th className="px-4 py-3 text-end text-amber-600 dark:text-amber-400">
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
                                  <tr key={size.id} className="hover:bg-primary/[0.03] transition-colors">
                                    <td className="px-4 py-3.5 font-black text-foreground text-[15px]">
                                      {size.label}
                                    </td>
                                    <td className="px-4 py-3.5 font-number font-semibold text-muted-foreground text-sm whitespace-nowrap tabular-nums">
                                      {formatQuantity(size.value)} ملي
                                    </td>
                                    <td className="px-4 py-3.5 text-end font-number font-extrabold text-foreground text-[15px] whitespace-nowrap tabular-nums">
                                      {regFormatted ? (
                                        <>
                                          {regFormatted}{' '}
                                          <span className="text-xs font-semibold text-muted-foreground">
                                            {CURRENCY_LABEL}
                                          </span>
                                        </>
                                      ) : (
                                        <span className="text-muted-foreground/40">—</span>
                                      )}
                                    </td>
                                    <td className="px-4 py-3.5 text-end font-number font-extrabold text-amber-600 dark:text-amber-400 text-[15px] whitespace-nowrap tabular-nums">
                                      {vipFormatted ? (
                                        <>
                                          {vipFormatted}{' '}
                                          <span className="text-xs font-semibold text-amber-600/75 dark:text-amber-400/75">
                                            {CURRENCY_LABEL}
                                          </span>
                                        </>
                                      ) : (
                                        <span className="text-muted-foreground/40">—</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </DashboardDataTable>
                          </div>

                          {/* Mobile Flush 4-Column Ledger (zero nested border box) */}
                          <div className="lg:hidden pt-1 divide-y divide-slate-300/65 dark:divide-white/[0.08] modern:divide-black/10 dark:modern:divide-white/10">
                            {/* Column Labels */}
                            <div className="grid grid-cols-[1fr_4rem_4.5rem_4.5rem] items-center gap-2 py-2.5 text-[11px] font-bold text-muted-foreground">
                              <span className="text-start">الحجم</span>
                              <span className="text-center">القيمة</span>
                              <span className="text-end">العادي</span>
                              <span className="text-end text-amber-600 dark:text-amber-400">
                                أقل سعر
                              </span>
                            </div>

                            {sizes.map((size) => {
                              const existing = tier.tier_prices.find(
                                (p) => p.size_id === size.id
                              );
                              const regFormatted = formatOptionalMoney(existing?.price_regular);
                              const vipFormatted = formatOptionalMoney(existing?.price_vip);

                              return (
                                <div
                                  key={size.id}
                                  className="grid grid-cols-[1fr_4rem_4.5rem_4.5rem] items-center gap-2 py-3.5"
                                >
                                  <span className="font-black text-foreground text-sm leading-none truncate">
                                    {size.label}
                                  </span>

                                  <span className="text-center font-number text-xs font-bold text-muted-foreground whitespace-nowrap tabular-nums">
                                    {formatQuantity(size.value)} ملي
                                  </span>

                                  <div className="text-end font-number font-extrabold text-foreground text-[15px] leading-none tabular-nums">
                                    {regFormatted ?? (
                                      <span className="text-muted-foreground/40 font-normal">
                                        —
                                      </span>
                                    )}
                                  </div>

                                  <div className="text-end font-number font-extrabold text-amber-600 dark:text-amber-400 text-[15px] leading-none tabular-nums">
                                    {vipFormatted ?? (
                                      <span className="text-muted-foreground/40 font-normal">
                                        —
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </>
                      )}

                      {/* Edit Prices Footer */}
                      <div className="flex justify-end pt-4 mt-1 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
                        <button
                          type="button"
                          onClick={() => openPricesDrawer(tier)}
                          className={cn(
                            buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                            'w-full sm:w-auto justify-center !h-10 !px-5 !text-sm gap-2 modern:rounded-none modern:shadow-none'
                          )}
                        >
                          <Pencil className="w-4 h-4" />
                          <span>تعديل الأسعار</span>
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
