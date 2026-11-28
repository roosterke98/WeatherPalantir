import { useMemo, useRef } from 'react';
import * as d3 from 'd3';
import { api } from '../api.js';
import { useFetch } from '../hooks/useFetch.js';
import { useWidth } from '../hooks/useSize.js';
import { activeFocus, fillScale } from '../utils/colors.js';
import { formatValue } from '../utils/format.js';
import { formatPeriod, parsePeriod } from '../utils/time.js';
import { showTip } from './ChoroplethMap.jsx';
import { useTheme } from '../utils/theme.js';

/** Egyszerre ennyi tag (helyszín / régió / ország) kap saját panelt. */
const MAX_PANELS = 6;

const shortMonth = d3.timeFormat('%b');

/**
 * A hőtérkép felbontása az időbeli szinthez igazodik:
 *  - év / hónap: sor = év, oszlop = hónap,
 *  - nap: sor = hónap, oszlop = a hónap napja,
 *  - óra: sor = nap, oszlop = a nap órája.
 */
const MODES = {
  month: {
    cellGrain: 'month',
    cols: d3.range(12).map((m) => shortMonth(new Date(2000, m, 1))),
    row: (p) => d3.timeYear(p),
    col: (p) => p.getMonth(),
    rowLabel: d3.timeFormat('%Y'),
    colEvery: 1,
    rowName: 'év',
    colName: 'hónap',
  },
  day: {
    cellGrain: 'day',
    cols: d3.range(1, 32).map(String),
    row: (p) => d3.timeMonth(p),
    col: (p) => p.getDate() - 1,
    rowLabel: d3.timeFormat('%Y. %b'),
    colEvery: 2,
    rowName: 'hónap',
    colName: 'nap',
  },
  hour: {
    cellGrain: 'hour',
    cols: d3.range(24).map(String),
    row: (p) => d3.timeDay(p),
    col: (p) => p.getHours(),
    rowLabel: d3.timeFormat('%b %-d.'),
    colEvery: 3,
    rowName: 'nap',
    colName: 'óra',
  },
};

export const heatmapMode = (grain) => (grain === 'hour' ? 'hour' : grain === 'day' ? 'day' : 'month');

/**
 * Hőtérkép tagonként (helyszín / régió / ország) egy panellel, közös színskálával, így a helyszínek
 * és az évek mintázatai egymás mellett olvashatók. Kattintás egy cellára: időbeli lefúrás a cella periódusába.
 * Pivot: a sorok és az oszlopok felcserélése.
 */
