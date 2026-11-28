import { useEffect, useMemo, useRef, useState } from 'react';
import * as d3 from 'd3';
import { api } from '../api.js';
import { useFetch } from '../hooks/useFetch.js';
import { useWidth } from '../hooks/useSize.js';
import { activeFocus, isDark, memberColor, mutedSeries } from '../utils/colors.js';
import { formatValue } from '../utils/format.js';
import { parsePeriod } from '../utils/time.js';
import { showTip } from './ChoroplethMap.jsx';
import { useTheme } from '../utils/theme.js';
import LegendClear from './LegendClear.jsx';

const MAX_PANELS = 6;
const MONTHS = d3.range(12);
const monthShort = (m) => d3.timeFormat('%b')(new Date(2000, m, 1));
const monthLong = (m) => d3.timeFormat('%B')(new Date(2000, m, 1));

/** Összegzett mennyiségnél (pl. csapadék) a csonka hónap összege félrevezető, ezért kimarad. */
const isComplete = (row, period) => {
  const expected = d3.timeDay.count(period, d3.timeMonth.offset(period, 1)) * 24;
  return row.hourCount / Math.max(1, row.locationCount) >= expected * 0.9;
};

/**
 * Éves összehasonlítás: a hónapok a vízszintes tengelyen, évenként egy vonal, így az évszakos menet
 * és az évek közötti eltérés egyszerre látszik. A teljes betöltött időszakot mutatja (az időszak-szűrőtől
 * függetlenül), tagonként (helyszín / régió / ország) külön panelen, közös értéktengellyel.
 * A jelmagyarázatban egy évre kattintva csak a kijelölt évek maradnak; az „Összes év” visszaállítja a nézetet.
 * Pivot: évenként egy panel, tagonként egy vonal.
 */
