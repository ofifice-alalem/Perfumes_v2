import React from 'react';
import { cn } from '@/lib/utils';

export interface DashboardDataTableProps {
  minWidthClass?: string;
  headerRow: React.ReactNode;
  children: React.ReactNode;
  footerRow?: React.ReactNode;
  isEmpty?: boolean;
  emptyState?: React.ReactNode;
}

/**
 * Reusable responsive data table shell with token-driven header, row dividers,
 * footer totals, and consistent empty state handling.
 */
export function DashboardDataTable({
  minWidthClass = 'min-w-[500px]',
  headerRow,
  children,
  footerRow,
  isEmpty = false,
  emptyState,
}: DashboardDataTableProps) {
  if (isEmpty && emptyState) {
    return <>{emptyState}</>;
  }

  return (
    <div className="overflow-x-auto legacy:bg-transparent modern:rounded-control modern:border modern:border-borderSubtle modern:bg-card">
      <table className={cn('w-full text-start border-collapse', minWidthClass)}>
        <thead>
          <tr className="border-b legacy:border-black/10 dark:legacy:border-white/10 legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] modern:border-borderSubtle modern:bg-surface-subtle text-muted-foreground text-base font-black uppercase modern:text-sm modern:tracking-normal">
            {headerRow}
          </tr>
        </thead>
        <tbody className="divide-y legacy:divide-black/5 dark:legacy:divide-white/5 modern:divide-borderSubtle font-black text-lg modern:text-[15px] modern:font-bold">
          {children}
        </tbody>
        {footerRow && (
          <tfoot>
            <tr className="border-t-2 legacy:border-black/10 dark:legacy:border-white/10 legacy:bg-black/[0.03] dark:legacy:bg-white/[0.04] modern:border-borderSubtle modern:bg-surface-subtle font-black text-lg modern:text-[15px]">
              {footerRow}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
