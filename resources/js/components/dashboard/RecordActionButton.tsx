import { cn } from '@/lib/utils';

export type RecordActionTone = 'neutral' | 'primary' | 'success' | 'destructive';
export type RecordActionLayout = 'table' | 'card';

const toneClasses: Record<RecordActionTone, string> = {
  neutral:
    'border-slate-300/80 dark:border-white/15 modern:border-borderSubtle text-foreground hover:border-primary/60 hover:text-primary hover:bg-primary/5',
  primary:
    'border-primary/30 text-primary hover:bg-primary/10 hover:border-primary/60',
  success:
    'border-success/30 text-success hover:bg-success/10 hover:border-success/60',
  destructive:
    'border-destructive/25 text-destructive/90 hover:text-destructive hover:bg-destructive/10 hover:border-destructive/50',
};

/**
 * Shared class helper for table & mobile card action buttons across all resource pages.
 * Ensures calm outline colors, consistent heights (h-10 table / h-9 card), and theme-aware radii.
 */
export function recordActionButtonClass(
  tone: RecordActionTone = 'neutral',
  layout: RecordActionLayout = 'table',
  extra?: string
): string {
  return cn(
    'inline-flex items-center justify-center gap-1.5 border font-bold transition-colors cursor-pointer bg-transparent active:scale-95',
    'rounded-control modern:rounded-none shadow-none',
    layout === 'card' ? 'h-9 px-3 text-xs flex-1' : 'h-10 px-4 text-sm',
    toneClasses[tone],
    extra
  );
}
