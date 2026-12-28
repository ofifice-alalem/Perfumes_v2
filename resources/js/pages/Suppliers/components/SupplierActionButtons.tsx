import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Pencil, Power } from 'lucide-react';
import { recordActionButtonClass } from '@/components/dashboard';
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
      <span className="inline-flex items-center px-3 py-1 rounded-badge modern:rounded-none bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 text-xs font-black">
        افتراضي
      </span>
    );
  }

  const isCard = layout === 'card';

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
        isCard ? 'gap-2 w-full flex' : 'justify-center gap-1.5'
      )}
    >
      <button
        type="button"
        onClick={() => onEdit(supplier)}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Pencil className="w-3.5 h-3.5 shrink-0" />
        <span>تعديل</span>
      </button>

      <button
        type="button"
        disabled={toggling}
        onClick={handleToggle}
        className={recordActionButtonClass(
          supplier.is_active ? 'destructive' : 'success',
          layout,
          'disabled:opacity-50'
        )}
      >
        <Power className="w-3.5 h-3.5 shrink-0" />
        <span>{supplier.is_active ? 'إيقاف' : 'تنشيط'}</span>
      </button>
    </div>
  );
}
