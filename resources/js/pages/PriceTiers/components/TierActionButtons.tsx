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
  const btnLayout = isCard ? 'card' : 'table';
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
        isCard ? 'gap-2 w-full flex' : 'gap-2 justify-end'
      )}
    >
      <button
        type="button"
        onClick={() => onEdit(tier)}
        aria-label="تعديل التير"
        title="تعديل"
        className={recordActionButtonClass(
          'neutral',
          btnLayout,
          !isCard
            ? '!w-9 !h-9 !p-0 rounded-lg modern:!rounded-none sm:!w-auto sm:!h-8 sm:!px-3 sm:rounded-control'
            : undefined
        )}
      >
        <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
        <span className={cn(!isCard && 'hidden sm:inline')}>تعديل</span>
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
        wrapperClassName={isCard ? 'flex-1' : 'inline-flex'}
        trigger={
          <button
            type="button"
            disabled={deleting}
            aria-label="حذف التير"
            title="حذف"
            className={recordActionButtonClass(
              'destructive',
              btnLayout,
              isCard
                ? 'w-full'
                : '!w-9 !h-9 !p-0 rounded-lg modern:!rounded-none sm:!w-auto sm:!h-8 sm:!px-3 sm:rounded-control'
            )}
          >
            <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className={cn(!isCard && 'hidden sm:inline')}>
              {deleting ? 'جاري الحذف...' : 'حذف'}
            </span>
          </button>
        }
      />
    </div>
  );
}
