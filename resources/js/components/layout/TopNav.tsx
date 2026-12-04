import { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Moon, Sun, Plus, LogOut, X, Check, Wallet, Layers } from 'lucide-react';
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
}

export function TopNav({
  isDark,
  onToggleTheme,
  pageTitle,
  visualTheme,
  onToggleVisualTheme,
  showVisualThemeSwitcher = false,
}: TopNavProps) {
  const { auth, globalPaymentMethods = [] } = usePage().props as any;
  const userName = auth?.user?.name || 'مستخدم';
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

  const selectedPaymentName = globalPaymentMethods.find((m: any) => String(m.id) === defaultPaymentId)?.name || 'بطاقة';

  return (
    <header className="flex justify-between items-center mb-2.5 lg:mb-3 shrink-0">
      <div className="hidden sm:block">
        {pageTitle && (
          <p className="text-sm font-bold text-slate-400 dark:text-white/40 tracking-widest uppercase">
            {pageTitle}
          </p>
        )}
      </div>

      <div className="flex items-center gap-3 md:gap-4 w-full sm:w-auto justify-between sm:justify-end">
        
        {/* Default Payment Selector Button */}
        <button 
            onClick={() => setShowPaymentModal(true)}
            className="flex items-center gap-2 h-10 lg:h-11 px-4 sm:px-5 rounded-[16px] sm:rounded-[18px] modern:rounded-control border-2 border-primary/30 bg-white dark:bg-slate-800 text-slate-800 dark:text-white hover:border-primary/60 transition-all font-black text-xs lg:text-sm shrink-0 shadow-md active:scale-95 cursor-pointer"
            title="طريقة الدفع الافتراضية"
        >
          <Wallet className="w-4 h-4 sm:w-5 sm:h-5 text-primary shrink-0" />
          <span className="text-slate-500 dark:text-white/60 font-bold hidden sm:inline">الدفع الافتراضي:</span>
          <span className="font-black text-primary dark:text-primary-light">{selectedPaymentName}</span>
        </button>

        {/* Payment Selection Modal */}
        {showPaymentModal && typeof document !== 'undefined' && createPortal(
          <div 
            onClick={() => setShowPaymentModal(false)}
            className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn cursor-pointer dir-rtl"
          >
            <div 
              onClick={e => e.stopPropagation()}
              className="bg-white dark:bg-[#181824] rounded-[32px] border border-slate-200 dark:border-white/10 p-6 sm:p-8 w-full max-w-xl shadow-2xl flex flex-col gap-6 cursor-default"
            >
              
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-200/80 dark:border-white/10 pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-[22px] bg-primary/10 dark:bg-primary/15 border border-primary/20 flex items-center justify-center text-primary shrink-0">
                    <Wallet className="w-7 h-7" />
                  </div>
                  <div className="flex flex-col">
                    <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">طريقة الدفع الافتراضية</h3>
                    <p className="text-xs sm:text-sm font-bold text-slate-500 dark:text-white/50">اختر طريقة الدفع التي ترغب بتطبيقها تلقائياً</p>
                  </div>
                </div>
                <button 
                  onClick={() => setShowPaymentModal(false)}
                  className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/20 flex items-center justify-center text-slate-600 dark:text-white/70 transition-all cursor-pointer active:scale-95"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Options Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {globalPaymentMethods.map((m: any, idx: number) => {
                  const isSelected = defaultPaymentId === String(m.id);
                  const isOddLast = globalPaymentMethods.length % 2 === 1 && idx === globalPaymentMethods.length - 1;
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        setDefaultPaymentId(String(m.id));
                        setShowPaymentModal(false);
                      }}
                      className={`flex items-center justify-between h-20 px-6 rounded-[22px] border-2 font-black text-lg transition-all cursor-pointer active:scale-95 ${
                        isOddLast ? 'sm:col-span-2' : ''
                      } ${
                        isSelected
                          ? 'border-primary bg-primary text-white shadow-lg shadow-primary/25 ring-4 ring-primary/15'
                          : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 text-slate-800 dark:text-white hover:border-primary/50 hover:bg-primary/5 shadow-sm'
                      }`}
                    >
                      <span className="truncate">{m.name}</span>
                      {isSelected ? (
                        <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                          <Check className="w-5 h-5 text-white stroke-[3]" />
                        </div>
                      ) : (
                        <div className="w-8 h-8 rounded-full border-2 border-slate-300 dark:border-white/20 bg-white dark:bg-transparent shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}

        {/* Quick Actions */}
        <Link
          href="/invoices/create"
          className="flex items-center gap-2 h-12 lg:h-14 px-5 sm:px-6 rounded-[18px] sm:rounded-[22px] modern:rounded-control modern:h-10 bg-primary text-white hover:bg-primary/90 transition-all font-black text-sm lg:text-base modern:text-xs shrink-0 shadow-lg shadow-primary/25 active:scale-95"
        >
          <Plus className="w-5 h-5 lg:w-6 lg:h-6" />
          <span className="hidden sm:inline">فاتورة جديدة</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          {showVisualThemeSwitcher && onToggleVisualTheme && (
            <button
              type="button"
              onClick={onToggleVisualTheme}
              className="h-10 px-3 rounded-control border border-borderSubtle bg-card text-foreground hover:border-primary/40 flex items-center gap-1.5 text-xs font-bold transition-all cursor-pointer shrink-0"
              title="تبديل الثيم البصري (حديث / كلاسيكي)"
            >
              <Layers className="w-4 h-4 text-primary" />
              <span>{visualTheme === 'modern' ? 'حديث' : 'كلاسيكي'}</span>
            </button>
          )}
          <ZoomControl className="flex" />

          <button onClick={onToggleTheme} className="w-12 h-12 lg:w-14 lg:h-14 rounded-full modern:w-10 modern:h-10 modern:rounded-control bg-primary/10 hover:bg-primary/20 text-primary flex items-center justify-center transition-all hover:scale-105 active:scale-95 shrink-0">
            {isDark ? <Sun className="w-5 h-5 lg:w-6 lg:h-6 text-amber-400" /> : <Moon className="w-5 h-5 lg:w-6 lg:h-6 text-primary" />}
          </button>

          {/* User Profile Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button 
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="w-12 h-12 lg:w-14 lg:h-14 rounded-full modern:w-10 modern:h-10 modern:rounded-control border-2 border-primary/20 overflow-hidden shrink-0 bg-primary/10 flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95"
            >
              <span className="text-primary font-black text-base lg:text-lg">{initial}</span>
            </button>
            
            {dropdownOpen && (
              <div className="absolute left-0 top-full mt-2 w-48 bg-white dark:bg-[#1a1a24] rounded-2xl shadow-xl border border-slate-200 dark:border-white/10 overflow-hidden z-50">
                <div className="p-3 border-b border-slate-100 dark:border-white/5">
                  <p className="text-sm font-bold text-slate-800 dark:text-white truncate">{userName}</p>
                </div>
                <div className="p-2">
                  <Link
                    href="/logout"
                    method="post"
                    as="button"
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm font-bold text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-xl transition-colors text-right"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>تسجيل الخروج</span>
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
