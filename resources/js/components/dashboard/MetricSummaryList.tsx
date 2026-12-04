import React from 'react';
import { cn } from '@/lib/utils';

export type SummaryRowTone = 'default' | 'success' | 'warning' | 'destructive';

const rowToneClasses: Record<SummaryRowTone, string> = {
  default: 'text-foreground',
  success: 'text-success',
  warning: 'text-warning',
  destructive: 'text-destructive',
};

export interface MetricSummaryRow {
  label: string;
  value: string;
  unit?: string;
  tone?: SummaryRowTone;
}

export interface MetricSummaryListProps {
  rows: MetricSummaryRow[];
}

/**
 * Reusable vertical key-value metric summary list for monthly financial blocks.
 */
export function MetricSummaryList({ rows }: MetricSummaryListProps) {
  return (
    <div className="flex flex-col divide-y divide-borderSubtle modern:p-3 modern:rounded-control modern:border modern:border-borderSubtle modern:bg-surface-subtle">
      {rows.map((row) => {
        const toneClass = rowToneClasses[row.tone ?? 'default'];
        return (
          <div
            key={row.label}
            className="py-4 first:pt-1 last:pb-1 flex items-center justify-between gap-3 modern:py-2"
          >
            <span className="text-base font-black text-muted-foreground modern:text-[15px] modern:font-bold">
              {row.label}
            </span>
            <span
              className={cn(
                'text-2xl font-black font-number modern:text-lg',
                toneClass
              )}
            >
              {row.value}{' '}
              {row.unit && (
                <span className="text-sm font-bold text-muted-foreground modern:text-sm modern:font-normal ms-0.5">
                  {row.unit}
                </span>
              )}
            </span>
          </div>
        );
      })}
    </div>
  );
}
