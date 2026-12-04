import React from 'react';
import { FilterDrawer } from '@/components/ui/FilterDrawer';

interface InvoicesFilterDrawerProps {
  isOpen: boolean;
  activeCount?: number;
  onClose: () => void;
  applyFilter: () => void;
  resetFilter: () => void;
  hasFilter: boolean;
  children: React.ReactNode;
}

/**
 * Slide-over filter drawer wrapper for advanced invoice searching.
 */
export function InvoicesFilterDrawer(props: InvoicesFilterDrawerProps) {
  return (
    <FilterDrawer
      title="تصفية الفواتير المتقدمة"
      subtitle="حدد معايير البحث لتضييق نتائج الفواتير بدقة"
      {...props}
    />
  );
}
