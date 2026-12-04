import React from 'react';
import { cn } from '@/lib/utils';

export interface AdminFlashAlertProps {
  flash?: { success?: string; error?: string };
  className?: string;
}

/**
 * Reusable flash alert strip for success and error feedback across resource pages.
 */
export function AdminFlashAlert({ flash, className = '' }: AdminFlashAlertProps) {
  if (!flash?.success && !flash?.error) return null;

  return (
    <div className={cn('flex flex-col gap-3 modern:gap-2', className)}>
      {flash.success && (
        <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-success/15 border border-success/30 text-success font-bold text-base modern:text-xs shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
          {flash.success}
        </div>
      )}
      {flash.error && (
        <div className="px-5 py-3.5 modern:px-4 modern:py-2.5 rounded-control bg-destructive/15 border border-destructive/30 text-destructive font-bold text-base modern:text-xs shadow-sm animate-in fade-in slide-in-from-top-2 duration-200">
          {flash.error}
        </div>
      )}
    </div>
  );
}
