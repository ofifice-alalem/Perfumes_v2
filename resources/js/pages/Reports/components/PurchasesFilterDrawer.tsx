import React from 'react';
import {
    Truck,
    CreditCard,
    CalendarDays,
    Search,
    TrendingUp,
    Check,
    X,
} from 'lucide-react';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { ModernSelect, ModernMultiSelect } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export interface FilterOption {
    id: number;
    name: string;
}

interface PurchasesFilterDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    activeCount: number;
    dateFrom: string;
    setDateFrom: (val: string) => void;
    dateTo: string;
    setDateTo: (val: string) => void;
    userId: string;
    setUserId: (val: string) => void;
    supplierId: string;
    setSupplierId: (val: string) => void;
    paymentMethodId: string;
    setPaymentMethodId: (val: string) => void;
    categoryId: string;
    setCategoryId: (val: string) => void;
    multiSearch: string[];
    setMultiSearch: (val: string[]) => void;
    compare: boolean;
    setCompare: (val: boolean) => void;
    users: FilterOption[];
    suppliers: FilterOption[];
    paymentMethods: FilterOption[];
    categories: FilterOption[];
    products: FilterOption[];
    onApply: () => void;
    onReset: () => void;
}

export function PurchasesFilterDrawer({
    isOpen,
    onClose,
    activeCount,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    userId,
    setUserId,
    supplierId,
    setSupplierId,
    paymentMethodId,
    setPaymentMethodId,
    categoryId,
    setCategoryId,
    multiSearch,
    setMultiSearch,
    compare,
    setCompare,
    users,
    suppliers,
    paymentMethods,
    categories,
    products,
    onApply,
    onReset,
}: PurchasesFilterDrawerProps) {
    const cardCls =
        'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5 text-start';

    const headerCls =
        'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

    const getSelectedName = (id: string, list: FilterOption[], allLabel: string) =>
        id ? (list.find((item) => String(item.id) === id)?.name ?? allLabel) : allLabel;

    const handleSelectByName = (
        val: string,
        list: FilterOption[],
        allLabel: string,
        setter: (id: string) => void
    ) => {
        if (val === allLabel) {
            setter('');
            return;
        }
        const found = list.find((item) => item.name === val);
        setter(found ? String(found.id) : '');
    };

    return (
        <FilterDrawer
            title="تصفية تقرير المشتريات المتقدمة"
            subtitle="حدد معايير البحث لتضييق نتائج المشتريات بدقة"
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
                {/* المورد والموظف */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                            <Truck className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">المورد والموظف</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <ModernSelect
                            compact
                            label="المورد"
                            placeholder="الكل"
                            options={[{ label: 'الكل' }, ...suppliers.map((s) => ({ label: s.name }))]}
                            defaultValue={getSelectedName(supplierId, suppliers, 'الكل')}
                            onSelect={(val) => handleSelectByName(val, suppliers, 'الكل', setSupplierId)}
                        />
                        <ModernSelect
                            compact
                            label="المسؤول (الموظف)"
                            placeholder="الكل"
                            options={[{ label: 'الكل' }, ...users.map((u) => ({ label: u.name }))]}
                            defaultValue={getSelectedName(userId, users, 'الكل')}
                            onSelect={(val) => handleSelectByName(val, users, 'الكل', setUserId)}
                        />
                    </div>
                </div>

                {/* طريقة السداد والتصنيف */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-info/15 text-info flex items-center justify-center shrink-0 border border-info/25">
                            <CreditCard className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">طريقة السداد والتصنيف</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <ModernSelect
                            compact
                            label="وسيلة الدفع"
                            placeholder="الكل"
                            options={[{ label: 'الكل' }, ...paymentMethods.map((p) => ({ label: p.name }))]}
                            defaultValue={getSelectedName(paymentMethodId, paymentMethods, 'الكل')}
                            onSelect={(val) => handleSelectByName(val, paymentMethods, 'الكل', setPaymentMethodId)}
                        />
                        <ModernSelect
                            compact
                            label="التصنيف"
                            placeholder="الكل"
                            options={[{ label: 'الكل' }, ...categories.map((c) => ({ label: c.name }))]}
                            defaultValue={getSelectedName(categoryId, categories, 'الكل')}
                            onSelect={(val) => handleSelectByName(val, categories, 'الكل', setCategoryId)}
                        />
                    </div>
                </div>

                {/* البحث بالمنتجات والمقارنة */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-success/15 text-success flex items-center justify-center shrink-0 border border-success/25">
                            <Search className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">المنتجات وخيارات المقارنة</span>
                    </h4>

                    <ModernMultiSelect
                        compact
                        label="البحث بالمنتج"
                        placeholder="الكل (اختر منتجاً أو اكتب للبحث...)"
                        options={products.map((p) => ({ value: String(p.id), label: p.name }))}
                        defaultValues={multiSearch}
                        onSelect={setMultiSearch}
                        allowFreeText={true}
                    />

                    {multiSearch.length > 0 && (
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-muted-foreground font-number">
                                تم تحديد {multiSearch.length} عنصر
                            </span>
                            <button
                                type="button"
                                onClick={() => setMultiSearch([])}
                                className={cn(
                                    buttonVariants({ variant: 'dashboard-destructive', size: 'dashboard-xs' }),
                                    'cursor-pointer'
                                )}
                            >
                                <X className="w-3.5 h-3.5" /> مسح
                            </button>
                        </div>
                    )}

                    <button
                        type="button"
                        onClick={() => setCompare(!compare)}
                        className={cn(
                            'flex items-center justify-between px-4 h-11 rounded-control font-black text-sm transition-all active:scale-[0.98] border cursor-pointer select-none',
                            compare
                                ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                                : 'bg-card border-borderSubtle text-foreground hover:border-primary/40 hover:bg-primary/5'
                        )}
                    >
                        <div className="flex items-center gap-2.5">
                            <TrendingUp className={cn('w-4 h-4', compare ? 'text-primary-foreground' : 'text-primary')} />
                            <span>مقارنة مع الفترة السابقة</span>
                        </div>
                        {compare && <Check className="w-4 h-4 shrink-0" />}
                    </button>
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
                        <DateFilterInput compact label="من تاريخ" value={dateFrom} onChange={setDateFrom} />
                        <DateFilterInput compact label="إلى تاريخ" value={dateTo} onChange={setDateTo} />
                    </div>
                </div>
            </div>
        </FilterDrawer>
    );
}
