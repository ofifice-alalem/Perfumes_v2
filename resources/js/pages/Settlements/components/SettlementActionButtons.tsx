import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';

export interface SettlementActionTarget {
  id: number;
  deleted_at: string | null;
}

interface SettlementActionButtonsProps {
  settlement: SettlementActionTarget;
  canManageSettlements: boolean;
  layout?: 'table' | 'card';
}

/**
 * Shared row and card action buttons for viewing, restoring, or deleting a customer settlement.
 */
export function SettlementActionButtons({
  settlement,
  canManageSettlements,
  layout = 'table',
}: SettlementActionButtonsProps) {
  const isCard = layout === 'card';

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/settlements/${settlement.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span>عرض</span>
      </Link>

      {canManageSettlements &&
        (settlement.deleted_at ? (
          <RestoreModal
            title="استعادة التسوية"
            description="هل أنت متأكد من استعادة هذه التسوية؟"
            onConfirm={() =>
              router.post(`/settlements/${settlement.id}/restore`, {}, { preserveScroll: true })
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
            title="حذف تسوية العميل"
            subtitle="تأكيد حذف التسوية وإعادة احتساب الأرصدة"
            badge={`#${settlement.id}`}
            description="هل أنت متأكد من حذف هذه التسوية؟ سيتم إعادة احتساب رصيد العميل والمرتجع المرتبط تلقائياً."
            onConfirm={() =>
              router.delete(`/settlements/${settlement.id}`, { preserveScroll: true })
            }
            wrapperClassName={isCard ? 'flex-1' : undefined}
            trigger={
              <button
                type="button"
                className={recordActionButtonClass('destructive', layout, isCard ? 'w-full' : undefined)}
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
