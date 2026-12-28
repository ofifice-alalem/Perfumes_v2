import { useState } from 'react';
import { Link, router } from '@inertiajs/react';
import { Eye, Trash2 } from 'lucide-react';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';

export interface WasteLogActionTarget {
  id: number;
  itemsCount: number;
}

interface WasteLogActionButtonsProps {
  wasteLog: WasteLogActionTarget;
  canManageWasteLogs: boolean;
  layout?: 'table' | 'card';
}

/**
 * Shared row and card action buttons for viewing and deleting waste logs.
 */
export function WasteLogActionButtons({
  wasteLog,
  canManageWasteLogs,
  layout = 'table',
}: WasteLogActionButtonsProps) {
  const [deleting, setDeleting] = useState(false);
  const isCard = layout === 'card';

  function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    router.delete(`/waste-logs/${wasteLog.id}`, {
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
        href={`/waste-logs/${wasteLog.id}`}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Eye className="w-3.5 h-3.5 shrink-0" />
        <span>عرض</span>
      </Link>

      {canManageWasteLogs && (
        <DeleteModal
          title={`حذف سجل التالف #${wasteLog.id}`}
          badge={`#${wasteLog.id}`}
          subtitle="سيتم استعادة كميات الأصناف تلقائياً"
          description={`سيتم حذف هذا السجل واستعادة المخزون لجميع المواد المسجلة (${wasteLog.itemsCount} صنف). لا يمكن التراجع عن هذا الإجراء.`}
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
