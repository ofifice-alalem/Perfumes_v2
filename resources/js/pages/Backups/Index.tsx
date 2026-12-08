import { useMemo, useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import { AppShell } from '@/components/layout/AppShell';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { DeleteModal } from '@/components/ui/DeleteModal';
import { AdminFlashAlert } from '@/components/admin';
import { buttonVariants } from '@/components/ui/button';
import { formatQuantity } from '@/lib/formatters';
import { cn } from '@/lib/utils';
import {
    Clock,
    Database,
    Download,
    FileText,
    Plus,
    RotateCcw,
    Search,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import { CreateBackupModal } from './components/CreateBackupModal';
import { RestoreBackupModal } from './components/RestoreBackupModal';
import { UploadBackupModal } from './components/UploadBackupModal';
import type { BackupItem } from './types';

interface Props {
    backups: BackupItem[];
    flash?: { success?: string; error?: string };
}

function fmtDate(v: string | null): string {
    return v || '—';
}

export default function BackupsIndex({ backups, flash: propFlash }: Props) {
    const pageProps = usePage().props as {
        flash?: { success?: string; error?: string };
    };
    const flash = propFlash ?? pageProps.flash;

    const [showCreate, setShowCreate] = useState(false);
    const [showUpload, setShowUpload] = useState(false);
    const [restoreTarget, setRestoreTarget] = useState<BackupItem | null>(null);
    const [searchQuery, setSearchQuery] = useState('');

    const newestFilename = backups[0]?.filename ?? null;

    const filteredBackups = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) {
            return backups;
        }
        return backups.filter(
            (b) =>
                b.filename.toLowerCase().includes(q) ||
                (b.note ?? '').toLowerCase().includes(q) ||
                (b.date ?? '').toLowerCase().includes(q)
        );
    }, [backups, searchQuery]);

    return (
        <AppShell pageTitle="النسخ الاحتياطية">
            <Head title="النسخ الاحتياطية" />

            <div className="flex flex-col gap-5 modern:gap-4 pb-20 lg:pb-6 select-none" dir="rtl">
                <AdminFlashAlert flash={flash} />

                {/* Top Header */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                            <div className="w-14 h-14 modern:w-10 modern:h-10 rounded-control bg-primary/15 border legacy:border-2 border-primary/30 text-primary flex items-center justify-center shrink-0 shadow-sm modern:shadow-none">
                                <Database className="w-7 h-7 modern:w-5 modern:h-5" />
                            </div>

                            <div className="min-w-0">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                    <h1 className="text-2xl sm:text-3xl modern:text-2xl font-black text-foreground tracking-tight truncate">
                                        النسخ الاحتياطية
                                    </h1>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-primary/15 text-primary border border-primary/25 font-number">
                                        {formatQuantity(backups.length)} نسخة
                                    </span>
                                </div>
                                <p className="text-sm modern:text-xs sm:modern:text-sm font-semibold text-muted-foreground mt-0.5 truncate">
                                    إنشاء واستعادة وتحميل نسخ قاعدة البيانات الاحتياطية وحفظ الملاحظات
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => setShowUpload(true)}
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-soft',
                                        size: 'dashboard',
                                    }),
                                    'cursor-pointer whitespace-nowrap gap-2'
                                )}
                            >
                                <Upload className="w-4 h-4 shrink-0" />
                                <span>رفع نسخة (.zip)</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => setShowCreate(true)}
                                className={cn(
                                    buttonVariants({
                                        variant: 'dashboard-primary',
                                        size: 'dashboard',
                                    }),
                                    'cursor-pointer whitespace-nowrap gap-2'
                                )}
                            >
                                <Plus className="w-4 h-4 shrink-0" />
                                <span>إنشاء نسخة احتياطية</span>
                            </button>
                        </div>
                    </div>
                </SpatialCard>

                {/* Backups Archive Table & Mobile List */}
                <SpatialCard hideHeader>
                    <div className="flex flex-col gap-5">
                        {/* Section Bar + Search */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b legacy:border-black/10 dark:legacy:border-white/10 modern:border-borderSubtle pb-4">
                            <div className="flex items-center gap-2.5">
                                <h2 className="text-base sm:text-lg font-black text-foreground">
                                    أرشيف النسخ المحفوظة
                                </h2>
                                {searchQuery.trim() !== '' && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-badge text-xs font-black bg-surface-subtle text-muted-foreground border border-borderSubtle font-number">
                                        {formatQuantity(filteredBackups.length)} من{' '}
                                        {formatQuantity(backups.length)}
                                    </span>
                                )}
                            </div>

                            <div className="relative w-full sm:w-80">
                                <Search className="w-4 h-4 text-muted-foreground absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                <input
                                    type="text"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="بحث باسم الملف أو التاريخ أو الملاحظة..."
                                    className="spatial-input h-10 rounded-control pr-10 pl-9 text-sm font-bold w-full"
                                />
                                {searchQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setSearchQuery('')}
                                        aria-label="مسح البحث"
                                        className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-1 cursor-pointer"
                                    >
                                        <X className="w-3.5 h-3.5" />
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Content */}
                        {backups.length === 0 ? (
                            <div className="py-12 px-4 flex flex-col items-center justify-center gap-3 text-center">
                                <div className="w-16 h-16 modern:w-12 modern:h-12 rounded-control bg-surface-subtle border border-borderSubtle flex items-center justify-center text-muted-foreground">
                                    <Database className="w-7 h-7 modern:w-5 modern:h-5 opacity-60" />
                                </div>
                                <div>
                                    <p className="text-base font-black text-foreground">
                                        لا توجد نسخ احتياطية مسجلة بعد
                                    </p>
                                    <p className="text-xs font-semibold text-muted-foreground mt-1">
                                        اضغط على &quot;إنشاء نسخة احتياطية&quot; لحفظ لقطة كاملة
                                        لبيانات النظام
                                    </p>
                                </div>
                            </div>
                        ) : filteredBackups.length === 0 ? (
                            <div className="py-12 px-4 flex flex-col items-center justify-center gap-2 text-center">
                                <Search className="w-8 h-8 text-muted-foreground opacity-60" />
                                <p className="text-base font-black text-foreground">
                                    لا توجد نتائج مطابقة للبحث
                                </p>
                                <p className="text-xs font-semibold text-muted-foreground">
                                    جرّب كلمة بحث أخرى أو امسح حقل البحث
                                </p>
                            </div>
                        ) : (
                            <>
                                {/* Desktop Table */}
                                <div className="hidden md:block overflow-x-auto rounded-control border border-borderSubtle">
                                    <table className="w-full text-right border-collapse">
                                        <thead>
                                            <tr className="bg-surface-subtle border-b border-borderSubtle text-xs font-black text-muted-foreground">
                                                <th className="p-3.5 whitespace-nowrap">
                                                    اسم الملف
                                                </th>
                                                <th className="p-3.5 whitespace-nowrap">
                                                    تاريخ ووقت الإنشاء
                                                </th>
                                                <th className="p-3.5 whitespace-nowrap">
                                                    حجم الملف
                                                </th>
                                                <th className="p-3.5">الملاحظات والبيان</th>
                                                <th className="p-3.5 text-center whitespace-nowrap">
                                                    الإجراءات
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-borderSubtle text-sm font-bold">
                                            {filteredBackups.map((backup) => {
                                                const isNewest =
                                                    backup.filename === newestFilename;

                                                return (
                                                    <tr
                                                        key={backup.filename}
                                                        className="hover:bg-primary/[0.04] transition-colors align-middle"
                                                    >
                                                        <td className="p-3.5">
                                                            <div className="flex items-center gap-2.5 flex-wrap">
                                                                <span
                                                                    className="font-black text-foreground font-number break-all"
                                                                    dir="ltr"
                                                                >
                                                                    {backup.filename}
                                                                </span>
                                                                {isNewest && (
                                                                    <span className="inline-flex items-center px-2 py-0.5 rounded-badge text-[11px] font-black bg-success/15 text-success border border-success/30 shrink-0">
                                                                        الأحدث
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </td>

                                                        <td className="p-3.5 whitespace-nowrap">
                                                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-badge bg-surface-subtle border border-borderSubtle text-xs font-bold text-foreground font-number">
                                                                <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                                                                <span dir="ltr">
                                                                    {fmtDate(backup.date)}
                                                                </span>
                                                            </span>
                                                        </td>

                                                        <td className="p-3.5 whitespace-nowrap">
                                                            <span
                                                                className="text-sm font-black text-foreground font-number"
                                                                dir="ltr"
                                                            >
                                                                {backup.size}
                                                            </span>
                                                        </td>

                                                        <td className="p-3.5 max-w-md">
                                                            {backup.note ? (
                                                                <div className="p-2.5 rounded-control bg-surface-subtle border border-borderSubtle text-xs font-semibold text-foreground leading-relaxed break-words whitespace-pre-wrap flex items-start gap-2">
                                                                    <FileText className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                                                                    <span>{backup.note}</span>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs font-semibold text-muted-foreground/75">
                                                                    لا توجد ملاحظة مدونة
                                                                </span>
                                                            )}
                                                        </td>

                                                        <td className="p-3.5 whitespace-nowrap">
                                                            <div className="flex items-center justify-center gap-2">
                                                                <a
                                                                    href={`/backups/download/${encodeURIComponent(backup.filename)}`}
                                                                    title="تحميل النسخة"
                                                                    className={cn(
                                                                        buttonVariants({
                                                                            variant:
                                                                                'dashboard-soft',
                                                                            size: 'dashboard-xs',
                                                                        }),
                                                                        'cursor-pointer gap-1.5'
                                                                    )}
                                                                >
                                                                    <Download className="w-3.5 h-3.5 shrink-0" />
                                                                    <span>تحميل</span>
                                                                </a>

                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setRestoreTarget(backup)
                                                                    }
                                                                    title="استعادة هذه النسخة"
                                                                    className={cn(
                                                                        buttonVariants({
                                                                            variant:
                                                                                'dashboard-warning',
                                                                            size: 'dashboard-xs',
                                                                        }),
                                                                        'cursor-pointer gap-1.5'
                                                                    )}
                                                                >
                                                                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                                                    <span>استعادة</span>
                                                                </button>

                                                                <DeleteModal
                                                                    title="حذف النسخة الاحتياطية"
                                                                    subtitle="تأكيد حذف ملف النسخة من التخزين"
                                                                    badge={backup.filename}
                                                                    description={`هل أنت متأكد من حذف ملف النسخة الاحتياطية "${backup.filename}" نهائياً؟`}
                                                                    onConfirm={() =>
                                                                        router.delete(
                                                                            `/backups/${encodeURIComponent(backup.filename)}`,
                                                                            { preserveScroll: true }
                                                                        )
                                                                    }
                                                                    trigger={
                                                                        <button
                                                                            type="button"
                                                                            title="حذف الملف"
                                                                            className={cn(
                                                                                buttonVariants({
                                                                                    variant:
                                                                                        'dashboard-destructive',
                                                                                    size: 'dashboard-xs',
                                                                                }),
                                                                                'cursor-pointer gap-1.5'
                                                                            )}
                                                                        >
                                                                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                                                                            <span>حذف</span>
                                                                        </button>
                                                                    }
                                                                />
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                                {/* Mobile Cards View */}
                                <div className="flex flex-col gap-3.5 md:hidden">
                                    {filteredBackups.map((backup) => {
                                        const isNewest = backup.filename === newestFilename;

                                        return (
                                            <div
                                                key={backup.filename}
                                                className="rounded-control border legacy:border-2 border-borderSubtle bg-surface-subtle p-4 flex flex-col gap-3.5"
                                            >
                                                <div className="flex items-start justify-between gap-2 border-b border-borderSubtle pb-3">
                                                    <div className="flex flex-col gap-1 min-w-0">
                                                        <span
                                                            className="font-black text-foreground text-sm break-all font-number text-right"
                                                            dir="ltr"
                                                        >
                                                            {backup.filename}
                                                        </span>
                                                        <span className="text-xs font-bold text-muted-foreground flex items-center gap-1.5 font-number">
                                                            <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                                                            <span dir="ltr">
                                                                {fmtDate(backup.date)}
                                                            </span>
                                                        </span>
                                                    </div>

                                                    {isNewest && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-badge text-[11px] font-black bg-success/15 text-success border border-success/30 shrink-0">
                                                            الأحدث
                                                        </span>
                                                    )}
                                                </div>

                                                <div className="flex items-center justify-between text-xs font-bold bg-card p-2.5 rounded-control border border-borderSubtle">
                                                    <span className="text-muted-foreground">
                                                        حجم الملف
                                                    </span>
                                                    <span
                                                        className="font-black text-foreground font-number"
                                                        dir="ltr"
                                                    >
                                                        {backup.size}
                                                    </span>
                                                </div>

                                                {backup.note ? (
                                                    <div className="p-3 rounded-control bg-card border border-borderSubtle flex flex-col gap-1">
                                                        <span className="text-[11px] font-black text-primary flex items-center gap-1">
                                                            <FileText className="w-3.5 h-3.5 shrink-0" />
                                                            <span>ملاحظة النسخة</span>
                                                        </span>
                                                        <p className="text-xs font-semibold text-foreground leading-relaxed break-words whitespace-pre-wrap">
                                                            {backup.note}
                                                        </p>
                                                    </div>
                                                ) : (
                                                    <p className="text-xs font-semibold text-muted-foreground/75 px-1">
                                                        لا توجد ملاحظة مدونة
                                                    </p>
                                                )}

                                                <div className="grid grid-cols-3 gap-2 pt-1">
                                                    <a
                                                        href={`/backups/download/${encodeURIComponent(backup.filename)}`}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant: 'dashboard-soft',
                                                                size: 'dashboard-sm',
                                                            }),
                                                            'cursor-pointer gap-1.5'
                                                        )}
                                                    >
                                                        <Download className="w-3.5 h-3.5 shrink-0" />
                                                        <span>تحميل</span>
                                                    </a>

                                                    <button
                                                        type="button"
                                                        onClick={() => setRestoreTarget(backup)}
                                                        className={cn(
                                                            buttonVariants({
                                                                variant: 'dashboard-warning',
                                                                size: 'dashboard-sm',
                                                            }),
                                                            'cursor-pointer gap-1.5'
                                                        )}
                                                    >
                                                        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                                                        <span>استعادة</span>
                                                    </button>

                                                    <DeleteModal
                                                        title="حذف النسخة الاحتياطية"
                                                        subtitle="تأكيد حذف ملف النسخة من التخزين"
                                                        badge={backup.filename}
                                                        description={`هل أنت متأكد من حذف ملف النسخة الاحتياطية "${backup.filename}" نهائياً؟`}
                                                        onConfirm={() =>
                                                            router.delete(
                                                                `/backups/${encodeURIComponent(backup.filename)}`,
                                                                { preserveScroll: true }
                                                            )
                                                        }
                                                        wrapperClassName="w-full"
                                                        trigger={
                                                            <button
                                                                type="button"
                                                                className={cn(
                                                                    buttonVariants({
                                                                        variant:
                                                                            'dashboard-destructive',
                                                                        size: 'dashboard-sm',
                                                                    }),
                                                                    'w-full cursor-pointer gap-1.5'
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
                            </>
                        )}
                    </div>
                </SpatialCard>
            </div>

            {showCreate && <CreateBackupModal onClose={() => setShowCreate(false)} />}
            {showUpload && <UploadBackupModal onClose={() => setShowUpload(false)} />}
            {restoreTarget && (
                <RestoreBackupModal
                    backup={restoreTarget}
                    onClose={() => setRestoreTarget(null)}
                />
            )}
        </AppShell>
    );
}
