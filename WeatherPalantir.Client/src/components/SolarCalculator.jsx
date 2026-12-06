import { useMemo } from 'react';
import * as d3 from 'd3';
import { api } from '../api.js';
import { useFetch } from '../hooks/useFetch.js';
import { deriveCube, hoursOf } from '../utils/derive.js';
import TimeSeriesChart from './TimeSeriesChart.jsx';

export const DEFAULTS = { power: 440, efficiency: 22.5, count: 12, tempCoef: -0.3, noct: 43 };

const BASIC = [
  { key: 'power', label: 'Egy panel teljesítménye', unit: 'Wp', min: 50, max: 800, step: 5 },
  { key: 'efficiency', label: 'Modulhatásfok', unit: '%', min: 5, max: 30, step: 0.1 },
  { key: 'count', label: 'Panelek száma', unit: 'db', min: 1, max: 500, step: 1 },
];
const ADVANCED = [
  { key: 'tempCoef', label: 'Hőmérsékleti együttható', unit: '%/°C', min: -1, max: 0, step: 0.01 },
  { key: 'noct', label: 'NOCT (névleges üzemi cellahőmérséklet)', unit: '°C', min: 30, max: 60, step: 1 },
];
const FIELDS = [...BASIC, ...ADVANCED];

const PV_YIELD = { key: 'pvYield', label: 'Termelés', unit: 'kWh', chart: 'bar' };
const n0 = d3.format(',.0f');
const n1 = d3.format(',.1f');
const n2 = d3.format(',.2f');

/**
 * A cellahőmérséklet miatti teljesítménytényező az átlagos napi menetből:
 * Tcella = Tlevegő + (NOCT − 20) / 800 · G, a teljesítmény (1 + γ · (Tcella − 25)) arányban változik,
 * az órákat a besugárzással súlyozva.
 */
function temperatureFactor(hours, panel) {
  let weighted = 0;
  let total = 0;
  for (const { g, t } of hours) {
    if (!(g > 0) || t == null) continue;
    const cell = t + ((panel.noct - 20) / 800) * g;
    weighted += g * (1 + (panel.tempCoef / 100) * (cell - 25));
    total += g;
  }
  return total ? weighted / total : 1;
}

export const kwpOf = (panel) => (panel.power * panel.count) / 1000;

/** A tagonkénti hőmérsékleti tényező; a napenergia fül KPI-csempéje és a kalkulátor közösen használja. */
export function useTemperatureFactors(ctx, panel) {
  const diurnal = useFetch(
    (signal) => api.cube({ ...ctx.params, grain: 'hourOfDay', measures: ['shortwaveRadiation', 'temperature'] }, signal),
    [ctx.paramsKey],
  );
  const factors = useMemo(() => {
    const byMember = d3.group((diurnal.data?.rows ?? []).filter((r) => r.period), (r) => r.memberKey);
    return new Map(
      [...byMember].map(([key, rows]) => [
        key,
        temperatureFactor(rows.map((r) => ({ g: r.values.shortwaveRadiation, t: r.values.temperature })), panel),
      ]),
    );
  }, [diurnal.data, panel]);
  return { factors, loading: diurnal.loading, error: diurnal.error };
}

