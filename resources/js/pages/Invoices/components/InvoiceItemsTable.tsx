import { useMemo } from 'react';
import { DashboardDataTable } from '@/components/dashboard';

export interface InvoiceItemRecord {
  id: number;
  product: { id: number; name: string };
  size: { id: number; label: string; value: string } | null;
  sale_type: string;
  quantity: string;
  unit_price: string;
  line_total: string;
}

interface GroupedItem {
  key: string;
  name: string;
  sale_type: string;
  size_label: string | null;
  size_value: number | null;
  unit_price: string;
  count: number;
  quantity: number;
  total: number;
  displayCount: number;
}

const SALE_TYPE_LABEL: Record<string, string> = {
  tier_decant: 'زيتي/حجم',
  unit_decant: 'أصلي/تقسيم',
  full_bottle: 'عبوة كاملة',
  unit_based: 'وحدة',
};

interface InvoiceItemsTableProps {
  items: InvoiceItemRecord[];
  currencyLabel: string;
  formatAmount: (value: string | number) => string;
}

/**
 * Grouped invoice line items table with responsive mobile cards.
 */
export function InvoiceItemsTable({
  items,
  currencyLabel,
  formatAmount,
}: InvoiceItemsTableProps) {
  const groupedItems = useMemo<GroupedItem[]>(() => {
    const map: Record<string, Omit<GroupedItem, 'displayCount'>> = {};
    for (const item of items) {
      const sizeLabel = item.size?.label ?? null;
      const sizeValue = item.size?.value ? parseFloat(item.size.value) : null;
      const key = `${item.product.id}-${item.size?.id ?? 'null'}-${item.sale_type}-${item.unit_price}`;

      if (!map[key]) {
        map[key] = {
          key,
          name: item.product.name,
          sale_type: item.sale_type,
          size_label: sizeLabel,
          size_value: sizeValue,
          unit_price: item.unit_price,
          count: 1,
          quantity: parseFloat(item.quantity),
          total: parseFloat(item.line_total),
        };
      } else {
        map[key].count++;
        map[key].quantity += parseFloat(item.quantity);
        map[key].total += parseFloat(item.line_total);
      }
    }

    return Object.values(map).map((g) => ({
      ...g,
      displayCount:
        g.sale_type === 'unit_based'
          ? g.quantity
          : g.size_value && g.size_value > 0
            ? Math.round(g.quantity / g.size_value)
            : g.count,
    }));
  }, [items]);

  if (groupedItems.length === 0) {
    return (
      <p className="text-lg modern:text-base font-bold text-muted-foreground py-8 text-center">
        لا توجد أصناف مسجلة في هذه الفاتورة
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
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">النوع</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">الحجم</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">العدد</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">السعر</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">الإجمالي</th>
            </>
          }
        >
          {groupedItems.map((g) => (
            <tr key={g.key} className="hover:bg-primary/5 transition-colors">
              <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                {g.name}
              </td>
              <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                <span className="px-3 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-xs sm:text-sm modern:text-xs font-bold text-foreground">
                  {SALE_TYPE_LABEL[g.sale_type] ?? g.sale_type}
                </span>
              </td>
              <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                {g.size_label ? (
                  <span className="px-3 py-1 rounded-badge bg-primary/10 border border-primary/25 text-xs sm:text-sm modern:text-xs font-black text-primary">
                    {g.size_label}
                  </span>
                ) : (
                  <span className="text-muted-foreground font-bold">—</span>
                )}
              </td>
              <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                <span className="px-3 py-1 rounded-badge bg-surface-elevated border border-borderSubtle font-number font-black text-foreground modern:text-base">
                  {g.displayCount}
                </span>
              </td>
              <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-foreground modern:text-base whitespace-nowrap">
                {formatAmount(g.unit_price)}{' '}
                <span className="text-xs font-bold text-muted-foreground">{currencyLabel}</span>
              </td>
              <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-primary modern:text-base whitespace-nowrap">
                {formatAmount(g.total)}{' '}
                <span className="text-xs font-bold text-muted-foreground">{currencyLabel}</span>
              </td>
            </tr>
          ))}
        </DashboardDataTable>
      </div>

      {/* Mobile Cards */}
      <div className="flex flex-col gap-3.5 lg:hidden">
        {groupedItems.map((g) => (
          <div
            key={g.key}
            className="rounded-card border border-borderSubtle bg-card overflow-hidden p-4 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-3">
              <span className="font-black text-foreground text-base truncate">{g.name}</span>
              <span className="font-number font-black text-primary text-lg shrink-0">
                {formatAmount(g.total)}{' '}
                <span className="text-xs font-bold text-muted-foreground">{currencyLabel}</span>
              </span>
            </div>
            <div className="flex items-center gap-2 flex-wrap text-xs">
              <span className="font-bold text-foreground bg-surface-subtle border border-borderSubtle px-2.5 py-1 rounded-badge">
                {SALE_TYPE_LABEL[g.sale_type] ?? g.sale_type}
              </span>
              {g.size_label && (
                <span className="font-black text-primary bg-primary/10 border border-primary/25 px-2.5 py-1 rounded-badge">
                  {g.size_label}
                </span>
              )}
              <span className="px-2.5 py-1 rounded-badge font-number font-black bg-surface-elevated border border-borderSubtle text-foreground">
                العدد: {g.displayCount}
              </span>
              <span className="font-number font-bold text-muted-foreground ms-auto">
                السعر: {formatAmount(g.unit_price)} {currencyLabel}
              </span>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
