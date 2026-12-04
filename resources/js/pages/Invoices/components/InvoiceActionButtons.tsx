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

  return (
    <div className={cn('flex items-center', isCard ? 'gap-3 w-full' : 'justify-center gap-2')}>
      <Link
        href={`/invoices/${invoice.id}`}
        className={cn(
          buttonVariants({ variant: 'dashboard-soft', size: sizeVariant }),
          'modern:h-9 modern:px-3.5 modern:text-xs modern:font-extrabold',
          isCard && 'flex-1 justify-center'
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
                  'modern:h-9 modern:px-3.5 modern:text-xs modern:font-extrabold',
                  isCard && 'w-full justify-center'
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
              'modern:h-9 modern:px-3.5 modern:text-xs modern:font-extrabold',
              isCard && 'flex-1 justify-center'
            )}
          >
            <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
            <span>إلغاء</span>
          </button>
        ))}
    </div>
  );
}
