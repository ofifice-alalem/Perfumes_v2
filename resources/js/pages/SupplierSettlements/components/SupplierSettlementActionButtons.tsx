import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';

export interface SupplierSettlementActionTarget {
  id: number;
  deleted_at: string | null;
}

interface SupplierSettlementActionButtonsProps {
  settlement: SupplierSettlementActionTarget;
  canManageSettlements: boolean;
  layout?: 'table' | 'card';
}

/**
 * Shared row and card action buttons for viewing, restoring, or deleting a supplier settlement.
 */
export function SupplierSettlementActionButtons({
  settlement,
  canManageSettlements,
  layout = 'table',
}: SupplierSettlementActionButtonsProps) {
  const isCard = layout === 'card';

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/supplier-settlements/${settlement.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span>عرض</span>
      </Link>

      {canManageSettlements &&
        (settlement.deleted_at ? (
          <RestoreModal
            title="استعادة التسوية"
            description="هل أنت متأكد من استعادة هذه التسوية لإرجاعها لحساب المورد؟"
            onConfirm={() =>
              router.post(
                `/supplier-settlements/${settlement.id}/restore`,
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
          <DeleteModal
            title="حذف تسوية المورد"
            subtitle="تأكيد حذف التسوية وإعادة احتساب الأرصدة"
            badge={`#${settlement.id}`}
            description="هل أنت متأكد من حذف هذه التسوية؟ سيتم إعادة احتساب رصيد المورد والمستند المرتبط تلقائياً."
            onConfirm={() =>
              router.delete(`/supplier-settlements/${settlement.id}`, { preserveScroll: true })
            }
            wrapperClassName={isCard ? 'flex-1' : undefined}
            trigger={
              <button
                type="button"
                className={recordActionButtonClass(
                  'destructive',
                  layout,
                  isCard ? 'w-full' : undefined
                )}
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>حذف</span>
              </button>
            }
          />
        ))}
    </div>
  );
}
