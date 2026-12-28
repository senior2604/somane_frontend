import React from 'react';

const classNames = (...values) => values.filter(Boolean).join(' ');

export default function ApplicationLayout({ header, sidebar, children, contentClassName = '' }) {
  const isCoreLayout = String(sidebar?.props?.className || '')
    .split(/\s+/)
    .includes('somane-sidebar--core-offset');

  return (
    <div className="somane-app-shell">
      {header && <div className="somane-app-shell__header">{header}</div>}
      <div className={classNames('somane-app-shell__body', isCoreLayout && 'somane-app-shell__body--core')}>
        {sidebar}
        <div className="somane-app-shell__workspace">
          <main className={classNames('somane-app-shell__main', contentClassName)}>
            {children}
          </main>
        </div>
        {isCoreLayout && <div id="somane-core-toolbar-host" className="somane-core-toolbar-host" />}
      </div>
    </div>
  );
}
