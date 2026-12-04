import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Pencil, Trash2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { DeleteModal } from '@/components/ui/DeleteModal';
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
  const sizeVariant = isCard ? 'dashboard' : 'dashboard-sm';

  const tableActionCls =
    'legacy:h-12 legacy:px-5 legacy:text-base legacy:shadow-md modern:h-9 modern:px-3.5 modern:gap-1.5 modern:text-sm modern:font-bold modern:rounded-control modern:bg-surface-elevated modern:shadow-sm';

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
        isCard ? 'gap-3 w-full flex' : 'justify-center gap-2 modern:gap-1.5'
      )}
    >
      <button
        type="button"
        onClick={() => onEdit(category)}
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
        <Pencil className="w-5 h-5 modern:w-4 modern:h-4" />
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
            className={cn(
              buttonVariants({ variant: 'dashboard-destructive-solid', size: sizeVariant }),
              !isCard &&
                'legacy:h-12 legacy:px-5 legacy:text-base legacy:shadow-md modern:h-9 modern:px-3.5 modern:gap-1.5 modern:text-sm modern:font-bold modern:rounded-control modern:shadow-sm',
              isCard && 'w-full justify-center modern:h-10 modern:text-sm modern:shadow-sm'
            )}
          >
            <Trash2 className="w-5 h-5 modern:w-4 modern:h-4" />
            <span>{deleting ? 'جاري الحذف...' : 'حذف'}</span>
          </button>
        }
      />
    </div>
  );
}
