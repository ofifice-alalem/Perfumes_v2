import React from 'react';
import { Pencil, Printer, QrCode, Trash2 } from 'lucide-react';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatQuantity, formatQuantityUnitLabel } from '@/lib/formatters';
import { Product } from '../types';

interface ProductActionButtonsProps {
  product: Product;
  onEdit: (product: Product) => void;
  onPrintQr: (product: Product) => void;
  onGenerateQr: (product: Product) => void;
  onDelete: (id: number) => void;
  layout?: 'table' | 'card';
}

export const ProductActionButtons: React.FC<ProductActionButtonsProps> = ({
  product,
  onEdit,
  onPrintQr,
  onGenerateQr,
  onDelete,
  layout = 'table',
}) => {
  const stockNum = parseFloat(product.stock || '0');
  const unitLabel = formatQuantityUnitLabel(stockNum, product.category?.unit);
  const stockWarning =
    stockNum > 0
      ? `تنبيه: يتوفر حالياً رصيد مخزني بمقدار ${formatQuantity(stockNum)} ${unitLabel} لهذا الصنف.`
      : undefined;

  const isCard = layout === 'card';
  const actionSize = 'dashboard-xs' as const;

  const qrButton = product.qrcode ? (
    <button
      type="button"
      onClick={() => onPrintQr(product)}
      className={cn(
        buttonVariants({ variant: 'dashboard-soft', size: actionSize }),
        'cursor-pointer whitespace-nowrap',
        isCard && 'w-full justify-center'
      )}
      title={`طباعة ملصق (${product.qrcode})`}
    >
      <Printer className="w-3.5 h-3.5" />
      <span>ملصق</span>
    </button>
  ) : (
    <button
      type="button"
      onClick={() => onGenerateQr(product)}
      className={cn(
        buttonVariants({ variant: 'dashboard-warning', size: actionSize }),
        'cursor-pointer whitespace-nowrap',
        isCard && 'w-full justify-center'
      )}
      title="توليد رمز QR تلقائي للمنتج"
    >
      <QrCode className="w-3.5 h-3.5" />
      <span>توليد QR</span>
    </button>
  );

  const editButton = (
    <button
      type="button"
      onClick={() => onEdit(product)}
      className={cn(
        buttonVariants({ variant: 'dashboard-secondary', size: actionSize }),
        'cursor-pointer whitespace-nowrap',
        isCard && 'w-full justify-center'
      )}
    >
      <Pencil className="w-3.5 h-3.5" />
      <span>تعديل</span>
    </button>
  );

  const deleteButton = (
    <DeleteModal
      title="تأكيد حذف المنتج"
      subtitle={product.name}
      badge={product.category?.name}
      description={
        stockWarning ??
        'سيتم حذف هذا المنتج وبيانات تسعيره نهائياً من النظام (بشرط عدم ارتباطه بفواتير أو حركات سابقة).'
      }
      onConfirm={() => onDelete(product.id)}
      wrapperClassName={isCard ? 'w-full' : undefined}
      trigger={
        <button
          type="button"
          className={cn(
            buttonVariants({ variant: 'dashboard-destructive-solid', size: actionSize }),
            'cursor-pointer whitespace-nowrap shadow-sm',
            isCard && 'w-full justify-center'
          )}
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>حذف</span>
        </button>
      }
    />
  );

  return (
    <div
      className={cn(
        isCard
          ? 'grid grid-cols-3 gap-2 w-full'
          : 'flex items-center justify-center gap-1.5'
      )}
    >
      {qrButton}
      {editButton}
      {deleteButton}
    </div>
  );
};
