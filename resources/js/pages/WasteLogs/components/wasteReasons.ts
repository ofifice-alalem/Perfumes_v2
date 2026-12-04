import type { LucideIcon } from 'lucide-react';
import { Hammer, Droplets, Hourglass, HelpCircle, FileText } from 'lucide-react';

export type WasteReasonKey = 'broken' | 'spilled' | 'expired' | 'lost' | 'other';

export interface WasteReasonMeta {
  value: WasteReasonKey;
  label: string;
  badgeClass: string;
  pillClass: string;
  icon: LucideIcon;
}

export const WASTE_REASONS: WasteReasonMeta[] = [
  {
    value: 'broken',
    label: 'كسر',
    badgeClass: 'bg-destructive/12 text-destructive border border-destructive/25',
    pillClass: 'border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/15',
    icon: Hammer,
  },
  {
    value: 'spilled',
    label: 'انسكاب',
    badgeClass: 'bg-info/12 text-info border border-info/25',
    pillClass: 'border-info/30 bg-info/10 text-info hover:bg-info/15',
    icon: Droplets,
  },
  {
    value: 'expired',
    label: 'منتهي الصلاحية',
    badgeClass: 'bg-warning/15 text-warning border border-warning/30',
    pillClass: 'border-warning/30 bg-warning/10 text-warning hover:bg-warning/15',
    icon: Hourglass,
  },
  {
    value: 'lost',
    label: 'مفقود',
    badgeClass: 'bg-primary/12 text-primary border border-primary/25',
    pillClass: 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/15',
    icon: HelpCircle,
  },
  {
    value: 'other',
    label: 'أخرى',
    badgeClass: 'bg-surface-subtle text-muted-foreground border border-borderSubtle',
    pillClass: 'border-borderSubtle bg-surface-subtle text-foreground hover:bg-surface-elevated',
    icon: FileText,
  },
];

const REASON_MAP: Record<string, WasteReasonMeta> = Object.fromEntries(
  WASTE_REASONS.map((r) => [r.value, r])
);

/**
 * Returns semantic metadata (label, badge classes, and Lucide icon) for a given waste reason.
 */
export function getWasteReasonMeta(reason?: string | null): WasteReasonMeta {
  if (reason && REASON_MAP[reason]) {
    return REASON_MAP[reason];
  }
  return {
    value: 'other',
    label: reason || 'أخرى',
    badgeClass: 'bg-surface-subtle text-muted-foreground border border-borderSubtle',
    pillClass: 'border-borderSubtle bg-surface-subtle text-foreground hover:bg-surface-elevated',
    icon: FileText,
  };
}
