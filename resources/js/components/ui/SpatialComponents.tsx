import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { DraggableOnScreenKeyboard } from './DraggableOnScreenKeyboard';
import { matchesSearchText, normalizeSearchText } from '@/lib/textUtils';

export function SpatialCard({
  title,
  icon,
  children,
  action,
  headerDot = true,
  hideHeader = false,
  transparent = false,
  className = "",
}: {
  title?: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  headerDot?: boolean;
  hideHeader?: boolean;
  transparent?: boolean;
  className?: string;
}) {
  return (
    <div className={`spatial-card ${transparent ? 'transparent' : ''} ${className}`}>
      <div className="p-4 lg:p-6 modern:p-4 flex flex-col h-full">
        {!hideHeader && title && (
          <div className="flex items-center justify-between mb-6 modern:mb-3.5 modern:pb-3 modern:border-b modern:border-borderSubtle">
            <div className="flex items-center gap-3 modern:gap-2">
              {headerDot && <span className="w-2 h-2 rounded-full bg-primary" />}
              {icon && <div className="text-muted-foreground modern:text-primary">{icon}</div>}
              <h2 className="text-[17px] modern:text-sm font-bold modern:font-black text-foreground tracking-wide modern:tracking-normal transition-colors">
                {title}
              </h2>
            </div>
            {action && <div>{action}</div>}
          </div>
        )}
        <div className="flex-1 flex flex-col">{children}</div>
      </div>
    </div>
  );
}

export function ModernInput({
  label,
  type = 'text',
  placeholder,
  className = '',
  value,
  onChange,
}: {
  label: string;
  type?: string;
  placeholder?: string;
  className?: string;
  value?: string;
  onChange?: (v: string) => void;
}) {
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {label && (
        <label className="text-xs font-bold text-foreground/80 uppercase tracking-widest">
          {label}
        </label>
      )}
      <input
        type={type}
        placeholder={placeholder}
        {...(value !== undefined ? { value } : {})}
        onChange={(e) => onChange?.(e.target.value)}
        className="spatial-input h-14 rounded-[20px] px-5 text-[15px] font-bold w-full"
      />
    </div>
  );
}

// Virtual Keyboard and Text Utilities Re-exports
export { DraggableOnScreenKeyboard } from './DraggableOnScreenKeyboard';
export type { DraggableOnScreenKeyboardProps } from './DraggableOnScreenKeyboard';

export {
  normalizeSearchText,
  stripAl,
  levenshteinDistance,
  matchesSearchText,
} from '@/lib/textUtils';

