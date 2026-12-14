import { createPortal } from 'react-dom';
import { Droplets, Package, Scale, Sparkles, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface SaleTypeOption {
    label: string;
    badge: string;
    description?: string;
    icon?: string;
}

interface SaleTypeModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (saleType: string) => void;
    options: SaleTypeOption[];
    title: string;
}

function getSaleTypeIcon(badge: string) {
    switch (badge) {
        case 'unit_decant':
            return <Droplets className="w-5 h-5" />;
        case 'full_bottle':
            return <Package className="w-5 h-5" />;
        case 'unit_based':
            return <Scale className="w-5 h-5" />;
        default:
            return <Sparkles className="w-5 h-5" />;
    }
}

export function SaleTypeModal({ isOpen, onClose, onSelect, options, title }: SaleTypeModalProps) {
    if (!isOpen || typeof document === 'undefined') return null;

    const handleSelect = (badge: string) => {
        onSelect(badge);
        onClose();
    };

    return createPortal(
        <div
            className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/65 p-4 backdrop-blur-md animate-in fade-in duration-200"
            onClick={onClose}
            dir="rtl"
        >
            <div
                className="w-full max-w-md overflow-hidden rounded-card border border-borderSubtle bg-card shadow-2xl animate-in zoom-in-95 duration-200"
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="flex items-center justify-between border-b border-borderSubtle bg-surface-subtle px-5 py-4">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-9 w-9 items-center justify-center rounded-control border border-primary/25 bg-primary/15 text-primary">
                            <Sparkles className="h-4 w-4" />
                        </div>
                        <h3 className="text-base font-black text-foreground sm:text-lg">{title}</h3>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        title="إغلاق"
                        className={cn(
                            buttonVariants({ variant: 'dashboard-soft', size: 'icon' }),
                            'h-9 w-9 cursor-pointer rounded-full'
                        )}
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                {/* Options */}
                <div className="p-5">
                    <div className="flex flex-col gap-3">
                        {options.map((option) => (
                            <button
                                key={option.badge}
                                type="button"
                                onClick={() => handleSelect(option.badge)}
                                className="group w-full cursor-pointer rounded-card border-2 border-borderSubtle bg-surface-subtle p-4 text-right transition-all hover:border-primary/60 hover:bg-primary/5 active:scale-[0.98]"
                            >
                                <div className="flex items-center gap-3.5">
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-control border border-primary/25 bg-primary/15 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                                        {getSaleTypeIcon(option.badge)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="text-base font-black text-foreground transition-colors group-hover:text-primary">
                                            {option.label}
                                        </div>
                                        {option.description && (
                                            <div className="mt-0.5 text-xs font-semibold text-muted-foreground">
                                                {option.description}
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-borderSubtle transition-all group-hover:border-primary">
                                        <div className="h-2.5 w-2.5 rounded-full bg-primary opacity-0 transition-all group-hover:opacity-100" />
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}