/** Elméleti, veszteségmentes napelemes hozam a kijelölt időszakra és tagokra a mért besugárzás és hőmérséklet alapján. */
export default function SolarCalculator({ ctx, series, totals, panel, setPanel, model }) {
  const { factors } = model;
  const valid = FIELDS.every((f) => Number.isFinite(panel[f.key]) && panel[f.key] >= f.min && panel[f.key] <= f.max);
  const kwp = kwpOf(panel);
  const area = (panel.power / (panel.efficiency * 10)) * panel.count;

  const rows = useMemo(
    () =>
      totals.members
        .filter((m) => m.v.shortwaveRadiation != null)
        .map((m) => {
          const hours = hoursOf(m.row);
          const irradiation = (m.v.shortwaveRadiation * hours) / 1000;
          const factor = factors.get(m.key) ?? 1;
          const energy = kwp * irradiation * factor;
          return { key: m.key, name: m.name, irradiation, factor, energy, specific: energy / kwp, daily: energy / (hours / 24) };
        })
        .sort((a, b) => ctx.order.indexOf(a.key) - ctx.order.indexOf(b.key)),
    [totals.members, factors, kwp, ctx.order],
  );

  const yieldCube = useMemo(
    () =>
      valid
        ? deriveCube(series.data, PV_YIELD.key, (r) =>
            r.values.shortwaveRadiation == null
              ? null
              : Math.round(((r.values.shortwaveRadiation * hoursOf(r)) / 1000) * kwp * (factors.get(r.memberKey) ?? 1) * 10) / 10,
          )
        : null,
    [series.data, valid, kwp, factors],
  );

  const update = (key, value) => {
    setPanel((p) => ({ ...p, [key]: value === '' ? NaN : Number(value) }));
  };
  const field = (f) => (
    <label key={f.key} className="field">
      <span>
        {f.label} ({f.unit})
      </span>
      <input
        type="number"
        min={f.min}
        max={f.max}
        step={f.step}
        value={Number.isFinite(panel[f.key]) ? panel[f.key] : ''}
        aria-invalid={!(panel[f.key] >= f.min && panel[f.key] <= f.max)}
        onChange={(e) => update(f.key, e.target.value)}
      />
    </label>
  );
  const loading = totals.loading || model.loading;
  const regional = ctx.params.level && ctx.params.level !== 'location';

  return (
    <div className="solar-calc">
      <div className="calc-form">{BASIC.map(field)}</div>
      <details className="calc-advanced">
        <summary>Haladó beállítások</summary>
        <div className="calc-form">{ADVANCED.map(field)}</div>
      </details>

      {valid ? (
        <>
          <p className="calc-summary">
            Beépített teljesítmény: <strong>{n2(kwp)} kWp</strong> · Panelfelület: <strong>{n1(area)} m²</strong>
          </p>
          {model.error && <div className="alert error">{model.error.message}</div>}
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>{regional ? 'Tag (egy átlagos helyszín)' : 'Helyszín'}</th>
                  <th className="num">Besugárzás (kWh/m²)</th>
                  <th className="num">Hőmérsékleti tényező</th>
                  <th className="num">Termelés (kWh)</th>
                  <th className="num">Fajlagos hozam (kWh/kWp)</th>
                  <th className="num">Napi átlag (kWh)</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.key}>
                    <th>{r.name}</th>
                    <td className="num">{n0(r.irradiation)}</td>
                    <td className="num">{d3.format('.1%')(r.factor).replace('.', ',')}</td>
                    <td className="num">
                      <strong>{n0(r.energy)}</strong>
                    </td>
                    <td className="num">{n0(r.specific)}</td>
                    <td className="num">{n1(r.daily)}</td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={6} className="muted">
                      {loading ? 'Betöltés…' : 'Nincs besugárzási adat a kijelölt szeletben.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <h4 className="calc-subtitle">Termelés periódusonként (kWh)</h4>
          <TimeSeriesChart
            cube={yieldCube}
            loading={series.loading}
            measure={PV_YIELD}
            grain={ctx.grain}
            order={ctx.order}
            currentPeriod={ctx.currentPeriod}
            forecastStart={ctx.forecastStart}
            onDrill={ctx.drillTime}
            onBrush={ctx.onBrush}
            onPeriodSelect={ctx.onPeriodSelect}
            focus={ctx.focus}
            onFocus={ctx.onFocus}
          />
        </>
      ) : (
        <div className="alert error">Ellenőrizd a megadott értékeket: valamelyik a megengedett tartományon kívül esik.</div>
      )}
      <p className="muted small">
        Elméleti, szemléltető becslés: termelés = beépített teljesítmény (kWp) × az időszak besugárzása (kWh/m²) / 1 kW/m² × hőmérsékleti
        tényező. A számítás vízszintes síkú panelekkel és veszteségmentes rendszerrel (inverter, kábelezés, szennyeződés, árnyékolás nélkül)
        számol, ezért a valós termelés ennél jellemzően 15–20%-kal kevesebb. A modulhatásfok csak a szükséges panelfelületet határozza meg, a
        termelést nem, mert a névleges teljesítmény már tartalmazza.
      </p>
    </div>
  );
}
