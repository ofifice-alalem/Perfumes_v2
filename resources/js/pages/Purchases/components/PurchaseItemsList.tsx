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

      {/* Mobile Cards */}
      <div className="flex flex-col gap-3 lg:hidden">
        {items.map((item) => {
          const unitLabel = formatQuantityUnitLabel(
            item.quantity,
            item.product.category?.unit
          );
          return (
            <div
              key={item.id}
              className="flex flex-col gap-2.5 p-4 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-black text-foreground text-base truncate">
                  {item.product.name}
                </span>
                <span className="font-number font-black text-foreground text-lg whitespace-nowrap">
                  {formatMoney(item.line_total)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </span>
              </div>
              <div className="flex items-center gap-3 flex-wrap text-xs">
                <span className="font-number font-bold text-foreground">
                  الكمية: {formatQuantity(item.quantity)}
                  {unitLabel ? ` ${unitLabel}` : ''}
                </span>
                <span className="font-number font-bold text-muted-foreground">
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
