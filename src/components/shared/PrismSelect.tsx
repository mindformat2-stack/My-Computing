import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  type ChangeEvent,
  Children,
  Fragment,
  isValidElement,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { magicSoundFx } from '../../utils/magicSoundFx';

type AccentId = 'cobalt' | 'emerald' | 'marigold' | 'vermilion';

const ACCENT_STYLES: Record<
  AccentId,
  {
    ring: string;
    dot: string;
    activeRow: string;
    check: string;
    border: string;
  }
> = {
  cobalt: {
    ring: 'focus-visible:ring-strand-systems/30 focus-visible:border-strand-systems',
    dot: 'bg-strand-systems shadow-[0_0_8px_rgba(37,84,212,0.55)]',
    activeRow: 'bg-strand-systems/10 border-strand-systems/30 text-strand-systems-deep',
    check: 'text-strand-systems',
    border: 'border-strand-systems/30',
  },
  emerald: {
    ring: 'focus-visible:ring-strand-programming/30 focus-visible:border-strand-programming',
    dot: 'bg-strand-programming shadow-[0_0_8px_rgba(15,139,109,0.55)]',
    activeRow: 'bg-strand-programming/10 border-strand-programming/30 text-strand-programming-deep',
    check: 'text-strand-programming',
    border: 'border-strand-programming/30',
  },
  marigold: {
    ring: 'focus-visible:ring-strand-data/30 focus-visible:border-strand-data',
    dot: 'bg-strand-data shadow-[0_0_8px_rgba(217,138,22,0.55)]',
    activeRow: 'bg-strand-data/12 border-strand-data/35 text-strand-data-deep',
    check: 'text-strand-data-deep',
    border: 'border-strand-data/35',
  },
  vermilion: {
    ring: 'focus-visible:ring-strand-media/30 focus-visible:border-strand-media',
    dot: 'bg-strand-media shadow-[0_0_8px_rgba(224,78,50,0.55)]',
    activeRow: 'bg-strand-media/10 border-strand-media/30 text-strand-media-deep',
    check: 'text-strand-media',
    border: 'border-strand-media/30',
  },
};

interface ParsedOption {
  value: string;
  label: string;
  disabled: boolean;
  group?: string;
}

function extractNodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractNodeText).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractNodeText(node.props.children);
  }
  return '';
}

function parseSelectChildren(children: ReactNode, groupLabel?: string): ParsedOption[] {
  const result: ParsedOption[] = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const el = child as ReactElement<{
      value?: string | number | readonly string[];
      disabled?: boolean;
      label?: string;
      children?: ReactNode;
    }>;
    if (el.type === Fragment) {
      result.push(...parseSelectChildren(el.props.children, groupLabel));
      return;
    }
    if (el.type === 'optgroup') {
      result.push(...parseSelectChildren(el.props.children, el.props.label ?? 'Group'));
      return;
    }
    if (el.type === 'option') {
      const label = extractNodeText(el.props.children).replace(/\s+/g, ' ').trim();
      const rawVal = el.props.value;
      const value =
        rawVal !== undefined
          ? Array.isArray(rawVal)
            ? String(rawVal[0] ?? '')
            : String(rawVal)
          : label;
      result.push({
        value,
        label: label || value,
        disabled: Boolean(el.props.disabled),
        group: groupLabel,
      });
    }
  });
  return result;
}

interface PrismSelectProps {
  id?: string;
  name?: string;
  value?: string | number | readonly string[];
  defaultValue?: string | number | readonly string[];
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  required?: boolean;
  title?: string;
  className?: string;
  placeholder?: string;
  searchable?: boolean;
  accent?: AccentId;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  children?: ReactNode;
}

interface MenuCoords {
  left: number;
  top: number;
  width: number;
  maxHeight: number;
  placedAbove: boolean;
}

