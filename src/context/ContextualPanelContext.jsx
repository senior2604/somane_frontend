import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

const ContextualPanelContext = createContext(null);

const FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ContextualPanelProvider({ children }) {
  const [panel, setPanel] = useState(null);
  const [actionState, setActionState] = useState({ id: null, status: '', message: '' });
  const panelRef = useRef(null);
  const panelOptionsRef = useRef(null);
  const previousFocusRef = useRef(null);
  const titleId = useId();

  const closeContextualPanel = useCallback(() => {
    const onClose = panelOptionsRef.current?.onClose;
    panelOptionsRef.current = null;
    setPanel(null);
    onClose?.();
  }, []);

  const openContextualPanel = useCallback((options) => {
    if (!options?.content) return;
    previousFocusRef.current = document.activeElement;
    const nextPanel = {
      title: options.title || 'Détails',
      description: options.description || '',
      content: options.content,
      actions: Array.isArray(options.actions)
        ? options.actions.filter((action) => action?.id && action?.label && typeof action.onClick === 'function')
        : [],
      size: ['sm', 'md', 'lg'].includes(options.size) ? options.size : 'md',
      onClose: options.onClose,
    };
    panelOptionsRef.current = nextPanel;
    setActionState({ id: null, status: '', message: '' });
    setPanel(nextPanel);
  }, []);

  const runPanelAction = useCallback(async (action) => {
    if (!action?.onClick || action.disabled || actionState.id) return;
    setActionState({ id: action.id, status: 'loading', message: '' });
    try {
      await action.onClick({ close: closeContextualPanel, panel });
      if (action.closeOnSuccess) {
        closeContextualPanel();
        return;
      }
      setActionState({ id: null, status: 'success', message: action.successMessage || 'Action effectuée.' });
    } catch (error) {
      setActionState({ id: null, status: 'error', message: error?.message || 'L’action n’a pas pu aboutir.' });
    }
  }, [actionState.id, closeContextualPanel, panel]);

  useEffect(() => {
    if (!panel) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeContextualPanel();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = [...panelRef.current.querySelectorAll(FOCUSABLE_SELECTOR)];
      if (!focusable.length) {
        event.preventDefault();
        panelRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [closeContextualPanel, panel]);

  const value = { openContextualPanel, closeContextualPanel, isContextualPanelOpen: Boolean(panel) };

  return (
    <ContextualPanelContext.Provider value={value}>
      {children}
      {panel && typeof document !== 'undefined' && createPortal(
        <div
          className="somane-overlay-backdrop somane-contextual-layer"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeContextualPanel();
          }}
        >
          <aside
            ref={panelRef}
            className={`somane-modal-surface somane-modal-surface--${panel.size} somane-contextual-panel`}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <header className="somane-modal__header somane-contextual-panel__header">
              <div className="somane-contextual-panel__heading">
                <h2 id={titleId}>{panel.title}</h2>
                {panel.description && <p>{panel.description}</p>}
              </div>
              <button type="button" className="somane-modal__close somane-contextual-panel__close" onClick={closeContextualPanel} aria-label="Fermer le panneau">
                <span aria-hidden="true">×</span>
              </button>
            </header>
            <div className="somane-modal__body somane-contextual-panel__body">{panel.content}</div>
            {panel.actions?.length > 0 && (
              <footer className="somane-modal__footer somane-contextual-panel__footer">
                {actionState.message && (
                  <p className={`somane-contextual-panel__feedback is-${actionState.status}`} role={actionState.status === 'error' ? 'alert' : 'status'}>
                    {actionState.message}
                  </p>
                )}
                <div className="somane-contextual-panel__actions">
                  {panel.actions.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      className={`somane-contextual-panel__action ${action.variant === 'primary' ? 'is-primary' : ''}`}
                      disabled={Boolean(action.disabled) || Boolean(actionState.id)}
                      onClick={() => runPanelAction(action)}
                    >
                      {actionState.id === action.id ? <span className="somane-contextual-panel__spinner" aria-hidden="true" /> : action.icon}
                      <span>{actionState.id === action.id ? (action.loadingLabel || 'En cours…') : action.label}</span>
                    </button>
                  ))}
                </div>
              </footer>
            )}
          </aside>
        </div>,
        document.body,
      )}
    </ContextualPanelContext.Provider>
  );
}

export function useContextualPanel() {
  const context = useContext(ContextualPanelContext);
  if (!context) throw new Error('useContextualPanel doit être utilisé dans ContextualPanelProvider.');
  return context;
}
