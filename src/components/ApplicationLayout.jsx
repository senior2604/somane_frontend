import React from 'react';

const classNames = (...values) => values.filter(Boolean).join(' ');

export default function ApplicationLayout({ header, sidebar, children, contentClassName = '' }) {
  return (
    <div className="somane-app-shell">
      {header && <div className="somane-app-shell__header">{header}</div>}
      <div className="somane-app-shell__body">
        {sidebar}
        <div className="somane-app-shell__workspace">
          <main className={classNames('somane-app-shell__main', contentClassName)}>
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
