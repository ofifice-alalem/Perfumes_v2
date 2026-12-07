import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
    AlertTriangle,
    Check,
    Eye,
    EyeOff,
    Keyboard,
    Pencil,
    Shield,
    UserPlus,
    X,
} from 'lucide-react';
import { ROLE_OPTIONS, type UserFormValues, type UserItem } from '../types';

export type ActiveUserInputField = 'name' | 'username' | 'email' | 'password';

interface UserFormDrawerProps {
    open: boolean;
    editingUser: UserItem | null;
    data: UserFormValues;
    errors: Partial<Record<keyof UserFormValues, string>>;
    processing: boolean;
    isLastSuperAdmin: boolean;
    activeInput: ActiveUserInputField | null;
    showKeyboard: boolean;
    onFieldChange: (field: keyof UserFormValues, value: string) => void;
    onToggleKeyboard: (field: ActiveUserInputField) => void;
    onSubmit: (e: React.FormEvent) => void;
    onClose: () => void;
}

interface KeyboardToggleChipProps {
    active: boolean;
    onClick: () => void;
}

function KeyboardToggleChip({ active, onClick }: KeyboardToggleChipProps) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(
                'h-8 px-2.5 rounded-control border flex items-center gap-1.5 text-xs font-black transition-all cursor-pointer shrink-0',
                active
                    ? 'bg-warning text-warning-foreground border-warning shadow-sm'
                    : 'bg-warning/10 hover:bg-warning/20 text-warning border-warning/30'
            )}
        >
            <Keyboard className="w-3.5 h-3.5 shrink-0" />
            <span>لوحة المفاتيح</span>
        </button>
    );
}

/**
 * Slide-over drawer for creating or editing a system user with touch keyboard support.
 */
