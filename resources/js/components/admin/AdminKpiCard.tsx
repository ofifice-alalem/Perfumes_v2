import React from 'react';
import { cn } from '@/lib/utils';

export interface AdminKpiCardProps {
  title: string;
  value: string | number;
  unit?: string;
  icon?: React.ReactNode;
  subtitle?: string;
  highlightColor?: string;
  className?: string;
}

/**
 * Reusable KPI metric card driven by centralized theme tokens for both legacy and modern modes.
 */
export function AdminKpiCard({
  title,
  value,
  unit,
  icon,
  subtitle,
  highlightColor,
  className = '',
}: AdminKpiCardProps) {
  return (
    <div
      className={cn(
        'spatial-card p-5 modern:p-4 sm:p-6 modern:sm:p-4 flex flex-col justify-between gap-2.5 modern:gap-1.5 rounded-card legacy:rounded-[26px] sm:legacy:rounded-[28px] transition-all duration-200 hover:shadow-xl modern:hover:shadow-md',
        className
      )}
    >
      <span className="text-xs sm:text-sm modern:text-xs font-black text-muted-foreground tracking-wider flex items-center gap-2">
        {icon && <span className="shrink-0">{icon}</span>}
        <span className="truncate">{title}</span>
      </span>
      <div className="flex items-baseline gap-1.5 flex-wrap">
        <span
          className={cn(
            'text-2xl sm:text-4xl modern:text-2xl modern:sm:text-2xl font-number font-black tracking-tight',
            highlightColor ?? 'text-foreground'
          )}
        >
          {value}
        </span>
        {unit && (
          <span className="text-xs sm:text-sm modern:text-xs font-bold text-muted-foreground">
            {unit}
          </span>
        )}
      </div>
      {subtitle && (
        <span className="text-xs font-bold text-muted-foreground truncate">{subtitle}</span>
      )}
    </div>
  );
}
