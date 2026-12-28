import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';

export interface ReturnActionTarget {
  id: number;
  customer_id: number | null;
  settlements_total: string | null;
  recovered_amount: string;
  deleted_at: string | null;
}

interface ReturnActionButtonsProps {
  invoiceReturn: ReturnActionTarget;
  canManageReturns: boolean;
  onCancel: () => void;
  layout?: 'table' | 'card';
}

/**
 * Shared action buttons for viewing, restoring, or cancelling a customer invoice return.
 */
export function ReturnActionButtons({
  invoiceReturn,
  canManageReturns,
  onCancel,
  layout = 'table',
}: ReturnActionButtonsProps) {
  const isCard = layout === 'card';

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/invoice-returns/${invoiceReturn.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span>عرض</span>
      </Link>

      {canManageReturns &&
        (invoiceReturn.deleted_at ? (
          <RestoreModal
            title="استعادة المرتجع"
            description="هل أنت متأكد من استعادة هذا المرتجع؟ سيتم إعادة إضافة الأصناف للمخزون واستعادة التسويات المرتبطة."
            onConfirm={() =>
              router.post(`/invoice-returns/${invoiceReturn.id}/restore`, {}, { preserveScroll: true })
            }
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
            onClick={onCancel}
            className={recordActionButtonClass('destructive', layout)}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>إلغاء</span>
          </button>
        ))}
    </div>
  );
}
