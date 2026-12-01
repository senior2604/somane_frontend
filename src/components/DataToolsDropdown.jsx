import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FiSettings } from 'react-icons/fi';

export default function DataToolsDropdown({ items, label = 'Impression, import et export', compact = false }) {
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState(null);

  useEffect(() => {
    if (!open) return undefined;
    const updatePosition = () => {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(240, window.innerWidth - 16);
      const estimatedHeight = (items?.length || 0) * 42 + 12;
      const top = rect.bottom + estimatedHeight > window.innerHeight - 8
        ? Math.max(8, rect.top - estimatedHeight - 6)
        : rect.bottom + 6;
      setPosition({ top, left: Math.max(8, Math.min(rect.right - width, window.innerWidth - width - 8)), width });
    };
    const onPointerDown = (event) => {
      if (!rootRef.current?.contains(event.target) && !event.target.closest?.('.somane-data-tools-menu')) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    updatePosition();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [items, open]);

  return <div className={`somane-data-tools-trigger${compact ? ' somane-data-tools-trigger--compact' : ''}`} ref={rootRef}>
    <button
      ref={buttonRef}
      type="button"
      className="somane-icon-btn somane-icon-btn--round somane-data-tools-trigger__button"
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={open}
      title={label}
      onClick={() => setOpen((value) => !value)}
    >
      <FiSettings size={compact ? 15 : 17} aria-hidden="true" />
    </button>
    {open && position && createPortal(
      <div className="somane-data-tools-menu" role="menu" style={position}>
        {items.map((item) => <button
          key={item.id}
          type="button"
          role="menuitem"
          className="somane-data-tools-menu__item"
          onClick={() => {
            setOpen(false);
            item.onSelect?.();
          }}
        >
          {item.icon}<span>{item.label}</span>
        </button>)}
      </div>,
      document.body,
    )}
  </div>;
}