export function ModernSelect({
  label,
  options,
  className = '',
  placeholder = 'اختر...',
  onSelect,
  defaultValue = '',
  value,
  allowFreeText = false,
  enableVirtualKeyboard = true,
}: {
  label: string;
  options: string[] | { label: string; meta?: string; badge?: string; price?: string; searchKey?: string }[];
  className?: string;
  placeholder?: string;
  onSelect?: (value: string) => void;
  defaultValue?: string;
  value?: string;
  allowFreeText?: boolean;
  enableVirtualKeyboard?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState(value !== undefined ? value : defaultValue);
  const [search, setSearch] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (value !== undefined) {
      setSelected(value);
    }
  }, [value]);

  const normalized = (options as (string | { label: string; meta?: string; badge?: string; price?: string; searchKey?: string })[]).map((o) =>
    typeof o === 'string' ? { label: o, meta: undefined, badge: undefined, price: undefined, searchKey: undefined } : o
  );

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (isMobile) return;
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as Element).closest('[data-dropdown-portal]')) {
        setIsOpen(false); setSearch(''); setShowKeyboard(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [isMobile]);

  useEffect(() => {
    if (isOpen) setTimeout(() => searchRef.current?.focus(), 50);
    else { setSearch(''); setShowKeyboard(false); }
  }, [isOpen]);

  const filtered = normalized.filter((o) => {
    return matchesSearchText(search, o.label, o.searchKey);
  });

  const optionsList = (size: 'sm' | 'lg') => (
    <ul className={`overflow-y-auto p-2.5 modern:p-2 notranslate ${size === 'sm' ? 'max-h-[520px] sm:max-h-[600px] modern:max-h-[300px]' : 'flex-1'}`} translate="no">
      {allowFreeText && search && (
        <div key="freetext_entry">
          <li
            onClick={() => { setSelected(search); onSelect?.(search); setIsOpen(false); setSearch(''); setShowKeyboard(false); }}
            className={`flex items-center gap-3 px-4 modern:px-3 rounded-control cursor-pointer font-black modern:font-bold transition-all duration-150 ${size === 'lg' ? 'py-4.5 text-[17px]' : 'py-4 text-[16px]'} modern:py-2.5 modern:text-sm text-primary hover:bg-primary/10`}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            البحث عن "{search}"
          </li>
          {filtered.length > 0 && <div className="h-px bg-borderSubtle my-2 modern:my-1 mx-3 modern:mx-1" />}
        </div>
      )}
      {filtered.length === 0 ? (
        (!allowFreeText || !search) ? <li className="px-4 py-6 modern:py-4 text-center text-base modern:text-sm font-bold text-muted-foreground">لا توجد نتائج</li> : null
      ) : (
        filtered.map((opt, idx) => {
          const itemKey = `${opt.label}__${opt.searchKey ?? ''}__${idx}`;
          const isSelected = selected === opt.label;
          return (
            <div key={itemKey}>
              <li
                onClick={() => { setSelected(opt.label); onSelect?.(opt.label); setIsOpen(false); setSearch(''); setShowKeyboard(false); }}
                className={`flex items-center justify-between gap-4 modern:gap-2.5 px-6 py-5 modern:px-3 modern:py-2.5 rounded-control cursor-pointer font-black modern:font-bold transition-all duration-150 text-xl sm:text-2xl modern:text-[15px] min-h-[76px] modern:min-h-0 ${isSelected ? 'bg-primary text-primary-foreground shadow-lg modern:shadow-none' : 'text-foreground hover:bg-surface-elevated'}`}
              >
                <div className="flex items-center gap-3.5 modern:gap-2.5 min-w-0 flex-1">
                  <span className={`shrink-0 rounded-full modern:rounded-badge border-2 flex items-center justify-center transition-all ${size === 'lg' ? 'w-7 h-7' : 'w-6 h-6'} modern:w-5 modern:h-5 ${isSelected ? 'border-primary-foreground bg-primary-foreground/25' : 'border-borderSubtle bg-card'}`}>
                    {isSelected && (
                      <svg width="12" height="12" viewBox="0 0 10 10" fill="none">
                        <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                  {opt.badge && (
                    <span className={`text-sm sm:text-base modern:text-xs font-bold shrink-0 px-3 py-1 modern:px-2 modern:py-0.5 rounded-badge ${isSelected ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-primary/10 text-primary border border-primary/20'}`}>
                      {opt.badge}
                    </span>
                  )}
                  <span className="leading-snug truncate font-black modern:font-bold text-xl sm:text-2xl modern:text-[15px]">{opt.label}</span>
                </div>
                <div className="flex items-center gap-3 modern:gap-2 shrink-0">
                  {opt.price && (
                    <span className={`text-xl sm:text-3xl modern:text-xs font-number font-black px-4 py-2 modern:px-2.5 modern:py-1 rounded-control ${isSelected ? 'bg-primary-foreground/25 text-primary-foreground' : 'bg-success/15 text-success border border-success/30 shadow-sm modern:shadow-none'}`}>
                      {opt.price}
                    </span>
                  )}
                  {opt.meta && (
                    <span className={`text-lg sm:text-2xl modern:text-xs font-black shrink-0 px-4 py-2 modern:px-2.5 modern:py-1 rounded-control ${isSelected ? 'bg-primary-foreground/25 text-primary-foreground' : 'bg-warning/15 text-warning border border-warning/30 shadow-sm modern:shadow-none'}`}>{opt.meta}</span>
                  )}
                </div>
              </li>
              {idx < filtered.length - 1 && <div className="h-px bg-borderSubtle my-1.5 modern:my-0.5 mx-1" />}
            </div>
          );
        })
      )}
    </ul>
  );

  const searchInputHeader = (
    <div className="flex flex-col notranslate" translate="no">
      <div className="flex items-center gap-3 modern:gap-2 p-3.5 modern:p-2.5">
        <div className="relative flex-1">
          <svg className="absolute right-4 modern:right-3 top-1/2 -translate-y-1/2 w-5 h-5 modern:w-4 modern:h-4 text-muted-foreground pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
          </svg>
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث سريع..."
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            translate="no"
            className="notranslate w-full rounded-control pr-12 modern:pr-9 pl-4 modern:pl-3 bg-surface-subtle border border-borderSubtle focus:border-primary font-bold text-foreground placeholder:text-muted-foreground outline-none transition-all h-16 sm:h-20 modern:h-10 text-base sm:text-lg modern:text-sm"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                if (allowFreeText && search) {
                  setSelected(search);
                  onSelect?.(search);
                  setIsOpen(false);
                  setSearch('');
                  setShowKeyboard(false);
                } else if (filtered.length > 0) {
                  const s = search.toLowerCase().trim();
                  const sNorm = normalizeSearchText(search);
                  const exactMatch = filtered.find((o) => {
                    const sk = o.searchKey ? o.searchKey.toLowerCase().trim() : '';
                    const l = o.label.toLowerCase().trim();
                    const lNorm = normalizeSearchText(o.label);
                    return (sk && sk === s) || l === s || lNorm === sNorm;
                  });
                  const topMatch = exactMatch || (filtered.length === 1 ? filtered[0] : null);

                  if (topMatch) {
                    setSelected(topMatch.label);
                    onSelect?.(topMatch.label);
                    setIsOpen(false);
                    setSearch('');
                    setShowKeyboard(false);
                  }
                }
              }
            }}
          />
        </div>
        {enableVirtualKeyboard && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowKeyboard(!showKeyboard);
            }}
            className={`h-16 sm:h-20 modern:h-10 px-5 sm:px-7 modern:px-3 rounded-control border-2 modern:border flex items-center gap-2.5 modern:gap-1.5 font-black modern:font-bold text-base sm:text-lg modern:text-xs transition-all shrink-0 cursor-pointer shadow-lg modern:shadow-none active:scale-95 ${
              showKeyboard
                ? 'bg-warning text-warning-foreground border-warning'
                : 'bg-warning/15 hover:bg-warning/25 text-warning border-warning/35'
            }`}
            title="لوحة مفاتيح الشاشة"
          >
            <svg className="w-7 h-7 modern:w-4 modern:h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="2" /><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M7 16h10" />
            </svg>
            <span className="inline">لوحة المفاتيح</span>
          </button>
        )}
      </div>

      {/* Virtual Touch Keyboard Component */}
      {showKeyboard && (
        <DraggableOnScreenKeyboard
          value={search}
          onKeyPress={(char) => setSearch((prev) => prev + char)}
          onBackspace={() => setSearch((prev) => prev.slice(0, -1))}
          onClear={() => setSearch('')}
          onSpace={() => setSearch((prev) => prev + ' ')}
          onClose={() => setShowKeyboard(false)}
        />
      )}
    </div>
  );

  return (
    <div className={`flex flex-col gap-2 modern:gap-1.5 ${className}`} ref={ref}>
      {label && <label className="text-xs modern:text-sm font-bold text-foreground uppercase tracking-widest modern:tracking-normal">{label}</label>}
      <div className="relative">
        <div ref={triggerRef}
          onClick={() => {
            if (!isOpen && !isMobile && triggerRef.current) {
              const rect = triggerRef.current.getBoundingClientRect();
              const drawerEl = triggerRef.current.closest('[data-drawer], .max-w-lg, .shadow-2xl, [role="dialog"]');
              let width: number;
              let left: number;

              if (drawerEl) {
                const drawerRect = drawerEl.getBoundingClientRect();
                width = drawerRect.width - 40;
                left = drawerRect.left + 20;
              } else {
                width = Math.max(rect.width, 300);
                left = rect.left;
                if (left + width > window.innerWidth - 10) {
                  left = Math.max(10, window.innerWidth - width - 10);
                }
              }

              let top = rect.bottom + 8;
              if (top + 380 > window.innerHeight && rect.top > 300) {
                top = Math.max(10, rect.top - 390);
              }

              setDropdownPos({ top, left, width });
            }
            setIsOpen(!isOpen);
          }}
          className={`spatial-input h-16 sm:h-20 modern:h-11 rounded-control px-5 sm:px-6 modern:px-3.5 text-base sm:text-lg modern:text-[15px] font-black modern:font-bold w-full flex items-center justify-between gap-2 cursor-pointer select-none border-2 modern:border transition-all ${isOpen ? 'ring-2 ring-primary/40 border-primary bg-card shadow-lg modern:shadow-none' : 'hover:border-primary/40'}`}
        >
          <span className={`truncate ${selected ? 'text-foreground' : 'text-muted-foreground'}`}>{selected || placeholder}</span>
          <div className="text-muted-foreground transition-transform duration-300 shrink-0" style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
          </div>
        </div>

        {isOpen && !isMobile && dropdownPos && createPortal(
          <div data-dropdown-portal style={{ position: 'fixed', top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width, zIndex: 1000000 }}
            className="bg-card border border-borderSubtle rounded-card overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="border-b border-borderSubtle bg-surface-subtle/60">{searchInputHeader}</div>
            {optionsList('sm')}
          </div>,
          document.body
        )}

        {isOpen && isMobile && createPortal(
          <div className="fixed inset-0 z-[1000000] flex flex-col bg-card animate-in fade-in duration-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-borderSubtle shrink-0">
              <span className="text-base font-black text-foreground">{label || placeholder}</span>
              <button type="button" onClick={() => { setIsOpen(false); setSearch(''); setShowKeyboard(false); }} className="w-9 h-9 rounded-control bg-surface-elevated border border-borderSubtle flex items-center justify-center text-muted-foreground">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="border-b border-borderSubtle shrink-0">{searchInputHeader}</div>
            <div className="overflow-y-auto flex-1">{optionsList('lg')}</div>
          </div>,
          document.body
        )}
      </div>
    </div>
  );
}

