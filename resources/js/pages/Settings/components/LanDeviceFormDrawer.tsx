import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useForm } from '@inertiajs/react';
import {
  Check,
  Monitor,
  Network,
  Pencil,
  Plus,
  Power,
  ShieldCheck,
  X,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getRoleMeta } from '@/pages/Users/types';

export interface RoleOption {
  id: number;
  name: string;
}

export interface LanDeviceItem {
  id: number;
  device_name: string;
  ip_address: string;
  is_active: boolean;
  roles: RoleOption[];
}

interface LanDeviceFormDrawerProps {
  show: boolean;
  editingDevice: LanDeviceItem | null;
  onClose: () => void;
  roles: RoleOption[];
  lanEnabled: boolean;
  lanMaxDevices: number;
  activeDevicesCount: number;
}

export const LanDeviceFormDrawer: React.FC<LanDeviceFormDrawerProps> = ({
  show,
  editingDevice,
  onClose,
  roles,
  lanEnabled,
  lanMaxDevices,
  activeDevicesCount,
}) => {
  const isEdit = editingDevice !== null;
  const quotaFull = activeDevicesCount >= lanMaxDevices;
  const canActivate =
    lanEnabled && (isEdit ? editingDevice.is_active || !quotaFull : !quotaFull);

  const form = useForm({
    device_name: '',
    ip_address: '',
    is_active: true,
    role_ids: [] as number[],
  });

  useEffect(() => {
    if (!show) return;

    form.clearErrors();
    if (editingDevice) {
      form.setData({
        device_name: editingDevice.device_name,
        ip_address: editingDevice.ip_address,
        is_active: editingDevice.is_active,
        role_ids: editingDevice.roles.map((r) => r.id),
      });
    } else {
      form.setData({
        device_name: '',
        ip_address: '',
        is_active: lanEnabled && !quotaFull,
        role_ids: [],
      });
    }
  }, [show, editingDevice]);

  useEffect(() => {
    if (!show) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !form.processing) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [show, form.processing, onClose]);

  if (!show) return null;

  const toggleRole = (roleId: number) => {
    const current = form.data.role_ids;
    if (current.includes(roleId)) {
      form.setData(
        'role_ids',
        current.filter((id) => id !== roleId)
      );
    } else {
      form.setData('role_ids', [...current, roleId]);
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isEdit && editingDevice) {
      form.put(`/settings/lan-devices/${editingDevice.id}`, {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => onClose(),
      });
    } else {
      form.post('/settings/lan-devices', {
        preserveScroll: true,
        preserveState: true,
        onSuccess: () => onClose(),
      });
    }
  };

  const sectionCardCls =
    'sidebar-section-glow rounded-card overflow-hidden flex flex-col shadow-sm legacy:bg-white/85 dark:legacy:bg-white/[0.05] legacy:border legacy:border-slate-300/75 dark:legacy:border-white/[0.12] modern:rounded-none modern:border modern:border-black/15 dark:modern:border-white/15 modern:shadow-none';

  const sectionHeaderCls =
    'px-4 py-3 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center gap-2.5 select-none';

  const sectionBodyCls = 'p-4 flex flex-col gap-3.5';

  const optionTileCls = (selected: boolean) =>
    cn(
      'border rounded-control modern:rounded-none transition-all active:scale-[0.98] cursor-pointer px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm',
      selected
        ? 'bg-primary text-primary-foreground border-primary shadow-sm font-black'
        : 'legacy:bg-white/80 dark:legacy:bg-white/[0.06] legacy:border-slate-300/75 dark:legacy:border-white/15 modern:bg-transparent modern:border-black/15 dark:modern:border-white/15 text-foreground hover:border-primary/50 font-bold'
    );

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex justify-start dir-rtl select-none" dir="rtl">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-foreground/40 dark:bg-background/80 backdrop-blur-md transition-opacity duration-300 animate-in fade-in cursor-pointer"
        onClick={() => !form.processing && onClose()}
      />

      {/* Drawer Panel */}
      <div
        data-drawer-panel
        className="modal-surface-glow relative w-full sm:w-[580px] md:w-[640px] max-w-[95vw] h-full spatial-drawer shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300 cursor-default z-10"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-control modern:rounded-none bg-primary/12 text-primary border border-primary/25 flex items-center justify-center shrink-0">
              {isEdit ? <Pencil className="w-5 h-5" /> : <Plus className="w-5 h-5" />}
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-foreground truncate">
                {isEdit ? `تعديل: ${editingDevice.device_name}` : 'إضافة جهاز شبكة محلية'}
              </h2>
              <p className="hidden sm:block text-xs font-bold text-muted-foreground mt-0.5 truncate">
                {isEdit
                  ? 'تحديث اسم الجهاز، عنوان الـ IP، الحالة، والأدوار المصرح بها'
                  : 'تسجيل جهاز كاشير أو نقطة عمل على الشبكة المحلية (LAN)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={form.processing}
            className="w-9 h-9 rounded-lg modern:rounded-none bg-black/[0.05] dark:bg-white/[0.08] border border-slate-300/60 dark:border-white/[0.1] modern:border-black/15 dark:modern:border-white/15 text-muted-foreground hover:text-foreground flex items-center justify-center transition-all active:scale-90 cursor-pointer shrink-0 disabled:opacity-50"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto p-5 sm:p-6 flex flex-col gap-5 scrollbar-none"
        >
          {/* Section 1: Device Identity */}
          <div className={sectionCardCls}>
            <div className={sectionHeaderCls}>
              <span className="w-9 h-9 rounded-control bg-primary/15 text-primary border border-primary/30 flex items-center justify-center shrink-0">
                <Monitor className="w-4 h-4" />
              </span>
              <h4 className="text-base modern:text-sm font-black text-foreground">
                بيانات الجهاز على الشبكة
              </h4>
            </div>

            <div className={sectionBodyCls}>
              <div className="flex flex-col gap-2">
                <label className="text-xs sm:text-sm font-black text-foreground">
                  اسم الجهاز <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.data.device_name}
                  onChange={(e) => form.setData('device_name', e.target.value)}
                  placeholder="مثال: كاشير الاستقبال، جهاز المخزن..."
                  className="spatial-input h-12 rounded-control px-4 text-base font-bold transition-all"
                />
                {form.errors.device_name && (
                  <p className="text-xs text-destructive font-black">{form.errors.device_name}</p>
                )}
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs sm:text-sm font-black text-foreground">
                  عنوان IP الثابت (IPv4) <span className="text-destructive">*</span>
                </label>
                <input
                  type="text"
                  dir="ltr"
                  required
                  value={form.data.ip_address}
                  onChange={(e) => form.setData('ip_address', e.target.value)}
                  placeholder="192.168.1.11"
                  className="spatial-input h-12 rounded-control px-4 text-base font-black font-mono text-end transition-all"
                />
                <p className="text-xs font-bold text-muted-foreground">
                  أدخل عنوان الـ IP الداخلي للجهاز على الشبكة المحلية (لا يُستخدم 127.0.0.1).
                </p>
                {form.errors.ip_address && (
                  <p className="text-xs text-destructive font-black">{form.errors.ip_address}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Allowed Roles */}
          <div className={sectionCardCls}>
            <div className={sectionHeaderCls}>
              <span className="w-9 h-9 rounded-control bg-primary/15 text-primary border border-primary/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h4 className="text-base modern:text-sm font-black text-foreground">
                  الأدوار المصرح بها على هذا الجهاز
                </h4>
                <p className="text-xs font-bold text-muted-foreground">
                  اتركها فارغة للسماح بجميع الأدوار، أو حدد أدواراً معينة فقط
                </p>
              </div>
            </div>

            <div className={sectionBodyCls}>
              {roles.length === 0 ? (
                <p className="text-xs font-bold text-muted-foreground text-center py-3">
                  لا توجد أدوار مسجلة حالياً
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2.5">
                  {roles.map((role) => {
                    const selected = form.data.role_ids.includes(role.id);
                    const meta = getRoleMeta(role.name);
                    const RoleIcon = meta.icon;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        onClick={() => toggleRole(role.id)}
                        className={optionTileCls(selected)}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <RoleIcon className="w-4 h-4 shrink-0" />
                          <span className="truncate">{meta.shortLabel}</span>
                        </span>
                        {selected && <Check className="w-4 h-4 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
              {form.errors.role_ids && (
                <p className="text-xs text-destructive font-black">{form.errors.role_ids}</p>
              )}
            </div>
          </div>

          {/* Section 3: Activation State */}
          <div className={sectionCardCls}>
            <div className={sectionHeaderCls}>
              <span className="w-9 h-9 rounded-control bg-success/15 text-success border border-success/30 flex items-center justify-center shrink-0">
                <Network className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h4 className="text-base modern:text-sm font-black text-foreground">
                  حالة التفعيل ضمن الباقة
                </h4>
                <p className="text-xs font-bold text-muted-foreground font-number">
                  المفعّل حالياً: {activeDevicesCount} من أصل {lanMaxDevices} جهاز
                </p>
              </div>
            </div>

            <div className={sectionBodyCls}>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={!canActivate}
                  onClick={() => form.setData('is_active', true)}
                  className={cn(
                    optionTileCls(form.data.is_active),
                    !canActivate && 'opacity-45 cursor-not-allowed'
                  )}
                >
                  <span className="inline-flex items-center gap-2">
                    <Power className="w-4 h-4" />
                    <span>مفعّل</span>
                  </span>
                  {form.data.is_active && <Check className="w-4 h-4 shrink-0" />}
                </button>

                <button
                  type="button"
                  onClick={() => form.setData('is_active', false)}
                  className={optionTileCls(!form.data.is_active)}
                >
                  <span className="inline-flex items-center gap-2">
                    <Power className="w-4 h-4" />
                    <span>معطّل (محفوظ)</span>
                  </span>
                  {!form.data.is_active && <Check className="w-4 h-4 shrink-0" />}
                </button>
              </div>

              {!canActivate && (
                <p className="text-xs font-bold text-warning">
                  {!lanEnabled
                    ? 'خدمة الشبكة المحلية معطّلة حالياً في باقتك — يمكنك حفظ الجهاز في وضع معطّل.'
                    : 'الحد الأقصى للأجهزة المفعّلة مكتمل حالياً — يمكنك حفظ الجهاز معطّلاً ثم تعطيل جهاز آخر لتفعيله.'}
                </p>
              )}
            </div>
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => handleSubmit()}
            disabled={form.processing}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'flex-[2] justify-center !h-10 !text-sm gap-1.5 modern:rounded-none modern:shadow-none cursor-pointer disabled:opacity-50'
            )}
          >
            <Check className="w-4 h-4" />
            {form.processing
              ? 'جاري الحفظ...'
              : isEdit
                ? 'حفظ التعديلات'
                : 'إضافة الجهاز'}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={form.processing}
            className={cn(
              buttonVariants({ variant: 'dashboard-secondary', size: 'dashboard' }),
              'flex-1 sm:flex-none sm:w-32 justify-center !h-10 !text-sm modern:rounded-none modern:shadow-none cursor-pointer disabled:opacity-50'
            )}
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
