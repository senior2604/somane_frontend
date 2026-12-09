import React, { useEffect, useMemo, useRef, useState } from 'react';
import HoverPreviewCard from '../../../../components/HoverPreviewCard';
import { FiArrowDown, FiArrowUp, FiBarChart2, FiChevronLeft, FiChevronRight, FiDownload, FiLayers, FiPieChart, FiTrendingUp } from 'react-icons/fi';
import { FeedbackState } from '../../../../components/FeedbackPrimitives';

const amount = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatAmount = (value) => Math.round(value).toLocaleString('fr-FR');
const formatListDate = (value) => {
  const date = parseLocalDate(value);
  return date ? date.toLocaleDateString('fr-FR') : '—';
};

const pieceDate = (piece, dateDisplayMode) => (
  dateDisplayMode === 'registration'
    ? piece.registration_date || piece.create_date || piece.created_at || piece.date_created || piece.write_date
    : piece.date
);

const journalName = (piece) => (
  piece.journal_detail?.name
  || piece.journal_detail?.nom
  || piece.journal?.name
  || piece.journal?.nom
  || piece.journal_name
  || piece.journal_id_label
  || piece.journal_label
  || 'Journal non renseigné'
);

const stateName = (state) => ({
  draft: 'Brouillon',
  posted: 'Comptabilisé',
  cancel: 'Annulé',
  cancelled: 'Annulé',
  canceled: 'Annulé',
})[String(state || '').toLowerCase()] || state || 'Non défini';

const currencyCode = (piece) => (
  piece.currency_detail?.code
  || piece.currency?.code
  || (typeof piece.currency === 'string' ? piece.currency : '')
  || 'XOF'
);

