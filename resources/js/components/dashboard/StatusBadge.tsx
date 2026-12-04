import { cn } from '@/lib/utils';

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  paid: {
    label: 'مدفوعة',
    cls: 'text-success bg-success/15 border-success/30',
  },
  partial: {
    label: 'جزئي',
    cls: 'text-warning bg-warning/15 border-warning/30',
  },
  unpaid: {
    label: 'غير مدفوع',
    cls: 'text-destructive bg-destructive/15 border-destructive/30',
  },
};

export interface StatusBadgeProps {
  status: string;
}

/**
 * Semantic status pill/badge using design system status tokens.
 */
export function StatusBadge({ status }: StatusBadgeProps) {
  const config = STATUS_MAP[status] ?? {
    label: status,
    cls: 'text-muted-foreground bg-muted border-borderSubtle',
  };

  return (
    <span
      className={cn(
        'px-3.5 py-1 rounded-badge border font-black text-xs inline-block modern:px-2 modern:py-0.5 modern:text-[10px] modern:font-bold',
        config.cls
      )}
    >
      {config.label}
    </span>
  );
}
