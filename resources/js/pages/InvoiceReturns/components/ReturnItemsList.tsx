import { DashboardDataTable } from '@/components/dashboard';
import { CURRENCY_LABEL, formatMoney } from '@/lib/formatters';

export interface ReturnItemRecord {
  id: number;
  product: { id: number; name: string };
  size: { label: string } | null;
  quantity: string;
  unit_price: string;
  line_total: string;
}

interface GroupedReturnItem {
  name: string;
  size_label: string | null;
  unit_price: string;
  count: number;
  quantity: number;
  total: number;
}

interface ReturnItemsListProps {
  items: ReturnItemRecord[];
}

/**
 * Grouped product items list for the invoice return detail view across desktop table and mobile cards.
 */
export function ReturnItemsList({ items }: ReturnItemsListProps) {
  if (items.length === 0) {
    return (
      <p className="text-lg modern:text-base font-bold text-muted-foreground py-8 text-center">
        لا توجد منتجات مسجلة في هذا المرتجع
      </p>
    );
  }

  const grouped = Object.values(
    items.reduce<Record<string, GroupedReturnItem>>((acc, item) => {
      const key = `${item.product.id}-${item.size?.label ?? 'null'}-${item.unit_price}`;
      if (!acc[key]) {
        acc[key] = {
          name: item.product.name,
          size_label: item.size?.label ?? null,
          unit_price: item.unit_price,
          count: 1,
          quantity: parseFloat(item.quantity),
          total: parseFloat(item.line_total),
        };
      } else {
        acc[key].count += 1;
        acc[key].quantity += parseFloat(item.quantity);
        acc[key].total += parseFloat(item.line_total);
      }
      return acc;
    }, {})
  );

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden lg:block">
        <DashboardDataTable
          minWidthClass="min-w-full"
          headerRow={
            <>
              <th className="p-4 modern:px-4 modern:py-3.5 text-start">المنتج</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">الحجم</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">العدد</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">السعر</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">الإجمالي</th>
            </>
          }
        >
          {grouped.map((g, idx) => {
            const displayCount = g.count === 1 ? g.quantity : g.count;
            return (
              <tr key={idx} className="hover:bg-primary/5 transition-colors">
                <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                  {g.name}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center">
                  {g.size_label ? (
                    <span className="px-3 py-1 rounded-badge bg-primary/10 border border-primary/25 text-primary text-xs font-black">
                      {g.size_label}
                    </span>
                  ) : (
                    <span className="text-muted-foreground font-bold">—</span>
                  )}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center">
                  <span className="px-3 py-1 rounded-badge bg-primary/12 border border-primary/25 text-primary font-number font-black text-sm">
                    {displayCount}
                  </span>
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-bold text-foreground">
                  {formatMoney(g.unit_price)}{' '}
                  <span className="text-xs text-muted-foreground">{CURRENCY_LABEL}</span>
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-foreground modern:text-base">
                  {formatMoney(g.total)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </td>
              </tr>
            );
          })}
        </DashboardDataTable>
      </div>

      {/* Mobile Cards */}
      <div className="flex flex-col gap-3 lg:hidden">
        {grouped.map((g, idx) => {
          const displayCount = g.count === 1 ? g.quantity : g.count;
          return (
            <div
              key={idx}
              className="flex flex-col gap-3 p-4 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-black text-foreground text-base truncate">{g.name}</span>
                <span className="font-number font-black text-foreground text-lg whitespace-nowrap">
                  {formatMoney(g.total)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </span>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-xs">
                {g.size_label && (
                  <span className="font-black text-primary bg-primary/10 px-2.5 py-1 rounded-badge border border-primary/25">
                    {g.size_label}
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-badge font-number font-black bg-primary/12 text-primary border border-primary/25">
                  العدد: {displayCount}
                </span>
                <span className="font-number font-bold text-muted-foreground">
                  السعر: {formatMoney(g.unit_price)} {CURRENCY_LABEL}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
