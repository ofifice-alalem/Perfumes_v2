export type CategoryUnit = 'ml' | 'pcs' | 'g';

export interface CategoryRecord {
  id: number;
  name: string;
  unit: CategoryUnit;
  is_operational: boolean;
  products_count?: number;
}

export interface UnitMeta {
  unit: CategoryUnit;
  label: string;
  selectLabel: string;
  badgeClass: string;
  iconBoxClass: string;
}

export const CATEGORY_UNIT_LIST: UnitMeta[] = [
  {
    unit: 'ml',
    label: 'مليلتر',
    selectLabel: 'مليلتر (ml)',
    badgeClass: 'bg-info/12 text-info border border-info/25',
    iconBoxClass: 'bg-info/12 text-info border border-info/25',
  },
  {
    unit: 'pcs',
    label: 'قطعة',
    selectLabel: 'قطعة (pcs)',
    badgeClass: 'bg-primary/12 text-primary border border-primary/25',
    iconBoxClass: 'bg-primary/12 text-primary border border-primary/25',
  },
  {
    unit: 'g',
    label: 'غرام',
    selectLabel: 'غرام (g)',
    badgeClass: 'bg-warning/15 text-warning border border-warning/30',
    iconBoxClass: 'bg-warning/15 text-warning border border-warning/30',
  },
];

const UNIT_META_MAP: Record<string, UnitMeta> = Object.fromEntries(
  CATEGORY_UNIT_LIST.map((u) => [u.unit, u])
);

const SELECT_TO_UNIT_MAP: Record<string, CategoryUnit> = Object.fromEntries(
  CATEGORY_UNIT_LIST.map((u) => [u.selectLabel, u.unit])
) as Record<string, CategoryUnit>;

export function getUnitMeta(unit?: string | null): UnitMeta {
  if (unit && UNIT_META_MAP[unit]) {
    return UNIT_META_MAP[unit];
  }
  return {
    unit: 'ml',
    label: unit || 'غير محدد',
    selectLabel: unit || 'غير محدد',
    badgeClass: 'bg-surface-subtle text-muted-foreground border border-borderSubtle',
    iconBoxClass: 'bg-surface-subtle text-muted-foreground border border-borderSubtle',
  };
}

export function unitFromSelectLabel(selectLabel: string): CategoryUnit {
  return SELECT_TO_UNIT_MAP[selectLabel] ?? 'ml';
}