const parseLocalDate = (value) => {
  if (!value) return null;
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  const parsed = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const dateKey = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

const getMonthStart = (rows, dateDisplayMode) => {
  const dates = rows.map((piece) => parseLocalDate(pieceDate(piece, dateDisplayMode))).filter(Boolean);
  const latest = dates.sort((a, b) => b - a)[0] || new Date();
  return new Date(latest.getFullYear(), latest.getMonth(), 1);
};

const usePlanningData = (allRows, dateDisplayMode) => useMemo(() => {
  const datedRows = allRows.flatMap((piece) => {
    const date = parseLocalDate(pieceDate(piece, dateDisplayMode));
    return date ? [{ piece, date }] : [];
  });
  return datedRows.sort((a, b) => a.date - b.date);
}, [allRows, dateDisplayMode]);

const changeMonth = (month, offset) => new Date(month.getFullYear(), month.getMonth() + offset, 1);
const monthTitle = (month) => month.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
const pieceTitle = (piece) => piece.name || piece.ref || journalName(piece);

const PlanningHeading = ({ month, count, onPrevious, onNext, title, description }) => (
  <header className="somane-analysis-view__heading somane-planning-heading">
    <div>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
    <div className="somane-planning-heading__controls">
      <strong>{count.toLocaleString('fr-FR')} pièce(s)</strong>
      <div className="somane-planning-month" role="group" aria-label="Période affichée">
        <button type="button" onClick={onPrevious} aria-label="Mois précédent"><FiChevronLeft size={15} /></button>
        <span>{monthTitle(month)}</span>
        <button type="button" onClick={onNext} aria-label="Mois suivant"><FiChevronRight size={15} /></button>
      </div>
    </div>
  </header>
);

export function PiecesCalendarView({ allRows = [], loading, error, empty, emptyText, dateDisplayMode, onRowOpen, onOpenDay, onViewModeChange, saveNow }) {
  const datedRows = usePlanningData(allRows, dateDisplayMode);
  const [month, setMonth] = useState(null);
  const [dayPreview, setDayPreview] = useState(null);
  const previewTimer = useRef(null);
  const hideTimer = useRef(null);
  const cursorPoint = useRef(null);
  useEffect(() => () => {
    window.clearTimeout(previewTimer.current);
    window.clearTimeout(hideTimer.current);
  }, []);
  if (loading || error || empty) return (
    <div className="somane-analysis-view"><EmptyAnalysis loading={loading} error={error} emptyText={emptyText} /></div>
  );
  if (!datedRows.length) return (
    <div className="somane-analysis-view"><FeedbackState kind="empty" title="Dates indisponibles" description="Aucune date exploitable pour afficher le calendrier." layout="chart" /></div>
  );

  const displayMonth = month || getMonthStart(allRows, dateDisplayMode);
  const firstWeekday = (displayMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0).getDate();
  const monthRows = datedRows.filter(({ date }) => date.getFullYear() === displayMonth.getFullYear() && date.getMonth() === displayMonth.getMonth());
  const rowsByDay = new Map();
  monthRows.forEach((entry) => {
    const key = dateKey(entry.date);
    rowsByDay.set(key, [...(rowsByDay.get(key) || []), entry.piece]);
  });
  const cells = Array.from({ length: Math.ceil((firstWeekday + daysInMonth) / 7) * 7 }, (_, index) => {
    const date = new Date(displayMonth.getFullYear(), displayMonth.getMonth(), index - firstWeekday + 1);
    const inMonth = date.getMonth() === displayMonth.getMonth();
    return { key: dateKey(date), day: date.getDate(), date, inMonth, pieces: inMonth ? (rowsByDay.get(dateKey(date)) || []) : [] };
  });
  const monthTotal = monthRows.reduce((sum, { piece }) => sum + amount(piece.amount_total), 0);
  const displayCurrency = currencyCode(monthRows[0]?.piece || {});
  const cancelPreviewTimers = () => {
    window.clearTimeout(previewTimer.current);
    window.clearTimeout(hideTimer.current);
  };
  const schedulePreviewClose = () => {
    window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setDayPreview(null), 450);
  };
  const scheduleDayPreview = (cell, event, delay = 600) => {
    cancelPreviewTimers();
    if (!cell.pieces.length) return;
    const rect = event.currentTarget.getBoundingClientRect();
    cursorPoint.current = event.clientX || event.clientY
      ? { x: event.clientX, y: event.clientY }
      : { x: rect.left + 24, y: rect.top + 24 };
    previewTimer.current = window.setTimeout(() => {
      const width = Math.min(380, window.innerWidth - 24);
      const { x, y } = cursorPoint.current || { x: rect.left, y: rect.top };
      setDayPreview({ cell, anchor: { x, y }, width });
    }, delay);
  };
  const openDay = (cell) => {
    if (!cell.pieces.length) return;
    saveNow?.();
    setDayPreview(null);
    onOpenDay?.(cell.key);
    onViewModeChange?.('list');
  };

  return (
    <section className="somane-analysis-view somane-planning-view somane-planning-calendar-view" aria-label="Calendrier des pièces comptables">
      <PlanningHeading
        month={displayMonth}
        count={monthRows.length}
        onPrevious={() => { setMonth((current) => changeMonth(current || getMonthStart(allRows, dateDisplayMode), -1)); setDayPreview(null); }}
        onNext={() => { setMonth((current) => changeMonth(current || getMonthStart(allRows, dateDisplayMode), 1)); setDayPreview(null); }}
        title="Calendrier des écritures"
        description="Repérez l’activité du mois et consultez les opérations d’une journée."
      />
      <div className="somane-planning-calendar-layout">
        <section className="somane-planning-calendar-panel" aria-label={`Calendrier de ${monthTitle(displayMonth)}`}>
          <header className="somane-planning-calendar-panel__heading">
            <h3>{monthTitle(displayMonth)}</h3>
            <p>{monthRows.length.toLocaleString('fr-FR')} pièce(s) · {formatAmount(monthTotal)} {displayCurrency}</p>
          </header>
          <div className="somane-planning-calendar">
            {['Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.', 'Dim.'].map((day) => (
              <div className="somane-planning-calendar__weekday" key={day}>{day}</div>
            ))}
            {cells.map((cell) => {
              const cellTotal = cell.pieces.reduce((sum, piece) => sum + amount(piece.amount_total), 0);
              return (
                <button
                  type="button"
                  className={`somane-planning-calendar__day${cell.inMonth ? '' : ' is-outside'}${cell.pieces.length ? ' has-activity' : ''}`}
                  key={cell.key}
                  disabled={!cell.inMonth || !cell.pieces.length}
                  aria-label={`${cell.date.toLocaleDateString('fr-FR', { dateStyle: 'full' })}, ${cell.pieces.length} pièce(s), ${formatAmount(cellTotal)} ${displayCurrency}`}
                  onMouseEnter={(event) => scheduleDayPreview(cell, event)}
                  onMouseMove={(event) => { cursorPoint.current = { x: event.clientX, y: event.clientY }; }}
                  onMouseLeave={() => { window.clearTimeout(previewTimer.current); schedulePreviewClose(); }}
                  onFocus={(event) => scheduleDayPreview(cell, event, 0)}
                  onBlur={() => { window.clearTimeout(previewTimer.current); schedulePreviewClose(); }}
                  onClick={() => openDay(cell)}
                >
                  <span className="somane-planning-calendar__number">{cell.day}</span>
                  {cell.inMonth && cell.pieces.length > 0 && <span className="somane-planning-calendar__summary"><strong>{cell.pieces.length} pièce(s)</strong><small>{formatAmount(cellTotal)} {displayCurrency}</small></span>}
                </button>
              );
            })}
          </div>
        </section>
      </div>
      {dayPreview && (() => {
        const pieces = dayPreview.cell.pieces;
        const total = pieces.reduce((sum, piece) => sum + amount(piece.amount_total), 0);
        return (
          <HoverPreviewCard
            className="somane-planning-day-preview"
            anchor={dayPreview.anchor}
            role="dialog"
            aria-label={`Écritures du ${dayPreview.cell.date.toLocaleDateString('fr-FR')}`}
            style={{ width: dayPreview.width }}
            onMouseEnter={cancelPreviewTimers}
            onMouseLeave={schedulePreviewClose}
            onFocusCapture={cancelPreviewTimers}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) schedulePreviewClose();
            }}
          >
            <header className="somane-hover-preview__header"><div><span>Journée</span><strong>{dayPreview.cell.date.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</strong></div><b>{formatAmount(total)} {displayCurrency}</b></header>
            <p className="somane-hover-preview__summary">{pieces.length.toLocaleString('fr-FR')} pièce(s) enregistrée(s)</p>
            <div className="somane-hover-preview__items somane-planning-day-preview__entries">
              {pieces.slice(0, 5).map((piece) => (
                <button className="somane-hover-preview__item" type="button" key={piece.id} onClick={() => { setDayPreview(null); saveNow?.(); onRowOpen?.(piece, {}); }}>
                  <strong className="somane-hover-preview__item-title">{piece.name || piece.ref || `Pièce #${piece.id}`}</strong>
                  <span className="somane-hover-preview__item-meta">{journalName(piece)} · {formatAmount(piece.amount_total)} {currencyCode(piece)}</span>
                </button>
              ))}
              {pieces.length > 5 && <small>+ {pieces.length - 5} autre(s) écriture(s)</small>}
            </div>
            <button type="button" className="somane-hover-preview__action somane-planning-day-preview__open" onClick={() => openDay(dayPreview.cell)}>Voir les écritures de la journée <span aria-hidden="true">→</span></button>
          </HoverPreviewCard>
        );
      })()}
    </section>
  );
}

