import { FormEvent, useState } from 'react';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { AdminFlashAlert } from '@/components/admin';
import { ArrowRight, Cloud, Network, Plus, Power, Trash2 } from 'lucide-react';

interface RoleOption {
    id: number;
    name: string;
}

interface LanDeviceItem {
    id: number;
    device_name: string;
    ip_address: string;
    is_active: boolean;
    roles: RoleOption[];
}

interface Props {
    devices: LanDeviceItem[];
    roles: RoleOption[];
    lanEnabled: boolean;
    lanMaxDevices: number;
    activeDevicesCount: number;
    hasSubscription: boolean;
}

export default function LanDevicesSettings({
    devices,
    roles,
    lanEnabled,
    lanMaxDevices,
    activeDevicesCount,
}: Props) {
    const { props } = usePage<{ flash?: { success?: string; error?: string } }>();
    const [editingId, setEditingId] = useState<number | null>(null);

    const form = useForm({
        device_name: '',
        ip_address: '',
        is_active: true,
        role_ids: [] as number[],
    });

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

    const startEdit = (device: LanDeviceItem) => {
        setEditingId(device.id);
        form.setData({
            device_name: device.device_name,
            ip_address: device.ip_address,
            is_active: device.is_active,
            role_ids: device.roles.map((r) => r.id),
        });
    };

    const resetForm = () => {
        setEditingId(null);
        form.reset();
        form.setData({ device_name: '', ip_address: '', is_active: true, role_ids: [] });
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editingId !== null) {
            form.put(`/settings/lan-devices/${editingId}`, {
                preserveScroll: true,
                onSuccess: () => resetForm(),
            });
        } else {
            form.post('/settings/lan-devices', {
                preserveScroll: true,
                onSuccess: () => resetForm(),
            });
        }
    };

    const handleToggleActive = (device: LanDeviceItem) => {
        router.put(
            `/settings/lan-devices/${device.id}`,
            {
                device_name: device.device_name,
                ip_address: device.ip_address,
                is_active: !device.is_active,
                role_ids: device.roles.map((r) => r.id),
            },
            { preserveScroll: true }
        );
    };

    const handleDelete = (device: LanDeviceItem) => {
        if (!window.confirm(`حذف الجهاز "${device.device_name}" (${device.ip_address})؟`)) return;
        router.delete(`/settings/lan-devices/${device.id}`, { preserveScroll: true });
    };

    return (
        <AppShell pageTitle="أجهزة الشبكة المحلية (LAN)">
            <Head title="أجهزة الشبكة المحلية (LAN)" />

            <div className="flex flex-col gap-5 pb-16 lg:pb-6" dir="rtl">
                <AdminFlashAlert flash={props.flash} />

                <SpatialCard hideHeader>
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-control bg-info/15 border border-info/25 text-info flex items-center justify-center shrink-0">
                                <Network className="w-6 h-6" />
                            </div>
                            <div>
                                <h1 className="text-xl font-black text-foreground">
                                    أجهزة الشبكة المحلية (LAN) والأدوار
                                </h1>
                                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                                    تحديد عناوين الـ IP الثابتة لأجهزة الكاشير والأدوار المسموحة لكل جهاز — يعمل 100% أوفلاين دون إنترنت
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-3 py-1.5 rounded-control border border-borderSubtle text-xs font-bold">
                                الأجهزة المفعّلة: {activeDevicesCount} / {lanMaxDevices}
                            </span>
                            <Link
                                href="/settings/subscription"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50"
                            >
                                <Cloud className="w-4 h-4" />
                                <span>الاشتراك السحابي</span>
                            </Link>
                            <Link
                                href="/settings"
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50"
                            >
                                <ArrowRight className="w-4 h-4" />
                                <span>رجوع</span>
                            </Link>
                        </div>
                    </div>
                </SpatialCard>

                {!lanEnabled && (
                    <div className="rounded-control border border-destructive/40 bg-destructive/10 p-4 text-xs font-bold text-destructive">
                        خدمة الشبكة المحلية (LAN) معطّلة في باقتك الحالية. يبقى الجهاز الرئيسي (localhost) عاملاً بلا قيود.
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    <div className="lg:col-span-5">
                        <SpatialCard hideHeader>
                            <h2 className="text-base font-black mb-3">
                                {editingId !== null ? 'تعديل جهاز LAN' : 'إضافة جهاز جديد'}
                            </h2>
                            <form onSubmit={handleSubmit} className="space-y-3">
                                <div>
                                    <label className="block text-xs font-bold mb-1">اسم الجهاز *</label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="مثال: كاشير 1"
                                        value={form.data.device_name}
                                        onChange={(e) => form.setData('device_name', e.target.value)}
                                        className="w-full rounded-control border border-borderSubtle bg-background px-3 py-2 text-sm"
                                    />
                                    {form.errors.device_name && (
                                        <p className="text-xs text-destructive mt-1">{form.errors.device_name}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold mb-1">عنوان IP الثابت *</label>
                                    <input
                                        type="text"
                                        dir="ltr"
                                        required
                                        placeholder="192.168.1.11"
                                        value={form.data.ip_address}
                                        onChange={(e) => form.setData('ip_address', e.target.value)}
                                        className="w-full rounded-control border border-borderSubtle bg-background px-3 py-2 text-sm font-mono text-end"
                                    />
                                    {form.errors.ip_address && (
                                        <p className="text-xs text-destructive mt-1">{form.errors.ip_address}</p>
                                    )}
                                </div>

                                <div>
                                    <label className="block text-xs font-bold mb-1.5">
                                        الأدوار المسموحة (اتركها فارغة للسماح بكل الأدوار)
                                    </label>
                                    <div className="flex flex-wrap gap-2">
                                        {roles.map((role) => (
                                            <label
                                                key={role.id}
                                                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-control border border-borderSubtle text-xs cursor-pointer"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={form.data.role_ids.includes(role.id)}
                                                    onChange={() => toggleRole(role.id)}
                                                />
                                                <span>{role.name}</span>
                                            </label>
                                        ))}
                                    </div>
                                </div>

                                <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={form.data.is_active}
                                        onChange={(e) => form.setData('is_active', e.target.checked)}
                                    />
                                    <span>الجهاز مفعّل</span>
                                </label>

                                <div className="flex items-center gap-2 pt-2">
                                    <button
                                        type="submit"
                                        disabled={form.processing}
                                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-control bg-primary text-primary-foreground text-xs font-bold disabled:opacity-50"
                                    >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>{editingId !== null ? 'حفظ التعديل' : 'إضافة الجهاز'}</span>
                                    </button>
                                    {editingId !== null && (
                                        <button
                                            type="button"
                                            onClick={resetForm}
                                            className="px-3 py-2 rounded-control border border-borderSubtle text-xs font-bold"
                                        >
                                            إلغاء
                                        </button>
                                    )}
                                </div>
                            </form>
                        </SpatialCard>
                    </div>

                    <div className="lg:col-span-7">
                        <SpatialCard hideHeader>
                            <h2 className="text-base font-black mb-3">الأجهزة المسجّلة ({devices.length})</h2>
                            {devices.length === 0 ? (
                                <p className="text-xs text-muted-foreground py-8 text-center">
                                    لا توجد أجهزة مسجّلة بعد. الجهاز الرئيسي (localhost) يعمل دائماً بلا قيود.
                                </p>
                            ) : (
                                <div className="divide-y divide-borderSubtle">
                                    {devices.map((device, index) => (
                                        <div
                                            key={device.id}
                                            className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                        >
                                            <div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="text-[11px] font-mono font-bold px-1.5 py-0.5 rounded border border-borderSubtle text-muted-foreground">
                                                        #{index + 1}
                                                    </span>
                                                    <span className="font-bold text-sm">{device.device_name}</span>
                                                    <span dir="ltr" className="font-mono text-xs px-2 py-0.5 rounded bg-muted">
                                                        {device.ip_address}
                                                    </span>
                                                    <span
                                                        className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                                                            device.is_active
                                                                ? 'bg-success/15 text-success'
                                                                : 'bg-muted text-muted-foreground'
                                                        }`}
                                                    >
                                                        {device.is_active ? 'مفعّل' : 'معطّل'}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-muted-foreground mt-1">
                                                    الأدوار:{' '}
                                                    {device.roles.length > 0
                                                        ? device.roles.map((r) => r.name).join('، ')
                                                        : 'جميع الأدوار'}
                                                </p>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleActive(device)}
                                                    disabled={!device.is_active && (!lanEnabled || activeDevicesCount >= lanMaxDevices)}
                                                    title={
                                                        !device.is_active && activeDevicesCount >= lanMaxDevices
                                                            ? 'أطفئ جهازاً آخر أولاً لتفعيل هذا الجهاز ضمن حد الباقة'
                                                            : device.is_active
                                                              ? 'تعطيل الجهاز مؤقتاً'
                                                              : 'تفعيل الجهاز'
                                                    }
                                                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-control border text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed ${
                                                        device.is_active
                                                            ? 'border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10'
                                                            : 'border-success/40 text-success hover:bg-success/10'
                                                    }`}
                                                >
                                                    <Power className="w-3.5 h-3.5" />
                                                    <span>{device.is_active ? 'تعطيل' : 'تفعيل'}</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => startEdit(device)}
                                                    className="px-3 py-1.5 rounded-control border border-borderSubtle text-xs font-bold hover:bg-muted/50"
                                                >
                                                    تعديل
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(device)}
                                                    className="p-1.5 rounded-control border border-destructive/30 text-destructive hover:bg-destructive/10"
                                                    title="حذف"
                                                >
                                                    <Trash2 className="w-3.5 h-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </SpatialCard>
                    </div>
                </div>
            </div>
        </AppShell>
    );
}
