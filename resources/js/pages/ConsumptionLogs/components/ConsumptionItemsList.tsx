import { DashboardDataTable } from '@/components/dashboard';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';

export interface ConsumptionItemRecord {
  id: number;
  quantity: string;
  notes: string | null;
  product: {
    id: number;
    name: string;
    category?: {
      id: number;
      name: string;
      unit: string;
    } | null;
  } | null;
}

interface ConsumptionItemsListProps {
  items: ConsumptionItemRecord[];
}

/**
 * Responsive line-item table and mobile card list for operational consumption logs.
 */
export function ConsumptionItemsList({ items }: ConsumptionItemsListProps) {
  if (items.length === 0) {
    return (
      <p className="text-lg modern:text-base font-bold text-muted-foreground py-8 text-center">
        لا توجد مواد مسجلة في هذا السجل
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
              <th className="p-4 modern:px-4 modern:py-3.5 text-start w-16">#</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-start">المادة التشغيلية</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">التصنيف</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">الكمية المستهلكة</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-start">ملاحظات الصنف</th>
            </>
          }
        >
          {items.map((item, idx) => {
            const unitLabel = formatQuantityUnitLabel(
              item.quantity,
              item.product?.category?.unit
            );
            return (
              <tr key={item.id} className="hover:bg-primary/5 transition-colors">
                <td className="p-4 modern:px-4 modern:py-3.5 font-number font-black text-muted-foreground">
                  {idx + 1}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                  {item.product?.name ?? 'مادة غير معروفة'}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-bold text-muted-foreground whitespace-nowrap">
                  {item.product?.category?.name ?? '—'}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-badge bg-warning/15 text-warning border border-warning/30 font-number font-black text-sm">
                    {formatQuantity(item.quantity)}
                    {unitLabel && <span className="text-xs font-bold">{unitLabel}</span>}
                  </span>
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 font-bold text-muted-foreground text-sm">
                  {item.notes || '—'}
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
            item.product?.category?.unit
          );
          return (
            <div
              key={item.id}
              className="flex flex-col gap-2.5 p-4 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="block font-black text-foreground text-base truncate">
                    {item.product?.name ?? 'مادة غير معروفة'}
                  </span>
                  <span className="block text-xs font-bold text-muted-foreground mt-0.5">
                    {item.product?.category?.name ?? '—'}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-badge bg-warning/15 text-warning border border-warning/30 font-number font-black text-sm shrink-0">
                  {formatQuantity(item.quantity)}
                  {unitLabel && <span className="text-xs font-bold">{unitLabel}</span>}
                </span>
              </div>

              {item.notes && (
                <div className="pt-2 border-t border-borderSubtle text-xs font-bold text-muted-foreground">
                  ملاحظة: {item.notes}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}