export function PiecesGanttView({ allRows = [], loading, error, empty, emptyText, dateDisplayMode, onRowOpen, saveNow }) {
  const datedRows = usePlanningData(allRows, dateDisplayMode);
  const [month, setMonth] = useState(null);
  if (loading || error || empty) return (
    <div className="somane-analysis-view"><EmptyAnalysis loading={loading} error={error} emptyText={emptyText} /></div>
  );
  if (!datedRows.length) return (
    <div className="somane-analysis-view"><FeedbackState kind="empty" title="Dates indisponibles" description="Aucune date exploitable pour afficher la chronologie." layout="chart" /></div>
  );

  const displayMonth = month || getMonthStart(allRows, dateDisplayMode);
  const daysInMonth = new Date(displayMonth.getFullYear(), displayMonth.getMonth() + 1, 0).getDate();
  const monthRows = datedRows.filter(({ date }) => (
    date.getFullYear() === displayMonth.getFullYear() && date.getMonth() === displayMonth.getMonth()
  ));

  return (
    <section className="somane-analysis-view somane-planning-view" aria-label="Chronologie Gantt des pièces comptables">
      <PlanningHeading
        month={displayMonth}
        count={monthRows.length}
        onPrevious={() => setMonth((current) => changeMonth(current || getMonthStart(allRows, dateDisplayMode), -1))}
        onNext={() => setMonth((current) => changeMonth(current || getMonthStart(allRows, dateDisplayMode), 1))}
        title="Chronologie des pièces"
        description="Chaque écriture est représentée comme un jalon à sa date comptable."
      />
      <div className="somane-planning-gantt-wrap">
        <div className="somane-planning-gantt" style={{ '--somane-gantt-days': daysInMonth }}>
          <div className="somane-planning-gantt__label somane-planning-gantt__label--head">Pièce / journal</div>
          <div className="somane-planning-gantt__scale">
            {Array.from({ length: daysInMonth }, (_, index) => <span key={index}>{index + 1}</span>)}
          </div>
          {monthRows.map(({ piece, date }) => (
            <React.Fragment key={piece.id}>
              <button
                type="button"
                className="somane-planning-gantt__label"
                title={`${pieceTitle(piece)} · ${journalName(piece)}`}
                onClick={() => { saveNow?.(); onRowOpen?.(piece, {}); }}
              >
                <strong>{pieceTitle(piece)}</strong><small>{journalName(piece)}</small>
              </button>
              <div className="somane-planning-gantt__track">
                <button
                  type="button"
                  className="somane-planning-gantt__milestone"
                  style={{ gridColumn: `${date.getDate()} / span 1` }}
                  title={`${formatListDate(pieceDate(piece, dateDisplayMode))} · ${formatAmount(piece.amount_total)} ${currencyCode(piece)}`}
                  aria-label={`Ouvrir ${pieceTitle(piece)} du ${formatListDate(pieceDate(piece, dateDisplayMode))}`}
                  onClick={() => { saveNow?.(); onRowOpen?.(piece, {}); }}
                />
              </div>
            </React.Fragment>
          ))}
          {!monthRows.length && <p className="somane-planning-gantt__empty">Aucune pièce pour ce mois.</p>}
        </div>
      </div>
    </section>
  );
}

