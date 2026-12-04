import React from 'react';
import { cn } from '@/lib/utils';

export type MetricTone = 'primary' | 'success' | 'warning' | 'info';

const toneClasses: Record<
  MetricTone,
  {
    accentBorder: string;
    cardHover: string;
    iconBox: string;
    value: string;
    track: string;
    bar: string;
    pctText: string;
  }
> = {
  primary: {
    accentBorder: 'modern:border-t-[3px] modern:border-t-primary',
    cardHover: 'hover:border-primary/45',
    iconBox: 'bg-primary/12 text-primary border-primary/25',
    value: 'text-foreground',
    track: 'bg-surface-subtle border-borderSubtle',
    bar: 'bg-primary',
    pctText: 'text-primary',
  },
  success: {
    accentBorder: 'modern:border-t-[3px] modern:border-t-success',
    cardHover: 'hover:border-success/45',
    iconBox: 'bg-success/12 text-success border-success/25',
    value: 'text-success',
    track: 'bg-surface-subtle border-borderSubtle',
    bar: 'bg-success',
    pctText: 'text-success',
  },
  warning: {
    accentBorder: 'modern:border-t-[3px] modern:border-t-warning',
    cardHover: 'hover:border-warning/45',
    iconBox: 'bg-warning/12 text-warning border-warning/25',
    value: 'text-warning',
    track: 'bg-surface-subtle border-borderSubtle',
    bar: 'bg-warning',
    pctText: 'text-warning',
  },
  info: {
    accentBorder: 'modern:border-t-[3px] modern:border-t-info',
    cardHover: 'hover:border-info/45',
    iconBox: 'bg-info/12 text-info border-info/25',
    value: 'text-info',
    track: 'bg-surface-subtle border-borderSubtle',
    bar: 'bg-info',
    pctText: 'text-info',
  },
};

export interface DashboardKpiCardProps {
  label: string;
  value: string | number;
  unit: string;
  icon: React.ReactNode;
  tone: MetricTone;
  progressPct: number;
  showProgressPct?: boolean;
}

/**
 * Executive KPI metric card for daily dashboard telemetry.
 * Visual density, accent border, radius, and typography adapt via CSS tokens and [data-visual-theme].
 */
export function DashboardKpiCard({
  label,
  value,
  unit,
  icon,
  tone,
  progressPct,
  showProgressPct = false,
}: DashboardKpiCardProps) {
  const styles = toneClasses[tone];
  const clampedPct = Math.max(0, Math.min(100, Math.round(progressPct)));

  return (
    <article
      className={cn(
        'dashboard-card p-6 sm:p-7 flex flex-col justify-between gap-5 group hover:-translate-y-1 modern:p-4 modern:gap-3.5 modern:hover:translate-y-0',
        styles.accentBorder,
        styles.cardHover
      )}
    >
      {/* Header: Title + Tonal Icon */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-extrabold text-muted-foreground tracking-wide truncate modern:text-xs">
          {label}
        </span>

        <div
          className={cn(
            'w-11 h-11 rounded-control border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 modern:w-9 modern:h-9 modern:group-hover:scale-100',
            styles.iconBox
          )}
        >
          {icon}
        </div>
      </div>

      {/* Primary Metric Value */}
      <div className="flex items-baseline gap-2">
        <span
          className={cn(
            'text-3xl sm:text-4xl font-black font-number tracking-tight leading-none modern:text-3xl',
            styles.value
          )}
        >
          {value}
        </span>
        <span className="text-sm font-bold text-muted-foreground modern:text-xs">
          {unit}
        </span>
      </div>

      {/* Progress Track */}
      <div className="flex items-center gap-2.5 pt-1">
        <div
          className={cn(
            'flex-1 h-2.5 rounded-badge border overflow-hidden modern:h-2',
            styles.track
          )}
        >
          <div
            className={cn('h-full rounded-badge transition-all duration-700', styles.bar)}
            style={{ width: `${clampedPct}%` }}
          />
        </div>
        {showProgressPct && (
          <span className={cn('text-[11px] font-black font-number shrink-0', styles.pctText)}>
            {clampedPct}%
          </span>
        )}
      </div>
    </article>
  );
}
