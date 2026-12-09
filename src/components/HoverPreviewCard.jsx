import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getPreferredVerticalPlacement } from '../utils/overlayPlacement';

export function getHoverPreviewPosition({ x, y, width, height, gap = 8 }) {
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const safeWidth = Math.min(width, viewportWidth - 24);
  const safeHeight = Math.min(height, viewportHeight - 24);
  const left = Math.max(12, Math.min(
    x + safeWidth + gap <= viewportWidth - 12 ? x + gap : x - safeWidth - gap,
    viewportWidth - safeWidth - 12,
  ));
  const roomBelow = viewportHeight - y - gap - 12;
  const roomAbove = y - gap - 12;
  const preferBelow = getPreferredVerticalPlacement('card', y, viewportHeight) === 'bottom';
  const preferredRoom = preferBelow ? roomBelow : roomAbove;
  const alternateRoom = preferBelow ? roomAbove : roomBelow;
  const placeBelow = preferredRoom >= safeHeight
    ? preferBelow
    : alternateRoom >= safeHeight
      ? !preferBelow
      : roomBelow >= roomAbove;
  const availableHeight = Math.max(120, placeBelow ? roomBelow : roomAbove);
  const cardHeight = Math.min(safeHeight, availableHeight);
  const preferredTop = placeBelow ? y + gap : y - cardHeight - gap;
  const top = Math.max(12, Math.min(preferredTop, viewportHeight - cardHeight - 12));

  const direction = placeBelow ? 'bottom' : 'top';
  const position = { left, top, width: safeWidth, maxHeight: cardHeight, direction };
  return position;
}

export default function HoverPreviewCard({
  className = '',
  style,
  anchor,
  gap = 8,
  label = 'Aperçu détaillé',
  'aria-label': ariaLabel,
  role = 'region',
  onMouseEnter,
  onMouseLeave,
  onFocus,
  onBlur,
  onFocusCapture,
  onBlurCapture,
  onClick,
  children,
}) {
  const cardRef = useRef(null);
  const positionRef = useRef(null);
  const [position, setPosition] = useState(null);
  const anchorX = anchor?.x;
  const anchorY = anchor?.y;

  useLayoutEffect(() => {
    if (!Number.isFinite(anchorX) || !Number.isFinite(anchorY) || !cardRef.current) {
      return undefined;
    }
    const updatePosition = () => {
      const card = cardRef.current;
      const rect = card?.getBoundingClientRect();
      if (!rect) return;
      const contentHeight = card.querySelector('.somane-hover-preview__content')?.scrollHeight || 0;
      const nextPosition = getHoverPreviewPosition({
        x: anchorX,
        y: anchorY,
        width: rect.width,
        height: Math.max(rect.height, contentHeight),
        gap,
      });
      const current = positionRef.current;
      const unchanged = current?.left === nextPosition.left
        && current?.top === nextPosition.top
        && current?.width === nextPosition.width
        && current?.maxHeight === nextPosition.maxHeight
        && current?.direction === nextPosition.direction;
      if (!unchanged) {
        positionRef.current = nextPosition;
        setPosition(nextPosition);
        window.requestAnimationFrame(() => {
          document.dispatchEvent(new CustomEvent('somane:overlay-position-change'));
        });
      }
    };
    updatePosition();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updatePosition) : null;
    observer?.observe(cardRef.current);
    const content = cardRef.current.querySelector('.somane-hover-preview__content');
    if (content) observer?.observe(content);
    window.addEventListener('resize', updatePosition);
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', updatePosition);
      window.requestAnimationFrame(() => document.dispatchEvent(new CustomEvent('somane:overlay-position-change')));
    };
  }, [anchorX, anchorY, gap, style?.width]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={cardRef}
      className={`somane-hover-preview ${className}`.trim()}
      style={{
        ...style,
        ...(anchor ? {
          left: position?.left ?? anchor.x + gap,
          top: position?.top ?? anchor.y + gap,
          width: position?.width ?? style?.width,
          maxHeight: position?.maxHeight,
          visibility: position ? 'visible' : 'hidden',
        } : {}),
      }}
      data-placement={position?.direction}
      role={role}
      aria-label={ariaLabel || label}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
      onBlur={onBlur}
      onFocusCapture={onFocusCapture}
      onBlurCapture={onBlurCapture}
      onClick={onClick}
    >
      <div className="somane-hover-preview__content">{children}</div>
    </div>,
    document.body,
  );
}
