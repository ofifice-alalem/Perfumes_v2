import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Pencil, Power } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { SupplierFormTarget } from './SupplierFormModal';

export interface SupplierActionTarget extends SupplierFormTarget {
  id: number;
  is_active: boolean;
}

interface SupplierActionButtonsProps {
  supplier: SupplierActionTarget;
  onEdit: (supplier: SupplierActionTarget) => void;
  layout?: 'table' | 'card';
}

/**
 * Shared edit and activate/deactivate action buttons for supplier table rows and mobile cards.
 */
export function SupplierActionButtons({
  supplier,
  onEdit,
  layout = 'table',
}: SupplierActionButtonsProps) {
  const [toggling, setToggling] = useState(false);

  if (supplier.id === 1) {
    return (
      <span className="inline-flex items-center px-3.5 py-1.5 rounded-badge bg-warning/15 text-warning border border-warning/30 text-xs font-black">
        افتراضي
      </span>
    );
  }

  const isCard = layout === 'card';
  const sizeVariant = isCard ? 'dashboard' : 'dashboard-sm';

  const tableActionCls =
    'legacy:h-12 legacy:px-5 legacy:text-base legacy:shadow-md modern:h-9 modern:px-3.5 modern:gap-1.5 modern:text-sm modern:font-bold modern:rounded-control modern:bg-surface-elevated modern:shadow-sm';

  function handleToggle() {
    if (toggling) return;
    setToggling(true);
    router.patch(
      `/suppliers/${supplier.id}/toggle`,
      {},
      {
        preserveScroll: true,
        onFinish: () => setToggling(false),
      }
    );
  }

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-3 w-full flex' : 'justify-center gap-2 modern:gap-1.5'
      )}
    >
      <button
        type="button"
        onClick={() => onEdit(supplier)}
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
        <Pencil className="w-4 h-4" />
        <span>تعديل</span>
      </button>

      <button
        type="button"
        disabled={toggling}
        onClick={handleToggle}
        className={cn(
          buttonVariants({
            variant: supplier.is_active ? 'dashboard-destructive' : 'dashboard-success',
            size: sizeVariant,
          }),
          !isCard &&
            cn(
              tableActionCls,
              supplier.is_active
                ? 'modern:border-warning/35 modern:text-warning modern:hover:bg-warning modern:hover:text-warning-foreground modern:hover:border-warning'
                : 'modern:border-success/35 modern:text-success modern:hover:bg-success modern:hover:text-success-foreground modern:hover:border-success'
            ),
          isCard &&
            cn(
              'flex-1 justify-center modern:h-10 modern:text-sm',
              supplier.is_active &&
                'border-warning/35 bg-warning/12 text-warning hover:bg-warning hover:text-warning-foreground'
            ),
          'disabled:opacity-50'
        )}
      >
        <Power className="w-4 h-4" />
        <span>{supplier.is_active ? 'إيقاف' : 'تنشيط'}</span>
      </button>
    </div>
  );
}
