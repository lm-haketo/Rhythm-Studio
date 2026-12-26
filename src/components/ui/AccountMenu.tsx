import { useEffect, useId, useRef, useState } from 'react';
import { Keyboard, LogIn, LogOut, Settings, User } from 'lucide-react';
import '../../styles/lucianWidgets.css';

export interface AccountMenuProps {
  displayName: string;
  subtitle: string;
  avatarDataUrl?: string | null;
  isAuthenticated: boolean;
  onProfile: () => void;
  onSettings: () => void;
  onShortcuts: () => void;
  onSignOut?: () => void;
}

function getInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'RS';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Lucian #408 — Compact header avatar button with online status dot and
 * right-aligned spring dropdown menu with full keyboard navigation.
 */
export function AccountMenu({
  displayName,
  subtitle,
  avatarDataUrl,
  isAuthenticated,
  onProfile,
  onSettings,
  onShortcuts,
  onSignOut,
}: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const pendingFocusRef = useRef<'first' | 'last' | null>(null);
  const menuId = useId();

  const initials = getInitials(displayName);

  const getMenuItems = (): HTMLElement[] => {
    if (!menuRef.current) return [];
    return Array.from(menuRef.current.querySelectorAll<HTMLElement>('[role="menuitem"]'));
  };

  const closeMenu = (restoreFocus = false) => {
    setOpen(false);
    pendingFocusRef.current = null;
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  };

  useEffect(() => {
    if (!open) return;

    const focusTarget = pendingFocusRef.current;
    if (focusTarget) {
      pendingFocusRef.current = null;
      const items = getMenuItems();
      const target = focusTarget === 'last' ? items[items.length - 1] : items[0];
      target?.focus();
    }

    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu(true);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        pendingFocusRef.current = 'first';
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      pendingFocusRef.current = 'last';
      setOpen(true);
      return;
    }
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      closeMenu(true);
    }
  };

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = getMenuItems();
    if (items.length === 0) return;

    const activeIndex = items.indexOf(document.activeElement as HTMLElement);

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = activeIndex < 0 ? 0 : (activeIndex + 1) % items.length;
      items[next]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = activeIndex <= 0 ? items.length - 1 : activeIndex - 1;
      items[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1]?.focus();
    } else if (e.key === 'Tab') {
      closeMenu(false);
    }
  };

  const runAction = (action: () => void) => {
    closeMenu(false);
    action();
  };

  return (
    <div ref={rootRef} className="u408">
      <button
        ref={triggerRef}
        type="button"
        className="u408-av"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Menu tài khoản: ${displayName}`}
        title={displayName}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="u408-av-clip">
          {avatarDataUrl ? (
            <img src={avatarDataUrl} alt="" className="u408-av-img" />
          ) : (
            <span aria-hidden="true">{initials}</span>
          )}
        </span>
        {isAuthenticated && <span className="u408-dot" aria-hidden="true" />}
      </button>

      <div
        ref={menuRef}
        id={menuId}
        role="menu"
        aria-label="Tùy chọn tài khoản"
        aria-hidden={!open}
        className={`u408-m ${open ? 'is-open' : ''}`.trim()}
        onKeyDown={handleMenuKeyDown}
      >
        <div className="u408-hd">
          <div className="u408-hd-av" aria-hidden="true">
            {avatarDataUrl ? (
              <img src={avatarDataUrl} alt="" />
            ) : (
              <span>{initials}</span>
            )}
          </div>
          <div className="u408-hd-meta">
            <p className="u408-name">{displayName}</p>
            <p className="u408-sub">{subtitle}</p>
          </div>
        </div>

        <div className="u408-sep" role="separator" />

        <button
          type="button"
          role="menuitem"
          className="u408-it"
          tabIndex={open ? 0 : -1}
          onClick={() => runAction(onProfile)}
        >
          <User aria-hidden="true" />
          <span>Hồ sơ</span>
        </button>

        <button
          type="button"
          role="menuitem"
          className="u408-it"
          tabIndex={open ? 0 : -1}
          onClick={() => runAction(onSettings)}
        >
          <Settings aria-hidden="true" />
          <span>Cài đặt</span>
        </button>

        <button
          type="button"
          role="menuitem"
          className="u408-it"
          tabIndex={open ? 0 : -1}
          onClick={() => runAction(onShortcuts)}
        >
          <Keyboard aria-hidden="true" />
          <span>Phím tắt</span>
        </button>

        <div className="u408-sep" role="separator" />

        {isAuthenticated ? (
          <button
            type="button"
            role="menuitem"
            className="u408-it is-danger"
            tabIndex={open ? 0 : -1}
            onClick={() => runAction(() => onSignOut?.())}
          >
            <LogOut aria-hidden="true" />
            <span>Đăng xuất</span>
          </button>
        ) : (
          <a
            href="./signin.html"
            role="menuitem"
            className="u408-it is-accent"
            tabIndex={open ? 0 : -1}
            onClick={() => closeMenu(false)}
          >
            <LogIn aria-hidden="true" />
            <span>Đăng nhập</span>
          </a>
        )}
      </div>
    </div>
  );
}
