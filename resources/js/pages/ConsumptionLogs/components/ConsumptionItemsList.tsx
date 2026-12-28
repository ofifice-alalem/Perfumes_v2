import { DashboardDataTable } from '@/components/dashboard';
import {
  CURRENCY_LABEL,
  formatMoney,
  formatQuantity,
  formatQuantityUnitLabel,
} from '@/lib/formatters';

export interface ConsumptionItemRecord {
  id: number;
  quantity: string;
  unit_cost?: number;
  line_total?: number;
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
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">سعر الوحدة</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">القيمة</th>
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
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-badge modern:rounded-none bg-warning/15 text-warning border border-warning/30 font-number font-black text-sm">
                    {formatQuantity(item.quantity)}
                    {unitLabel && <span className="text-xs font-bold">{unitLabel}</span>}
                  </span>
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-bold text-foreground whitespace-nowrap">
                  {formatMoney(item.unit_cost ?? 0)}{' '}
                  <span className="text-xs text-muted-foreground">{CURRENCY_LABEL}</span>
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 text-center font-number font-black text-rose-600 dark:text-rose-400 modern:text-destructive whitespace-nowrap">
                  {formatMoney(item.line_total ?? 0)}{' '}
                  <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                </td>
                <td className="p-4 modern:px-4 modern:py-3.5 font-bold text-muted-foreground text-sm">
                  {item.notes || '—'}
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
            item.product?.category?.unit
          );
          return (
            <div
              key={item.id}
              className="rounded-2xl bg-white/90 dark:bg-white/[0.05] border border-slate-300/75 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 overflow-hidden flex flex-col"
            >
              <div className="px-4 py-3 flex flex-col gap-0.5">
                <span className="block font-black text-foreground text-sm sm:text-base truncate">
                  {item.product?.name ?? 'مادة غير معروفة'}
                </span>
                <span className="block text-[11px] font-bold text-muted-foreground">
                  {item.product?.category?.name ?? '—'}
                </span>
              </div>

              <div className="grid grid-cols-3 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 divide-x divide-x-reverse divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10 text-center">
                <div className="px-2 py-2">
                  <span className="block text-[10px] font-bold text-muted-foreground">الكمية</span>
                  <span className="font-number font-black text-sm text-amber-600 dark:text-amber-400 modern:text-warning">
                    {formatQuantity(item.quantity)}
                    {unitLabel ? ` ${unitLabel}` : ''}
                  </span>
                </div>
                <div className="px-2 py-2">
                  <span className="block text-[10px] font-bold text-muted-foreground">سعر الوحدة</span>
                  <span className="font-number font-black text-sm text-foreground">
                    {formatMoney(item.unit_cost ?? 0)}
                  </span>
                </div>
                <div className="px-2 py-2">
                  <span className="block text-[10px] font-bold text-muted-foreground">القيمة</span>
                  <span className="font-number font-extrabold text-sm text-rose-600 dark:text-rose-400 modern:text-destructive">
                    {formatMoney(item.line_total ?? 0)}{' '}
                    <span className="text-[10px] font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
                  </span>
                </div>
              </div>

              {item.notes && (
                <div className="px-4 py-2 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 text-[11px] font-bold text-muted-foreground">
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
