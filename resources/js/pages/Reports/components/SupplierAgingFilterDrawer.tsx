import React from 'react';
import { Truck, CalendarDays, History, Check } from 'lucide-react';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { cn } from '@/lib/utils';

export interface AgingSupplierOption {
    id: number;
    name: string;
}

interface SupplierAgingFilterDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    activeCount: number;
    supplierId: string;
    setSupplierId: (val: string) => void;
    dateFrom: string;
    setDateFrom: (val: string) => void;
    dateTo: string;
    setDateTo: (val: string) => void;
    showAllHistory: boolean;
    setShowAllHistory: (val: boolean) => void;
    suppliers: AgingSupplierOption[];
    onApply: () => void;
    onReset: () => void;
}

export function SupplierAgingFilterDrawer({
    isOpen,
    onClose,
    activeCount,
    supplierId,
    setSupplierId,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    showAllHistory,
    setShowAllHistory,
    suppliers,
    onApply,
    onReset,
}: SupplierAgingFilterDrawerProps) {
    const cardCls =
        'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5 text-start';

    const headerCls =
        'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

    const selectedSupplierLabel = supplierId
        ? (suppliers.find((s) => String(s.id) === supplierId)?.name ?? 'الكل')
        : 'الكل';

    const handleSupplierSelect = (val: string) => {
        if (val === 'الكل') {
            setSupplierId('');
            return;
        }
        const found = suppliers.find((s) => s.name === val);
        setSupplierId(found ? String(found.id) : '');
    };

    return (
        <FilterDrawer
            title="خيارات تصفية ديون الموردين"
            subtitle="تحديد المورد، الفترة الزمنية، وسجل الحركات السابقة"
            isOpen={isOpen}
            activeCount={activeCount}
            onClose={onClose}
            applyFilter={() => {
                onApply();
                onClose();
            }}
            resetFilter={() => {
                onReset();
                onClose();
            }}
            hasFilter={activeCount > 0}
        >
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* المورد وخيارات السجل */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                            <Truck className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">المورد وخيارات السجل</span>
                    </h4>

                    <ModernSelect
                        compact
                        label="اختيار المورد"
                        placeholder="الكل"
                        options={[
                            { label: 'الكل' },
                            ...suppliers.map((s) => ({ label: s.name })),
                        ]}
                        defaultValue={selectedSupplierLabel}
                        onSelect={handleSupplierSelect}
                    />

                    <div className="flex flex-col gap-1.5">
                        <span className="text-sm font-bold text-foreground">نطاق السجل</span>
                        <button
                            type="button"
                            onClick={() => setShowAllHistory(!showAllHistory)}
                            className={cn(
                                'w-full min-h-[44px] px-3.5 py-2.5 rounded-control border text-sm font-black transition-all cursor-pointer flex items-center justify-between gap-2',
                                showAllHistory
                                    ? 'bg-primary border-primary text-primary-foreground shadow-sm'
                                    : 'bg-card border-borderSubtle text-foreground hover:border-primary/40 hover:bg-primary/5'
                            )}
                        >
                            <span className="flex items-center gap-2">
                                <History className="w-4 h-4 shrink-0" />
                                <span>عرض جميع الحركات السابقة (قبل الإقفال)</span>
                            </span>
                            {showAllHistory && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                    </div>
                </div>

                {/* نطاق التواريخ */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-warning/15 text-warning flex items-center justify-center shrink-0 border border-warning/25">
                            <CalendarDays className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">نطاق التواريخ</span>
                    </h4>

                    <div className="flex flex-col gap-3.5">
                        <DateFilterInput
                            compact
                            label="من تاريخ"
                            value={dateFrom}
                            onChange={setDateFrom}
                        />
                        <DateFilterInput
                            compact
                            label="إلى تاريخ"
                            value={dateTo}
                            onChange={setDateTo}
                        />
                    </div>
                </div>
            </div>
        </FilterDrawer>
    );
}
