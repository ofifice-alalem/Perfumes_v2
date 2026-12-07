import React from 'react';
import {
    Users,
    Tag,
    CalendarDays,
    Search,
    Layers,
    Check,
} from 'lucide-react';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { ModernSelect } from '@/components/ui/SpatialComponents';
import { cn } from '@/lib/utils';

export interface FilterOption {
    id: number;
    name: string;
}

interface ReturnsDetailsFilterDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    activeCount: number;
    dateFrom: string;
    setDateFrom: (val: string) => void;
    dateTo: string;
    setDateTo: (val: string) => void;
    userId: string;
    setUserId: (val: string) => void;
    customerId: string;
    setCustomerId: (val: string) => void;
    supplierId: string;
    setSupplierId: (val: string) => void;
    categoryId: string;
    setCategoryId: (val: string) => void;
    type: string;
    setType: (val: string) => void;
    searchName: string;
    setSearchName: (val: string) => void;
    users: FilterOption[];
    customers: FilterOption[];
    suppliers: FilterOption[];
    categories: FilterOption[];
    products: FilterOption[];
    onApply: () => void;
    onReset: () => void;
}

export function ReturnsDetailsFilterDrawer({
    isOpen,
    onClose,
    activeCount,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    userId,
    setUserId,
    customerId,
    setCustomerId,
    supplierId,
    setSupplierId,
    categoryId,
    setCategoryId,
    type,
    setType,
    searchName,
    setSearchName,
    users,
    customers,
    suppliers,
    categories,
    products,
    onApply,
    onReset,
}: ReturnsDetailsFilterDrawerProps) {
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
            title="خيارات تصفية المرتجعات التفصيلية"
            subtitle="تحديد الفترات، نوع الجهة، والأصناف بدقة"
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
                {/* نوع الجهة والبحث بالمنتج */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                            <Layers className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">نوع الجهة والمنتج</span>
                    </h4>

                    <div className="flex flex-col gap-1.5">
                        <span className="text-sm font-bold text-foreground">نوع الجهة</span>
                        <div className="grid grid-cols-3 gap-2">
                            {[
                                { value: 'all', label: 'الكل' },
                                { value: 'customer', label: 'عملاء' },
                                { value: 'supplier', label: 'موردين' },
                            ].map((opt) => {
                                const active = type === opt.value;
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setType(opt.value)}
                                        className={cn(
                                            'h-11 rounded-control font-black text-sm border transition-all cursor-pointer flex items-center justify-center gap-1.5',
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

                    <ModernSelect
                        compact
                        label="البحث باسم المنتج"
                        placeholder="الكل (اختر أو اكتب للبحث)"
                        options={[{ label: 'الكل' }, ...products.map((p) => ({ label: p.name }))]}
                        defaultValue={searchName || 'الكل'}
                        onSelect={(val) => setSearchName(val === 'الكل' ? '' : val)}
                        allowFreeText={true}
                    />
                </div>

                {/* العميل والمورد */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-info/15 text-info flex items-center justify-center shrink-0 border border-info/25">
                            <Users className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">العميل والمورد</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <ModernSelect
                            compact
                            label="العميل"
                            placeholder="الكل"
                            options={[{ label: 'الكل' }, ...customers.map((c) => ({ label: c.name }))]}
                            defaultValue={getSelectedName(customerId, customers, 'الكل')}
                            onSelect={(val) => handleSelectByName(val, customers, 'الكل', setCustomerId)}
                        />
                        <ModernSelect
                            compact
                            label="المورد"
                            placeholder="الكل"
                            options={[{ label: 'الكل' }, ...suppliers.map((s) => ({ label: s.name }))]}
                            defaultValue={getSelectedName(supplierId, suppliers, 'الكل')}
                            onSelect={(val) => handleSelectByName(val, suppliers, 'الكل', setSupplierId)}
                        />
                    </div>
                </div>

                {/* المستخدم والتصنيف */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-success/15 text-success flex items-center justify-center shrink-0 border border-success/25">
                            <Tag className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">المستخدم والتصنيف</span>
                    </h4>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                        <ModernSelect
                            compact
                            label="المسؤول (المستخدم)"
                            placeholder="الكل"
                            options={[{ label: 'الكل' }, ...users.map((u) => ({ label: u.name }))]}
                            defaultValue={getSelectedName(userId, users, 'الكل')}
                            onSelect={(val) => handleSelectByName(val, users, 'الكل', setUserId)}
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