export default function YearOverYearChart({ params, measure, range, order, onDrill, focus, onFocus, pivot = false }) {
  const theme = useTheme();
  const [hoverYear, setHoverYear] = useState(null);
  const [picked, setPicked] = useState([]);
  const supported = measure.key !== 'windDirection';
  const history = { ...params, from: range.min?.slice(0, 10), to: range.max?.slice(0, 10), grain: 'month', measures: [measure.key] };
  const historyKey = JSON.stringify(history);
  const cube = useFetch((signal) => api.cube(history, signal), [historyKey], { enabled: supported && !!range.min });

  const model = useMemo(() => {
    const rows = (cube.data?.rows ?? [])
      .map((r) => ({ ...r, date: parsePeriod(r.period), value: r.values[measure.key] }))
      .filter((r) => r.period && r.value != null && (measure.aggregation !== 'sum' || isComplete(r, r.date)));
    const years = [...new Set(rows.map((r) => r.date.getFullYear()))].sort((a, b) => a - b);
    const groups = d3.group(rows, (r) => r.memberKey);
    const all = [...groups.entries()]
      .map(([key, rs]) => ({
        key,
        name: rs[0].memberName,
        color: memberColor(key, order),
        byYear: d3.rollup(rs, (v) => v[0].value, (r) => r.date.getFullYear(), (r) => r.date.getMonth()),
        mean: d3.rollup(rs, (v) => d3.mean(v, (r) => r.value), (r) => r.date.getMonth()),
      }))
      .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));

    // Az évek rendezett sorozat, ezért időrendben végigfutó, de jól elkülönülő színárnyalatokat kapnak
    // (kéktől a zöldön és sárgán át a vörösig); a világos felületen a halvány árnyalatok sötétebbek.
    const last = years[years.length - 1];
    const scale = d3.scaleLinear([years[0], Math.max(years[0] + 1, last)], [0.06, 0.94]);
    const yearColor = (yr) => {
      const c = d3.hsl(d3.interpolateTurbo(scale(yr)));
      if (!isDark() && c.l > 0.42) c.l = 0.42;
      if (isDark() && c.l < 0.55) c.l = 0.55;
      return c.formatHex();
    };
    return { members: all, years, yearColor, extent: d3.extent(rows, (r) => r.value) };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a színek témafüggők
  }, [cube.data, measure, order, theme]);

  const { members, years, yearColor, extent } = model;
  const active = useMemo(() => activeFocus(focus, members), [focus, members]);
  const shownYears = useMemo(() => (picked.length ? years.filter((yr) => picked.includes(yr)) : years), [picked, years]);
  const last = shownYears[shownYears.length - 1];
  const togglePicked = (yr) => setPicked((p) => (p.includes(yr) ? p.filter((x) => x !== yr) : [...p, yr]));
  const isDim = (key) => active != null && !active.has(key);

  // Normál nézet: tagonként egy panel, évenként egy vonal (a kiemelt vagy a legutóbbi év felül).
  // Pivot: évenként egy panel (a legutóbbiak), tagonként egy vonal a tag saját színével.
  const all = useMemo(() => (pivot
    ? [...shownYears].reverse().map((yr) => ({
        key: String(yr),
        name: String(yr),
        year: yr,
        series: members.map((m) => ({ key: m.key, name: m.name, color: isDim(m.key) ? mutedSeries() : m.color, values: m.byYear.get(yr), faded: isDim(m.key) })),
      }))
    : members.map((m) => {
        const top = hoverYear != null && shownYears.includes(hoverYear) ? hoverYear : last;
        return {
          key: m.key,
          name: m.name,
          dim: isDim(m.key),
          mean: m.mean,
          top: String(top),
          series: shownYears.map((yr) => ({ key: String(yr), name: String(yr), year: yr, color: yearColor(yr), values: m.byYear.get(yr), faded: hoverYear != null && yr !== hoverYear && shownYears.includes(hoverYear) })),
        };
      })), [pivot, members, shownYears, hoverYear, last, active, yearColor]);
  const panels = all.slice(0, MAX_PANELS);
  const hidden = Math.max(0, all.length - MAX_PANELS);

  if (!supported) return <div className="empty">A szélirányhoz nem készül éves összehasonlítás – válassz másik paramétert.</div>;

  return (
    <div className="chart-wrap">
      {cube.error && <div className="alert error">{cube.error.message}</div>}
      {cube.loading && <div className="overlay-loading">Frissítés…</div>}
      {!cube.loading && !members.length && <div className="empty">Nincs adat a kijelölt szeletben.</div>}
      {members.length > 0 && (
        <>
          <div className="legend" role="list" onPointerLeave={() => setHoverYear(null)}>
            {years.map((yr) => (
              <button
                key={yr}
                role="listitem"
                aria-pressed={picked.includes(yr)}
                className={`legend-item year${picked.includes(yr) ? ' picked' : ''}${(picked.length && !picked.includes(yr)) || (!pivot && hoverYear != null && hoverYear !== yr) ? ' dim' : ''}`}
                title={picked.includes(yr) ? 'Kivétel a kijelölésből' : 'Csak a kijelölt évek megjelenítése'}
                onPointerEnter={() => setHoverYear(yr)}
                onFocus={() => setHoverYear(yr)}
                onBlur={() => setHoverYear(null)}
                onClick={() => togglePicked(yr)}
              >
                {!pivot && <span className="swatch" style={{ background: yearColor(yr) }} />}
                {yr}
              </button>
            ))}
            {!pivot && (
              <span role="listitem" className="legend-item static">
                <span className="swatch dashed" />
                többéves átlag
              </span>
            )}
            {picked.length > 0 && (
              <button className="btn small" onClick={() => setPicked([])}>
                ← Összes év
              </button>
            )}
          </div>
          {pivot && members.length > 1 && (
            <div className="legend" role="list">
              {members.map((m) => (
                <button
                  key={m.key}
                  role="listitem"
                  className={isDim(m.key) ? 'legend-item dim' : 'legend-item'}
                  aria-pressed={!!active?.has(m.key)}
                  title={active?.has(m.key) ? 'Kivétel a kijelölésből' : 'Hozzáadás a kijelöléshez'}
                  onClick={() => onFocus(m.key)}
                >
                  <span className="swatch" style={{ background: m.color }} />
                  {m.name}
                </button>
              ))}
              <LegendClear active={active} onClear={() => onFocus(null)} />
            </div>
          )}
          <div className="facets">
            {panels.map((p) => (
              <MonthPanel
                key={p.key}
                panel={p}
                extent={extent}
                measure={measure}
                showTitle={pivot || panels.length > 1}
                onDrill={onDrill}
                onTitle={pivot ? null : onFocus}
              />
            ))}
          </div>
          {measure.aggregation === 'sum' && <p className="muted small">A csonka (részben betöltött) hónapok összegei nem szerepelnek.</p>}
          {hidden > 0 && <p className="muted small">További {hidden} {pivot ? 'év nem fért ki – jelölj ki éveket a jelmagyarázatban.' : 'tag nem fért ki – szűkítsd a földrajzi szeletet.'}</p>}
        </>
      )}
    </div>
  );
}