/**
 * Futuristic Spatial Liquid Glass Dropdown replacing native OS <select>.
 * - Desktop / Tablet (>= 640px): Portaled floating Liquid Glass Pro panel with spring reveal,
 *   auto-flip, frosted optgroup headers, keyboard navigation, and auto-search (>= 8 options).
 * - Mobile (< 640px): Smoothly rising Floating Liquid Glass Bottom Sheet with dim blur scrim,
 *   drag handle, generous 46px touch rows, and built-in instant search (>= 8 options).
 */
export function PrismSelect({
  id,
  name,
  value,
  defaultValue,
  onChange,
  disabled = false,
  required,
  title,
  className = '',
  placeholder = 'Select an option…',
  searchable,
  accent = 'cobalt',
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  children,
}: PrismSelectProps) {
  const options = useMemo(() => parseSelectChildren(children), [children]);
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() => {
    if (defaultValue !== undefined) {
      return Array.isArray(defaultValue) ? String(defaultValue[0] ?? '') : String(defaultValue);
    }
    return options[0]?.value ?? '';
  });

  const currentValue = isControlled
    ? Array.isArray(value)
      ? String(value[0] ?? '')
      : String(value ?? '')
    : internalValue;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === currentValue) ?? options[0],
    [options, currentValue]
  );

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [coords, setCoords] = useState<MenuCoords>({
    left: 12,
    top: 80,
    width: 240,
    maxHeight: 320,
    placedAbove: false,
  });

  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const typeaheadRef = useRef<{ buffer: string; timer: number | null }>({ buffer: '', timer: null });

  const enableSearch = searchable ?? options.length >= 8;
  const accentStyle = ACCENT_STYLES[accent];

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        opt.value.toLowerCase().includes(q) ||
        (opt.group && opt.group.toLowerCase().includes(q))
    );
  }, [options, query]);

  const closeMenu = useCallback((playCue = false) => {
    setOpen((prev) => {
      if (prev && playCue) {
        magicSoundFx.playHoloCollapse();
      }
      return false;
    });
    setQuery('');
  }, []);

  const openMenu = useCallback(() => {
    if (disabled) return;
    const mobileNow = typeof window !== 'undefined' ? window.innerWidth < 640 : false;
    setIsMobile(mobileNow);
    const idx = options.findIndex((opt) => opt.value === currentValue);
    setActiveIndex(idx >= 0 ? idx : 0);
    setQuery('');
    setOpen(true);
    magicSoundFx.playHoloExpand();
  }, [disabled, options, currentValue]);

  const emitSelect = useCallback(
    (nextOpt: ParsedOption) => {
      if (nextOpt.disabled) return;
      if (!isControlled) {
        setInternalValue(nextOpt.value);
      }
      if (onChange) {
        const syntheticTarget = {
          value: nextOpt.value,
          name: name ?? '',
          id: id ?? '',
          type: 'select-one',
          selectedIndex: options.findIndex((o) => o.value === nextOpt.value),
          selectedOptions: [{ value: nextOpt.value, text: nextOpt.label }],
        } as unknown as HTMLSelectElement;
        const syntheticEvent = {
          target: syntheticTarget,
          currentTarget: syntheticTarget,
          preventDefault() {},
          stopPropagation() {},
        } as unknown as ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      magicSoundFx.playTabSwitch();
      setOpen(false);
      setQuery('');
      triggerRef.current?.focus();
    },
    [id, isControlled, name, onChange, options]
  );

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger || typeof window === 'undefined') return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobileNow = vw < 640;
    setIsMobile(mobileNow);
    if (mobileNow) return;

    const rect = trigger.getBoundingClientRect();
    const margin = 12;
    const width = Math.min(Math.max(rect.width, 224), Math.max(220, vw - margin * 2));
    const left = Math.max(margin, Math.min(rect.left, vw - width - margin));

    const spaceBelow = vh - rect.bottom - margin - 8;
    const spaceAbove = rect.top - margin - 8;
    const placedAbove = spaceBelow < 210 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(150, Math.min(340, placedAbove ? spaceAbove : spaceBelow));
    const top = placedAbove
      ? Math.max(margin, rect.top - 8 - Math.min(maxHeight, menuRef.current?.offsetHeight || maxHeight))
      : Math.max(margin, rect.bottom + 8);

    setCoords({ left, top, width, maxHeight, placedAbove });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = window.requestAnimationFrame(updatePosition);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('fullscreenchange', updatePosition);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('fullscreenchange', updatePosition);
    };
  }, [open, updatePosition, filteredOptions.length]);

  useEffect(() => {
    if (!open) return;
    if (enableSearch) {
      const t = window.setTimeout(() => searchRef.current?.focus(), 40);
      return () => window.clearTimeout(t);
    }
  }, [open, enableSearch]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      closeMenu(false);
    };
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open, closeMenu]);

  // Keep active row scrolled into view
  useEffect(() => {
    if (!open || !menuRef.current) return;
    const el = menuRef.current.querySelector(`[data-prism-opt-idx="${activeIndex}"]`);
    if (el instanceof HTMLElement) {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeIndex]);

  const moveActive = (delta: number) => {
    if (filteredOptions.length === 0) return;
    let idx = activeIndex;
    for (let i = 0; i < filteredOptions.length; i += 1) {
      idx = (idx + delta + filteredOptions.length) % filteredOptions.length;
      if (!filteredOptions[idx].disabled) {
        setActiveIndex(idx);
        return;
      }
    }
  };

  const handleTriggerKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) openMenu();
      else moveActive(1);
      return;
    }
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!open) {
        openMenu();
      } else {
        const activeOpt = filteredOptions[activeIndex];
        if (activeOpt && !activeOpt.disabled) {
          emitSelect(activeOpt);
        } else {
          closeMenu(true);
        }
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) openMenu();
      else moveActive(-1);
      return;
    }
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const store = typeaheadRef.current;
      store.buffer += e.key.toLowerCase();
      if (store.timer !== null) window.clearTimeout(store.timer);
      store.timer = window.setTimeout(() => {
        store.buffer = '';
        store.timer = null;
      }, 650);
      const hit = options.find((opt) => !opt.disabled && opt.label.toLowerCase().startsWith(store.buffer));
      if (hit) emitSelect(hit);
    }
  };

  const handleListKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      moveActive(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      moveActive(-1);
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIndex(Math.max(0, filteredOptions.length - 1));
    } else if (e.key === 'Enter' && filteredOptions[activeIndex]) {
      e.preventDefault();
      emitSelect(filteredOptions[activeIndex]);
    }
  };

  const autoListboxId = useId();
  const listboxId = id ? `${id}-listbox` : `prism-select-${autoListboxId}`;
  const activeOptionId =
    open && filteredOptions[activeIndex] ? `${listboxId}-opt-${activeIndex}` : undefined;
  const fieldTitle = ariaLabel || title || placeholder || 'Choose option';

  // Preserve consumer width/sizing/text classes while overlaying clean Liquid Glass trigger styling
  const sanitizedClassName = className
    .replace(/\bappearance-none\b/g, '')
    .replace(/\bbg-white\b/g, '')
    .replace(/\bbg-slate-50\b/g, '')
    .replace(/\bbg-slate-100\b/g, '');

  const portalRoot =
    typeof document !== 'undefined'
      ? ((document.fullscreenElement as HTMLElement | null) ?? document.body)
      : null;

  const renderOptionsList = (touchMode: boolean) => {
    if (filteredOptions.length === 0) {
      return (
        <div className="px-3 py-6 text-center text-xs font-semibold text-ink-secondary">
          No matching options found
        </div>
      );
    }
    let lastGroup: string | undefined;
    return filteredOptions.map((opt, idx) => {
      const showGroup = opt.group && opt.group !== lastGroup;
      lastGroup = opt.group;
      const isSelected = opt.value === currentValue;
      const isHighlighted = idx === activeIndex;
      return (
        <Fragment key={`${opt.group ?? ''}-${opt.value}-${idx}`}>
          {showGroup && (
            <div className="sticky top-0 z-10 mt-1 first:mt-0 rounded-lg bg-canvas/90 backdrop-blur-md px-2.5 py-1 font-mono text-xs font-extrabold uppercase tracking-wider text-ink-secondary border border-slate-200/60">
              {opt.group}
            </div>
          )}
          <button
            id={`${listboxId}-opt-${idx}`}
            type="button"
            role="option"
            aria-selected={isSelected}
            disabled={opt.disabled}
            data-prism-opt-idx={idx}
            onMouseEnter={() => !touchMode && setActiveIndex(idx)}
            onClick={() => emitSelect(opt)}
            className={`group flex w-full items-center justify-between gap-2.5 rounded-xl border text-left transition-all ${
              touchMode ? 'min-h-[46px] px-3.5 py-2.5 text-sm' : 'min-h-[38px] px-3 py-2 text-xs'
            } font-bold ${
              isSelected
                ? accentStyle.activeRow
                : isHighlighted && !touchMode
                  ? 'border-slate-200/80 bg-white/80 text-ink-primary'
                  : 'border-transparent bg-transparent text-slate-800 hover:bg-white/65'
            } disabled:opacity-45 disabled:cursor-not-allowed`}
          >
            <span className="flex items-center gap-2 min-w-0">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 shrink-0 rounded-full transition-all ${
                  isSelected ? accentStyle.dot : 'bg-slate-300/80 group-hover:bg-slate-400'
                }`}
              />
              <span className="truncate">{opt.label}</span>
            </span>
            {isSelected && <Check className={`h-4 w-4 shrink-0 ${accentStyle.check}`} />}
          </button>
        </Fragment>
      );
    });
  };

  return (
    <>
      {name && <input type="hidden" name={name} value={currentValue} required={required} />}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        title={title}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={activeOptionId}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        data-custom-sfx="true"
        onClick={() => (open ? closeMenu(true) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={`prism-select-trigger inline-flex min-h-[42px] items-center justify-between gap-2 text-left whitespace-nowrap transition-all min-w-0 ${sanitizedClassName} ${
          open ? `ring-2 ring-strand-systems/25 border-strand-systems/60 shadow-[0_6px_22px_rgba(37,84,212,0.14)]` : ''
        } ${accentStyle.ring} disabled:opacity-50 disabled:cursor-not-allowed`}
      >
        <span className="flex items-center gap-2 min-w-0 flex-1">
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              open ? accentStyle.dot : 'bg-slate-400/70'
            }`}
          />
          <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        </span>
        <motion.span
          aria-hidden="true"
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="inline-flex shrink-0 text-ink-secondary"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </motion.span>
      </button>

      {portalRoot &&
        createPortal(
          <AnimatePresence>
            {open && !isMobile && (
              <div
                ref={menuRef}
                data-custom-sfx="true"
                onKeyDown={handleListKeyDown}
                style={{
                  position: 'fixed',
                  left: coords.left,
                  top: coords.top,
                  width: coords.width,
                  zIndex: 9999,
                }}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: coords.placedAbove ? 8 : -8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.97, y: coords.placedAbove ? 5 : -5 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={`liquid-glass-pro overflow-hidden rounded-2xl border-2 ${accentStyle.border} shadow-[0_24px_60px_rgba(15,23,42,0.28)] flex flex-col`}
                  style={{
                    maxHeight: coords.maxHeight,
                    background: 'linear-gradient(155deg, rgba(255,255,255,0.95) 0%, rgba(247,246,242,0.92) 55%, rgba(238,243,255,0.94) 100%)',
                    backdropFilter: 'blur(30px) saturate(190%)',
                    WebkitBackdropFilter: 'blur(30px) saturate(190%)',
                  }}
                >
                  {enableSearch && (
                    <div className="relative z-10 border-b border-slate-200/70 p-2">
                      <div className="relative flex items-center">
                        <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-ink-secondary" />
                        <input
                          ref={searchRef}
                          type="text"
                          value={query}
                          onChange={(e) => {
                            setQuery(e.target.value);
                            setActiveIndex(0);
                          }}
                          placeholder="Search options…"
                          aria-label="Filter dropdown options"
                          aria-controls={listboxId}
                          aria-activedescendant={activeOptionId}
                          className="w-full rounded-xl border border-slate-200/80 bg-white/75 py-1.5 pl-8 pr-7 text-xs font-semibold text-ink-primary placeholder:text-slate-500 focus:outline-none focus:border-strand-systems"
                        />
                        {query && (
                          <button
                            type="button"
                            onClick={() => setQuery('')}
                            aria-label="Clear search"
                            className="absolute right-2 text-slate-400 hover:text-slate-700"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  <div
                    id={listboxId}
                    role="listbox"
                    aria-label={fieldTitle}
                    className="relative z-10 flex-1 overflow-y-auto p-1.5 space-y-0.5"
                  >
                    {renderOptionsList(false)}
                  </div>
                </motion.div>
              </div>
            )}

            {open && isMobile && (
              <div
                data-custom-sfx="true"
                className="fixed inset-0 z-[9999] flex items-end justify-center p-2.5"
                role="dialog"
                aria-modal="true"
                aria-label={fieldTitle}
              >
                {/* Frosted Backdrop Scrim */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  onClick={() => closeMenu(true)}
                  className="absolute inset-0 bg-slate-950/35 backdrop-blur-xs"
                />

                {/* Rising Floating Glass Bottom Sheet */}
                <div ref={menuRef} className="relative w-full max-w-md" onKeyDown={handleListKeyDown}>
                  <motion.div
                    initial={{ opacity: 0, y: 48, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 40, scale: 0.98 }}
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className={`liquid-glass-pro overflow-hidden rounded-3xl border-2 ${accentStyle.border} shadow-[0_-12px_50px_rgba(15,23,42,0.28)] max-h-[76dvh] flex flex-col`}
                    style={{
                      background: 'linear-gradient(155deg, rgba(255,255,255,0.96) 0%, rgba(247,246,242,0.93) 55%, rgba(238,243,255,0.95) 100%)',
                      backdropFilter: 'blur(30px) saturate(190%)',
                      WebkitBackdropFilter: 'blur(30px) saturate(190%)',
                    }}
                  >
                    {/* Grab Handle */}
                    <div className="relative z-10 flex justify-center pt-2.5 pb-1">
                      <span className="h-1.5 w-11 rounded-full bg-slate-400/55" aria-hidden="true" />
                    </div>

                    {/* Sheet Header */}
                    <div className="relative z-10 flex items-center justify-between gap-2 border-b border-slate-200/70 px-4 pb-2.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`h-2 w-2 rounded-full shrink-0 ${accentStyle.dot}`} />
                        <span className="font-display text-sm font-extrabold text-ink-primary truncate">
                          {fieldTitle}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => closeMenu(true)}
                        aria-label="Close options"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-slate-200/80 bg-white/80 text-slate-600"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {enableSearch && (
                      <div className="relative z-10 border-b border-slate-200/60 px-3 py-2">
                        <div className="relative flex items-center">
                          <Search className="pointer-events-none absolute left-3 h-4 w-4 text-ink-secondary" />
                          <input
                            ref={searchRef}
                            type="text"
                            value={query}
                            onChange={(e) => {
                              setQuery(e.target.value);
                              setActiveIndex(0);
                            }}
                            placeholder="Search list…"
                            aria-label="Search options"
                            aria-controls={listboxId}
                            aria-activedescendant={activeOptionId}
                            className="w-full rounded-xl border border-slate-200/80 bg-white/80 py-2 pl-9 pr-8 text-sm font-semibold text-ink-primary placeholder:text-slate-500 focus:outline-none focus:border-strand-systems"
                          />
                          {query && (
                            <button
                              type="button"
                              onClick={() => setQuery('')}
                              aria-label="Clear search"
                              className="absolute right-2.5 text-slate-400"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    <div
                      id={listboxId}
                      role="listbox"
                      aria-label={fieldTitle}
                      className="relative z-10 flex-1 overflow-y-auto p-2 space-y-1 pb-4"
                    >
                      {renderOptionsList(true)}
                    </div>
                  </motion.div>
                </div>
              </div>
            )}
          </AnimatePresence>,
          portalRoot
        )}
    </>
  );
}
