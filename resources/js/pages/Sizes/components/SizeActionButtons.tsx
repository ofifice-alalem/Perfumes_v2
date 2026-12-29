import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Pencil, Trash2 } from 'lucide-react';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';

export interface SizeRecord {
  id: number;
  label: string;
  value: string;
  unit: string;
  tier_prices_count?: number;
  invoice_items_count?: number;
}

interface SizeActionButtonsProps {
  size: SizeRecord;
  onEdit: (size: SizeRecord) => void;
  layout?: 'table' | 'card';
}

/**
 * Shared table row and mobile card action buttons for editing or deleting a bottle size.
 */
export function SizeActionButtons({
  size,
  onEdit,
  layout = 'table',
}: SizeActionButtonsProps) {
  const [deleting, setDeleting] = useState(false);
  const isCard = layout === 'card';
  const tierCount = size.tier_prices_count ?? 0;
  const invoiceCount = size.invoice_items_count ?? 0;

  function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    router.delete(`/sizes/${size.id}`, {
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
      <button
        type="button"
        onClick={() => onEdit(size)}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Pencil className="w-3.5 h-3.5 shrink-0" />
        <span>تعديل</span>
      </button>

      <DeleteModal
        title={`حذف الحجم "${size.label}"`}
        badge={`#${size.id}`}
        subtitle="فك الارتباط بالأسعار وتحويل الفواتير إلى حجم مخصص"
        description={
          tierCount > 0 || invoiceCount > 0
            ? `تنبيه: هذا الحجم مرتبط بـ ${tierCount} فئة تسعير و ${invoiceCount} بند فاتورة. عند الحذف سيتم إزالة ارتباطه بالأسعار وتحويل بنود الفواتير السابقة إلى "حجم مخصص".`
            : 'هل أنت متأكد من رغبتك في حذف هذا الحجم نهائياً؟ لا يمكن التراجع عن هذا الإجراء.'
        }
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
    </div>
  );
}
