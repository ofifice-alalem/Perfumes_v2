import React from 'react';
import { Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { DashboardCard } from './DashboardCard';

export interface StatActionCardProps {
  title: string;
  icon: React.ReactNode;
  value: string | number;
  unit: string;
  href: string;
  actionLabel: string;
  valueTone?: 'default' | 'destructive';
  actionVariant?: 'dashboard-soft' | 'dashboard-secondary';
  layout?: 'stacked' | 'inline';
  className?: string;
}

/**
 * Reusable summary metric card with a direct navigation action link.
 */
export function StatActionCard({
  title,
  icon,
  value,
  unit,
  href,
  actionLabel,
  valueTone = 'default',
  actionVariant = 'dashboard-soft',
  layout = 'stacked',
  className,
}: StatActionCardProps) {
  const valueClass = valueTone === 'destructive' ? 'text-destructive' : 'text-foreground';

  return (
    <DashboardCard title={title} icon={icon} className={className}>
      <div
        className={cn(
          'flex gap-4 modern:gap-3',
          layout === 'inline'
            ? 'flex-col sm:flex-row items-start sm:items-center justify-between'
            : 'flex-col justify-between flex-1'
        )}
      >
        <div className="flex items-baseline gap-1.5">
          <span className={cn('text-3xl sm:text-4xl font-black font-number modern:text-2xl', valueClass)}>
            {value}
          </span>
          <span className="text-base font-bold text-muted-foreground modern:text-xs ms-1">
            {unit}
          </span>
        </div>

        <Link
          href={href}
          className={cn(
            buttonVariants({ variant: actionVariant, size: 'dashboard-sm' }),
            'justify-between'
          )}
        >
          <span>{actionLabel}</span>
          <ArrowLeft className="w-4 h-4 modern:w-3.5 modern:h-3.5" />
        </Link>
      </div>
    </DashboardCard>
  );
}
