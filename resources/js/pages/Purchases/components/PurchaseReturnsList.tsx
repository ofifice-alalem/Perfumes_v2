import { Link } from '@inertiajs/react';
import { CheckCircle2 } from 'lucide-react';
import {
  CURRENCY_LABEL,
  formatMoney,
  formatQuantity,
  formatQuantityUnitLabel,
  formatShortDate,
} from '@/lib/formatters';

export interface PurchaseReturnRecord {
  id: number;
  total: string;
  notes: string | null;
  created_at: string;
  items: {
    id: number;
    product: {
      id: number;
      name: string;
      category?: { id: number; name: string; unit: string } | null;
    };
    quantity: string;
    line_total: string;
  }[];
  settlement: {
    id: number;
    payment_method: { name: string };
    amount: string;
    notes: string | null;
    created_at: string;
  } | null;
}

interface PurchaseReturnsListProps {
  returns: PurchaseReturnRecord[];
}

/**
 * Linked purchase returns card list shown in the purchase detail returns tab.
 */
export function PurchaseReturnsList({ returns }: PurchaseReturnsListProps) {
  if (returns.length === 0) {
    return (
      <p className="text-lg modern:text-base font-bold text-muted-foreground py-8 text-center">
        لا توجد مرتجعات مرتبطة بهذه الفاتورة
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {returns.map((ret) => (
        <div
          key={ret.id}
          className="p-4 modern:p-3.5 rounded-card legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] legacy:border-black/10 dark:legacy:border-white/10 modern:bg-surface-subtle border modern:border-borderSubtle flex flex-col gap-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Link
                href={`/purchase-returns/${ret.id}`}
                className="font-black text-base sm:text-lg text-foreground hover:text-primary transition-colors font-number"
              >
                مرتجع شراء #{ret.id}
              </Link>
              <span className="px-2.5 py-0.5 rounded-badge bg-card border border-borderSubtle text-xs font-number font-bold text-muted-foreground dir-ltr">
                {formatShortDate(ret.created_at)}
              </span>
            </div>
            <span className="font-number font-black text-lg text-warning">
              {formatMoney(ret.total)}{' '}
              <span className="text-xs font-bold text-muted-foreground">{CURRENCY_LABEL}</span>
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {ret.items.map((item) => {
              const unitLabel = formatQuantityUnitLabel(
                item.quantity,
                item.product.category?.unit
              );
              return (
                <span
                  key={item.id}
                  className="text-xs font-bold px-3 py-1 rounded-badge bg-card text-foreground border border-borderSubtle font-number"
                >
                  {item.product.name} — {formatQuantity(item.quantity)}
                  {unitLabel ? ` ${unitLabel}` : ''}
                </span>
              );
            })}
          </div>

          {ret.settlement && (
            <div className="flex items-center gap-1.5 text-xs font-black text-info font-number">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                تسوية مرتبطة: {formatMoney(ret.settlement.amount)} {CURRENCY_LABEL}
              </span>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
