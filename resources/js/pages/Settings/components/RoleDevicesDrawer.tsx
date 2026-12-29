import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Globe,
  Monitor,
  Pencil,
  Plus,
  Power,
  ShieldCheck,
  WifiOff,
  X,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { getRoleMeta } from '@/pages/Users/types';
import type { LanDeviceItem, RoleOption } from './LanDeviceFormDrawer';

interface RoleDevicesDrawerProps {
  role: RoleOption | null;
  devices: LanDeviceItem[];
  allDevices: LanDeviceItem[];
  lanEnabled: boolean;
  lanMaxDevices: number;
  activeDevicesCount: number;
  togglingId: number | null;
  onClose: () => void;
  onToggleActive: (device: LanDeviceItem) => void;
  onEditDevice: (device: LanDeviceItem) => void;
  onAddDevice: () => void;
}

export const RoleDevicesDrawer: React.FC<RoleDevicesDrawerProps> = ({
  role,
  devices,
  allDevices,
  lanEnabled,
  lanMaxDevices,
  activeDevicesCount,
  togglingId,
  onClose,
  onToggleActive,
  onEditDevice,
  onAddDevice,
}) => {
  useEffect(() => {
    if (!role) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [role, onClose]);

  if (!role) return null;

  const meta = getRoleMeta(role.name);
  const RoleIcon = meta.icon;

  // Devices that permit this role (dedicated first, then open to all roles; active first)
  const matchingDevices = devices
    .filter((d) => d.roles.length === 0 || d.roles.some((r) => r.id === role.id))
    .sort((a, b) => {
      if (a.is_active !== b.is_active) return a.is_active ? -1 : 1;
      const aDedicated = a.roles.some((r) => r.id === role.id) ? 1 : 0;
      const bDedicated = b.roles.some((r) => r.id === role.id) ? 1 : 0;
      if (aDedicated !== bDedicated) return bDedicated - aDedicated;
      return a.id - b.id;
    });

  const activeCount = matchingDevices.filter((d) => d.is_active).length;

  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex justify-start dir-rtl touch-manipulation select-none"
      dir="rtl"
    >
      {/* Backdrop — matching RecentInvoicesDrawer */}
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-md transition-opacity duration-300 animate-in fade-in cursor-pointer"
        onClick={onClose}
      />

      {/* Drawer Content */}
      <div className="modal-surface-glow relative w-full sm:w-[540px] md:w-[600px] max-w-[98vw] h-full spatial-drawer shadow-2xl border-l border-slate-300/75 dark:border-white/[0.12] modern:border-black/15 dark:modern:border-white/15 flex flex-col z-10 transition-transform duration-300 animate-in slide-in-from-right">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={cn(
                'w-10 h-10 rounded-control modern:rounded-none border flex items-center justify-center shrink-0',
                meta.iconCls
              )}
            >
              <RoleIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-foreground flex items-center gap-2 flex-wrap">
                <span className="truncate">{meta.shortLabel}</span>
                <span className="px-2 py-0.5 rounded-md modern:rounded-none bg-black/[0.06] dark:bg-white/[0.1] text-muted-foreground text-xs font-bold font-number tabular-nums shrink-0">
                  {activeCount} / {matchingDevices.length}
                </span>
              </h2>
              <p className="hidden sm:block text-xs text-muted-foreground font-bold mt-0.5 truncate">
                الأجهزة المصرح لها بالدخول بصلاحية «{meta.shortLabel}»
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg modern:rounded-none bg-black/[0.05] dark:bg-white/[0.08] border border-slate-300/60 dark:border-white/[0.1] modern:border-black/15 dark:modern:border-white/15 text-muted-foreground hover:text-foreground flex items-center justify-center transition-all cursor-pointer shrink-0"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* List Container — matching RecentInvoicesDrawer */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5 touch-pan-y">
          {matchingDevices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-muted-foreground text-center px-4">
              <Monitor className="w-16 h-16 stroke-1 mb-4 opacity-40" />
              <span className="font-black text-lg text-foreground">
                لا توجد أجهزة مسجّلة لهذا الدور حالياً
              </span>
              <span className="text-xs sm:text-sm font-bold text-muted-foreground mt-1 max-w-sm">
                يمكنك إضافة جهاز جديد وتحديد دور «{meta.shortLabel}» له مباشرة من الزر بالأسفل.
              </span>
            </div>
          ) : (
            matchingDevices.map((device) => {
              const slotNumber = allDevices.findIndex((d) => d.id === device.id) + 1;
              const isDedicated = device.roles.some((r) => r.id === role.id);
              const toggleDisabled =
                togglingId === device.id ||
                (!device.is_active && (!lanEnabled || activeDevicesCount >= lanMaxDevices));

              const rolesSummary =
                device.roles.length > 0
                  ? device.roles.map((r) => getRoleMeta(r.name).shortLabel).join(' • ')
                  : 'مفتوح لجميع الأدوار';

              return (
                <div
                  key={device.id}
                  className={cn(
                    'p-4 sm:p-5 rounded-card bg-surface-subtle border border-borderSubtle shadow-xs hover:border-primary/50 transition-all space-y-3.5',
                    !device.is_active && 'opacity-80'
                  )}
                >
                  {/* Top Row: Slot Badge + Device Name | IP Pill (matching RecentInvoicesDrawer) */}
                  <div className="flex items-center justify-between gap-2.5 pb-3 border-b border-borderSubtle flex-wrap">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="px-3 py-1 rounded-control bg-primary text-primary-foreground font-number font-black text-sm shrink-0">
                        #{slotNumber}
                      </span>
                      <span className="text-sm sm:text-base font-black text-foreground flex items-center gap-1.5 truncate">
                        <Monitor className="w-4 h-4 text-primary shrink-0" />
                        <span className="truncate">{device.device_name}</span>
                      </span>
                    </div>

                    <div
                      dir="ltr"
                      className="flex items-center gap-1.5 text-xs font-black text-foreground bg-card px-3 py-1 rounded-control border border-borderSubtle font-mono shrink-0"
                    >
                      <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>{device.ip_address}</span>
                    </div>
                  </div>

                  {/* Middle Row: Roles Summary | Status Pill (matching RecentInvoicesDrawer) */}
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <div className="flex items-center gap-2 text-muted-foreground min-w-0">
                      <ShieldCheck
                        className={cn(
                          'w-4 h-4 shrink-0',
                          isDedicated ? 'text-primary' : 'text-success'
                        )}
                      />
                      <div className="min-w-0">
                        <span className="font-bold line-clamp-1 text-foreground">
                          {rolesSummary}
                        </span>
                        <span className="text-[11px] font-bold text-muted-foreground block">
                          {isDedicated ? 'مخصص لهذا الدور' : 'يسمح بدخول جميع الأدوار'}
                        </span>
                      </div>
                    </div>

                    <div
                      className={cn(
                        'text-sm sm:text-base font-black shrink-0 px-3 py-1 rounded-control border flex items-center gap-1.5',
                        device.is_active
                          ? 'text-success bg-success/10 border-success/25'
                          : 'text-muted-foreground bg-card border-borderSubtle'
                      )}
                    >
                      {device.is_active ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <WifiOff className="w-4 h-4 shrink-0" />
                      )}
                      <span>{device.is_active ? 'مفعّل' : 'معطّل'}</span>
                    </div>
                  </div>

                  {/* Action Buttons — chunky h-12 2-button grid (matching RecentInvoicesDrawer) */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onToggleActive(device)}
                      disabled={toggleDisabled}
                      title={
                        !device.is_active && activeDevicesCount >= lanMaxDevices
                          ? 'أطفئ جهازاً آخر أولاً لتفعيل هذا الجهاز ضمن حد الباقة'
                          : undefined
                      }
                      className={cn(
                        buttonVariants({
                          variant: device.is_active ? 'dashboard-warning' : 'dashboard-primary',
                          size: 'dashboard',
                        }),
                        'w-full h-12 modern:h-12 rounded-control legacy:rounded-control cursor-pointer gap-2 disabled:opacity-45 disabled:cursor-not-allowed'
                      )}
                    >
                      <Power className="w-4 h-4" />
                      <span>{device.is_active ? 'تعطيل مؤقت' : 'تفعيل فوري'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onEditDevice(device);
                      }}
                      className={cn(
                        buttonVariants({ variant: 'dashboard-soft', size: 'dashboard' }),
                        'w-full h-12 modern:h-12 rounded-control legacy:rounded-control cursor-pointer gap-2'
                      )}
                    >
                      <Pencil className="w-4 h-4 text-primary" />
                      <span>تعديل الجهاز</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-300/75 dark:border-white/[0.1] modern:border-black/10 dark:modern:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <span className="text-xs text-muted-foreground font-bold tabular-nums">
            السعة: <span className="font-number text-foreground font-black">{activeDevicesCount} / {lanMaxDevices}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              onAddDevice();
            }}
            className={cn(
              buttonVariants({ variant: 'dashboard-primary', size: 'dashboard' }),
              'cursor-pointer whitespace-nowrap !h-9 sm:!h-10 !px-4 !text-xs sm:!text-sm gap-1.5 modern:rounded-none modern:shadow-none'
            )}
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>إضافة جهاز</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
