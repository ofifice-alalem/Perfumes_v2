import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { router } from '@inertiajs/react';
import { X, Tags, Save, Ruler, AlertCircle, Trash2 } from 'lucide-react';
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
            className="modal-surface-glow relative w-full md:w-[88vw] max-w-4xl h-full spatial-drawer shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 z-10 cursor-default"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 modern:w-10 modern:h-10 rounded-control bg-primary/15 text-primary border border-primary/30 flex items-center justify-center shrink-0">
                  <Tags className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-xl sm:text-2xl modern:text-lg font-black text-foreground truncate">
                      أسعار التير &quot;{tier.name}&quot;
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-badge bg-warning/15 text-warning border border-warning/35 font-number text-xs font-black">
                      {pricedCount} / {sizes.length} مسعّر
                    </span>
                  </div>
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
                  className="w-10 h-10 legacy:rounded-full modern:rounded-control legacy:bg-black/5 dark:legacy:bg-white/10 modern:bg-surface-subtle hover:bg-muted border legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle text-muted-foreground hover:text-foreground flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0"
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
            <div className="flex-1 overflow-y-auto p-4 sm:p-5">
              {sizes.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-muted-foreground gap-3">
                  <div className="w-14 h-14 rounded-card legacy:bg-black/5 dark:legacy:bg-white/5 modern:bg-surface-subtle border border-borderSubtle flex items-center justify-center">
                    <Ruler className="w-7 h-7" />
                  </div>
                  <span className="font-bold text-base">
                    أضف أحجاماً أولاً من صفحة الأحجام والتقسيم
                  </span>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                          'rounded-xl modern:rounded-none p-3.5 flex flex-col gap-2.5 transition-colors border',
                          'bg-white/80 dark:bg-white/[0.04] modern:bg-transparent dark:modern:bg-transparent',
                          hasRowConflict
                            ? 'border-destructive/60 ring-1 ring-destructive/20'
                            : isPriced
                              ? 'border-slate-300/80 dark:border-white/15 modern:border-black/20 dark:modern:border-white/20'
                              : 'border-slate-300/60 dark:border-white/10 modern:border-black/15 dark:modern:border-white/15'
                        )}
                      >
                        {/* Compact Header Line */}
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-300/60 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                          <div className="flex items-baseline gap-2 min-w-0">
                            <span className="font-black text-foreground text-sm sm:text-base leading-none truncate">
                              {size.label}
                            </span>
                            <span className="font-number text-xs font-semibold text-muted-foreground whitespace-nowrap tabular-nums">
                              {formatQuantity(size.value)} ملي
                            </span>
                          </div>

                          <span
                            className={cn(
                              'px-2 py-0.5 rounded-md modern:rounded-none font-bold text-[10px] shrink-0',
                              hasRowConflict
                                ? 'bg-destructive/15 text-destructive'
                                : isPriced
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-400'
                                  : 'bg-black/[0.05] dark:bg-white/[0.08] text-muted-foreground'
                            )}
                          >
                            {hasRowConflict ? 'خطأ' : isPriced ? 'مسعّر' : 'غير مسعّر'}
                          </span>
                        </div>

                        {/* Side-by-side Tap-to-Open-NumberPad Fields */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="flex flex-col gap-1">
                            <span className="text-[11px] font-bold text-muted-foreground">
                              السعر العادي
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPadField({ sizeId: size.id, field: 'price_regular' })
                              }
                              className={cn(
                                'spatial-input w-full h-10 rounded-lg modern:rounded-none px-3 flex items-center justify-between gap-1.5 text-start cursor-pointer transition-colors hover:border-primary/50',
                                !entry.price_regular && 'text-muted-foreground/50'
                              )}
                            >
                              <span className="font-number font-black text-sm sm:text-base tabular-nums truncate">
                                {entry.price_regular || '0'}
                              </span>
                              <span className="text-[10px] font-bold text-muted-foreground shrink-0">
                                {CURRENCY_LABEL}
                              </span>
                            </button>
                          </div>

                          <div className="flex flex-col gap-1">
                            <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                              أقل سعر
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setPadField({ sizeId: size.id, field: 'price_vip' })
                              }
                              className={cn(
                                'spatial-input w-full h-10 rounded-lg modern:rounded-none px-3 flex items-center justify-between gap-1.5 text-start cursor-pointer transition-colors border-amber-500/35 hover:border-amber-500/60',
                                entry.price_vip
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-muted-foreground/50'
                              )}
                            >
                              <span className="font-number font-black text-sm sm:text-base tabular-nums truncate">
                                {entry.price_vip || '0'}
                              </span>
                              <span className="text-[10px] font-bold text-amber-600/75 dark:text-amber-400/75 shrink-0">
                                {CURRENCY_LABEL}
                              </span>
                            </button>
                          </div>
                        </div>

                        {missingRegular && (
                          <p className="text-[11px] font-bold text-destructive">
                            يجب إدخال السعر العادي أولاً.
                          </p>
                        )}
                        {minExceedsRegular && (
                          <p className="text-[11px] font-bold text-destructive">
                            أقل سعر لا يمكن أن يتجاوز السعر العادي.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center gap-2.5 px-5 py-3.5 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 shrink-0">
              <button
                type="button"
                onClick={submitPrices}
                disabled={submitting || sizes.length === 0}
                className={cn(
                  buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                  'flex-[2] sm:flex-1 justify-center !h-10 !text-sm gap-1.5 modern:rounded-none modern:shadow-none'
                )}
              >
                <Save className="w-4 h-4" />
                <span>{submitting ? 'جاري حفظ الأسعار...' : 'حفظ الأسعار'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className={cn(
                  buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
                  'flex-1 sm:flex-none sm:w-36 justify-center !h-10 !text-sm modern:rounded-none modern:shadow-none'
                )}
              >
                إلغاء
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
