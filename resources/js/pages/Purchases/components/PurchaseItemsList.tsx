import { DashboardDataTable } from '@/components/dashboard';
import {
  CURRENCY_LABEL,
  formatMoney,
  formatQuantity,
  formatQuantityUnitLabel,
} from '@/lib/formatters';

export interface PurchaseItemRecord {
  id: number;
  product: {
    id: number;
    name: string;
    category?: { id: number; name: string; unit: string } | null;
  };
  quantity: string;
  unit_cost: string;
  line_total: string;
}

interface PurchaseItemsListProps {
  items: PurchaseItemRecord[];
}

/**
 * Responsive product line-item list for the purchase detail page.
 */
export function PurchaseItemsList({ items }: PurchaseItemsListProps) {
  if (items.length === 0) {
    return (
      <p className="text-lg modern:text-base font-bold text-muted-foreground py-8 text-center">
        لا توجد منتجات مسجلة في هذه الفاتورة
      </p>
    );
  }

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden lg:block">
        <DashboardDataTable
          minWidthClass="min-w-full"
          headerRow={
            <>
              <th className="p-4 modern:px-4 modern:py-3.5 text-start">المنتج</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">الكمية</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">سعر الوحدة</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">الإجمالي</th>
            </>
          }
        >
          {items.map((item) => {
            const unitLabel = formatQuantityUnitLabel(
              item.quantity,
              item.product.category?.unit
            );
            return (
              <tr key={item.id} className="hover:bg-primary/5 transition-colors">
                <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                  {item.product.name}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-bold text-foreground whitespace-nowrap">
                  {formatQuantity(item.quantity)}
                  {unitLabel && (
                    <span className="text-xs font-bold text-muted-foreground mr-1">
                      {unitLabel}
                    </span>
                  )}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-bold text-foreground whitespace-nowrap">
                  {formatMoney(item.unit_cost)}{' '}
                  <span className="text-xs text-muted-foreground">{CURRENCY_LABEL}</span>
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-foreground modern:text-base whitespace-nowrap">
                  {formatMoney(item.line_total)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </td>
              </tr>
            );
          })}
        </DashboardDataTable>
      </div>

      {/* Mobile Cards: clean unified KPI-style card */}
      <div className="flex flex-col gap-3 py-1 lg:hidden">
        {items.map((item) => {
          const unitLabel = formatQuantityUnitLabel(
            item.quantity,
            item.product.category?.unit
          );
          return (
            <div
              key={item.id}
              className="rounded-2xl bg-white/90 dark:bg-white/[0.05] border border-slate-300/75 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 px-4 py-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-black text-foreground text-sm sm:text-base truncate">
                  {item.product.name}
                </span>
                <span className="font-number font-extrabold text-primary modern:text-[#0270ab] dark:modern:text-[#2ab4f5] text-base shrink-0 leading-none">
                  {formatMoney(item.line_total)}{' '}
                  <span className="text-[10px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-muted-foreground border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 pt-2">
                <span className="font-number text-foreground">
                  الكمية: {formatQuantity(item.quantity)}
                  {unitLabel ? ` ${unitLabel}` : ''}
                </span>
                <span className="font-number shrink-0">
                  سعر الوحدة: {formatMoney(item.unit_cost)} {CURRENCY_LABEL}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