export function UserFormDrawer({
    open,
    editingUser,
    data,
    errors,
    processing,
    isLastSuperAdmin,
    activeInput,
    showKeyboard,
    onFieldChange,
    onToggleKeyboard,
    onSubmit,
    onClose,
}: UserFormDrawerProps) {
    const [showPass, setShowPass] = useState(false);

    useEffect(() => {
        if (!open) {
            setShowPass(false);
            return;
        }
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [open, onClose]);

    if (!open || typeof document === 'undefined') {
        return null;
    }

    return createPortal(
        <div
            className="fixed inset-0 z-[1000] flex justify-start bg-black/60 backdrop-blur-md modern:backdrop-blur-sm animate-in fade-in duration-200"
            dir="rtl"
            onClick={onClose}
        >
            <div
                className="w-full max-w-4xl h-full bg-card border-l legacy:border-l-2 border-borderSubtle text-foreground shadow-2xl flex flex-col animate-in slide-in-from-right duration-300"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Drawer Header */}
                <div className="p-5 sm:p-6 modern:p-4 border-b legacy:border-b-2 border-borderSubtle bg-surface-subtle flex items-center justify-between gap-4 shrink-0">
                    <div className="flex items-center gap-3.5 min-w-0">
                        <div className="w-12 h-12 modern:w-10 modern:h-10 rounded-control bg-primary/15 border legacy:border-2 border-primary/30 text-primary flex items-center justify-center shrink-0">
                            {editingUser ? (
                                <Pencil className="w-5 h-5" />
                            ) : (
                                <UserPlus className="w-5 h-5" />
                            )}
                        </div>
                        <div className="min-w-0">
                            <h2 className="text-lg sm:text-xl font-black text-foreground truncate">
                                {editingUser
                                    ? `تعديل بيانات: ${editingUser.name}`
                                    : 'إضافة مستخدم جديد للمنظومة'}
                            </h2>
                            <p className="text-xs sm:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                {editingUser
                                    ? 'يمكنك تحديث الاسم أو البريد أو كلمة المرور والصلاحية الوظيفية'
                                    : 'أدخل بيانات الحساب وحدد مستوى الصلاحية المناسب للموظف'}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="إغلاق"
                        className={cn(
                            buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard-sm' }),
                            'w-10 h-10 px-0 shrink-0 cursor-pointer'
                        )}
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Drawer Form Body + Footer */}
                <form onSubmit={onSubmit} className="flex-1 flex flex-col min-h-0">
                    <div className="flex-1 overflow-y-auto p-5 sm:p-6 modern:p-5 custom-scrollbar">
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                            {/* Column 1: Basic Account Details */}
                            <div className="flex flex-col gap-4 rounded-control border legacy:border-2 border-borderSubtle bg-surface-subtle p-4 sm:p-5">
                                <h3 className="text-base font-black text-primary border-b border-borderSubtle pb-3 flex items-center gap-2">
                                    <span className="w-2 h-2 rounded-full bg-primary shrink-0" />
                                    <span>المعلومات الأساسية للحساب</span>
                                </h3>

                                {/* Full Name */}
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <label
                                            htmlFor="user-form-name"
                                            className="text-xs sm:text-sm font-black text-foreground"
                                        >
                                            الاسم الكامل
                                        </label>
                                        <KeyboardToggleChip
                                            active={showKeyboard && activeInput === 'name'}
                                            onClick={() => onToggleKeyboard('name')}
                                        />
                                    </div>
                                    <input
                                        id="user-form-name"
                                        type="text"
                                        value={data.name}
                                        onChange={(e) => onFieldChange('name', e.target.value)}
                                        placeholder="مثال: أحمد محمد علي"
                                        className="spatial-input h-11 rounded-control px-4 text-sm font-bold w-full"
                                    />
                                    {errors.name && (
                                        <p className="text-xs font-bold text-destructive-text">
                                            {errors.name}
                                        </p>
                                    )}
                                </div>

                                {/* Username */}
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <label
                                            htmlFor="user-form-username"
                                            className="text-xs sm:text-sm font-black text-foreground"
                                        >
                                            اسم المستخدم / الدخول
                                        </label>
                                        <KeyboardToggleChip
                                            active={showKeyboard && activeInput === 'username'}
                                            onClick={() => onToggleKeyboard('username')}
                                        />
                                    </div>
                                    <input
                                        id="user-form-username"
                                        type="text"
                                        value={data.username}
                                        onChange={(e) => onFieldChange('username', e.target.value)}
                                        placeholder="مثال: ahmed_user"
                                        className="spatial-input h-11 rounded-control px-4 text-sm font-bold w-full font-number"
                                        dir="ltr"
                                    />
                                    {errors.username && (
                                        <p className="text-xs font-bold text-destructive-text">
                                            {errors.username}
                                        </p>
                                    )}
                                </div>

                                {/* Email */}
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <label
                                            htmlFor="user-form-email"
                                            className="text-xs sm:text-sm font-black text-foreground"
                                        >
                                            البريد الإلكتروني (اختياري)
                                        </label>
                                        <KeyboardToggleChip
                                            active={showKeyboard && activeInput === 'email'}
                                            onClick={() => onToggleKeyboard('email')}
                                        />
                                    </div>
                                    <input
                                        id="user-form-email"
                                        type="email"
                                        value={data.email}
                                        onChange={(e) => onFieldChange('email', e.target.value)}
                                        placeholder="example@domain.com"
                                        className="spatial-input h-11 rounded-control px-4 text-sm font-bold w-full font-number"
                                        dir="ltr"
                                    />
                                    {errors.email && (
                                        <p className="text-xs font-bold text-destructive-text">
                                            {errors.email}
                                        </p>
                                    )}
                                </div>

                                {/* Password */}
                                <div className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <label
                                            htmlFor="user-form-password"
                                            className="text-xs sm:text-sm font-black text-foreground"
                                        >
                                            {editingUser
                                                ? 'كلمة مرور جديدة (اختياري)'
                                                : 'كلمة المرور'}
                                        </label>
                                        <KeyboardToggleChip
                                            active={showKeyboard && activeInput === 'password'}
                                            onClick={() => onToggleKeyboard('password')}
                                        />
                                    </div>
                                    <div className="relative">
                                        <input
                                            id="user-form-password"
                                            type={showPass ? 'text' : 'password'}
                                            value={data.password}
                                            onChange={(e) =>
                                                onFieldChange('password', e.target.value)
                                            }
                                            placeholder={
                                                editingUser
                                                    ? 'اتركه فارغاً للإبقاء على الحالية'
                                                    : '6 أحرف على الأقل'
                                            }
                                            className="spatial-input h-11 rounded-control px-4 pl-11 text-sm font-bold w-full"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPass((prev) => !prev)}
                                            aria-label={
                                                showPass ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'
                                            }
                                            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1.5 cursor-pointer"
                                        >
                                            {showPass ? (
                                                <EyeOff className="w-4 h-4" />
                                            ) : (
                                                <Eye className="w-4 h-4" />
                                            )}
                                        </button>
                                    </div>
                                    {errors.password && (
                                        <p className="text-xs font-bold text-destructive-text">
                                            {errors.password}
                                        </p>
                                    )}
                                </div>
                            </div>

                            {/* Column 2: Role Selection */}
                            <div className="flex flex-col gap-4 rounded-control border legacy:border-2 border-borderSubtle bg-surface-subtle p-4 sm:p-5">
                                <h3 className="text-base font-black text-warning border-b border-borderSubtle pb-3 flex items-center gap-2">
                                    <Shield className="w-4 h-4 shrink-0" />
                                    <span>تحديد مستوى الصلاحية (Role)</span>
                                </h3>

                                {isLastSuperAdmin && (
                                    <div className="p-3 rounded-control border border-warning/35 bg-warning/10 text-warning text-xs font-bold flex items-start gap-2 leading-relaxed">
                                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                                        <span>
                                            هذا الحساب هو آخر مدير نظام في المنظومة، ولا يمكن تخفيض
                                            صلاحيته لضمان عدم فقدان صلاحية الإدارة.
                                        </span>
                                    </div>
                                )}

                                <div className="flex flex-col gap-2.5">
                                    {ROLE_OPTIONS.map((roleOption) => {
                                        const RoleIcon = roleOption.icon;
                                        const isSelected = data.role === roleOption.value;
                                        const isRoleLocked =
                                            isLastSuperAdmin && roleOption.value !== 'super-admin';

                                        return (
                                            <button
                                                key={roleOption.value}
                                                type="button"
                                                disabled={isRoleLocked}
                                                onClick={() =>
                                                    onFieldChange('role', roleOption.value)
                                                }
                                                className={cn(
                                                    'p-3.5 rounded-control border legacy:border-2 flex items-start gap-3 transition-all text-right touch-manipulation',
                                                    isRoleLocked
                                                        ? 'opacity-45 cursor-not-allowed bg-card border-borderSubtle'
                                                        : 'cursor-pointer active:scale-[0.99]',
                                                    !isRoleLocked &&
                                                        (isSelected
                                                            ? 'bg-primary/10 border-primary ring-2 ring-primary/25 shadow-sm'
                                                            : 'bg-card border-borderSubtle hover:border-primary/40')
                                                )}
                                            >
                                                <div
                                                    className={cn(
                                                        'w-10 h-10 rounded-control border flex items-center justify-center shrink-0',
                                                        roleOption.iconCls
                                                    )}
                                                >
                                                    <RoleIcon className="w-5 h-5" />
                                                </div>

                                                <div className="flex flex-col gap-1 min-w-0 flex-1">
                                                    <div className="flex items-center justify-between gap-2">
                                                        <span className="font-black text-sm text-foreground">
                                                            {roleOption.label}
                                                        </span>
                                                        {isSelected && (
                                                            <span className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                                                                <Check className="w-3.5 h-3.5" />
                                                            </span>
                                                        )}
                                                    </div>
                                                    <span className="text-xs font-semibold text-muted-foreground leading-relaxed">
                                                        {roleOption.desc}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>

                                {errors.role && (
                                    <p className="text-xs font-bold text-destructive-text">
                                        {errors.role}
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Drawer Footer */}
                    <div className="p-4 sm:p-5 border-t legacy:border-t-2 border-borderSubtle bg-surface-subtle flex items-center gap-3 shrink-0">
                        <button
                            type="submit"
                            disabled={processing}
                            className={cn(
                                buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
                                'flex-1 cursor-pointer gap-2'
                            )}
                        >
                            <Check className="w-4 h-4 shrink-0" />
                            <span>
                                {processing
                                    ? 'جاري الحفظ...'
                                    : editingUser
                                      ? 'حفظ التعديلات'
                                      : 'إنشاء الحساب الآن'}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={onClose}
                            className={cn(
                                buttonVariants({
                                    variant: 'dashboard-secondary',
                                    size: 'dashboard',
                                }),
                                'px-6 cursor-pointer shrink-0'
                            )}
                        >
                            إلغاء
                        </button>
                    </div>
                </form>
            </div>
        </div>,
        document.body
    );
}
