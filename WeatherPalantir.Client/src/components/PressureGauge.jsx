import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { useWidth } from '../hooks/useSize.js';
import { fillScale } from '../utils/colors.js';
import { formatValue } from '../utils/format.js';
import { formatPeriod, GRAINS, parsePeriod } from '../utils/time.js';
import { useTheme } from '../utils/theme.js';

/** A hagyományos barométer skálája (hPa) és feliratai; ezen kívül eső adatnál a skála az adatokhoz igazodik. */
const CLASSIC = [950, 1050];
const ZONES = [
  { at: 965, label: 'Vihar' },
  { at: 985, label: 'Eső' },
  { at: 1005, label: 'Változékony' },
  { at: 1025, label: 'Szép idő' },
  { at: 1042, label: 'Száraz' },
];
const SWEEP = (135 * Math.PI) / 180;

/**
 * Légnyomás manométer a KPI kártyák helyett: a mutató a tagok átlaga az aktuális periódusban,
 * a szaggatott referenciamutató az előző periódusé (az időbeli szint szerinti előző óra / nap / hónap; a kettő különbsége a nyomásváltozás iránya),
 * a vastag ív a tagok közötti tartomány a periódusban.
 */
export default function PressureGauge({ cube, period, grain, measure, secondary }) {
  const theme = useTheme();
  const [wrapRef, width] = useWidth(320);
  const svgRef = useRef(null);
  const needleAngle = useRef(null);

  const rows = cube?.rows ?? [];
  const periods = (cube?.periods ?? []).map(parsePeriod);
  const at = (p) => (p ? rows.filter((r) => r.period && +parsePeriod(r.period) === +p) : []);
  const vals = (list, key) => list.map((r) => ({ v: r.values[key], name: r.memberName })).filter((x) => x.v != null);
  const cur = vals(at(period), measure.key);
  const idx = period ? periods.findIndex((p) => +p === +period) : -1;
  const prev = idx > 0 ? vals(at(periods[idx - 1]), measure.key) : [];
  const all = vals(rows, measure.key);
  const value = d3.mean(cur, (x) => x.v);
  const prevValue = d3.mean(prev, (x) => x.v);
  const minItem = d3.least(cur, (x) => x.v);
  const maxItem = d3.greatest(cur, (x) => x.v);
  const [lo, hi] = d3.extent(all, (x) => x.v);
  const classic = lo == null || (lo >= CLASSIC[0] && hi <= CLASSIC[1]);
  const domain = classic ? CLASSIC : d3.scaleLinear([lo - 5, hi + 5]).nice(10).domain();
  const delta = value != null && prevValue != null ? value - prevValue : null;

  const size = Math.min(width, 340);

  useEffect(() => {
    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();
    const r = size / 2 - 6;
    const angle = d3.scaleLinear(domain, [-SWEEP, SWEEP]).clamp(true);
    const g = svg.append('g').attr('transform', `translate(${size / 2},${size / 2})`);
    const arc = (inner, outer, a0, a1) => d3.arc()({ innerRadius: inner, outerRadius: outer, startAngle: a0, endAngle: a1 });

    g.append('circle').attr('class', 'gauge-face').attr('r', r);
    g.append('circle').attr('class', 'gauge-rim').attr('r', r);

    // Színes skálasáv a paraméter saját színskálájával
    const color = fillScale(measure.colorScheme, domain);
    const steps = d3.range(domain[0], domain[1], (domain[1] - domain[0]) / 60);
    g.append('g')
      .selectAll('path')
      .data(steps)
      .join('path')
      .attr('d', (v) => arc(r - 16, r - 8, angle(v), angle(v + (domain[1] - domain[0]) / 60) + 0.004))
      .attr('fill', (v) => color(v));

    // A tagok közötti tartomány az aktuális periódusban
    if (minItem && maxItem) {
      g.append('path').attr('class', 'gauge-range').attr('d', arc(r - 22, r - 17, angle(minItem.v), Math.max(angle(maxItem.v), angle(minItem.v) + 0.02)));
    }

    const major = d3.range(Math.ceil(domain[0] / 10) * 10, domain[1] + 0.1, 10);
    const minor = d3.range(Math.ceil(domain[0] / 2) * 2, domain[1] + 0.1, 2);
    const polar = (a, rad) => [Math.sin(a) * rad, -Math.cos(a) * rad];
    g.append('g')
      .selectAll('line')
      .data(minor)
      .join('line')
      .attr('class', (v) => (v % 10 === 0 ? 'gauge-tick major' : 'gauge-tick'))
      .attr('x1', (v) => polar(angle(v), r - 24)[0])
      .attr('y1', (v) => polar(angle(v), r - 24)[1])
      .attr('x2', (v) => polar(angle(v), r - (v % 10 === 0 ? 34 : 28))[0])
      .attr('y2', (v) => polar(angle(v), r - (v % 10 === 0 ? 34 : 28))[1]);
    g.append('g')
      .selectAll('text')
      .data(major)
      .join('text')
      .attr('class', 'gauge-label')
      .attr('x', (v) => polar(angle(v), r - 46)[0])
      .attr('y', (v) => polar(angle(v), r - 46)[1] + 4)
      .attr('text-anchor', 'middle')
      .text((v) => d3.format('d')(v));
    if (classic) {
      g.append('g')
        .selectAll('text')
        .data(ZONES)
        .join('text')
        .attr('class', 'gauge-zone')
        .attr('x', (z) => polar(angle(z.at), r - 82)[0])
        .attr('y', (z) => polar(angle(z.at), r - 82)[1] + 3)
        .attr('text-anchor', 'middle')
        .text((z) => z.label);
    }

    const hand = (cls, length, a) =>
      g.append('path').attr('class', cls).attr('d', `M -4 12 L 0 ${-length} L 4 12 Z`).attr('transform', `rotate(${(a * 180) / Math.PI})`);
    if (prevValue != null) hand('gauge-ref', r - 30, angle(prevValue));
    if (value != null) {
      const target = (angle(value) * 180) / Math.PI;
      const from = needleAngle.current ?? target;
      hand('gauge-needle', r - 26, (from * Math.PI) / 180)
        .transition()
        .duration(500)
        .ease(d3.easeCubicOut)
        .attrTween('transform', () => (t) => `rotate(${from + (target - from) * t})`);
      needleAngle.current = target;
    }
    g.append('circle').attr('class', 'gauge-hub').attr('r', 7);

    g.append('text').attr('class', 'gauge-value').attr('y', r * 0.5).attr('text-anchor', 'middle').text(value != null ? d3.format(',.1f')(value) : '–');
    g.append('text').attr('class', 'gauge-unit').attr('y', r * 0.5 + 16).attr('text-anchor', 'middle').text(measure.unit);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a skála színei témafüggők
  }, [size, value, prevValue, minItem?.v, maxItem?.v, domain[0], domain[1], measure, theme]);

  const unitName = GRAINS.find((g) => g.key === grain)?.label.toLowerCase();
  const unitSuffix = unitName ? ` (${unitName})` : '';
  const trend = delta == null ? null : Math.abs(delta) < 0.5 ? 'stagnál' : delta > 0 ? 'emelkedik' : 'csökken';

  return (
    <div className="card gauge-card" ref={wrapRef}>
      <div className="gauge-head">
        <span className="kpi-label">{measure.label} · {formatPeriod(period, grain)}</span>
        <span className="kpi-sub muted">{cur.length} tag átlaga</span>
      </div>
      <svg ref={svgRef} width={size} height={size} role="img" aria-label={`${measure.label} manométer: ${formatValue(value, measure)}`} />
      <dl className="gauge-facts">
        <div>
          <dt>Változás az előző periódushoz{unitSuffix}</dt>
          <dd className={delta == null ? '' : delta > 0.5 ? 'up' : delta < -0.5 ? 'down' : ''}>
            {delta == null ? '–' : `${delta > 0 ? '▲ +' : delta < 0 ? '▼ ' : ''}${d3.format(',.1f')(delta)} ${measure.unit} · ${trend}`}
          </dd>
        </div>
        <div>
          <dt>Tartomány a periódusban</dt>
          <dd>
            {formatValue(minItem?.v, measure)} – {formatValue(maxItem?.v, measure)}
            {minItem && maxItem && minItem.name !== maxItem.name && <span className="muted"> ({minItem.name} → {maxItem.name})</span>}
          </dd>
        </div>
        <div>
          <dt>Szélsőértékek a teljes időszakban</dt>
          <dd>{formatValue(lo, measure)} – {formatValue(hi, measure)}</dd>
        </div>
        {secondary && (
          <div>
            <dt>{secondary.label} · aktuális</dt>
            <dd>
              {formatValue(secondary.key === 'windDirection' ? vals(at(period), secondary.key)[0]?.v : d3.mean(vals(at(period), secondary.key), (x) => x.v), secondary)}
            </dd>
          </div>
        )}
      </dl>
      <p className="muted small gauge-note">Szaggatott mutató: az előző periódus{unitSuffix} értéke{classic ? ' · A feliratok a hagyományos barométer tartományai' : ''}</p>
    </div>
  );
}
