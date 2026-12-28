import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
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

  const baseCls = cn(
    'inline-flex items-center justify-center gap-1.5 border font-bold transition-colors cursor-pointer bg-transparent active:scale-95',
    'rounded-control modern:rounded-none shadow-none',
    isCard ? 'h-9 px-3 text-xs flex-1' : 'h-10 px-4 text-sm'
  );

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/invoices/${invoice.id}`}
        className={cn(
          baseCls,
          'border-slate-300/80 dark:border-white/15 text-foreground hover:border-primary/60 hover:text-primary hover:bg-primary/5',
          'modern:border-borderSubtle'
        )}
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
                className={cn(
                  baseCls,
                  isCard && 'w-full',
                  'border-success/30 text-success hover:bg-success/10 hover:border-success/60'
                )}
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
            className={cn(
              baseCls,
              'border-destructive/25 text-destructive/90 hover:text-destructive hover:bg-destructive/10 hover:border-destructive/50'
            )}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>إلغاء</span>
          </button>
        ))}
    </div>
  );
}
