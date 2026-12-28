import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Pencil, Power } from 'lucide-react';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';
import type { CustomerFormTarget } from './CustomerFormModal';

export interface CustomerActionTarget extends CustomerFormTarget {
  id: number;
  is_active: boolean;
}

interface CustomerActionButtonsProps {
  customer: CustomerActionTarget;
  onEdit: (customer: CustomerActionTarget) => void;
  layout?: 'table' | 'card';
}

/**
 * Shared edit and activate/deactivate action buttons for customer table rows and mobile cards.
 */
export function CustomerActionButtons({
  customer,
  onEdit,
  layout = 'table',
}: CustomerActionButtonsProps) {
  const [toggling, setToggling] = useState(false);

  if (customer.id === 1) {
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
      `/customers/${customer.id}/toggle`,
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
        onClick={() => onEdit(customer)}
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
          customer.is_active ? 'destructive' : 'success',
          layout,
          'disabled:opacity-50'
        )}
      >
        <Power className="w-3.5 h-3.5 shrink-0" />
        <span>{customer.is_active ? 'إيقاف' : 'تنشيط'}</span>
      </button>
    </div>
  );
}
