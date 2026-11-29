import React, { useState } from 'react';
import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { downloadExport, ExportFormat } from '@/lib/exportDownload';

interface ExportButtonProps {
    href: string;
    format: ExportFormat;
    label?: string;
    title?: string;
    className?: string;
    disabled?: boolean;
    hideLabelOnMobile?: boolean;
}

export const ExportButton: React.FC<ExportButtonProps> = ({
    href,
    format,
    label,
    title,
    className,
    disabled = false,
    hideLabelOnMobile = true,
}) => {
    const [downloading, setDownloading] = useState(false);

    const defaultLabel = format === 'excel' ? 'تصدير إكسيل' : 'تصدير PDF';
    const text = label ?? defaultLabel;

    const defaultClass =
        format === 'excel'
            ? 'h-12 px-5 rounded-[16px] bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500 hover:text-white border-2 border-emerald-500/30 font-black text-base flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer disabled:opacity-50 disabled:pointer-events-none'
            : 'h-12 px-5 rounded-[16px] bg-rose-500/15 text-rose-700 dark:text-rose-300 hover:bg-rose-500 hover:text-white border-2 border-rose-500/30 font-black text-base flex items-center gap-2 transition-all active:scale-95 shadow-sm cursor-pointer disabled:opacity-50 disabled:pointer-events-none';

    const handleClick = async () => {
        if (downloading || disabled) return;
        setDownloading(true);
        try {
            await downloadExport(href, { format });
        } finally {
            setDownloading(false);
        }
    };

    const Icon = format === 'excel' ? FileSpreadsheet : FileText;

    return (
        <button
            type="button"
            onClick={handleClick}
            disabled={disabled || downloading}
            className={className ?? defaultClass}
            title={title ?? text}
        >
            {downloading ? (
                <Loader2 className="w-5 h-5 animate-spin shrink-0" />
            ) : (
                <Icon className="w-5 h-5 shrink-0" />
            )}
            <span className={hideLabelOnMobile ? 'hidden sm:inline' : ''}>
                {downloading ? 'جاري التصدير...' : text}
            </span>
        </button>
    );
};
