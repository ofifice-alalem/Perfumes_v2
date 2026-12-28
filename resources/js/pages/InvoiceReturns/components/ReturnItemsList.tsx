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

      {/* Mobile Cards: clean unified KPI-style card */}
      <div className="flex flex-col gap-3 py-1 lg:hidden">
        {grouped.map((g, idx) => {
          const displayCount = g.count === 1 ? g.quantity : g.count;
          return (
            <div
              key={idx}
              className="rounded-2xl bg-white/90 dark:bg-white/[0.05] border border-slate-300/75 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 px-4 py-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-black text-foreground text-sm sm:text-base truncate">{g.name}</span>
                <span className="font-number font-extrabold text-primary modern:text-[#0270ab] dark:modern:text-[#2ab4f5] text-base shrink-0 leading-none">
                  {formatMoney(g.total)}{' '}
                  <span className="text-[10px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-muted-foreground border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 pt-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  {g.size_label && (
                    <>
                      <span className="text-foreground">{g.size_label}</span>
                      <span>·</span>
                    </>
                  )}
                  <span className="font-number text-foreground">العدد: {displayCount}</span>
                </div>
                <span className="font-number shrink-0">
                  {formatMoney(g.unit_price)} {CURRENCY_LABEL}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
