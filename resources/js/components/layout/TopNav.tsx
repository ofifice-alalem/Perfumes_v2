import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Moon, Sun, LogOut, X, Check, Wallet, Layers, ChevronDown, Settings, User as UserIcon } from 'lucide-react';
import { Link, usePage } from '@inertiajs/react';
import { ZoomControl } from '@/components/ui/ZoomControl';
import type { VisualTheme } from '@/hooks/useVisualTheme';

interface TopNavProps {
  isDark: boolean;
  onToggleTheme: () => void;
  pageTitle?: string;
  visualTheme?: VisualTheme;
  onToggleVisualTheme?: () => void;
  showVisualThemeSwitcher?: boolean;
  onOpenSidebar?: () => void;
}

const ROLE_LABELS: Record<string, string> = {
  'super-admin': 'مدير عام',
  admin: 'مدير',
  saler: 'بائع',
  cashier: 'أمين صندوق',
};

export function TopNav({
  isDark,
  onToggleTheme,
  pageTitle,
  visualTheme,
  onToggleVisualTheme,
  showVisualThemeSwitcher = false,
  onOpenSidebar,
}: TopNavProps) {
  const { auth, globalPaymentMethods = [] } = usePage().props as any;
  const userName: string = auth?.user?.name || 'مستخدم';
  const userRoles: string[] = Array.isArray(auth?.user?.roles) ? auth.user.roles : [];
  const primaryRoleLabel = ROLE_LABELS[userRoles[0]] || 'مستخدم النظام';
  const canAccessSettings = userRoles.includes('super-admin') || userRoles.includes('admin');
  const initial = userName.charAt(0);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [defaultPaymentId, setDefaultPaymentId] = useState<string>('');

  useEffect(() => {
    const syncDefault = () => {
      const saved = localStorage.getItem('defaultPaymentMethodId');
      if (saved && globalPaymentMethods.find((m: any) => String(m.id) === saved)) {
        setDefaultPaymentId(saved);
      } else if (globalPaymentMethods.length > 0) {
        setDefaultPaymentId(String(globalPaymentMethods[0].id));
      } else {
        setDefaultPaymentId('');
      }
    };

    syncDefault();

    window.addEventListener('defaultPaymentMethodChanged', syncDefault);
    return () => window.removeEventListener('defaultPaymentMethodChanged', syncDefault);
  }, [globalPaymentMethods]);

  useEffect(() => {
    if (defaultPaymentId) {
      localStorage.setItem('defaultPaymentMethodId', defaultPaymentId);
    }
  }, [defaultPaymentId]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const selectedPaymentName =
    globalPaymentMethods.find((m: any) => String(m.id) === defaultPaymentId)?.name || 'بطاقة';

  return (
    <header className="flex justify-between items-center gap-2 mb-3 lg:mb-3 shrink-0 modern:bg-transparent modern:border-b modern:border-borderSubtle modern:px-3 modern:lg:px-4 modern:py-2 modern:-mx-3 modern:-mt-3 modern:md:-mx-4 modern:md:-mt-4 modern:lg:-mx-4 modern:lg:-mt-3 modern:mb-4">
      <div className="hidden lg:block">
        {pageTitle && (
          <p className="text-sm font-bold text-muted-foreground tracking-widest uppercase modern:text-xs modern:font-extrabold modern:text-foreground modern:tracking-normal">
            {pageTitle}
          </p>
        )}
      </div>

      <div className="flex items-center gap-1.5 md:gap-3 w-full lg:w-auto justify-between lg:justify-end modern:gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          {onOpenSidebar && (
            <button
              type="button"
              onClick={onOpenSidebar}
              aria-label="فتح القائمة"
              className="lg:hidden w-9 h-9 shrink-0 flex items-center justify-center transition-all cursor-pointer active:scale-95 rounded-control bg-primary/12 text-primary border border-primary/25 hover:bg-primary hover:text-primary-foreground shadow-sm modern:rounded-none modern:bg-transparent modern:text-foreground modern:border-borderSubtle modern:shadow-none modern:hover:border-primary modern:hover:text-primary"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          )}
          {/* Default Payment Selector Button */}
          <button
            type="button"
            onClick={() => setShowPaymentModal(true)}
            className="flex items-center gap-1.5 sm:gap-2 h-9 lg:h-11 px-2.5 sm:px-4 rounded-control border border-primary/30 bg-card text-foreground hover:border-primary/60 transition-all font-black text-xs lg:text-sm shrink-0 shadow-sm active:scale-95 cursor-pointer modern:h-9 modern:px-2.5 modern:sm:px-3 modern:border modern:border-borderSubtle modern:bg-transparent modern:hover:border-primary modern:shadow-none modern:text-xs modern:font-bold"
            title="طريقة الدفع الافتراضية"
          >
            <Wallet className="w-4 h-4 text-primary shrink-0" />
            <span className="text-muted-foreground font-bold hidden sm:inline">الدفع الافتراضي:</span>
            <span className="font-black text-primary truncate max-w-[92px] sm:max-w-none">{selectedPaymentName}</span>
          </button>
        </div>

        {/* Payment Selection Modal */}
        {showPaymentModal &&
          typeof document !== 'undefined' &&
          createPortal(
            <div
              onClick={() => setShowPaymentModal(false)}
              className="fixed inset-0 z-overlay flex items-center justify-center p-4 bg-foreground/40 dark:bg-background/80 backdrop-blur-sm animate-fadeIn cursor-pointer dir-rtl"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="bg-card rounded-card border border-borderSubtle p-6 sm:p-8 w-full max-w-xl shadow-2xl flex flex-col gap-6 cursor-default modern:p-6"
              >
                <div className="flex items-center justify-between border-b border-borderSubtle pb-5 modern:pb-4">
                  <div className="flex items-center gap-3.5">
                    <div className="w-14 h-14 rounded-control bg-primary/10 border border-primary/25 flex items-center justify-center text-primary shrink-0 modern:w-11 modern:h-11">
                      <Wallet className="w-7 h-7 modern:w-5 modern:h-5" />
                    </div>
                    <div className="flex flex-col">
                      <h3 className="text-xl sm:text-2xl font-black text-foreground modern:text-lg">
                        طريقة الدفع الافتراضية
                      </h3>
                      <p className="text-xs sm:text-sm font-bold text-muted-foreground">
                        اختر طريقة الدفع التي ترغب بتطبيقها تلقائياً
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPaymentModal(false)}
                    className="w-11 h-11 rounded-control bg-surface-elevated border border-borderSubtle hover:border-primary/40 flex items-center justify-center text-muted-foreground hover:text-foreground transition-all cursor-pointer active:scale-95 modern:w-9 modern:h-9"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {globalPaymentMethods.map((m: any, idx: number) => {
                    const isSelected = defaultPaymentId === String(m.id);
                    const isOddLast =
                      globalPaymentMethods.length % 2 === 1 && idx === globalPaymentMethods.length - 1;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setDefaultPaymentId(String(m.id));
                          setShowPaymentModal(false);
                        }}
                        className={`flex items-center justify-between h-20 modern:h-14 px-6 modern:px-4 rounded-control border-2 font-black text-lg modern:text-sm transition-all cursor-pointer active:scale-95 ${
                          isOddLast ? 'sm:col-span-2' : ''
                        } ${
                          isSelected
                            ? 'border-primary bg-primary text-primary-foreground shadow-lg ring-4 ring-primary/15 modern:ring-2 modern:shadow-none'
                            : 'border-borderSubtle bg-surface-subtle text-foreground hover:border-primary/50 hover:bg-primary/5 shadow-sm modern:shadow-none'
                        }`}
                      >
                        <span className="truncate">{m.name}</span>
                        {isSelected ? (
                          <div className="w-8 h-8 modern:w-6 modern:h-6 rounded-badge bg-primary-foreground/20 flex items-center justify-center shrink-0">
                            <Check className="w-5 h-5 modern:w-4 modern:h-4 text-primary-foreground stroke-[3]" />
                          </div>
                        ) : (
                          <div className="w-8 h-8 modern:w-6 modern:h-6 rounded-badge border-2 border-borderSubtle bg-card shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>,
            document.body
          )}

        <div className="flex items-center gap-1.5 sm:gap-3 modern:gap-1.5">
          {showVisualThemeSwitcher && onToggleVisualTheme && (
            <button
              type="button"
              onClick={onToggleVisualTheme}
              className="h-9 px-2.5 sm:px-3 rounded-control border border-borderSubtle bg-card modern:bg-transparent text-foreground hover:border-primary/50 flex items-center gap-1.5 text-[11px] sm:text-xs font-bold transition-all cursor-pointer shrink-0"
              title="تبديل الثيم البصري (حديث / كلاسيكي)"
            >
              <Layers className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-primary" />
              <span>{visualTheme === 'modern' ? 'حديث' : 'كلاسيكي'}</span>
            </button>
          )}
          <ZoomControl className="hidden lg:flex" />

          <button
            type="button"
            onClick={onToggleTheme}
            className="w-9 h-9 lg:w-12 lg:h-12 rounded-badge modern:w-9 modern:h-9 modern:rounded-control modern:border modern:border-borderSubtle modern:bg-transparent modern:hover:border-primary/50 bg-primary/10 hover:bg-primary/20 text-primary flex items-center justify-center transition-all hover:scale-105 modern:hover:scale-100 active:scale-95 shrink-0"
            title={isDark ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
          >
            {isDark ? (
              <Sun className="w-4 h-4 lg:w-5 lg:h-5 text-warning" />
            ) : (
              <Moon className="w-4 h-4 lg:w-5 lg:h-5 text-primary" />
            )}
          </button>

          {/* User Profile & Account Switcher Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className={`h-9 w-9 md:w-auto lg:h-12 md:px-2.5 rounded-badge modern:h-9 modern:w-9 md:modern:w-auto md:modern:px-2.5 modern:rounded-control border border-primary/25 modern:border-borderSubtle bg-primary/10 modern:bg-transparent hover:border-primary/50 flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0 ${
                dropdownOpen ? 'border-primary ring-2 ring-primary/20' : ''
              }`}
              title="حساب المستخدم"
            >
              <span className="w-7 h-7 rounded-badge modern:w-6 modern:h-6 bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                <UserIcon className="w-4 h-4 modern:w-3.5 modern:h-3.5" />
              </span>
              <span className="hidden md:inline text-xs font-extrabold text-foreground max-w-[110px] truncate">
                {userName}
              </span>
              <ChevronDown
                className={`hidden md:inline w-3.5 h-3.5 text-muted-foreground transition-transform duration-200 ${
                  dropdownOpen ? 'rotate-180 text-primary' : ''
                }`}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute left-0 top-full mt-2 w-64 bg-card rounded-card shadow-2xl border border-borderSubtle overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
                {/* User Identity Card */}
                <div className="p-3.5 bg-surface-subtle border-b border-borderSubtle flex items-center gap-3">
                  <div className="w-10 h-10 rounded-control bg-primary/15 text-primary border border-primary/25 flex items-center justify-center font-black text-base shrink-0">
                    {initial}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-foreground truncate">{userName}</p>
                    <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-badge bg-primary/10 text-primary border border-primary/20 text-[10px] font-bold">
                      <UserIcon className="w-3 h-3" />
                      <span>{primaryRoleLabel}</span>
                    </span>
                  </div>
                </div>

                {/* Account Actions */}
                <div className="p-2 flex flex-col gap-1">
                  {canAccessSettings && (
                    <Link
                      href="/settings"
                      onClick={() => setDropdownOpen(false)}
                      className="w-full flex items-center justify-between px-3 py-2 text-xs font-bold text-foreground hover:bg-surface-elevated rounded-control transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Settings className="w-4 h-4 text-primary" />
                        <span>إعدادات النظام والمظهر</span>
                      </span>
                    </Link>
                  )}

                  <Link
                    href="/logout"
                    method="post"
                    as="button"
                    className="w-full flex items-center justify-between px-3 py-2 text-xs font-extrabold text-destructive bg-destructive/10 hover:bg-destructive hover:text-destructive-foreground rounded-control transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <LogOut className="w-4 h-4" />
                      <span>تغيير المستخدم / تسجيل الخروج</span>
                    </span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
