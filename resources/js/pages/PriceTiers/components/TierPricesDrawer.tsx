import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { X, Tags, Save, Ruler, Hash, AlertCircle, Trash2 } from 'lucide-react';
import { NumberPadModal } from '@/components/ui/NumberPadModal';
import { buttonVariants } from '@/components/ui/button';
import { CURRENCY_LABEL, formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import type { SizeRecord, TierRecord } from './TierActionButtons';

interface TierPricesDrawerProps {
  open: boolean;
  tier: TierRecord | null;
  sizes: SizeRecord[];
  onClose: () => void;
}

type PriceDraftMap = Record<number, { price_regular: string; price_vip: string }>;

function normalizeExistingPrice(value?: string | null): string {
  if (!value) return '';
  const num = parseFloat(value);
  if (isNaN(num) || num <= 0) return '';
  return String(num);
}

/**
 * Wide slide-over drawer for editing regular and minimum prices across all bottle sizes in a tier.
 */
export function TierPricesDrawer({
  open,
  tier,
  sizes,
  onClose,
}: TierPricesDrawerProps) {
  const [pricesData, setPricesData] = useState<PriceDraftMap>({});
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [padField, setPadField] = useState<{
    sizeId: number;
    field: 'price_regular' | 'price_vip';
  } | null>(null);

  useEffect(() => {
    if (!open || !tier) return;
    const init: PriceDraftMap = {};
    sizes.forEach((size) => {
      const existing = tier.tier_prices.find((p) => p.size_id === size.id);
      init[size.id] = {
        price_regular: normalizeExistingPrice(existing?.price_regular),
        price_vip: normalizeExistingPrice(existing?.price_vip),
      };
    });
    setPricesData(init);
    setValidationError(null);
    setSubmitting(false);
    setPadField(null);
  }, [open, tier, sizes]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !padField) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, padField, onClose]);

  const pricedCount = useMemo(() => {
    return sizes.filter((s) => {
      const e = pricesData[s.id];
      return (parseFloat(e?.price_regular ?? '') || 0) > 0 || (parseFloat(e?.price_vip ?? '') || 0) > 0;
    }).length;
  }, [sizes, pricesData]);

  if (!open || !tier) return null;

  function setPriceValue(
    sizeId: number,
    field: 'price_regular' | 'price_vip',
    value: string
  ) {
    setValidationError(null);
    setPricesData((prev) => ({
      ...prev,
      [sizeId]: {
        price_regular: prev[sizeId]?.price_regular ?? '',
        price_vip: prev[sizeId]?.price_vip ?? '',
        [field]: value,
      },
    }));
  }

  function clearAllPrices() {
    setValidationError(null);
    const empty: PriceDraftMap = {};
    sizes.forEach((s) => {
      empty[s.id] = { price_regular: '', price_vip: '' };
    });
    setPricesData(empty);
  }

  function submitPrices() {
    if (!tier || submitting) return;
    setValidationError(null);

    for (const size of sizes) {
      const entry = pricesData[size.id] ?? { price_regular: '', price_vip: '' };
      const reg = parseFloat(entry.price_regular) || 0;
      const minPrice = parseFloat(entry.price_vip) || 0;

      if (minPrice > 0 && reg <= 0) {
        setValidationError(`الحجم (${size.label}): يجب إدخال السعر العادي عند تحديد أقل سعر.`);
        return;
      }
      if (minPrice > 0 && reg > 0 && minPrice > reg) {
        setValidationError(
          `الحجم (${size.label}): أقل سعر يجب أن يكون أقل من أو يساوي السعر العادي.`
        );
        return;
      }
    }

    const prices = sizes.map((size) => ({
      size_id: size.id,
      price_regular: pricesData[size.id]?.price_regular || null,
      price_vip: pricesData[size.id]?.price_vip || null,
    }));

    setSubmitting(true);
    router.put(
      `/price-tiers/${tier.id}/prices`,
      { prices },
      {
        preserveScroll: true,
        onSuccess: () => onClose(),
        onError: (errs) => {
          const firstErr = Object.values(errs)[0];
          setValidationError(
            typeof firstErr === 'string'
              ? firstErr
              : 'تعذر حفظ الأسعار، يرجى مراجعة القيم المدخلة'
          );
        },
        onFinish: () => setSubmitting(false),
      }
    );
  }

  return (
    <>
      {createPortal(
        <div className="fixed inset-0 z-[9999] flex justify-start dir-rtl select-none">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-md transition-opacity duration-300 animate-in fade-in"
            onClick={onClose}
          />

          {/* Wide Drawer Panel */}
          <div
            data-drawer-panel
            className="relative w-full md:w-[92vw] max-w-6xl h-full spatial-drawer shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 z-10 cursor-default"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 px-6 py-5 modern:px-5 modern:py-4 border-b border-borderSubtle shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 modern:w-10 modern:h-10 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
                  <Tags className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-xl sm:text-2xl modern:text-lg font-black text-foreground truncate">
                      أسعار التير &quot;{tier.name}&quot;
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-badge bg-primary/12 text-primary border border-primary/25 font-number text-xs font-black">
                      {pricedCount} / {sizes.length} مسعّر
                    </span>
                  </div>
                  <p className="text-xs font-bold text-muted-foreground mt-0.5">
                    حدد السعر العادي وأقل سعر مسموح به لكل حجم ({CURRENCY_LABEL})؛ تفريغ الحقلين يُلغي تسعير الحجم
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {pricedCount > 0 && (
                  <button
                    type="button"
                    onClick={clearAllPrices}
                    className={cn(
                      buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard-sm' }),
                      'hidden sm:inline-flex'
                    )}
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>تفريغ الكل</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onClose}
                  className="w-10 h-10 legacy:rounded-full modern:rounded-control bg-surface-subtle hover:bg-muted border border-borderSubtle text-muted-foreground hover:text-foreground flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0"
                  aria-label="إغلاق"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {validationError && (
              <div className="mx-6 mt-4 px-4 py-3 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-sm flex items-center gap-2 shrink-0">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}

            {/* Sizes Price Matrix Cards */}
            <div className="flex-1 overflow-y-auto p-6 modern:p-5">
              {sizes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
                  <div className="w-14 h-14 rounded-card bg-surface-subtle border border-borderSubtle flex items-center justify-center">
                    <Ruler className="w-7 h-7" />
                  </div>
                  <span className="font-bold text-base">
                    أضف أحجاماً أولاً من صفحة الأحجام والتقسيم
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 modern:gap-3.5">
                  {sizes.map((size) => {
                    const entry = pricesData[size.id] ?? {
                      price_regular: '',
                      price_vip: '',
                    };
                    const reg = parseFloat(entry.price_regular) || 0;
                    const minPrice = parseFloat(entry.price_vip) || 0;
                    const isPriced = reg > 0 || minPrice > 0;
                    const missingRegular = minPrice > 0 && reg <= 0;
                    const minExceedsRegular = minPrice > 0 && reg > 0 && minPrice > reg;
                    const hasRowConflict = missingRegular || minExceedsRegular;

                    return (
                      <div
                        key={size.id}
                        className={cn(
                          'rounded-card bg-card border shadow-xs overflow-hidden flex flex-col transition-all',
                          hasRowConflict
                            ? 'border-destructive/60 ring-1 ring-destructive/20'
                            : isPriced
                              ? 'border-primary/35 hover:border-primary/60'
                              : 'border-borderSubtle hover:border-primary/35'
                        )}
                      >
                        {/* Card Top Header Strip */}
                        <div className="px-4 py-3 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="w-9 h-9 rounded-control bg-primary/12 text-primary border border-primary/25 flex items-center justify-center font-number font-black text-xs uppercase shrink-0">
                              ml
                            </span>
                            <div className="min-w-0">
                              <span className="block font-black text-foreground text-base leading-tight truncate">
                                {size.label}
                              </span>
                              <span className="font-number text-[11px] font-bold text-muted-foreground">
                                {formatQuantity(size.value)} ملي
                              </span>
                            </div>
                          </div>

                          <span
                            className={cn(
                              'px-2.5 py-0.5 rounded-badge font-black text-[11px] shrink-0',
                              hasRowConflict
                                ? 'bg-destructive/15 text-destructive border border-destructive/30'
                                : isPriced
                                  ? 'bg-primary/12 text-primary border border-primary/25'
                                  : 'bg-muted text-muted-foreground border border-borderSubtle'
                            )}
                          >
                            {hasRowConflict ? 'خطأ' : isPriced ? 'مسعّر' : 'غير مسعّر'}
                          </span>
                        </div>

                        {/* Stacked Full-Width Inputs */}
                        <div className="p-4 flex flex-col gap-3.5">
                          {/* Regular Price */}
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-black text-foreground">
                                السعر العادي
                              </label>
                              <span className="text-[11px] font-bold text-muted-foreground">
                                {CURRENCY_LABEL}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="relative flex-1 min-w-0">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={entry.price_regular}
                                  onChange={(e) =>
                                    setPriceValue(size.id, 'price_regular', e.target.value)
                                  }
                                  placeholder="0"
                                  className="spatial-input w-full h-12 rounded-control px-3.5 pl-9 text-lg font-number font-black text-foreground"
                                />
                                {entry.price_regular && (
                                  <button
                                    type="button"
                                    onClick={() => setPriceValue(size.id, 'price_regular', '')}
                                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-badge bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer"
                                    title="مسح السعر العادي"
                                    aria-label="مسح السعر العادي"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setPadField({ sizeId: size.id, field: 'price_regular' })
                                }
                                className={cn(
                                  buttonVariants({ variant: 'dashboard-soft', size: 'icon' }),
                                  'w-12 h-12 rounded-control shrink-0'
                                )}
                                title="لوحة الأرقام"
                                aria-label="إدخال السعر العادي بلوحة الأرقام"
                              >
                                <Hash className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {/* Minimum Allowed Price (DB column: price_vip) */}
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center justify-between">
                              <label className="text-xs font-black text-primary">
                                أقل سعر
                              </label>
                              <span className="text-[11px] font-bold text-primary/75">
                                {CURRENCY_LABEL}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="relative flex-1 min-w-0">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="0"
                                  value={entry.price_vip}
                                  onChange={(e) =>
                                    setPriceValue(size.id, 'price_vip', e.target.value)
                                  }
                                  placeholder="0"
                                  className="spatial-input w-full h-12 rounded-control px-3.5 pl-9 text-lg font-number font-black text-primary border-primary/35"
                                />
                                {entry.price_vip && (
                                  <button
                                    type="button"
                                    onClick={() => setPriceValue(size.id, 'price_vip', '')}
                                    className="absolute left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-badge bg-muted text-muted-foreground hover:text-foreground flex items-center justify-center cursor-pointer"
                                    title="مسح أقل سعر"
                                    aria-label="مسح أقل سعر"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setPadField({ sizeId: size.id, field: 'price_vip' })
                                }
                                className={cn(
                                  buttonVariants({ variant: 'dashboard-soft', size: 'icon' }),
                                  'w-12 h-12 rounded-control shrink-0'
                                )}
                                title="لوحة الأرقام"
                                aria-label="إدخال أقل سعر بلوحة الأرقام"
                              >
                                <Hash className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {missingRegular && (
                            <p className="text-xs font-bold text-destructive">
                              يجب إدخال السعر العادي أولاً.
                            </p>
                          )}
                          {minExceedsRegular && (
                            <p className="text-xs font-bold text-destructive">
                              أقل سعر لا يمكن أن يتجاوز السعر العادي.
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex flex-col sm:flex-row gap-3 px-6 py-4 border-t border-borderSubtle shrink-0">
              <button
                type="button"
                onClick={onClose}
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                  'sm:w-40 justify-center'
                )}
              >
                إلغاء
              </button>

              <button
                type="button"
                onClick={submitPrices}
                disabled={submitting || sizes.length === 0}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'flex-1 justify-center'
                )}
              >
                <Save className="w-5 h-5 modern:w-4 modern:h-4" />
                <span>{submitting ? 'جاري حفظ الأسعار...' : 'حفظ الأسعار'}</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {padField && (
        <NumberPadModal
          isOpen={!!padField}
          title={
            padField.field === 'price_regular'
              ? `السعر العادي — ${sizes.find((s) => s.id === padField.sizeId)?.label ?? ''}`
              : `أقل سعر — ${sizes.find((s) => s.id === padField.sizeId)?.label ?? ''}`
          }
          initialValue={pricesData[padField.sizeId]?.[padField.field] ?? ''}
          onConfirm={(val) => {
            setPriceValue(padField.sizeId, padField.field, val);
            setPadField(null);
          }}
          onClose={() => setPadField(null)}
        />
      )}
    </>
  );
}