const EmptyAnalysis = ({ loading, error, emptyText }) => {
  if (loading) return <FeedbackState kind="loading" title="Chargement des données" layout="chart" />;
  if (error) return <FeedbackState kind="error" title="Impossible de charger les données" description={error} layout="chart" />;
  if (emptyText) return <FeedbackState kind="empty" title="Aucune pièce à analyser" description={emptyText} layout="chart" />;
  return null;
};

export function PiecesVolumeChartView({ allRows = [], loading, error, empty, emptyText, dateDisplayMode }) {
  const [chartType, setChartType] = useState('bar');
  const [measures, setMeasures] = useState(['count']);
  const [groupBy, setGroupBy] = useState('month');
  const [stacked, setStacked] = useState(false);
  const [sortDirection, setSortDirection] = useState('chronological');
  const measureOptions = [
    { id: 'count', label: 'Nombre de pièces' },
    { id: 'untaxed', label: 'Total HT' },
    { id: 'taxes', label: 'Taxes' },
    { id: 'total', label: 'Total TTC' },
  ];
  const points = useMemo(() => {
    const buckets = new Map();
    allRows.forEach((piece) => {
      const date = parseLocalDate(pieceDate(piece, dateDisplayMode));
      const label = groupBy === 'month'
        ? (date ? date.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' }) : 'Sans date')
        : groupBy === 'journal' ? journalName(piece) : stateName(piece.state);
      const key = groupBy === 'month' && date
        ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
        : label;
      const current = buckets.get(key) || {
        key,
        label,
        date: date || new Date(0),
        count: 0,
        untaxed: 0,
        taxes: 0,
        total: 0,
      };
      current.count += 1;
      current.untaxed += amount(piece.amount_untaxed);
      current.taxes += amount(piece.amount_tax);
      current.total += amount(piece.amount_total);
      buckets.set(key, current);
    });
    const result = [...buckets.values()].sort((a, b) => (
      groupBy === 'month' ? a.date - b.date : a.label.localeCompare(b.label, 'fr')
    ));
    const limited = groupBy === 'month' ? result.slice(-12) : result.slice(0, 12);
    if (sortDirection === 'chronological') return limited;
    const primaryMeasure = measures[0] || 'count';
    return limited.sort((a, b) => (sortDirection === 'descending' ? -1 : 1) * (a[primaryMeasure] - b[primaryMeasure]));
  }, [allRows, dateDisplayMode, groupBy, measures, sortDirection]);

  if (loading || error || empty) return (
    <div className="somane-analysis-view">
      <EmptyAnalysis loading={loading} error={error} emptyText={emptyText} />
    </div>
  );
  if (!points.length) {
    return <div className="somane-analysis-view"><FeedbackState kind="empty" title="Dates indisponibles" description="Aucune date exploitable pour construire le graphique." layout="chart" /></div>;
  }

  const selectedMeasures = measureOptions.filter((option) => measures.includes(option.id));
  const effectiveMeasures = selectedMeasures.length ? selectedMeasures : [measureOptions[0]];
  const valuesFor = (point) => effectiveMeasures.map((measure) => point[measure.id]);
  const stackedTotals = points.map((point) => valuesFor(point).reduce((sum, value) => sum + value, 0));
  const maximum = Math.max(1, ...(stacked && chartType === 'bar' ? stackedTotals : points.flatMap(valuesFor)));
  const primaryMeasure = effectiveMeasures[0];
  const total = points.reduce((sum, point) => sum + point[primaryMeasure.id], 0);
  const chartLabel = effectiveMeasures.map((measure) => measure.label).join(' + ');
  const categories = { month: 'mois', journal: 'journal', state: 'état' }[groupBy];
  const linePoints = (measure) => points.map((point, index) => `${40 + (index * 720) / Math.max(points.length - 1, 1)},${220 - (point[measure.id] / maximum) * 180}`).join(' ');
  const pieMeasure = effectiveMeasures[0];
  const pieTotal = points.reduce((sum, point) => sum + Math.max(0, point[pieMeasure.id]), 0);
  const pieStops = points.reduce((result, point, index) => {
    const start = result.end;
    const end = start + (Math.max(0, point[pieMeasure.id]) / (pieTotal || 1)) * 100;
    result.stops.push(`var(--somane-chart-series-${(index % 6) + 1}) ${start}% ${end}%`);
    result.end = end;
    return result;
  }, { stops: [], end: 0 }).stops.join(', ');

  const exportCsv = () => {
    const rows = [
      ['Groupe', ...effectiveMeasures.map((measure) => measure.label)],
      ...points.map((point) => [point.label, ...effectiveMeasures.map((measure) => point[measure.id])]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(';')).join('\r\n')}`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'analyse-pieces-comptables.csv';
    anchor.click();
    URL.revokeObjectURL(url);
  };
  const toggleMeasure = (id) => setMeasures((current) => (
    current.includes(id)
      ? (current.length > 1 ? current.filter((measure) => measure !== id) : current)
      : [...current, id]
  ));

  return (
    <section className="somane-analysis-view" aria-labelledby="pieces-volume-chart-title">
      <header className="somane-analysis-view__heading">
        <div>
          <h2 id="pieces-volume-chart-title">Analyse graphique</h2>
          <p>{chartLabel} regroupé(s) par {categories}, selon les filtres actifs.</p>
        </div>
        <strong>{primaryMeasure.id === 'count' ? `${total.toLocaleString('fr-FR')} pièce(s)` : formatAmount(total)}</strong>
      </header>
      <div className="somane-analysis-chart-toolbar" role="group" aria-label="Options du graphique">
        <details className="somane-analysis-measures">
          <summary>Mesures <span aria-hidden="true">⌄</span></summary>
          <div className="somane-analysis-measures__menu" role="group" aria-label="Mesures à afficher">
            {measureOptions.map((measure) => <label key={measure.id}><input type="checkbox" checked={measures.includes(measure.id)} onChange={() => (chartType === 'pie' ? setMeasures([measure.id]) : toggleMeasure(measure.id))} />{measure.label}</label>)}
          </div>
        </details>
        <button className="somane-analysis-chart-toolbar__export" type="button" onClick={exportCsv}><FiDownload size={15} aria-hidden="true" />Exporter CSV</button>
        <div className="somane-analysis-chart-toolbar__types" role="group" aria-label="Type de graphique">
          {[
            { id: 'bar', label: 'Graphique à colonnes', icon: <FiBarChart2 size={15} aria-hidden="true" /> },
            { id: 'line', label: 'Graphique linéaire', icon: <FiTrendingUp size={15} aria-hidden="true" /> },
            { id: 'pie', label: 'Graphique circulaire', icon: <FiPieChart size={15} aria-hidden="true" /> },
          ].map((type) => <button key={type.id} type="button" aria-label={type.label} title={type.label} aria-pressed={chartType === type.id} onClick={() => { setChartType(type.id); if (type.id === 'pie') setMeasures((current) => [current[0] || 'count']); }}>{type.icon}</button>)}
        </div>
        {chartType === 'bar' && <button className="somane-analysis-chart-toolbar__toggle" type="button" aria-pressed={stacked} title={stacked ? 'Désactiver l’empilement' : 'Empiler les séries'} onClick={() => setStacked((value) => !value)}><FiLayers size={15} aria-hidden="true" /></button>}
        <div className="somane-analysis-chart-toolbar__sort" role="group" aria-label="Trier les valeurs">
          <button type="button" aria-label="Valeurs décroissantes" title="Valeurs décroissantes" aria-pressed={sortDirection === 'descending'} onClick={() => setSortDirection('descending')}><FiArrowDown size={15} aria-hidden="true" /></button>
          <button type="button" aria-label="Valeurs croissantes" title="Valeurs croissantes" aria-pressed={sortDirection === 'ascending'} onClick={() => setSortDirection('ascending')}><FiArrowUp size={15} aria-hidden="true" /></button>
        </div>
        <label className="somane-analysis-chart-toolbar__select">Regrouper par
          <select value={groupBy} onChange={(event) => setGroupBy(event.target.value)}>
            <option value="month">Mois</option><option value="journal">Journal</option><option value="state">État</option>
          </select>
        </label>
      </div>
      {chartType !== 'pie' && <div className="somane-analysis-chart-legend" aria-label="Séries affichées">{effectiveMeasures.map((measure, index) => <span key={measure.id}><i style={{ '--somane-legend-color': `var(--somane-chart-series-${(index % 6) + 1})` }} />{measure.label}</span>)}</div>}
      {chartType === 'bar' && <div className="somane-analysis-chart" role="img" aria-label={`${chartLabel} par ${categories}`}>
        {points.map((point) => {
          const values = valuesFor(point);
          return (
            <div className="somane-analysis-chart__column" key={point.key} title={`${point.label} : ${values.map(formatAmount).join(' / ')}`}>
              <span className="somane-analysis-chart__value">{formatAmount(stacked ? values.reduce((sum, value) => sum + value, 0) : Math.max(...values))}</span>
              <div className={`somane-analysis-chart__track${stacked ? ' is-stacked' : ''}`}>
                {effectiveMeasures.map((measure, measureIndex) => <span
                  key={measure.id}
                  className="somane-analysis-chart__bar"
                  style={{ height: `${Math.max((values[measureIndex] / maximum) * 100, 0)}%`, '--somane-bar-color': `var(--somane-chart-series-${(measureIndex % 6) + 1})` }}
                />)}
              </div>
              <span className="somane-analysis-chart__label">{point.label}</span>
            </div>
          );
        })}
      </div>}
      {chartType === 'line' && <div className="somane-analysis-chart-line" role="img" aria-label={`${chartLabel} par ${categories}`}>
        <svg viewBox="0 0 800 250" preserveAspectRatio="none" aria-hidden="true">{effectiveMeasures.map((measure, index) => <polyline key={measure.id} className={`somane-analysis-chart-line__series-${(index % 6) + 1}`} points={linePoints(measure)} />)}</svg>
        <div className="somane-analysis-chart-line__labels">{points.map((point) => <span key={point.key} title={point.label}>{point.label}</span>)}</div>
      </div>}
      {chartType === 'pie' && <div className="somane-analysis-chart-pie">
        <div className="somane-analysis-chart-pie__disc" style={{ background: `conic-gradient(${pieStops})` }} role="img" aria-label={`${chartLabel} réparti par ${categories}`} />
        <ul>{points.map((point, index) => <li key={point.key}><i style={{ '--somane-legend-color': `var(--somane-chart-series-${(index % 6) + 1})` }} /><span>{point.label}</span><strong>{formatAmount(point[pieMeasure.id])}</strong></li>)}</ul>
      </div>}
    </section>
  );
}

export function PiecesPivotView({ allRows = [], loading, error, empty, emptyText }) {
  const summary = useMemo(() => {
    const buckets = new Map();
    allRows.forEach((piece) => {
      const journal = journalName(piece);
      const state = stateName(piece.state);
      const currency = currencyCode(piece);
      const key = `${journal}\u0000${state}\u0000${currency}`;
      const current = buckets.get(key) || {
        journal,
        state,
        currency,
        count: 0,
        untaxed: 0,
        taxes: 0,
        total: 0,
      };
      current.count += 1;
      current.untaxed += amount(piece.amount_untaxed);
      current.taxes += amount(piece.amount_tax);
      current.total += amount(piece.amount_total);
      buckets.set(key, current);
    });
    return [...buckets.values()].sort((a, b) => (
      a.journal.localeCompare(b.journal, 'fr') || a.state.localeCompare(b.state, 'fr')
    ));
  }, [allRows]);

  if (loading || error || empty) return (
    <div className="somane-analysis-view">
      <EmptyAnalysis loading={loading} error={error} emptyText={emptyText} />
    </div>
  );
  if (!summary.length) {
    return <div className="somane-analysis-view"><FeedbackState kind="empty" title="Aucune pièce à analyser" description="Les résultats courants ne contiennent aucune pièce." layout="chart" /></div>;
  }

  return (
    <section className="somane-analysis-view" aria-labelledby="pieces-pivot-title">
      <header className="somane-analysis-view__heading">
        <div>
          <h2 id="pieces-pivot-title">Synthèse des pièces</h2>
          <p>Montants regroupés par journal, état et devise, selon les filtres actifs.</p>
        </div>
        <strong>{allRows.length.toLocaleString('fr-FR')} pièce(s)</strong>
      </header>
      <div className="somane-analysis-pivot-wrap">
        <table className="somane-analysis-pivot">
          <thead>
            <tr><th>Journal</th><th>État</th><th>Devise</th><th>Pièces</th><th>Total HT</th><th>Taxes</th><th>Total TTC</th></tr>
          </thead>
          <tbody>
            {summary.map((row) => (
              <tr key={`${row.journal}-${row.state}-${row.currency}`}>
                <th scope="row">{row.journal}</th>
                <td>{row.state}</td>
                <td>{row.currency}</td>
                <td>{row.count.toLocaleString('fr-FR')}</td>
                <td>{formatAmount(row.untaxed)}</td>
                <td>{formatAmount(row.taxes)}</td>
                <td>{formatAmount(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
