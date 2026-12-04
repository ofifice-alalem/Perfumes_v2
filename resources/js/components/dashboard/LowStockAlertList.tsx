import { Package } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface LowStockItem {
  id: number;
  name: string;
  stock: number;
  min_stock: number;
  ratio: number;
}

export interface LowStockAlertListProps {
  items: LowStockItem[];
}

function getSeverityStyles(ratio: number) {
  if (ratio <= 25) {
    return {
      bar: 'bg-destructive',
      badge: 'text-destructive bg-destructive/10 border-destructive/25',
      pctText: 'text-destructive',
    };
  }
  if (ratio <= 60) {
    return {
      bar: 'bg-warning',
      badge: 'text-warning bg-warning/10 border-warning/25',
      pctText: 'text-warning',
    };
  }
  return {
    bar: 'bg-success',
    badge: 'text-success bg-success/10 border-success/25',
    pctText: 'text-success',
  };
}

/**
 * Low-stock alert list with severity-matched stock badges and high-contrast progress bars.
 */
export function LowStockAlertList({ items }: LowStockAlertListProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-success gap-2 modern:py-10">
        <Package className="w-12 h-12 opacity-80 modern:w-10 modern:h-10" />
        <p className="font-black text-lg modern:text-xs">جميع المنتجات بمستويات آمنة</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col divide-y divide-borderSubtle modern:divide-y-0 modern:space-y-2 modern:max-h-[320px] modern:overflow-y-auto modern:pe-1 custom-scroll">
      {items.map((item) => {
        const clampedRatio = Math.max(0, Math.min(Math.round(item.ratio), 100));
        const severity = getSeverityStyles(item.ratio);

        return (
          <div
            key={item.id}
            className="py-4 flex flex-col gap-2.5 modern:p-2.5 modern:rounded-control modern:border modern:border-borderSubtle modern:bg-surface-subtle modern:gap-2"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-base font-black text-foreground truncate flex-1 modern:text-xs">
                {item.name}
              </span>
              <span
                className={cn(
                  'text-sm font-black font-number shrink-0 px-3 py-1 rounded-badge border modern:text-[11px] modern:px-2 modern:py-0.5',
                  severity.badge
                )}
              >
                {item.stock}{' '}
                <span className="font-bold text-muted-foreground">/ {item.min_stock}</span>
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="flex-1 h-2.5 rounded-badge bg-card border border-borderSubtle overflow-hidden modern:h-2">
                <div
                  className={cn('h-full rounded-badge transition-all duration-500', severity.bar)}
                  style={{ width: `${clampedRatio}%` }}
                />
              </div>
              <span
                className={cn(
                  'text-xs font-black font-number w-9 text-end shrink-0 modern:text-[11px]',
                  severity.pctText
                )}
              >
                {clampedRatio}%
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
