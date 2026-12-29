import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Pencil, Trash2 } from 'lucide-react';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { recordActionButtonClass } from '@/components/dashboard';
import { cn } from '@/lib/utils';
import type { CategoryRecord } from './categoryConstants';

interface CategoryActionButtonsProps {
  category: CategoryRecord;
  onEdit: (category: CategoryRecord) => void;
  layout?: 'table' | 'card';
}

/**
 * Shared table row and mobile card action buttons for editing or deleting a category.
 */
export function CategoryActionButtons({
  category,
  onEdit,
  layout = 'table',
}: CategoryActionButtonsProps) {
  const [deleting, setDeleting] = useState(false);
  const isCard = layout === 'card';
  const productsCount = category.products_count ?? 0;

  function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    router.delete(`/categories/${category.id}`, {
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
        onClick={() => onEdit(category)}
        className={recordActionButtonClass('neutral', layout)}
      >
        <Pencil className="w-3.5 h-3.5 shrink-0" />
        <span>تعديل</span>
      </button>

      <DeleteModal
        title={`حذف التصنيف "${category.name}"`}
        badge={`#${category.id}`}
        subtitle="التحقق من ارتباط التصنيف بالمنتجات قبل الحذف"
        description={
          productsCount > 0
            ? `تنبيه: هذا التصنيف مرتبط حالياً بـ ${productsCount} منتج، ولن يتم السماح بحذفه قبل نقل المنتجات المرتبطة إلى تصنيف آخر.`
            : 'هل أنت متأكد من رغبتك في حذف هذا التصنيف نهائياً؟ لا يمكن التراجع عن هذا الإجراء.'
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