export function ModernMultiSelect({
  label,
  options,
  className = '',
  placeholder = 'اختر...',
  onSelect,
  defaultValues = [],
  values,
  allowFreeText = false,
  enableVirtualKeyboard = true,
}: {
  label: string;
  options: { value: string; label: string; meta?: string; badge?: string; searchKey?: string }[];
  className?: string;
  placeholder?: string;
  onSelect?: (values: string[]) => void;
  defaultValues?: string[];
  values?: string[];
  allowFreeText?: boolean;
  enableVirtualKeyboard?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(values !== undefined ? values : defaultValues);
  const [search, setSearch] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (values !== undefined) {
      setSelected(values);
    }
  }, [values]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (isMobile) return;
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as Element).closest('[data-dropdown-portal]')) {
        setIsOpen(false); setSearch(''); setShowKeyboard(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [isMobile]);

  useEffect(() => {
    if (isOpen) setTimeout(() => searchRef.current?.focus(), 50);
    else { setSearch(''); setShowKeyboard(false); }
  }, [isOpen]);

  const filtered = options.filter((o) => {
    return matchesSearchText(search, o.label, o.searchKey);
  });

  const toggleOption = (val: string) => {
    const next = selected.includes(val) ? selected.filter(s => s !== val) : [...selected, val];
    setSelected(next);
    onSelect?.(next);
  };

  const showFreeTextOption = allowFreeText && search.trim() && !options.some(o => o.label.toLowerCase() === search.trim().toLowerCase());

  const optionsList = (size: 'sm' | 'lg') => (
    <ul className={`overflow-y-auto p-2.5 modern:p-2 notranslate ${size === 'sm' ? 'max-h-[380px] sm:max-h-[460px] modern:max-h-[300px]' : 'flex-1'}`} translate="no">
      {filtered.length === 0 && !showFreeTextOption ? (
        <li className="px-4 py-6 modern:py-4 text-center text-base modern:text-sm font-bold text-muted-foreground">لا توجد نتائج</li>
      ) : (
        <>
          {showFreeTextOption && (
            <div key="free-text-entry">
              <li
                onClick={() => { toggleOption(search.trim()); setSearch(''); searchRef.current?.focus(); }}
                className={`flex items-center justify-between gap-3 px-4 modern:px-3 rounded-control cursor-pointer font-black modern:font-bold transition-all duration-150 ${size === 'lg' ? 'py-4 text-[17px]' : 'py-3.5 text-[16px]'} modern:py-2.5 modern:text-sm text-primary hover:bg-primary/10`}
              >
                <div className="flex items-center gap-3 modern:gap-2">
                  <div className="w-6 h-6 modern:w-5 modern:h-5 rounded-badge border-2 border-borderSubtle flex items-center justify-center transition-all"></div>
                  إضافة "{search.trim()}"
                </div>
              </li>
              {filtered.length > 0 && <div className="h-px bg-borderSubtle my-1.5 modern:my-0.5 mx-2" />}
            </div>
          )}
          {filtered.map((opt, idx) => {
          const isSelected = selected.includes(opt.value);
          const itemKey = `${opt.value}__${opt.searchKey ?? ''}__${idx}`;
          return (
            <div key={itemKey}>
              <li
                onClick={() => toggleOption(opt.value)}
                className={`flex items-center justify-between gap-3 modern:gap-2 px-4 modern:px-3 rounded-control cursor-pointer font-black modern:font-bold transition-all duration-150 min-h-[56px] modern:min-h-0 ${size === 'lg' ? 'py-4 text-lg' : 'py-3.5 text-base'} modern:py-2.5 modern:text-sm ${isSelected ? 'bg-primary/15 text-primary border border-primary/30' : 'text-foreground hover:bg-surface-elevated'}`}
              >
                <div className="flex items-center gap-3 modern:gap-2.5 min-w-0 flex-1">
                  <div className={`w-6 h-6 modern:w-5 modern:h-5 rounded-badge border-2 flex items-center justify-center transition-all shrink-0 ${isSelected ? 'bg-primary border-primary text-primary-foreground' : 'border-borderSubtle bg-card'}`}>
                    {isSelected && (
                      <svg width="12" height="12" viewBox="0 0 10 10" fill="none">
                        <path d="M1.5 5l2.5 2.5 4.5-4.5" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>
                  {opt.badge && <span className="text-sm modern:text-xs font-bold shrink-0 px-2.5 py-1 modern:px-2 modern:py-0.5 rounded-badge bg-primary/10 text-primary">{opt.badge}</span>}
                  <span className="truncate font-black modern:font-bold">{opt.label}</span>
                </div>
                {opt.meta && (
                  <span className={`text-base modern:text-xs font-black shrink-0 px-3 py-1.5 modern:px-2 modern:py-0.5 rounded-badge ${isSelected ? 'bg-primary text-primary-foreground' : 'bg-surface-subtle text-muted-foreground border border-borderSubtle'}`}>{opt.meta}</span>
                )}
              </li>
              {idx < filtered.length - 1 && <div className="h-px bg-borderSubtle my-1 modern:my-0.5 mx-2" />}
            </div>
          );
        })}
        </>
      )}
    </ul>
  );

  const searchInput = (
    <div className="flex flex-col notranslate" translate="no">
      <div className="flex items-center gap-3 modern:gap-2 p-3 modern:p-2.5">
        <div className="relative flex-1">
          <svg className="absolute right-4 modern:right-3 top-1/2 -translate-y-1/2 w-5 h-5 modern:w-4 modern:h-4 text-muted-foreground pointer-events-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="8" /><path d="m21 21-4.35-4.35" />
          </svg>
          <input
            ref={searchRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث سريع..."
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            translate="no"
            className="notranslate w-full rounded-control pr-12 modern:pr-9 pl-4 modern:pl-3 bg-surface-subtle border border-borderSubtle focus:border-primary font-bold text-foreground placeholder:text-muted-foreground outline-none transition-all h-14 sm:h-16 modern:h-10 text-base sm:text-lg modern:text-sm"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (showFreeTextOption && search.trim()) {
                  toggleOption(search.trim());
                  setSearch('');
                }
              }
            }}
          />
        </div>
        {enableVirtualKeyboard && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setShowKeyboard(!showKeyboard);
            }}
            className={`h-14 sm:h-16 modern:h-10 px-4 sm:px-6 modern:px-3 rounded-control border-2 modern:border flex items-center gap-2 modern:gap-1.5 font-black modern:font-bold text-sm sm:text-base modern:text-xs transition-all shrink-0 cursor-pointer shadow-md modern:shadow-none active:scale-95 ${
              showKeyboard
                ? 'bg-warning text-warning-foreground border-warning'
                : 'bg-warning/15 hover:bg-warning/25 text-warning border-warning/35'
            }`}
            title="لوحة مفاتيح الشاشة"
          >
            <svg className="w-6 h-6 modern:w-4 modern:h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect width="20" height="16" x="2" y="4" rx="2" /><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M7 16h10" />
            </svg>
            <span className="hidden sm:inline">الكيبورد</span>
          </button>
        )}
      </div>

      {showKeyboard && (
        <DraggableOnScreenKeyboard
          value={search}
          onKeyPress={(char) => setSearch((prev) => prev + char)}
          onBackspace={() => setSearch((prev) => prev.slice(0, -1))}
          onClear={() => setSearch('')}
          onSpace={() => setSearch((prev) => prev + ' ')}
          onClose={() => setShowKeyboard(false)}
        />
      )}
    </div>
  );

  return (
    <div className={`flex flex-col gap-2 modern:gap-1.5 ${className}`} ref={ref}>
      {label && <label className="text-xs modern:text-sm font-bold text-foreground uppercase tracking-widest modern:tracking-normal">{label}</label>}
      <div className="relative">
        <div ref={triggerRef}
          onClick={() => {
            if (!isOpen && !isMobile && triggerRef.current) {
              const rect = triggerRef.current.getBoundingClientRect();
              const drawerEl = triggerRef.current.closest('[data-drawer], .max-w-lg, .shadow-2xl, [role="dialog"]');
              let width: number;
              let left: number;

              if (drawerEl) {
                const drawerRect = drawerEl.getBoundingClientRect();
                width = drawerRect.width - 40;
                left = drawerRect.left + 20;
              } else {
                width = Math.max(rect.width, 300);
                left = rect.left;
                if (left + width > window.innerWidth - 10) {
                  left = Math.max(10, window.innerWidth - width - 10);
                }
              }

              let top = rect.bottom + 8;
              if (top + 380 > window.innerHeight && rect.top > 300) {
                top = Math.max(10, rect.top - 390);
              }

              setDropdownPos({ top, left, width });
            }
            setIsOpen(!isOpen);
          }}
          className={`spatial-input min-h-[64px] sm:min-h-[80px] modern:min-h-[44px] rounded-control px-5 sm:px-6 modern:px-3.5 py-3 modern:py-2 text-base sm:text-lg modern:text-sm font-black modern:font-bold w-full flex items-center justify-between cursor-pointer select-none border-2 modern:border transition-all ${isOpen ? 'ring-2 ring-primary/40 border-primary bg-card shadow-lg modern:shadow-none' : 'hover:border-primary/40'}`}
        >
          <div className="flex flex-wrap gap-2 flex-1 items-center">
            {selected.length === 0 ? (
              <span className="text-base sm:text-lg modern:text-sm font-black modern:font-bold text-muted-foreground">{placeholder}</span>
            ) : (
              selected.map(val => {
                const opt = options.find(o => o.value === val);
                return (
                  <span key={val} className="flex items-center gap-2 px-3.5 py-1.5 modern:px-2.5 modern:py-0.5 rounded-badge bg-primary/15 text-primary text-sm sm:text-base modern:text-xs font-black border border-primary/30">
                    {opt?.label || val}
                    <button type="button" onClick={(e) => { e.stopPropagation(); toggleOption(val); }} className="hover:bg-primary/20 rounded-full p-0.5 transition-colors">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                    </button>
                  </span>
                )
              })
            )}
          </div>
          <div className="text-muted-foreground transition-transform duration-300 ms-1 shrink-0" style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="6 9 12 15 18 9" /></svg>
          </div>
        </div>

        {isOpen && !isMobile && dropdownPos && createPortal(
          <div data-dropdown-portal style={{ position: 'fixed', top: dropdownPos.top, left: dropdownPos.left, width: dropdownPos.width, zIndex: 1000000 }}
            className="bg-card border border-borderSubtle rounded-card overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-200"
          >
            <div className="p-3 modern:p-2 border-b border-borderSubtle bg-surface-subtle/60">{searchInput}</div>
            {optionsList('sm')}
          </div>,
          document.body
        )}

        {isOpen && isMobile && createPortal(
          <div className="fixed inset-0 z-[1000000] flex flex-col bg-card animate-in fade-in duration-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-borderSubtle shrink-0">
              <span className="text-base font-black text-foreground">{label}</span>
              <button type="button" onClick={() => { setIsOpen(false); setSearch(''); }} className="w-9 h-9 rounded-control bg-surface-elevated border border-borderSubtle flex items-center justify-center text-muted-foreground">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="p-4 border-b border-borderSubtle shrink-0">{searchInput}</div>
            <div className="overflow-y-auto flex-1">{optionsList('lg')}</div>
          </div>,
          document.body
        )}
      </div>
    </div>
  );
}


// Pagination Re-exports
export { Pagination } from './Pagination';
export type { PaginationProps, PaginationLink } from './Pagination';
