import { cn } from '@/lib/utils';

interface Size { id: number; label: string; value: string; }

interface SizeSelectProps {
  sizes: Size[];
  selectedSizeId: string;
  onSizeSelect: (sizeId: string) => void;
  onPriceResolved?: (defaultPrice: number, minPrice: number) => void;
  placeholder?: string;
  className?: string;
  product?: any;
  isVip?: boolean;
}

export function SizeSelect({ sizes, selectedSizeId, onSizeSelect, onPriceResolved, className = '', product, isVip = false }: SizeSelectProps) {
  const availableSizes = sizes.filter(size => {
    if (!product) return false;
    try {
      if (product.selling_type === 'tier_based') {
        const tp = product.price_tier?.tier_prices?.find((t: any) => t.size_id === size.id);
        if (!tp) return false;
        return +(isVip ? tp.price_vip : tp.price_regular) > 0;
      }
      const unitPrice = isVip ? product.product_price?.price_per_unit_vip : product.product_price?.price_per_unit_regular;
      return unitPrice && +unitPrice > 0;
    } catch { return false; }
  });

  function getPrice(size: Size): number {
    const range = getPriceRange(size);
    return isVip ? range.vip : range.regular;
  }

  function getPriceRange(size: Size): { regular: number; vip: number } {
    try {
      if (product?.selling_type === 'tier_based') {
        const tp = product.price_tier?.tier_prices?.find((t: any) => t.size_id === size.id);
        return tp ? { regular: +tp.price_regular, vip: +tp.price_vip } : { regular: 0, vip: 0 };
      }
      // للعطور الأصلية (unit_decant): السعر هو سعر الوحدة (per ml) وليس × الحجم
      const r = +product?.product_price?.price_per_unit_regular || 0;
      const v = +product?.product_price?.price_per_unit_vip || 0;
      return { regular: r, vip: v };
    } catch { return { regular: 0, vip: 0 }; }
  }

  function handleSelect(sizeId: string, size?: Size) {
    onSizeSelect(sizeId);
    if (onPriceResolved && size) {
      const range = getPriceRange(size);
      const defaultPrice = isVip ? range.vip : range.regular;
      onPriceResolved(defaultPrice, range.vip);
    }
  }

  if (availableSizes.length === 0) return null;

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(105px,1fr))] gap-px overflow-hidden rounded-card legacy:rounded-card border legacy:border-2 legacy:border-black/15 dark:legacy:border-white/20 modern:border-borderSubtle bg-borderSubtle legacy:bg-black/12 dark:legacy:bg-white/15 shadow-xs">
        {availableSizes.map(size => {
          const price = getPrice(size);
          const isTier = product?.selling_type === 'tier_based';
          // للعطور الأصلية: نعرض السعر الإجمالي للحجم كمعلومة للمستخدم
          const displayPrice = isTier ? price : price * +size.value;
          const formattedPrice = displayPrice > 0 ? `${parseFloat(displayPrice.toFixed(2))} د` : '—';
          const isSelected = selectedSizeId === String(size.id);
          return (
            <button
              key={size.id}
              type="button"
              onClick={() => handleSelect(String(size.id), size)}
              className={cn(
                'flex flex-col items-center justify-center gap-1 px-2.5 py-2.5 sm:py-3 transition-colors cursor-pointer active:scale-[0.98]',
                isSelected
                  ? 'bg-primary text-primary-foreground'
                  : 'legacy:bg-white dark:legacy:bg-slate-900 modern:bg-card text-foreground hover:bg-primary/8'
              )}
            >
              <span className="font-black text-xs sm:text-sm leading-tight whitespace-nowrap">
                {size.label}
              </span>
              <span
                className={cn(
                  'font-number text-base sm:text-lg font-black leading-tight whitespace-nowrap',
                  isSelected ? 'text-primary-foreground' : 'text-primary'
                )}
              >
                {formattedPrice}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
