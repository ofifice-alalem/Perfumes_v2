import React from 'react';
import { cn } from '@/lib/utils';

export type MetricTone = 'primary' | 'success' | 'warning' | 'info';

const toneClasses: Record<
  MetricTone,
  {
    cardHover: string;
    pill: string;
    dot: string;
    iconBox: string;
    value: string;
    track: string;
    bar: string;
  }
> = {
  primary: {
    cardHover: 'hover:border-primary/40',
    pill: 'border-primary/25 bg-primary/10 text-primary',
    dot: 'bg-primary',
    iconBox: 'bg-primary/10 text-primary border-primary/25',
    value: 'text-foreground',
    track: 'bg-primary/15',
    bar: 'bg-primary',
  },
  success: {
    cardHover: 'hover:border-success/40',
    pill: 'border-success/25 bg-success/10 text-success',
    dot: 'bg-success',
    iconBox: 'bg-success/10 text-success border-success/25',
    value: 'text-success',
    track: 'bg-success/15',
    bar: 'bg-success',
  },
  warning: {
    cardHover: 'hover:border-warning/40',
    pill: 'border-warning/25 bg-warning/10 text-warning',
    dot: 'bg-warning',
    iconBox: 'bg-warning/10 text-warning border-warning/25',
    value: 'text-warning',
    track: 'bg-warning/15',
    bar: 'bg-warning',
  },
  info: {
    cardHover: 'hover:border-info/40',
    pill: 'border-info/25 bg-info/10 text-info',
    dot: 'bg-info',
    iconBox: 'bg-info/10 text-info border-info/25',
    value: 'text-info',
    track: 'bg-info/15',
    bar: 'bg-info',
  },
};

export interface DashboardKpiCardProps {
  label: string;
  badgeText?: string;
  value: string | number;
  unit: string;
  icon: React.ReactNode;
  tone: MetricTone;
  progressPct: number;
  pulse?: boolean;
}

/**
 * Single KPI metric card for daily dashboard telemetry.
 * Visual density, radius, and typography adapt via CSS tokens and [data-visual-theme].
 */
export function DashboardKpiCard({
  label,
  badgeText,
  value,
  unit,
  icon,
  tone,
  progressPct,
  pulse = false,
}: DashboardKpiCardProps) {
  const styles = toneClasses[tone];
  const clampedPct = Math.max(0, Math.min(100, progressPct));

  return (
    <article
      className={cn(
        'dashboard-card p-6 sm:p-7 flex flex-col justify-between gap-5 group hover:-translate-y-1 modern:p-4 modern:gap-2.5 modern:hover:translate-y-0',
        styles.cardHover
      )}
    >
      <div className="flex items-center justify-between gap-2">
        {badgeText ? (
          <span
            className={cn(
              'px-3.5 py-1 rounded-badge text-xs font-black border tracking-wide flex items-center gap-1.5 backdrop-blur-md modern:px-2 modern:py-0.5 modern:text-[10px] modern:font-bold modern:backdrop-blur-none',
              styles.pill
            )}
          >
            <span className={cn('w-1.5 h-1.5 rounded-full', styles.dot, pulse && 'animate-pulse')} />
            <span>{badgeText}</span>
          </span>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <span className={cn('w-2 h-2 rounded-full shrink-0', styles.dot, pulse && 'animate-pulse')} />
            <span className="text-sm font-bold text-muted-foreground tracking-wide truncate modern:text-xs">
              {label}
            </span>
          </div>
        )}

        <div
          className={cn(
            'w-12 h-12 rounded-control border flex items-center justify-center backdrop-blur-md group-hover:scale-105 transition-transform shrink-0 modern:w-8 modern:h-8 modern:backdrop-blur-none modern:group-hover:scale-100',
            styles.iconBox
          )}
        >
          {icon}
        </div>
      </div>

      <div className="flex flex-col gap-1">
        {badgeText && (
          <span className="text-sm font-bold text-muted-foreground tracking-wide modern:text-xs">
            {label}
          </span>
        )}
        <div className="flex items-baseline gap-1.5">
          <span
            className={cn(
              'text-3xl sm:text-4xl font-black font-number tracking-tight modern:text-2xl modern:lg:text-3xl',
              styles.value
            )}
          >
            {value}
          </span>
          <span className="text-base font-bold text-muted-foreground/80 modern:text-xs">
            {unit}
          </span>
        </div>
      </div>

      <div
        className={cn(
          'w-full h-2.5 rounded-full overflow-hidden modern:h-1.5 modern:border modern:border-borderSubtle',
          styles.track
        )}
      >
        <div
          className={cn('h-full rounded-full transition-all duration-700', styles.bar)}
          style={{ width: `${clampedPct}%` }}
        />
      </div>
    </article>
  );
}
