import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';

export interface PurchaseReturnActionTarget {
  id: number;
  deleted_at: string | null;
}

interface PurchaseReturnActionButtonsProps {
  purchaseReturn: PurchaseReturnActionTarget;
  canManageReturns: boolean;
  onCancel: () => void;
  layout?: 'table' | 'card';
}

/**
 * Shared row and card action buttons for viewing, restoring, or cancelling a purchase return.
 */
export function PurchaseReturnActionButtons({
  purchaseReturn,
  canManageReturns,
  onCancel,
  layout = 'table',
}: PurchaseReturnActionButtonsProps) {
  const isCard = layout === 'card';

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/purchase-returns/${purchaseReturn.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span>عرض</span>
      </Link>

      {canManageReturns &&
        (purchaseReturn.deleted_at ? (
          <RestoreModal
            title="استعادة مرتجع الشراء"
            description="هل أنت متأكد من استعادة هذا المرتجع؟ سيتم إعادة خصم الأصناف من المخزون واستعادة التسويات المرتبطة."
            onConfirm={() =>
              router.post(
                `/purchase-returns/${purchaseReturn.id}/restore`,
                {},
                { preserveScroll: true }
              )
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
