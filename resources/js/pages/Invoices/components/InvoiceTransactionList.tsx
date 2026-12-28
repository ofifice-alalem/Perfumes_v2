import { router } from '@inertiajs/react';
import { Trash2 } from 'lucide-react';
import { DashboardDataTable, MobileRecordCard, recordActionButtonClass } from '@/components/dashboard';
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
                        className={recordActionButtonClass('destructive', 'table')}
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

      {/* Mobile Cards: powered by shared MobileRecordCard */}
      <div className="flex flex-col gap-3 py-1 lg:hidden">
        {records.map((rec) => (
          <MobileRecordCard
            key={rec.id}
            title={rec.payment_method.name}
            date={formatShortDate(rec.created_at)}
            metrics={[
              { label: 'المبلغ', value: formatAmount(rec.amount), unit: currencyLabel, tone: amountTone === 'success' ? 'success' : 'info' },
            ]}
            details={[
              { label: 'الموظف', value: rec.user?.name ?? '—' },
              { label: 'ملاحظة', value: rec.notes ?? '—' },
            ]}
            actions={
              canDelete ? (
                <DeleteModal
                  onConfirm={() =>
                    router.delete(`${deleteEndpointPrefix}/${rec.id}`, { preserveScroll: true })
                  }
                  trigger={
                    <button
                      type="button"
                      className={recordActionButtonClass('destructive', 'card', 'w-full')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{deleteButtonLabel}</span>
                    </button>
                  }
                />
              ) : undefined
            }
          />
        ))}
      </div>
    </>
  );
}
