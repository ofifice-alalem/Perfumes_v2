import React from 'react';
import { cn } from '@/lib/utils';

export type RecordMetricTone =
  | 'default'
  | 'primary'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'info'
  | 'muted';

export interface MobileRecordMetric {
  label: string;
  value: React.ReactNode;
  unit?: string;
  tone?: RecordMetricTone;
}

export interface MobileRecordCardProps {
  title: string;
  subtitle?: React.ReactNode;
  date?: string;
  statusLabel?: string;
  accentBorder?: 'warning' | 'destructive' | 'primary' | 'none';
  isMuted?: boolean;
  metrics?: MobileRecordMetric[];
  details?: Array<{ label: string; value: React.ReactNode }>;
  actions?: React.ReactNode;
  className?: string;
}

const metricToneClasses: Record<RecordMetricTone, string> = {
  default: 'text-foreground modern:text-[#0270ab] dark:modern:text-[#2ab4f5]',
  primary: 'text-primary',
  success: 'text-emerald-600 dark:text-emerald-400 modern:text-success',
  warning: 'text-amber-600 dark:text-amber-400 modern:text-warning',
  destructive: 'text-destructive',
  info: 'text-info',
  muted: 'text-muted-foreground/70',
};

const accentBorderClasses: Record<NonNullable<MobileRecordCardProps['accentBorder']>, string> = {
  none: '',
  warning: 'border-s-[3px] border-s-warning',
  destructive: 'border-s-[3px] border-s-destructive',
  primary: 'border-s-[3px] border-s-primary',
};

/**
 * Shared mobile record card for all resource index pages (Invoices, Payments,
 * Settlements, Purchases, Returns, etc.).
 * Keeps the exact same predictable spatial hierarchy across both themes:
 *   - legacy: soft rounded card with calm dark-mode glass surface
 *   - modern: sharp 0px transparent hairline card
 */
export function MobileRecordCard({
  title,
  subtitle,
  date,
  statusLabel,
  accentBorder = 'none',
  isMuted = false,
  metrics = [],
  details = [],
  actions,
  className,
}: MobileRecordCardProps) {
  const gridCols =
    metrics.length === 2
      ? 'grid-cols-2'
      : metrics.length === 4
        ? 'grid-cols-2'
        : metrics.length === 1
          ? 'grid-cols-1'
          : 'grid-cols-3';

  return (
    <div
      className={cn(
        'rounded-2xl bg-white/90 dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.12] shadow-[0_2px_12px_-6px_rgba(15,23,42,0.1)] dark:shadow-none overflow-hidden',
        'modern:rounded-none modern:bg-transparent dark:modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 modern:shadow-none',
        accentBorderClasses[accentBorder],
        isMuted && 'opacity-60',
        className
      )}
    >
      {/* Top row: Title & Subtitle + Date */}
      <div className="px-4 py-3.5 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-black text-sm text-foreground truncate">{title}</span>
            {statusLabel && (
              <span className="text-[10px] font-bold text-muted-foreground shrink-0">
                {statusLabel}
              </span>
            )}
          </div>
          {subtitle && (
            <div className="flex items-center gap-1.5 mt-1 text-[11px] font-number font-bold text-muted-foreground flex-wrap">
              {subtitle}
            </div>
          )}
        </div>

        {date && (
          <span className="text-xs font-number font-extrabold text-foreground/85 shrink-0 pt-0.5">
            {date}
          </span>
        )}
      </div>

      {/* KPI Metrics Row */}
      {metrics.length > 0 && (
        <div className={cn('grid', gridCols)}>
          {metrics.map((metric, idx) => {
            const isLastCol =
              metrics.length === 4
                ? idx % 2 === 1
                : metrics.length === 2
                  ? idx === 1
                  : idx === metrics.length - 1;
            const hasBottomBorder = metrics.length === 4 && idx < 2;

            return (
              <div
                key={metric.label}
                className={cn(
                  'px-4 py-3.5 border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10',
                  !isLastCol && 'border-e',
                  hasBottomBorder && 'border-b'
                )}
              >
                <span className="block text-[10px] font-bold text-muted-foreground mb-1">
                  {metric.label}
                </span>
                <span
                  className={cn(
                    'font-number font-extrabold text-sm leading-none inline-flex items-baseline gap-1 flex-wrap',
                    metricToneClasses[metric.tone ?? 'default']
                  )}
                >
                  <span>{metric.value}</span>
                  {metric.unit && (
                    <span className="text-[10px] font-bold text-muted-foreground">
                      {metric.unit}
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Optional Detail Rows */}
      {details.length > 0 && (
        <div className="flex flex-col divide-y divide-slate-300/75 dark:divide-white/[0.1] modern:divide-black/10 dark:modern:divide-white/10 px-4 text-xs border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
          {details.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-2 py-2.5">
              <span className="font-bold text-muted-foreground shrink-0">{row.label}</span>
              <span className="font-bold text-foreground truncate text-end">{row.value}</span>
            </div>
          ))}
        </div>
      )}

      {/* Bottom row: Action buttons */}
      {actions && (
        <div className="px-4 py-3 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10">
          {actions}
        </div>
      )}
    </div>
  );
}
