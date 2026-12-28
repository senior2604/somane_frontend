import React, { useLayoutEffect, useState } from 'react';
import { createPortal } from 'react-dom';

/** Render a Core page toolbar in the shared row above the sidebar and content. */
export default function CoreToolbarPortal({ enabled = true, children }) {
  const [host, setHost] = useState(null);
  const [toolbarHeight, setToolbarHeight] = useState(58);

  useLayoutEffect(() => {
    if (!enabled || typeof document === 'undefined') {
      setHost(null);
      return;
    }

    setHost(document.getElementById('somane-core-toolbar-host'));
  }, [enabled]);

  useLayoutEffect(() => {
    if (!enabled || !host) return undefined;

    const measure = () => setToolbarHeight(Math.ceil(host.getBoundingClientRect().height));
    measure();

    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, [enabled, host]);

  if (!enabled || !host) return children;

  return (
    <>
      <div className="somane-core-toolbar-spacer" style={{ height: `${toolbarHeight}px` }} aria-hidden="true" />
      {createPortal(children, host)}
    </>
  );
}
