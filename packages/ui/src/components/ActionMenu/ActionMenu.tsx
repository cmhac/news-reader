import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { MoreIcon } from '../icons';
import './ActionMenu.css';

export interface ActionMenuItem {
  /** A stable key and the item's visible name. */
  label: string;
  icon?: ReactNode;
  onSelect: () => void;
}

export interface ActionMenuProps {
  items: ActionMenuItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The button's and the menu's accessible name. */
  label?: string;
  /** Extra class for the button, e.g. to size it like its bar. */
  buttonClassName?: string;
}

/**
 * The ⋯ button and its small menu of actions for one item (spec 057). Focus starts on the first
 * entry; arrows move, Home and End jump, Escape closes and gives focus back to the button; a press
 * outside, Tab or the window losing focus (a tap into a cross-origin newsletter) closes it.
 */
export function ActionMenu(props: ActionMenuProps) {
  const { items, open, onOpenChange, label = 'More actions' } = props;
  const id = useId();
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    const press = (event: PointerEvent) => {
      if (!wrap.current?.contains(event.target as Node)) onOpenChange(false);
    };
    const blur = () => onOpenChange(false);
    document.addEventListener('pointerdown', press);
    window.addEventListener('blur', blur);
    return () => {
      document.removeEventListener('pointerdown', press);
      window.removeEventListener('blur', blur);
    };
  }, [open, onOpenChange]);

  const move = (event: KeyboardEvent<HTMLDivElement>) => {
    const entries = Array.from(
      event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'),
    );
    const at = entries.indexOf(document.activeElement as HTMLButtonElement);
    const go = (index: number) => {
      event.preventDefault();
      entries[(index + entries.length) % entries.length]?.focus();
    };
    if (event.key === 'ArrowDown') go(at + 1);
    else if (event.key === 'ArrowUp') go(at - 1);
    else if (event.key === 'Home') go(0);
    else if (event.key === 'End') go(entries.length - 1);
    else if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      onOpenChange(false);
      button.current?.focus();
    } else if (event.key === 'Tab') onOpenChange(false);
  };

  return (
    <span ref={wrap} className="nr-action-menu">
      <button
        ref={button}
        type="button"
        className={`nr-action-menu__button${props.buttonClassName ? ` ${props.buttonClassName}` : ''}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => onOpenChange(!open)}
      >
        <MoreIcon />
      </button>
      {open ? (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label={label}
          className="nr-action-menu__menu"
          onKeyDown={move}
        >
          {items.map((item) => (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className="nr-action-menu__item"
              onClick={() => {
                onOpenChange(false);
                button.current?.focus();
                item.onSelect();
              }}
            >
              {item.icon}
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </span>
  );
}
