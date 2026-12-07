import React from 'react';
import { Layers, SlidersHorizontal, Check, AlertTriangle } from 'lucide-react';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { cn } from '@/lib/utils';

export interface InventoryCategoryOption {
    id: number;
    name: string;
}

export interface InventoryPriceTierOption {
    id: number;
    name: string;
}

interface InventoryCountFilterDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    activeCount: number;
    categoryId: string;
    setCategoryId: (val: string) => void;
    priceTierId: string;
    setPriceTierId: (val: string) => void;
    lowStockOnly: boolean;
    setLowStockOnly: (val: boolean) => void;
    categories: InventoryCategoryOption[];
    priceTiers: InventoryPriceTierOption[];
    onApply: () => void;
    onReset: () => void;
}

export function InventoryCountFilterDrawer({
    isOpen,
    onClose,
    activeCount,
    categoryId,
    setCategoryId,
    priceTierId,
    setPriceTierId,
    lowStockOnly,
    setLowStockOnly,
    categories,
    priceTiers,
    onApply,
    onReset,
}: InventoryCountFilterDrawerProps) {
    const cardCls =
        'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5 text-start';

    const headerCls =
        'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

    const selectedCategory = categoryId
        ? categories.find((c) => String(c.id) === categoryId)
        : undefined;

    const selectedCategoryLabel = selectedCategory?.name ?? 'الكل';

    const isOilCategory = Boolean(
        selectedCategory && selectedCategory.name.includes('عطور زيتية')
    );

    const handleCategorySelect = (val: string) => {
        if (val === 'الكل') {
            setCategoryId('');
            setPriceTierId('');
            return;
        }
        const found = categories.find((c) => c.name === val);
        setCategoryId(found ? String(found.id) : '');
        if (!found || !found.name.includes('عطور زيتية')) {
            setPriceTierId('');
        }
    };

    return (
        <FilterDrawer
            title="خيارات تصفية الجرد"
            subtitle="حدد التصنيف وحالة الحد الأدنى للأصناف المراد جردها"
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
                {/* التصنيف ونوع التسعير للعطور الزيتية */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                            <Layers className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">
                            {isOilCategory ? 'التصنيف ونوع التسعير' : 'التصنيف'}
                        </span>
                    </h4>

                    <ModernSelect
                        compact
                        label="التصنيف"
                        placeholder="الكل"
                        options={[{ label: 'الكل' }, ...categories.map((c) => ({ label: c.name }))]}
                        defaultValue={selectedCategoryLabel}
                        onSelect={handleCategorySelect}
                    />

                    {isOilCategory && (
                        <div className="flex flex-col gap-1.5">
                            <span className="text-sm font-bold text-foreground">
                                نوع التسعير (التيرات والأسعار)
                            </span>
                            <div className="flex flex-wrap gap-2">
                                {[
                                    { value: '', label: 'الكل' },
                                    ...priceTiers.map((t) => ({
                                        value: String(t.id),
                                        label: t.name,
                                    })),
                                ].map((opt) => {
                                    const active = priceTierId === opt.value;
                                    return (
                                        <button
                                            key={opt.value || 'all'}
                                            type="button"
                                            onClick={() => setPriceTierId(opt.value)}
                                            className={cn(
                                                'flex-1 min-w-[90px] h-11 px-3 rounded-control font-black text-sm border transition-all cursor-pointer flex items-center justify-center gap-1.5',
                                                active
                                                    ? 'bg-primary border-primary text-primary-foreground shadow-sm'
                                                    : 'bg-card border-borderSubtle text-foreground hover:border-primary/40 hover:bg-primary/5'
                                            )}
                                        >
                                            {active && <Check className="w-3.5 h-3.5 shrink-0" />}
                                            <span>{opt.label}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>

                {/* خيارات الجرد */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-warning/15 text-warning flex items-center justify-center shrink-0 border border-warning/25">
                            <SlidersHorizontal className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">نطاق الجرد والتنبيهات</span>
                    </h4>

                    <div className="flex flex-col gap-2">
                        <span className="text-sm font-bold text-foreground">حالة الرصيد</span>
                        <button
                            type="button"
                            onClick={() => setLowStockOnly(!lowStockOnly)}
                            className={cn(
                                'w-full min-h-[44px] px-3.5 py-2.5 rounded-control border text-sm font-black transition-all cursor-pointer flex items-center justify-between gap-2',
                                lowStockOnly
                                    ? 'bg-warning/15 border-warning text-warning shadow-sm'
                                    : 'bg-card border-borderSubtle text-foreground hover:border-warning/40 hover:bg-warning/5'
                            )}
                        >
                            <span className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4 shrink-0" />
                                <span>الأصناف تحت الحد الأدنى فقط</span>
                            </span>
                            {lowStockOnly && <Check className="w-4 h-4 shrink-0" />}
                        </button>
                    </div>
                </div>
            </div>
        </FilterDrawer>
    );
}
