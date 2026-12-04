import { DashboardDataTable } from '@/components/dashboard';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import { getWasteReasonMeta } from './wasteReasons';

export interface WasteItemRecord {
  id: number;
  product: {
    id: number;
    name: string;
    category?: { id: number; name: string; unit: string } | null;
  } | null;
  quantity: string;
  reason: string;
  notes: string | null;
}

interface WasteItemsListProps {
  items: WasteItemRecord[];
}

/**
 * Responsive line-item table and mobile card list for recorded waste items.
 */
export function WasteItemsList({ items }: WasteItemsListProps) {
  if (items.length === 0) {
    return (
      <p className="text-lg modern:text-base font-bold text-muted-foreground py-8 text-center">
        لا توجد منتجات مسجلة في هذا السجل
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
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">التصنيف</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">الكمية التالفة</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">سبب التلف</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-start">ملاحظات</th>
            </>
          }
        >
          {items.map((item) => {
            const unitLabel = formatQuantityUnitLabel(
              item.quantity,
              item.product?.category?.unit
            );
            const reasonMeta = getWasteReasonMeta(item.reason);
            const ReasonIcon = reasonMeta.icon;

            return (
              <tr key={item.id} className="hover:bg-primary/5 transition-colors">
                <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                  {item.product?.name ?? 'منتج غير معروف'}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-bold text-muted-foreground whitespace-nowrap">
                  {item.product?.category?.name ?? '—'}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-destructive whitespace-nowrap">
                  {formatQuantity(item.quantity)}
                  {unitLabel && (
                    <span className="text-xs font-bold text-muted-foreground mr-1">
                      {unitLabel}
                    </span>
                  )}
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1 rounded-badge font-black text-xs sm:text-sm',
                      reasonMeta.badgeClass
                    )}
                  >
                    <ReasonIcon className="w-3.5 h-3.5" />
                    <span>{reasonMeta.label}</span>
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
          const reasonMeta = getWasteReasonMeta(item.reason);
          const ReasonIcon = reasonMeta.icon;

          return (
            <div
              key={item.id}
              className="flex flex-col gap-2.5 p-4 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <span className="block font-black text-foreground text-base truncate">
                    {item.product?.name ?? 'منتج غير معروف'}
                  </span>
                  <span className="block text-xs font-bold text-muted-foreground mt-0.5">
                    {item.product?.category?.name ?? '—'}
                  </span>
                </div>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-badge font-black text-xs shrink-0',
                    reasonMeta.badgeClass
                  )}
                >
                  <ReasonIcon className="w-3.5 h-3.5" />
                  <span>{reasonMeta.label}</span>
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-borderSubtle text-xs font-bold text-muted-foreground">
                <span>
                  الكمية التالفة:{' '}
                  <span className="font-number font-black text-destructive text-sm">
                    {formatQuantity(item.quantity)}
                    {unitLabel ? ` ${unitLabel}` : ''}
                  </span>
                </span>
                {item.notes && <span className="truncate max-w-[55%]">{item.notes}</span>}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
