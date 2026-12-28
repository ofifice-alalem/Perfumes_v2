import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';

export interface PaymentActionTarget {
  id: number;
  deleted_at: string | null;
}

interface PaymentActionButtonsProps {
  payment: PaymentActionTarget;
  canManagePayments: boolean;
  layout?: 'table' | 'card';
}

/**
 * Shared row and card action buttons for viewing, restoring, or deleting a customer payment.
 */
export function PaymentActionButtons({
  payment,
  canManagePayments,
  layout = 'table',
}: PaymentActionButtonsProps) {
  const isCard = layout === 'card';

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/payments/${payment.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span>عرض</span>
      </Link>

      {canManagePayments &&
        (payment.deleted_at ? (
          <RestoreModal
            title="استعادة الدفعة"
            description="هل أنت متأكد من استعادة هذه الدفعة؟"
            onConfirm={() => router.post(`/payments/${payment.id}/restore`, {}, { preserveScroll: true })}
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
            title="حذف دفعة العميل"
            subtitle="تأكيد حذف الدفعة وإعادة احتساب الأرصدة"
            badge={`#${payment.id}`}
            description="هل أنت متأكد من حذف هذه الدفعة؟ سيتم إعادة احتساب رصيد العميل والفاتورة المرتبطة تلقائياً."
            onConfirm={() => router.delete(`/payments/${payment.id}`, { preserveScroll: true })}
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
