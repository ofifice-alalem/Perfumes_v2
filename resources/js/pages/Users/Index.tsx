import React, { useCallback, useMemo, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard, DraggableOnScreenKeyboard } from '@/components/ui/SpatialComponents';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    Calendar,
    Edit2,
    Lock,
    Mail,
    Plus,
    Search,
    Shield,
    Trash2,
    User,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import {
    UserFormDrawer,
    type ActiveUserInputField,
} from './components/UserFormDrawer';
import { getRoleMeta, type UserFormValues, type UserItem } from './types';

interface Props {
    users: UserItem[];
    flash?: { success?: string; error?: string };
}

const emptyForm: UserFormValues = {
    name: '',
    username: '',
    email: '',
    password: '',
    role: 'saler',
};

export default function UsersIndex({ users, flash: propFlash }: Props) {
    const pageProps = usePage().props as {
        flash?: { success?: string; error?: string };
        auth?: { user?: { id?: number } | null };
    };
    const flash = propFlash ?? pageProps.flash;
    const currentUserId = pageProps.auth?.user?.id ?? null;

    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<UserItem | null>(null);
    const [search, setSearch] = useState('');
    const [showKeyboard, setShowKeyboard] = useState(false);
    const [activeInput, setActiveInput] = useState<ActiveUserInputField | null>(null);

    const createForm = useForm<UserFormValues>({ ...emptyForm });
    const editForm = useForm<UserFormValues>({ ...emptyForm });

    const currentForm = editingUser ? editForm : createForm;

    const superAdminCount = useMemo(
        () => users.filter((u) => u.role === 'super-admin').length,
        [users]
    );

    const filteredUsers = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) {
            return users;
        }
        return users.filter((u) => {
            const roleMeta = getRoleMeta(u.role);
            return (
                u.name.toLowerCase().includes(q) ||
                u.username.toLowerCase().includes(q) ||
                (u.email ?? '').toLowerCase().includes(q) ||
                roleMeta.label.toLowerCase().includes(q)
            );
        });
    }, [users, search]);

    const openCreate = () => {
        setEditingUser(null);
        createForm.reset();
        createForm.clearErrors();
        setShowKeyboard(false);
        setActiveInput(null);
        setDrawerOpen(true);
    };

    const openEdit = (user: UserItem) => {
        setEditingUser(user);
        editForm.clearErrors();
        editForm.setData({
            name: user.name,
            username: user.username,
            email: user.email || '',
            password: '',
            role: user.role || 'saler',
        });
        setShowKeyboard(false);
        setActiveInput(null);
        setDrawerOpen(true);
    };

    const closeDrawer = useCallback(() => {
        setDrawerOpen(false);
        setEditingUser(null);
        setShowKeyboard(false);
        setActiveInput(null);
        createForm.reset();
        createForm.clearErrors();
        editForm.reset();
        editForm.clearErrors();
    }, [createForm, editForm]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (editingUser) {
            editForm.put(`/users/${editingUser.id}`, {
                preserveScroll: true,
                onSuccess: () => closeDrawer(),
            });
            return;
        }
        createForm.post('/users', {
            preserveScroll: true,
            onSuccess: () => closeDrawer(),
        });
    };

    const handleToggleKeyboard = (field: ActiveUserInputField) => {
        if (showKeyboard && activeInput === field) {
            setShowKeyboard(false);
            return;
        }
        setActiveInput(field);
        setShowKeyboard(true);
    };

    const handleKeyPress = (char: string) => {
        if (!activeInput) return;
        currentForm.setData(activeInput, `${currentForm.data[activeInput] || ''}${char}`);
    };

    const handleBackspace = () => {
        if (!activeInput) return;
        const curr = currentForm.data[activeInput] || '';
        currentForm.setData(activeInput, curr.slice(0, -1));
    };

    const handleClear = () => {
        if (!activeInput) return;
        currentForm.setData(activeInput, '');
    };

    const handleSpace = () => {
        if (!activeInput) return;
        currentForm.setData(activeInput, `${currentForm.data[activeInput] || ''} `);
    };

    const isEditingLastSuperAdmin = Boolean(
        editingUser && editingUser.role === 'super-admin' && superAdminCount <= 1
    );

    return (
        <AppShell pageTitle="المستخدمون والصلاحيات">
            <Head title="المستخدمون والصلاحيات" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6 select-none" dir="rtl">
                <AdminFlashAlert flash={flash} />

                {/* Top Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-14 h-14 modern:w-10 modern:h-10 rounded-control bg-primary/15 border legacy:border-2 border-primary/30 text-primary flex items-center justify-center shrink-0 shadow-sm modern:shadow-none">
                                <Users className="w-7 h-7 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground tracking-tight truncate">
                                        المستخدمون والصلاحيات
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(users.length)} مستخدم
                                    </span>
                                </div>
                                <p className="text-sm modern:text-xs sm:modern:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    إدارة حسابات الموظفين، تعيين الصلاحيات الوظيفية، وتحديث بيانات الدخول
                                </p>
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={openCreate}
                            className={cn(
                                buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                'cursor-pointer whitespace-nowrap gap-2 shrink-0 self-start sm:self-center'
                            )}
                        >
                            <UserPlus className="w-4 h-4 shrink-0" />
                            <span>إضافة مستخدم جديد</span>
                        </button>
                    </div>
                </SpatialCard>

                {/* Users List Container */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-5">
                        {/* Inline List Bar + Search */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                            <div className="flex items-center gap-2.5">
                                <h2 className="text-base sm:text-lg font-black text-foreground">
                                    قائمة الحسابات المسجلة
                                </h2>
                                {search.trim() !== '' && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-surface-subtle text-muted-foreground border border-borderSubtle font-number">
                                        {formatQuantity(filteredUsers.length)} من{' '}
                                        {formatQuantity(users.length)}
                                    </span>
                                )}
                            </div>

                            <div className="relative w-full sm:w-80">
                                <Search className="w-4 h-4 text-muted-foreground absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="ابحث بالاسم، اسم الدخول، أو الصلاحية..."
                                    className="spatial-input h-10 rounded-control pr-10 pl-9 text-sm font-bold w-full"
                                />
                                {search && (
                                    <button
                                        type="button"
                                        onClick={() => setSearch('')}
                                        aria-label="مسح البحث"
                                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Users Grid */}
                        {filteredUsers.length === 0 ? (
                            <div className="py-12 px-4 flex flex-col items-center justify-center gap-3 text-center">
                                <div className="w-16 h-16 modern:w-12 modern:h-12 rounded-control bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                                    <Users className="w-7 h-7 modern:w-5 modern:h-5 opacity-60" />
                                </div>
                                <div>
                                    <p className="text-base font-black text-foreground">
                                        {search.trim()
                                            ? 'لا توجد حسابات مطابقة للبحث'
                                            : 'لا يوجد مستخدمون مسجلون بعد'}
                                    </p>
                                    <p className="text-xs font-semibold text-muted-foreground mt-1">
                                        {search.trim()
                                            ? 'جرّب تعديل كلمة البحث أو مسح الفلتر'
                                            : 'اضغط على "إضافة مستخدم جديد" لإنشاء أول حساب'}
                                    </p>
                                </div>
                                {!search.trim() && (
                                    <button
                                        type="button"
                                        onClick={openCreate}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'dashboard-primary',
                                                size: 'dashboard-sm',
                                            }),
                                            'mt-1 cursor-pointer gap-1.5'
                                        )}
                                    >
                                        <Plus className="w-4 h-4" />
                                        <span>إضافة مستخدم</span>
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 modern:gap-3.5">
                                {filteredUsers.map((user) => {
                                    const roleMeta = getRoleMeta(user.role);
                                    const isCurrentUser = currentUserId === user.id;
                                    const isLastSuperAdmin =
                                        user.role === 'super-admin' && superAdminCount <= 1;

                                    let deleteBlockReason: string | null = null;
                                    if (isCurrentUser) {
                                        deleteBlockReason =
                                            'لا يمكنك حذف حسابك الحالي أثناء تسجيل الدخول';
                                    } else if (isLastSuperAdmin) {
                                        deleteBlockReason =
                                            'لا يمكن حذف آخر مدير نظام في المنظومة';
                                    } else if (user.has_related) {
                                        deleteBlockReason =
                                            'مستخدم مرتبط بفواتير أو عمليات جرد أو فترات محاسبية';
                                    }

                                    return (
                                        <div
                                            key={user.id}
                                            className={cn(
                                                'h-full p-5 sm:p-6 modern:p-4 rounded-control border-2 modern:border transition-all flex flex-col justify-between gap-4 shadow-md modern:shadow-sm hover:shadow-lg modern:hover:shadow-md',
                                                roleMeta.cardCls,
                                                isCurrentUser &&
                                                    'ring-2 ring-primary/25 border-primary'
                                            )}
                                        >
                                            {/* Card Top: Role Pill + Name (No icon next to name) + Status Badges */}
                                            <div className="flex flex-col gap-3">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span
                                                        className={cn(
                                                            'inline-flex items-center px-2.5 py-1 rounded-badge border text-xs font-black',
                                                            roleMeta.badgeCls
                                                        )}
                                                    >
                                                        {roleMeta.label}
                                                    </span>

                                                    <span className="text-xs font-bold text-muted-foreground/80 font-number">
                                                        #{user.id}
                                                    </span>
                                                </div>

                                                <div className="flex flex-col gap-2">
                                                    <h3 className="font-black text-foreground text-xl modern:text-lg leading-snug">
                                                        {user.name}
                                                    </h3>

                                                    {(isCurrentUser || user.has_related) && (
                                                        <div className="flex items-center gap-1.5 flex-wrap">
                                                            {isCurrentUser && (
                                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-[11px] font-black bg-primary/15 text-primary border border-primary/30">
                                                                    حسابك الحالي
                                                                </span>
                                                            )}
                                                            {user.has_related && (
                                                                <span
                                                                    title="مرتبط بعمليات مسجلة في النظام"
                                                                    className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-badge border border-borderSubtle bg-surface-subtle text-[11px] font-bold text-muted-foreground"
                                                                >
                                                                    <Lock className="w-3 h-3 shrink-0" />
                                                                    <span>مرتبط بسجلات</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Tall Vertical Info Section */}
                                            <div className="flex-1 flex flex-col rounded-control border border-borderSubtle bg-card/80 dark:bg-card/55 modern:bg-background/75 divide-y legacy:divide-black/5 dark:legacy:divide-white/5 modern:divide-borderSubtle overflow-hidden">
                                                <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                                    <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5 shrink-0">
                                                        <User className="w-3.5 h-3.5 opacity-75 shrink-0" />
                                                        <span>اسم الدخول</span>
                                                    </span>
                                                    <span
                                                        className="text-xs sm:text-sm font-black text-foreground truncate font-number"
                                                        dir="auto"
                                                    >
                                                        {user.username}
                                                    </span>
                                                </div>

                                                <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                                    <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5 shrink-0">
                                                        <Mail className="w-3.5 h-3.5 opacity-75 shrink-0" />
                                                        <span>البريد الإلكتروني</span>
                                                    </span>
                                                    {user.email ? (
                                                        <span
                                                            className="text-xs sm:text-sm font-bold text-foreground truncate font-number"
                                                            dir="ltr"
                                                        >
                                                            {user.email}
                                                        </span>
                                                    ) : (
                                                        <span className="text-xs font-semibold text-muted-foreground/75">
                                                            غير مسجل
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                                                    <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5 shrink-0">
                                                        <Calendar className="w-3.5 h-3.5 opacity-75 shrink-0" />
                                                        <span>تاريخ الإنشاء</span>
                                                    </span>
                                                    <span className="text-xs sm:text-sm font-bold text-foreground font-number">
                                                        {user.created_at || '—'}
                                                    </span>
                                                </div>

                                                <div className="px-3.5 py-3 flex flex-col gap-1.5 flex-1">
                                                    <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                                                        <Shield className="w-3.5 h-3.5 opacity-75 shrink-0" />
                                                        <span>نطاق الصلاحية</span>
                                                    </span>
                                                    <p className="text-xs font-semibold text-foreground/85 leading-relaxed">
                                                        {roleMeta.desc}
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Card Footer Actions */}
                                            <div className="flex items-center gap-2.5 pt-1">
                                                <button
                                                    type="button"
                                                    onClick={() => openEdit(user)}
                                                    className={cn(
                                                        buttonVariants({
                                                            variant: 'dashboard-soft',
                                                            size: 'dashboard-sm',
                                                        }),
                                                        'flex-1 cursor-pointer gap-1.5'
                                                    )}
                                                >
                                                    <Edit2 className="w-3.5 h-3.5 shrink-0" />
                                                    <span>تعديل البيانات</span>
                                                </button>

                                                <DeleteModal
                                                    title="حذف حساب المستخدم"
                                                    subtitle="تأكيد إزالة المستخدم من المنظومة"
                                                    badge={user.name}
                                                    description={
                                                        deleteBlockReason
                                                            ? `تنبيه: ${deleteBlockReason}.`
                                                            : `هل أنت متأكد من حذف حساب "${user.name}" (${user.username})؟ لن يتمكن من تسجيل الدخول بعد الحذف.`
                                                    }
                                                    onConfirm={() =>
                                                        router.delete(`/users/${user.id}`, {
                                                            preserveScroll: true,
                                                        })
                                                    }
                                                    trigger={
                                                        <button
                                                            type="button"
                                                            title={
                                                                deleteBlockReason ??
                                                                'حذف حساب المستخدم'
                                                            }
                                                            aria-label={`حذف ${user.name}`}
                                                            className={cn(
                                                                buttonVariants({
                                                                    variant:
                                                                        'dashboard-destructive',
                                                                    size: 'dashboard-sm',
                                                                }),
                                                                'px-3.5 cursor-pointer gap-1.5 shrink-0'
                                                            )}
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                                            <span>حذف</span>
                                                        </button>
                                                    }
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </SpatialCard>

                {/* Create / Edit Slide-Over Drawer */}
                <UserFormDrawer
                    open={drawerOpen}
                    editingUser={editingUser}
                    data={currentForm.data}
                    errors={currentForm.errors}
                    processing={currentForm.processing}
                    isLastSuperAdmin={isEditingLastSuperAdmin}
                    activeInput={activeInput}
                    showKeyboard={showKeyboard}
                    onFieldChange={(field, value) =>
                        currentForm.setData((prev) => ({ ...prev, [field]: value }))
                    }
                    onToggleKeyboard={handleToggleKeyboard}
                    onSubmit={handleSubmit}
                    onClose={closeDrawer}
                />

                {/* Virtual Touch Keyboard */}
                {showKeyboard && (
                    <DraggableOnScreenKeyboard
                        value={currentForm.data[activeInput || 'name'] || ''}
                        onKeyPress={handleKeyPress}
                        onBackspace={handleBackspace}
                        onClear={handleClear}
                        onSpace={handleSpace}
                        onClose={() => setShowKeyboard(false)}
                    />
                )}
            </div>
        </AppShell>
    );
}
