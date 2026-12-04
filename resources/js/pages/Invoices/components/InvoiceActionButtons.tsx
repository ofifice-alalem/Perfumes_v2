import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { cn } from '@/lib/utils';

export interface InvoiceActionTarget {
  id: number;
  deleted_at: string | null;
}

interface InvoiceActionButtonsProps {
  invoice: InvoiceActionTarget;
  canManageInvoices: boolean;
  layout?: 'table' | 'card';
  onRequestCancel: () => void;
}

/**
 * Shared row/card action buttons for viewing, cancelling, or restoring an invoice.
 */
export function InvoiceActionButtons({
  invoice,
  canManageInvoices,
  layout = 'table',
  onRequestCancel,
}: InvoiceActionButtonsProps) {
  const isCard = layout === 'card';
  const sizeVariant = isCard ? 'dashboard' : 'dashboard-sm';

  const tableActionCls =
    'legacy:h-12 legacy:px-5 legacy:text-base legacy:shadow-md modern:h-9 modern:px-3.5 modern:gap-1.5 modern:text-sm modern:font-bold modern:rounded-control modern:bg-surface-elevated modern:shadow-sm';

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-3 w-full flex' : 'justify-center gap-2 modern:gap-1.5'
      )}
    >
      <Link
        href={`/invoices/${invoice.id}`}
        className={cn(
          buttonVariants({ variant: 'dashboard-soft', size: sizeVariant }),
          !isCard &&
            cn(
              tableActionCls,
              'modern:border-primary/30 modern:text-primary modern:hover:bg-primary modern:hover:text-primary-foreground modern:hover:border-primary'
            ),
          isCard && 'flex-1 justify-center modern:h-10 modern:text-sm'
        )}
      >
        <Eye className="w-5 h-5 modern:w-4 modern:h-4" />
        <span>عرض</span>
      </Link>

      {canManageInvoices &&
        (invoice.deleted_at ? (
          <RestoreModal
            title="استعادة الفاتورة"
            description="هل أنت متأكد من استعادة هذه الفاتورة؟ سيتم استعادة الدفعات والتسويات المرتبطة بها."
            onConfirm={() => router.post(`/invoices/${invoice.id}/restore`)}
            wrapperClassName={isCard ? 'flex-1' : undefined}
            trigger={
              <button
                type="button"
                className={cn(
                  buttonVariants({ variant: 'dashboard-success', size: sizeVariant }),
                  !isCard &&
                    cn(
                      tableActionCls,
                      'modern:border-success/35 modern:text-success modern:hover:bg-success modern:hover:text-success-foreground modern:hover:border-success'
                    ),
                  isCard && 'w-full justify-center modern:h-10 modern:text-sm'
                )}
              >
                <RotateCcw className="w-5 h-5 modern:w-4 modern:h-4" />
                <span>استعادة</span>
              </button>
            }
          />
        ) : (
          <button
            type="button"
            onClick={onRequestCancel}
            className={cn(
              buttonVariants({ variant: 'dashboard-destructive', size: sizeVariant }),
              !isCard &&
                cn(
                  tableActionCls,
                  'modern:border-destructive/30 modern:text-destructive modern:hover:bg-destructive modern:hover:text-destructive-foreground modern:hover:border-destructive'
                ),
              isCard && 'flex-1 justify-center modern:h-10 modern:text-sm'
            )}
          >
            <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
            <span>إلغاء</span>
          </button>
        ))}
    </div>
  );
}
