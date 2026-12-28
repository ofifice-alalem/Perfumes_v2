import { router } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { DashboardDataTable } from '@/components/dashboard';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface InvoiceTransactionRecord {
  id: number;
  payment_method: { name: string };
  amount: string;
  notes: string | null;
  created_at: string;
  user: { name: string } | null;
}

interface InvoiceTransactionListProps {
  records: InvoiceTransactionRecord[];
  methodColumnLabel: string;
  emptyMessage: string;
  deleteButtonLabel: string;
  deleteEndpointPrefix: '/payments' | '/settlements' | '/supplier-payments' | '/supplier-settlements';
  amountTone: 'success' | 'info';
  currencyLabel: string;
  canDelete: boolean;
  formatAmount: (value: string | number) => string;
  formatShortDate: (dateStr: string) => string;
}

/**
 * Shared responsive table and mobile card list for invoice payments and settlements.
 */
export function InvoiceTransactionList({
  records,
  methodColumnLabel,
  emptyMessage,
  deleteButtonLabel,
  deleteEndpointPrefix,
  amountTone,
  currencyLabel,
  canDelete,
  formatAmount,
  formatShortDate,
}: InvoiceTransactionListProps) {
  if (records.length === 0) {
    return (
      <p className="text-lg modern:text-base font-bold text-muted-foreground py-8 text-center">
        {emptyMessage}
      </p>
    );
  }

  const amountColorClass = amountTone === 'success' ? 'text-success' : 'text-info';

  return (
    <>
      {/* Desktop Table */}
      <div className="hidden lg:block">
        <DashboardDataTable
          minWidthClass="min-w-full"
          headerRow={
            <>
              <th className="p-4 modern:px-4 modern:py-3.5 text-start">{methodColumnLabel}</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">المبلغ</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-start">ملاحظة</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-start">الموظف</th>
              <th className="p-4 modern:px-4 modern:py-3.5 text-center">التاريخ</th>
              {canDelete && (
                <th className="p-4 modern:px-4 modern:py-3.5 text-center w-px whitespace-nowrap">
                  الإجراءات
                </th>
              )}
            </>
          }
        >
          {records.map((rec) => (
            <tr key={rec.id} className="hover:bg-primary/5 transition-colors">
              <td className="p-4 modern:px-4 modern:py-3.5 font-black text-foreground modern:text-base">
                {rec.payment_method.name}
              </td>
              <td
                className={cn(
                  'p-4 modern:px-4 modern:py-3.5 text-center font-number font-black modern:text-base whitespace-nowrap',
                  amountColorClass
                )}
              >
                {formatAmount(rec.amount)}{' '}
                <span className="text-xs font-bold text-muted-foreground">{currencyLabel}</span>
              </td>
              <td className="p-4 modern:px-4 modern:py-3.5 text-muted-foreground font-bold modern:text-sm">
                {rec.notes ?? '—'}
              </td>
              <td className="p-4 modern:px-4 modern:py-3.5 text-muted-foreground font-bold modern:text-sm">
                {rec.user?.name ?? '—'}
              </td>
              <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                <span className="px-3 py-1.5 rounded-badge bg-surface-subtle border border-borderSubtle modern:p-0 modern:rounded-none modern:bg-transparent modern:border-0 text-sm font-number font-black text-foreground modern:text-muted-foreground">
                  {formatShortDate(rec.created_at)}
                </span>
              </td>
              {canDelete && (
                <td className="p-4 modern:px-4 modern:py-3.5 text-center whitespace-nowrap">
                  <DeleteModal
                    onConfirm={() =>
                      router.delete(`${deleteEndpointPrefix}/${rec.id}`, { preserveScroll: true })
                    }
                    trigger={
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1.5 h-10 px-4 text-sm font-bold rounded-control modern:rounded-none border border-destructive/25 text-destructive/90 hover:text-destructive hover:bg-destructive/10 hover:border-destructive/50 bg-transparent transition-colors cursor-pointer active:scale-95"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>{deleteButtonLabel}</span>
                      </button>
                    }
                  />
                </td>
              )}
            </tr>
          ))}
        </DashboardDataTable>
      </div>

      {/* Mobile Cards: unified clean layout across themes */}
      <div className="flex flex-col gap-3 py-1 lg:hidden">
        {records.map((rec) => (
          <div
            key={rec.id}
            className="rounded-2xl bg-white/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.12] modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-slate-100 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10 flex items-center justify-between gap-2">
              <span className="font-black text-sm text-foreground truncate">
                {rec.payment_method.name}
              </span>
              <span className={cn('font-number font-extrabold text-base shrink-0', amountColorClass)}>
                {formatAmount(rec.amount)}{' '}
                <span className="text-[10px] font-bold text-muted-foreground">{currencyLabel}</span>
              </span>
            </div>

            <div className="flex flex-col divide-y divide-slate-100 dark:divide-white/[0.08] modern:divide-black/10 dark:modern:divide-white/10 px-4 text-xs">
              <div className="flex items-center justify-between py-2.5 gap-2">
                <span className="font-bold text-muted-foreground">ملاحظة</span>
                <span className="font-bold text-foreground truncate">{rec.notes ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <span className="font-bold text-muted-foreground">الموظف</span>
                <span className="font-bold text-foreground truncate">{rec.user?.name ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <span className="font-bold text-muted-foreground">التاريخ</span>
                <span className="font-number font-bold text-foreground">
                  {formatShortDate(rec.created_at)}
                </span>
              </div>
            </div>

            {canDelete && (
              <div className="px-4 py-3 border-t border-slate-100 dark:border-white/[0.08] modern:border-black/10 dark:modern:border-white/10">
                <DeleteModal
                  onConfirm={() =>
                    router.delete(`${deleteEndpointPrefix}/${rec.id}`, { preserveScroll: true })
                  }
                  trigger={
                    <button
                      type="button"
                      className="w-full h-9 inline-flex items-center justify-center gap-1.5 text-xs font-bold rounded-control modern:rounded-none border border-destructive/25 text-destructive/90 hover:text-destructive hover:bg-destructive/10 hover:border-destructive/50 bg-transparent transition-colors cursor-pointer active:scale-95"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deleteButtonLabel}</span>
                    </button>
                  }
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