export default function Heatmap({ params, paramsKey, measure, order, onDrill, focus, onFocus, pivot = false }) {
  const theme = useTheme();
  const mode = MODES[heatmapMode(params.grain)];
  const supported = measure.key !== 'windDirection';

  const cube = useFetch(
    (signal) => api.cube({ ...params, grain: mode.cellGrain, measures: [measure.key] }, signal),
    [paramsKey, mode.cellGrain, measure.key],
    { enabled: supported },
  );

  const { panels, rowKeys, color, hidden } = useMemo(() => {
    const data = cube.data?.grain === mode.cellGrain ? cube.data : null;
    const rows = (data?.rows ?? []).filter((r) => r.period && r.values[measure.key] != null);
    const groups = d3.group(rows, (r) => r.memberKey);
    const all = [...groups.entries()]
      .map(([key, rs]) => ({
        key,
        name: rs[0].memberName,
        cells: rs.map((r) => {
          const period = parsePeriod(r.period);
          return { period, row: +mode.row(period), col: mode.col(period), value: r.values[measure.key] };
        }),
      }))
      .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    return {
      panels: all.slice(0, MAX_PANELS),
      hidden: Math.max(0, all.length - MAX_PANELS),
      rowKeys: [...new Set(rows.map((r) => +mode.row(parsePeriod(r.period))))].sort((a, b) => a - b),
      color: fillScale(measure.colorScheme, rows.map((r) => r.values[measure.key])),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a színskála semleges középpontja témafüggő
  }, [cube.data, mode, measure, order, theme]);

  if (!supported) return <div className="empty">A szélirányhoz nem készül hőtérkép – válassz másik paramétert.</div>;

  const clickable = mode.cellGrain !== 'hour';
  const active = activeFocus(focus, panels);

  return (
    <div className="chart-wrap">
      {cube.error && <div className="alert error">{cube.error.message}</div>}
      {cube.loading && <div className="overlay-loading">Frissítés…</div>}
      {!cube.loading && !panels.length && <div className="empty">Nincs adat a kijelölt szeletben.</div>}
      {panels.length > 0 && color && (
        <>
          <ColorLegend color={color} measure={measure} caption={pivot ? `Sor: ${mode.colName} · Oszlop: ${mode.rowName}` : `Sor: ${mode.rowName} · Oszlop: ${mode.colName}`} />
          <div className="facets">
            {panels.map((p) => (
              <HeatPanel key={p.key} panel={p} mode={mode} pivot={pivot} rowKeys={rowKeys} color={color} measure={measure} showTitle={panels.length > 1} onCell={clickable ? onDrill : null} dim={active != null && !active.has(p.key)} onTitle={onFocus} />
            ))}
          </div>
          {hidden > 0 && <p className="muted small">További {hidden} tag nem fért ki – szűkítsd a földrajzi szeletet.</p>}
        </>
      )}
    </div>
  );
}

function HeatPanel({ panel, mode, pivot, rowKeys, color, measure, showTitle, onCell, dim, onTitle }) {
  const [wrapRef, width] = useWidth(480);
  const tipRef = useRef(null);
  // Az időszakok (rowKeys) és a periódusok (mode.cols) közül pivot esetén az előbbiek kerülnek az oszlopokba.
  const periodLabels = rowKeys.map((k) => mode.rowLabel(new Date(k)));
  const rowLabels = pivot ? mode.cols : periodLabels;
  const colLabels = pivot ? periodLabels : mode.cols;
  const rowIndex = new Map(rowKeys.map((k, i) => [k, i]));
  const cellPos = (c) => (pivot ? [rowIndex.get(c.row), c.col] : [c.col, rowIndex.get(c.row)]);
  const labelW = pivot ? 34 : 62;
  const headH = 18;
  const cellW = (width - labelW) / Math.max(1, colLabels.length);
  const rowH = Math.max(5, Math.min(22, Math.floor(440 / Math.max(1, rowLabels.length))));
  const gap = cellW >= 8 && rowH >= 8 ? 2 : cellW >= 4 && rowH >= 6 ? 1 : 0;
  const labelEvery = Math.ceil(13 / rowH);
  const colEvery = pivot ? Math.max(1, Math.ceil(52 / cellW)) : cellW >= 16 ? 1 : Math.max(mode.colEvery, Math.ceil(16 / cellW));
  const height = headH + rowLabels.length * rowH;
  const hide = () => d3.select(tipRef.current).style('opacity', 0);

  return (
    <figure className={dim ? 'facet dim' : 'facet'} ref={wrapRef}>
      {showTitle && (
        <figcaption>
          <button className="facet-title" onClick={() => onTitle(panel.key)} title="Kiemelés be / ki – több tag is kijelölhető">
            {panel.name}
          </button>
        </figcaption>
      )}
      <svg width={width} height={height} role="img" aria-label={`${measure.label} hőtérkép – ${panel.name}`} onPointerLeave={hide}>
        {colLabels.map((c, i) =>
          i % colEvery === 0 ? (
            <text key={i} className="heat-label" x={labelW + (i + 0.5) * cellW} y={headH - 6} textAnchor="middle">{c}</text>
          ) : null,
        )}
        {rowLabels.map((label, i) =>
          i % labelEvery === 0 ? (
            <text key={i} className="heat-label" x={labelW - 6} y={headH + i * rowH + rowH / 2 + 4} textAnchor="end">{label}</text>
          ) : null,
        )}
        {panel.cells.map((c) => (
          <rect
            key={+c.period}
            className={onCell ? 'heat-cell clickable' : 'heat-cell'}
            x={labelW + cellPos(c)[0] * cellW + gap / 2}
            y={headH + cellPos(c)[1] * rowH + gap / 2}
            width={Math.max(1, cellW - gap)}
            height={Math.max(1, rowH - gap)}
            rx={gap ? 2 : 0}
            fill={color(c.value)}
            onClick={onCell ? () => onCell(c.period, mode.cellGrain) : undefined}
            onPointerMove={(event) =>
              showTip(d3.select(tipRef.current), event.nativeEvent, wrapRef.current,
                `<strong>${formatPeriod(c.period, mode.cellGrain)}</strong><br>${panel.name}<br>${measure.label}: <b>${formatValue(c.value, measure)}</b>`)
            }
          />
        ))}
      </svg>
      <div ref={tipRef} className="tooltip" />
    </figure>
  );
}

function ColorLegend({ color, measure, caption }) {
  const domain = color.domain();
  const [lo, hi] = [domain[0], domain[domain.length - 1]];
  const stops = d3.range(0, 1.001, 0.1).map((t) => color(lo + t * (hi - lo)));
  return (
    <div className="heat-legend">
      <span className="small">{measure.label} ({measure.unit})</span>
      <span className="small muted">{formatValue(lo, null)}</span>
      <span className="heat-ramp" style={{ background: `linear-gradient(to right, ${stops.join(',')})` }} />
      <span className="small muted">{formatValue(hi, null)}</span>
      <span className="small muted heat-caption">{caption}</span>
    </div>
  );
}