function MonthPanel({ panel, extent, measure, showTitle, onDrill, onTitle }) {
  const [wrapRef, width] = useWidth(480);
  const svgRef = useRef(null);
  const tipRef = useRef(null);
  const height = 240;
  const margin = { top: 10, right: 40, bottom: 24, left: 44 };

  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    const x = d3.scalePoint(MONTHS, [0, innerW]).padding(0.4);
    const zeroBased = measure.chart !== 'line';
    const y = d3.scaleLinear(zeroBased ? [Math.min(0, extent[0]), Math.max(extent[1], 0.1)] : extent, [innerH, 0]).nice(5);
    const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

    g.append('g').attr('class', 'grid').call(d3.axisLeft(y).ticks(5).tickSize(-innerW).tickFormat('')).call((a) => a.select('.domain').remove());
    g.append('g').attr('class', 'axis').call(d3.axisLeft(y).ticks(5).tickSizeOuter(0)).call((a) => a.select('.domain').remove());
    g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerH})`).call(d3.axisBottom(x).tickFormat(monthShort).tickSizeOuter(0));
    g.append('text').attr('class', 'axis-title').attr('x', -margin.left + 4).attr('y', -2).text(measure.unit);

    const line = d3.line().defined((d) => d[1] != null).x((d) => x(d[0])).y((d) => y(d[1])).curve(d3.curveMonotoneX);
    // A kiemelt sorozat kerül felülre, a kiszürkítettek alulra.
    const order = [...panel.series].sort((a, b) => (b.faded - a.faded) || ((a.key === panel.top) - (b.key === panel.top)));
    for (const s of order) {
      if (!s.values) continue;
      const pts = MONTHS.map((m) => [m, s.values.get(m) ?? null]);
      const emphasized = s.key === panel.top;
      const series = g.append('g').attr('opacity', s.faded ? (panel.top ? 0.18 : 0.45) : 1);
      series.append('path').attr('class', 'line').attr('stroke', s.color).attr('stroke-width', emphasized ? 2.5 : 1.5).attr('d', line(pts));
      // Egyetlen hónapnyi (szakadozott) adat vonal nélkül is látszódjon.
      series
        .selectAll('circle')
        .data(pts.filter((d, i) => d[1] != null && (emphasized || (pts[i - 1]?.[1] == null && pts[i + 1]?.[1] == null))))
        .join('circle')
        .attr('class', 'dot')
        .attr('fill', s.color)
        .attr('cx', (d) => x(d[0]))
        .attr('cy', (d) => y(d[1]))
        .attr('r', emphasized ? 4 : 3);
      if (emphasized) {
        const end = [...pts].reverse().find((d) => d[1] != null);
        if (end) g.append('text').attr('class', 'direct-label').attr('x', x(end[0]) + 8).attr('y', y(end[1]) + 4).text(s.name);
      }
    }
    if (panel.mean) g.append('path').attr('class', 'mean-line').attr('d', line(MONTHS.map((m) => [m, panel.mean.get(m) ?? null])));

    const cross = g.append('line').attr('class', 'crosshair').attr('y1', 0).attr('y2', innerH).style('opacity', 0);
    const tip = d3.select(tipRef.current);
    const monthAt = (event) => d3.least(MONTHS, (m) => Math.abs(x(m) - d3.pointer(event, g.node())[0]));
    // Lefúrás: pivot nézetben a panel évébe, egyébként a kiemelt (alapból a legutóbbi) évbe.
    const drillYear = (m) =>
      panel.year ?? [panel.top, ...panel.series.map((s) => s.key).reverse()].map(Number).find((yr) => panel.series.find((s) => s.year === yr)?.values?.get(m) != null);
    g.append('rect')
      .attr('class', 'hover-area')
      .attr('width', innerW)
      .attr('height', innerH)
      .style('cursor', 'pointer')
      .on('pointermove', (event) => {
        const m = monthAt(event);
        cross.attr('x1', x(m)).attr('x2', x(m)).style('opacity', 1);
        const lines = [`<strong>${panel.name} · ${monthLong(m)}</strong>`];
        for (const s of [...panel.series].reverse()) {
          const v = s.values?.get(m);
          if (v != null && !(panel.year && s.faded)) lines.push(`<span class="swatch" style="background:${s.color}"></span>${s.name}: <b>${formatValue(v, measure)}</b>`);
        }
        if (panel.mean) lines.push(`<span class="muted">Többéves átlag: ${formatValue(panel.mean.get(m), measure)}</span>`);
        showTip(tip, event, wrapRef.current, lines.join('<br>'));
      })
      .on('pointerleave', () => {
        cross.style('opacity', 0);
        tip.style('opacity', 0);
      })
      .on('click', (event) => {
        const m = monthAt(event);
        const yr = drillYear(m);
        if (yr != null) onDrill(new Date(yr, m, 1), 'month');
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel, extent, measure, width, onDrill, wrapRef]);

  return (
    <figure className={panel.dim ? 'facet dim' : 'facet'} ref={wrapRef}>
      {showTitle && (
        <figcaption>
          {onTitle ? (
            <button className="facet-title" onClick={() => onTitle(panel.key)} title="Kiemelés be / ki – több tag is kijelölhető">
              {panel.name}
            </button>
          ) : (
            <span className="facet-title static">{panel.name}</span>
          )}
        </figcaption>
      )}
      <svg ref={svgRef} width={width} height={height} role="img" aria-label={`${measure.label} havi bontásban – ${panel.name}`} />
      <div ref={tipRef} className="tooltip" />
    </figure>
  );
}
