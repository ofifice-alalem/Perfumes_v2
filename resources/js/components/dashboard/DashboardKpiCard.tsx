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
        'dashboard-card p-3.5 sm:p-6 flex flex-col justify-between gap-2.5 sm:gap-5 group hover:-translate-y-1',
        // Modern theme: flat editorial KPI style matching /ai-assistant
        'modern:p-3.5 modern:sm:p-4 modern:gap-2 modern:rounded-none modern:shadow-none modern:hover:translate-y-0 modern:border-borderSubtle modern:bg-card/85',
        styles.accentBorder,
        styles.cardHover
      )}
    >
      {/* Header: Title + Tonal Icon */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs sm:text-sm font-extrabold text-muted-foreground tracking-wide truncate modern:text-[11px] modern:sm:text-xs modern:font-bold">
          {label}
        </span>

        <div
          className={cn(
            'w-8 h-8 sm:w-11 sm:h-11 rounded-control border flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 modern:hidden',
            styles.iconBox
          )}
        >
          {icon}
        </div>
      </div>

      {/* Primary Metric Value */}
      <div className="flex items-baseline gap-1.5 sm:gap-2 flex-wrap">
        <span
          className={cn(
            'text-xl sm:text-3xl lg:text-4xl font-black font-number tracking-tight leading-none modern:text-2xl modern:sm:text-3xl',
            styles.value
          )}
        >
          {value}
        </span>
        <span className="text-[11px] sm:text-sm font-bold text-muted-foreground modern:text-[11px]">
          {unit}
        </span>
        {showProgressPct && (
          <span className={cn('hidden modern:inline-block ms-auto text-[11px] font-black font-number', styles.pctText)}>
            {clampedPct}%
          </span>
        )}
      </div>

      {/* Progress Track */}
      <div className="flex items-center gap-2 sm:gap-2.5 pt-0.5 sm:pt-1 modern:pt-0">
        <div
          className={cn(
            'flex-1 h-2 sm:h-2.5 rounded-badge border overflow-hidden modern:h-[3px] modern:border-0 modern:rounded-none modern:bg-borderSubtle/60',
            styles.track
          )}
        >
          <div
            className={cn('h-full rounded-badge transition-all duration-700 modern:rounded-none', styles.bar)}
            style={{ width: `${clampedPct}%` }}
          />
        </div>
        {showProgressPct && (
          <span className={cn('text-[10px] sm:text-[11px] font-black font-number shrink-0 modern:hidden', styles.pctText)}>
            {clampedPct}%
          </span>
        )}
      </div>
    </article>
  );
}
