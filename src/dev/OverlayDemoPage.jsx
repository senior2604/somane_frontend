import React, { useRef, useState } from 'react';
import HoverPreviewCard from '../components/HoverPreviewCard';

const positions = [
  { id: 'top', label: 'Haut', top: '16%' },
  { id: 'middle', label: 'Milieu', top: '50%' },
  { id: 'bottom', label: 'Bas', top: '84%' },
];

export default function OverlayDemoPage() {
  const [active, setActive] = useState(null);
  const openTimer = useRef(null);
  const closeTimer = useRef(null);

  const enter = (id, event) => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
    const rect = event.currentTarget.getBoundingClientRect();
    const anchor = {
      x: event.clientX || rect.left + 120,
      y: event.clientY || rect.top + rect.height / 2,
      targetRect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    };
    openTimer.current = window.setTimeout(() => {
      setActive({ id, anchor });
    }, 280);
  };

  const leave = (id) => {
    window.clearTimeout(openTimer.current);
    closeTimer.current = window.setTimeout(() => setActive(null), 400);
  };

  return (
    <main style={{ minHeight: '100vh', background: '#f4f7fb', color: '#172b4d', fontFamily: 'Arial, sans-serif' }}>
      <header style={{ padding: '24px 32px' }}>
        <h1 style={{ margin: 0, fontSize: 24 }}>Démo des superpositions</h1>
        <p style={{ marginBottom: 0 }}>Survole une ligne : l’infobulle et la carte doivent rester visibles, de part et d’autre du curseur.</p>
      </header>
      {positions.map((position) => (
        <div
          key={position.id}
          data-testid={`overlay-trigger-${position.id}`}
          data-somane-tooltip={`Texte complet de la ligne ${position.label.toLowerCase()} : référence comptable et information détaillée.`}
          data-somane-tooltip-delay="100"
          onMouseEnter={(event) => enter(position.id, event)}
          onMouseLeave={() => leave(position.id)}
          style={{
            position: 'fixed',
            top: position.top,
            left: 48,
            width: 280,
            height: 46,
            display: 'flex',
            alignItems: 'center',
            border: '1px solid #d5deeb',
            borderRadius: 6,
            background: 'white',
            padding: '0 14px',
            cursor: 'default',
          }}
        >
          Ligne de liste · {position.label}
        </div>
      ))}
      {active && (
        <HoverPreviewCard
          className="somane-row-preview"
          anchor={active.anchor}
          style={{ width: 340 }}
          label={`Carte détail · ${active.id}`}
          onMouseEnter={() => window.clearTimeout(closeTimer.current)}
          onMouseLeave={() => leave(active.id)}
        >
          <div className="somane-entity-card">
            <div className="somane-hover-preview__eyebrow">APERÇU DU DOSSIER</div>
            <h2 className="somane-hover-preview__title">Pièce comptable · DEMO-{active.id.toUpperCase()}</h2>
            <p className="somane-hover-preview__summary">Écriture équilibrée · 3 lignes</p>
            <button type="button" className="somane-hover-preview__action">Ouvrir la fiche</button>
          </div>
        </HoverPreviewCard>
      )}
    </main>
  );
}
