import type { ChangeEvent } from 'react';
import { SpatialCard } from '@/components/ui/SpatialComponents';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FileText, Printer, QrCode, Store, Type, Upload } from 'lucide-react';
import type { SettingsFormData } from '../types';

interface StoreReceiptFieldsProps {
    data: SettingsFormData;
    errors: Partial<Record<keyof SettingsFormData, string>>;
    previewLogo: string;
    onFieldChange: (field: keyof SettingsFormData, value: string) => void;
    onLogoChange: (e: ChangeEvent<HTMLInputElement>) => void;
}

/**
 * Shared form cards for store identity, receipt header/logo, QR toggle, font size, and policy footer.
 */
export function StoreReceiptFields({
    data,
    errors,
    previewLogo,
    onFieldChange,
    onLogoChange,
}: StoreReceiptFieldsProps) {
    return (
        <>
            {/* Store Header & Identity Card */}
            <SpatialCard
                title="ترويسة وهوية الفاتورة الحرارية"
                icon={<Store className="w-5 h-5 text-primary" />}
                action={
                    <a
                        href="/thermal-receipt"
                        target="_blank"
                        rel="noreferrer"
                        className={cn(
                            buttonVariants({ variant: 'dashboard-soft', size: 'dashboard-xs' }),
                            'cursor-pointer gap-1.5'
                        )}
                    >
                        <Printer className="w-3.5 h-3.5 shrink-0" />
                        <span>فتح الفاتورة الحرارية</span>
                    </a>
                }
            >
                <div className="flex flex-col gap-5">
                    {/* Logo Upload */}
                    <div className="flex flex-col gap-2">
                        <label className="text-xs sm:text-sm font-black text-foreground">
                            شعار المحل الحراري (Receipt Logo)
                        </label>
                        <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 sm:p-4 rounded-xl modern:rounded-none bg-black/[0.02] dark:bg-white/[0.03] modern:bg-transparent border border-slate-300/75 dark:border-white/15 modern:border-black/15 dark:modern:border-white/15">
                            <div className="w-20 h-20 rounded-control bg-white p-2 border border-borderSubtle flex items-center justify-center shrink-0 shadow-xs overflow-hidden">
                                <img
                                    src={previewLogo}
                                    alt="معاينة الشعار"
                                    className="max-w-full max-h-full object-contain"
                                />
                            </div>
                            <div className="flex flex-col gap-2 flex-1 w-full">
                                <label
                                    className={cn(
                                        buttonVariants({
                                            variant: 'dashboard-primary',
                                            size: 'dashboard-sm',
                                        }),
                                        'cursor-pointer gap-2 w-fit'
                                    )}
                                >
                                    <Upload className="w-4 h-4 shrink-0" />
                                    <span>رفع صورة شعار جديدة</span>
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={onLogoChange}
                                        className="hidden"
                                    />
                                </label>
                                <span className="text-xs font-semibold text-muted-foreground">
                                    يُحفظ الشعار تلقائياً في{' '}
                                    <code
                                        className="px-1.5 py-0.5 rounded bg-card border border-borderSubtle font-mono text-[11px]"
                                        dir="ltr"
                                    >
                                        public/images/receipt/
                                    </code>
                                </span>
                                {errors.store_logo_file && (
                                    <span className="text-xs font-bold text-destructive-text">
                                        {errors.store_logo_file}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* QR Toggle & Font Size */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-borderSubtle">
                        <div className="flex flex-col gap-2">
                            <label className="text-xs sm:text-sm font-black text-foreground flex items-center gap-1.5">
                                <QrCode className="w-4 h-4 text-primary shrink-0" />
                                <span>إظهار رمز QR Code بالفاتورة</span>
                            </label>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    onClick={() => onFieldChange('show_qr_code', '1')}
                                    className={cn(
                                        buttonVariants({
                                            variant:
                                                data.show_qr_code === '1'
                                                    ? 'dashboard-success-solid'
                                                    : 'dashboard-secondary',
                                            size: 'dashboard-sm',
                                        }),
                                        'cursor-pointer'
                                    )}
                                >
                                    تفعيل (إظهار)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onFieldChange('show_qr_code', '0')}
                                    className={cn(
                                        buttonVariants({
                                            variant:
                                                data.show_qr_code === '0'
                                                    ? 'dashboard-destructive-solid'
                                                    : 'dashboard-secondary',
                                            size: 'dashboard-sm',
                                        }),
                                        'cursor-pointer'
                                    )}
                                >
                                    إيقاف (إخفاء)
                                </button>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <label className="text-xs sm:text-sm font-black text-foreground flex items-center gap-1.5">
                                <Type className="w-4 h-4 text-primary shrink-0" />
                                <span>حجم الخط الرئيسي (Font Size)</span>
                            </label>
                            <div className="grid grid-cols-4 gap-2">
                                {['9', '10', '11', '12'].map((size) => (
                                    <button
                                        type="button"
                                        key={size}
                                        onClick={() => onFieldChange('receipt_font_size', size)}
                                        className={cn(
                                            buttonVariants({
                                                variant:
                                                    data.receipt_font_size === size
                                                        ? 'dashboard-primary'
                                                        : 'dashboard-secondary',
                                                size: 'dashboard-sm',
                                            }),
                                            'cursor-pointer font-number px-2'
                                        )}
                                    >
                                        {size}px
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Store Name & Subname */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs sm:text-sm font-black text-foreground">
                                اسم المحل الرئيسي (Store Name)
                            </label>
                            <input
                                type="text"
                                value={data.store_name}
                                onChange={(e) => onFieldChange('store_name', e.target.value)}
                                placeholder="مثال: تاجوري للعطور الفاخرة"
                                className="spatial-input h-11 rounded-control px-4 text-sm font-bold w-full"
                            />
                            {errors.store_name && (
                                <span className="text-xs font-bold text-destructive-text">
                                    {errors.store_name}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-col gap-1.5">
                            <label className="text-xs sm:text-sm font-black text-foreground">
                                الاسم الإنجليزي / الفرعي (Subname)
                            </label>
                            <input
                                type="text"
                                value={data.store_subname}
                                onChange={(e) => onFieldChange('store_subname', e.target.value)}
                                placeholder="مثال: TAQNIYA CLOUD POS"
                                className="spatial-input h-11 rounded-control px-4 text-sm font-bold w-full"
                                dir="ltr"
                            />
                            {errors.store_subname && (
                                <span className="text-xs font-bold text-destructive-text">
                                    {errors.store_subname}
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Store Details */}
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs sm:text-sm font-black text-foreground">
                            وصف المكان، العنوان وهواتف الاتصال (Store Details)
                        </label>
                        <textarea
                            rows={3}
                            value={data.store_details}
                            onChange={(e) => onFieldChange('store_details', e.target.value)}
                            placeholder="مثال: طرابلس - شارع الجرابة | هاتف: 091-2345678"
                            className="spatial-input rounded-control p-3.5 text-sm font-bold w-full resize-none leading-relaxed"
                        />
                        {errors.store_details && (
                            <span className="text-xs font-bold text-destructive-text">
                                {errors.store_details}
                            </span>
                        )}
                    </div>
                </div>
            </SpatialCard>

            {/* Footer & Policy Settings Card */}
            <SpatialCard
                title="تذييل الفاتورة، رسالة الشكر والسياسات"
                icon={<FileText className="w-5 h-5 text-info" />}
            >
                <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs sm:text-sm font-black text-foreground">
                            نص الشكر والترحيب بالزبون (Thank You Note)
                        </label>
                        <input
                            type="text"
                            value={data.thank_you_message}
                            onChange={(e) => onFieldChange('thank_you_message', e.target.value)}
                            placeholder="مثال: شكراً لزيارتكم! نتمنى لكم يوماً معطراً"
                            className="spatial-input h-11 rounded-control px-4 text-sm font-bold w-full"
                        />
                        {errors.thank_you_message && (
                            <span className="text-xs font-bold text-destructive-text">
                                {errors.thank_you_message}
                            </span>
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <label className="text-xs sm:text-sm font-black text-foreground">
                            شروط الاستبدال، الإرجاع وتنبيهات السلامة (Policy Notes)
                        </label>
                        <textarea
                            rows={4}
                            value={data.policy_notes}
                            onChange={(e) => onFieldChange('policy_notes', e.target.value)}
                            placeholder="أدخل الشروط والسياسات الخاصة بالمحل..."
                            className="spatial-input rounded-control p-3.5 text-sm font-bold w-full resize-none leading-relaxed"
                        />
                        {errors.policy_notes && (
                            <span className="text-xs font-bold text-destructive-text">
                                {errors.policy_notes}
                            </span>
                        )}
                    </div>
                </div>
            </SpatialCard>
        </>
    );
}
