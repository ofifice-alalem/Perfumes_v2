import { useState } from 'react';
import { router } from '@inertiajs/react';
import { Pencil, Trash2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { cn } from '@/lib/utils';

export interface SizeRecord {
  id: number;
  label: string;
  value: string;
  unit?: string;
}

export interface TierPriceRecord {
  id: number;
  size_id: number;
  price_regular: string;
  price_vip: string;
  size?: SizeRecord;
}

export interface TierRecord {
  id: number;
  name: string;
  description: string | null;
  products_count?: number;
  tier_prices: TierPriceRecord[];
}

interface TierActionButtonsProps {
  tier: TierRecord;
  onEdit: (tier: TierRecord) => void;
  layout?: 'header' | 'card';
}

/**
 * Action buttons for editing or deleting a pricing tier.
 */
export function TierActionButtons({
  tier,
  onEdit,
  layout = 'header',
}: TierActionButtonsProps) {
  const [deleting, setDeleting] = useState(false);
  const isCard = layout === 'card';
  const sizeVariant = isCard ? 'dashboard' : 'dashboard-sm';

  const desktopActionCls =
    'legacy:h-12 legacy:px-5 legacy:text-base legacy:shadow-md modern:h-9 modern:px-3.5 modern:gap-1.5 modern:text-sm modern:font-bold modern:rounded-control modern:bg-surface-elevated modern:shadow-sm';

  const productsCount = tier.products_count ?? 0;

  function handleDelete() {
    if (deleting) return;
    setDeleting(true);
    router.delete(`/price-tiers/${tier.id}`, {
      preserveScroll: true,
      onFinish: () => setDeleting(false),
    });
  }

  return (
    <div
      className={cn(
        'inline-flex items-center',
        isCard ? 'gap-2.5 w-full flex' : 'gap-2 modern:gap-1.5'
      )}
    >
      <button
        type="button"
        onClick={() => onEdit(tier)}
        className={cn(
          buttonVariants({ variant: 'dashboard-soft', size: sizeVariant }),
          !isCard &&
            cn(
              desktopActionCls,
              'modern:border-primary/30 modern:text-primary modern:hover:bg-primary modern:hover:text-primary-foreground modern:hover:border-primary'
            ),
          isCard && 'flex-1 justify-center modern:h-10 modern:text-sm'
        )}
      >
        <Pencil className="w-4 h-4" />
        <span>تعديل</span>
      </button>

      <DeleteModal
        title={`حذف التير "${tier.name}"`}
        badge={`#${tier.id}`}
        subtitle="التحقق من ارتباط التير بالمنتجات قبل الحذف"
        description={
          productsCount > 0
            ? `تنبيه: هذا التير مرتبط حالياً بـ ${productsCount} منتج، ولن يتم السماح بحذفه قبل تغيير تير هذه المنتجات.`
            : 'هل أنت متأكد من رغبتك في حذف هذا التير وجميع أسعاره نهائياً؟ لا يمكن التراجع عن هذا الإجراء.'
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
            <Trash2 className="w-4 h-4" />
            <span>{deleting ? 'جاري الحذف...' : 'حذف'}</span>
          </button>
        }
      />
    </div>
  );
}
