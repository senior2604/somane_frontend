import React from 'react';

export default function CoreRecordDetailModal({ title, fields = [], onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 somane-overlay-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section role="dialog" aria-modal="true" aria-label={title} className="somane-modal-surface w-full max-w-2xl overflow-hidden rounded-lg border border-gray-200 bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          <button type="button" onClick={onClose} className="rounded border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">Fermer</button>
        </header>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
          {fields.map((field) => (
            <div key={field.label} className="min-w-0">
              <dt className="text-xs font-medium uppercase tracking-wide text-gray-500">{field.label}</dt>
              <dd className="mt-1 break-words text-sm text-gray-900">
                {field.value === null || field.value === undefined || field.value === '' ? '—' : field.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
