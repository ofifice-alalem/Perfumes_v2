import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { recordActionButtonClass } from '@/components/dashboard';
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

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/invoices/${invoice.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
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
                className={recordActionButtonClass('success', layout, isCard ? 'w-full' : undefined)}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>استعادة</span>
              </button>
            }
          />
        ) : (
          <button
            type="button"
            onClick={onRequestCancel}
            className={recordActionButtonClass('destructive', layout)}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>إلغاء</span>
          </button>
        ))}
    </div>
  );
}
