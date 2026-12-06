import React, { useState } from 'react';
import { FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { downloadExport, ExportFormat } from '@/lib/exportDownload';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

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

    const defaultClass = cn(
        buttonVariants({
            variant: format === 'excel' ? 'dashboard-success' : 'dashboard-destructive',
            size: 'dashboard-sm',
        }),
        'cursor-pointer whitespace-nowrap'
    );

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
