import React from 'react';
import { Search, User, CalendarDays } from 'lucide-react';
import { FilterDrawer } from '@/components/ui/FilterDrawer';
import { DateFilterInput } from '@/components/ui/DateFilterInput';
import { ModernSelect } from '@/components/ui/SpatialComponents';

export interface InventoryUserOption {
    id: number;
    name: string;
}

interface InventoryLogsFilterDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    activeCount: number;
    search: string;
    setSearch: (val: string) => void;
    userId: string;
    setUserId: (val: string) => void;
    dateFrom: string;
    setDateFrom: (val: string) => void;
    dateTo: string;
    setDateTo: (val: string) => void;
    users: InventoryUserOption[];
    onApply: () => void;
    onReset: () => void;
}

export function InventoryLogsFilterDrawer({
    isOpen,
    onClose,
    activeCount,
    search,
    setSearch,
    userId,
    setUserId,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    users,
    onApply,
    onReset,
}: InventoryLogsFilterDrawerProps) {
    const cardCls =
        'p-4 rounded-card bg-black/[0.03] dark:bg-white/[0.04] border-2 border-black/10 dark:border-white/10 modern:bg-surface-subtle modern:border modern:border-borderSubtle flex flex-col gap-3.5 text-start';

    const headerCls =
        'text-base font-black flex items-center gap-2.5 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-3';

    const selectedUserLabel = userId
        ? (users.find((u) => String(u.id) === userId)?.name ?? 'الكل')
        : 'الكل';

    const handleUserSelect = (val: string) => {
        if (val === 'الكل') {
            setUserId('');
            return;
        }
        const found = users.find((u) => u.name === val);
        setUserId(found ? String(found.id) : '');
    };

    return (
        <FilterDrawer
            title="تصفية أرشيف الجرد"
            subtitle="تحديد الفترة الزمنية، المسؤول، أو البحث برقم السجل والملاحظات"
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
                {/* البحث والمسؤول */}
                <div className={cardCls}>
                    <h4 className={headerCls}>
                        <span className="w-7 h-7 rounded-control bg-primary/15 text-primary flex items-center justify-center shrink-0 border border-primary/25">
                            <User className="w-4 h-4" />
                        </span>
                        <span className="text-foreground">البحث والمسؤول</span>
                    </h4>

                    <div className="flex flex-col gap-1.5">
                        <label className="text-sm font-bold text-foreground">
                            رقم السجل أو الملاحظات
                        </label>
                        <div className="relative">
                            <Search className="w-4 h-4 text-muted-foreground absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="ابحث برقم الجرد (#12) أو نص الملاحظة..."
                                className="w-full h-11 ps-10 pe-3.5 rounded-control spatial-input text-sm font-bold"
                            />
                        </div>
                    </div>

                    <ModernSelect
                        compact
                        label="المسؤول (المستخدم)"
                        placeholder="الكل"
                        options={[{ label: 'الكل' }, ...users.map((u) => ({ label: u.name }))]}
                        defaultValue={selectedUserLabel}
                        onSelect={handleUserSelect}
                    />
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
