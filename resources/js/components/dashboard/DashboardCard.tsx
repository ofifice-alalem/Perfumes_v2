import React from 'react';
import { cn } from '@/lib/utils';

export type CardIconTone = 'primary' | 'warning' | 'success' | 'info';

const iconToneClasses: Record<CardIconTone, string> = {
  primary: 'modern:bg-primary/10 modern:text-primary modern:border-primary/20',
  warning: 'modern:bg-warning/10 modern:text-warning modern:border-warning/25',
  success: 'modern:bg-success/10 modern:text-success modern:border-success/25',
  info: 'modern:bg-info/10 modern:text-info modern:border-info/25',
};

export interface DashboardCardProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  iconTone?: CardIconTone;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  children: React.ReactNode;
}

/**
 * Reusable theme-aware card container for the central dashboard.
 * Adapts appearance via CSS variables and [data-visual-theme] variants.
 */
export function DashboardCard({
  title,
  subtitle,
  icon,
  iconTone = 'primary',
  badge,
  action,
  footer,
  className,
  bodyClassName,
  children,
}: DashboardCardProps) {
  const hasHeader = Boolean(title || icon || badge || action);

  return (
    <section className={cn('dashboard-card overflow-hidden flex flex-col', className)}>
      {hasHeader && (
        <header className="flex items-center justify-between gap-3 px-4 pt-4 pb-3 lg:px-6 lg:pt-6 lg:pb-4 modern:px-4 modern:py-3 modern:border-b modern:border-borderSubtle modern:bg-transparent">
          <div className="flex items-center gap-3 modern:gap-2 min-w-0">
            {icon && (
              <div
                className={cn(
                  'shrink-0 text-muted-foreground modern:w-6 modern:h-6 modern:rounded-badge modern:border modern:flex modern:items-center modern:justify-center',
                  iconToneClasses[iconTone]
                )}
              >
                {icon}
              </div>
            )}
            <div className="min-w-0">
              {title && (
                <h2 className="text-[17px] font-bold text-foreground tracking-wide truncate modern:text-base modern:font-black modern:tracking-normal">
                  {title}
                </h2>
              )}
              {subtitle && (
                <span className="block text-xs font-bold text-muted-foreground modern:text-sm">
                  {subtitle}
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {badge}
            {action}
          </div>
        </header>
      )}

      <div className={cn('flex-1 flex flex-col px-4 pb-4 lg:px-6 lg:pb-6 modern:p-3.5', bodyClassName)}>
        {children}
      </div>

      {footer && (
        <footer className="px-4 py-3 border-t border-borderSubtle bg-surface-subtle/60 flex items-center justify-between text-xs font-bold text-muted-foreground modern:bg-transparent modern:px-4 modern:py-2.5 modern:text-xs">
          {footer}
        </footer>
      )}
    </section>
  );
}
