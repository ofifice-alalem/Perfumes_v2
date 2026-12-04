import { Link, router } from '@inertiajs/react';
import { Eye, RotateCcw, Trash2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { RestoreModal } from '@/components/ui/RestoreModal';
import { cn } from '@/lib/utils';

export interface SupplierPaymentActionTarget {
  id: number;
  deleted_at: string | null;
}

interface SupplierPaymentActionButtonsProps {
  payment: SupplierPaymentActionTarget;
  canManagePayments: boolean;
  layout?: 'table' | 'card';
}

/**
 * Shared row and card action buttons for viewing, restoring, or deleting a supplier payment.
 */
export function SupplierPaymentActionButtons({
  payment,
  canManagePayments,
  layout = 'table',
}: SupplierPaymentActionButtonsProps) {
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
        href={`/supplier-payments/${payment.id}`}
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

      {canManagePayments &&
        (payment.deleted_at ? (
          <RestoreModal
            title="استعادة الدفعة"
            description="هل أنت متأكد من استعادة هذه الدفعة وإرجاعها لحساب المورد؟"
            onConfirm={() =>
              router.post(`/supplier-payments/${payment.id}/restore`, {}, { preserveScroll: true })
            }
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
          <DeleteModal
            title="حذف دفعة المورد"
            subtitle="تأكيد حذف الدفعة وإعادة احتساب الأرصدة"
            badge={`#${payment.id}`}
            description="هل أنت متأكد من حذف هذه الدفعة؟ سيتم إعادة احتساب رصيد المورد والفاتورة المرتبطة تلقائياً."
            onConfirm={() =>
              router.delete(`/supplier-payments/${payment.id}`, { preserveScroll: true })
            }
            wrapperClassName={isCard ? 'flex-1' : undefined}
            trigger={
              <button
                type="button"
                className={cn(
                  buttonVariants({ variant: 'dashboard-destructive-solid', size: sizeVariant }),
                  !isCard &&
                    'legacy:h-12 legacy:px-5 legacy:text-base legacy:shadow-md modern:h-9 modern:px-3.5 modern:gap-1.5 modern:text-sm modern:font-bold modern:rounded-control modern:shadow-sm',
                  isCard && 'w-full justify-center modern:h-10 modern:text-sm modern:shadow-sm'
                )}
              >
                <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
                <span>حذف</span>
              </button>
            }
          />
        ))}
    </div>
  );
}
