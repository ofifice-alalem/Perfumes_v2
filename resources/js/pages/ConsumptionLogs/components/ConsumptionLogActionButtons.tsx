import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Eye, Trash2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { cn } from '@/lib/utils';

export interface ConsumptionLogActionTarget {
  id: number;
  itemsCount: number;
}

interface ConsumptionLogActionButtonsProps {
  log: ConsumptionLogActionTarget;
  canManageConsumptionLogs: boolean;
  layout?: 'table' | 'card';
}

/**
 * Shared table row and mobile card action buttons for viewing and deleting consumption logs.
 */
export function ConsumptionLogActionButtons({
  log,
  canManageConsumptionLogs,
  layout = 'table',
}: ConsumptionLogActionButtonsProps) {
  const [deleting, setDeleting] = useState(false);
  const isCard = layout === 'card';
  const sizeVariant = isCard ? 'dashboard' : 'dashboard-sm';

  const tableActionCls =
    'legacy:h-12 legacy:px-5 legacy:text-base legacy:shadow-md modern:h-9 modern:px-3.5 modern:gap-1.5 modern:text-sm modern:font-bold modern:rounded-control modern:bg-surface-elevated modern:shadow-sm';

  function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    router.delete(`/consumption-logs/${log.id}`, {
      preserveScroll: true,
      onFinish: () => setDeleting(false),
    });
  }

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-3 w-full flex' : 'justify-center gap-2 modern:gap-1.5'
      )}
    >
      <Link
        href={`/consumption-logs/${log.id}`}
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

      {canManageConsumptionLogs && (
        <DeleteModal
          title={`حذف سجل الاستهلاك #${log.id}`}
          badge={`#${log.id}`}
          subtitle="سيتم استعادة كميات المواد التشغيلية للمخزون"
          description={`سيتم حذف هذا السجل واستعادة المخزون لجميع المواد المسجلة (${log.itemsCount} مادة). لا يمكن التراجع عن هذا الإجراء.`}
          onConfirm={handleDelete}
          wrapperClassName={isCard ? 'flex-1' : undefined}
          trigger={
            <button
              type="button"
              disabled={deleting}
              className={cn(
                buttonVariants({ variant: 'dashboard-destructive-solid', size: sizeVariant }),
                !isCard &&
                  cn(
                    tableActionCls,
                    'modern:bg-destructive/15 modern:text-destructive modern:border modern:border-destructive/35 modern:hover:bg-destructive modern:hover:text-destructive-foreground modern:hover:border-destructive'
                  ),
                isCard && 'w-full justify-center modern:h-10 modern:text-sm'
              )}
            >
              <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
              <span>{deleting ? 'جاري الحذف...' : 'حذف'}</span>
            </button>
          }
        />
      )}
    </div>
  );
}
