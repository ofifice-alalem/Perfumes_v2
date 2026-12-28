import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';

export interface PurchaseActionTarget {
  id: number;
  deleted_at: string | null;
}

interface PurchaseActionButtonsProps {
  purchase: PurchaseActionTarget;
  canManagePurchases: boolean;
  onCancel: () => void;
  layout?: 'table' | 'card';
}

/**
 * Shared row and card action buttons for viewing, restoring, or cancelling a purchase invoice.
 */
export function PurchaseActionButtons({
  purchase,
  canManagePurchases,
  onCancel,
  layout = 'table',
}: PurchaseActionButtonsProps) {
  const isCard = layout === 'card';

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/purchases/${purchase.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span>عرض</span>
      </Link>

      {canManagePurchases &&
        (purchase.deleted_at ? (
          <RestoreModal
            title="استعادة فاتورة الشراء"
            description="هل أنت متأكد من استعادة هذه الفاتورة؟ سيتم إعادة إضافة المواد للمخزون واستعادة الدفعات والتسويات المرتبطة."
            onConfirm={() =>
              router.post(`/purchases/${purchase.id}/restore`, {}, { preserveScroll: true })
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
