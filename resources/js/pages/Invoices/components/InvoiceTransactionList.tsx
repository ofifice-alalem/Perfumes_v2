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
                <span className="px-3 py-1.5 modern:px-2.5 modern:py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-sm font-number font-black text-foreground">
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
                        className={cn(
                          buttonVariants({ variant: 'dashboard-destructive-solid', size: 'dashboard-sm' }),
                          'modern:h-9 modern:px-3.5 modern:text-sm modern:font-bold modern:shadow-sm'
                        )}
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

      {/* Mobile Cards */}
      <div className="flex flex-col gap-3.5 lg:hidden">
        {records.map((rec) => (
          <div
            key={rec.id}
            className="rounded-card border border-borderSubtle bg-card overflow-hidden"
          >
            <div className="px-4 py-3.5 bg-surface-subtle border-b border-borderSubtle flex items-center justify-between">
              <span className="font-black text-base text-foreground">
                {rec.payment_method.name}
              </span>
              <span className={cn('font-number font-black text-lg', amountColorClass)}>
                {formatAmount(rec.amount)}{' '}
                <span className="text-xs font-bold text-muted-foreground">{currencyLabel}</span>
              </span>
            </div>

            <div className="flex flex-col divide-y divide-borderSubtle px-4 text-sm">
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-muted-foreground">ملاحظة</span>
                <span className="font-bold text-foreground">{rec.notes ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-muted-foreground">الموظف</span>
                <span className="font-bold text-foreground">{rec.user?.name ?? '—'}</span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="font-bold text-muted-foreground">التاريخ</span>
                <span className="font-number font-bold text-foreground">
                  {formatShortDate(rec.created_at)}
                </span>
              </div>
            </div>

            {canDelete && (
              <div className="px-4 py-3 border-t border-borderSubtle bg-surface-subtle">
                <DeleteModal
                  onConfirm={() =>
                    router.delete(`${deleteEndpointPrefix}/${rec.id}`, { preserveScroll: true })
                  }
                  trigger={
                    <button
                      type="button"
                      className={cn(
                        buttonVariants({ variant: 'dashboard-destructive-solid', size: 'dashboard' }),
                        'w-full justify-center modern:h-10 modern:text-sm modern:shadow-sm'
                      )}
                    >
                      <Trash2 className="w-4 h-4" />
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
