import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Eye, Trash2 } from 'lucide-react';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { recordActionButtonClass } from '@/components/dashboard';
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
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <Link
        href={`/consumption-logs/${log.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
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
              className={recordActionButtonClass(
                'destructive',
                layout,
                isCard ? 'w-full' : undefined
              )}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>{deleting ? 'جاري الحذف...' : 'حذف'}</span>
            </button>
          }
        />
      )}
    </div>
  );
}
