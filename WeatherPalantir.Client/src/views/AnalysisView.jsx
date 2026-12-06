import { useCallback, useEffect, useMemo, useReducer, useState } from 'react';
import { api, cubeParams } from '../api.js';
import { useFetch } from '../hooks/useFetch.js';
import { createInitialState, memberOrder, pathFor, reducer } from './analysisState.js';
import { parsePeriod } from '../utils/time.js';
import FilterBar from '../components/FilterBar.jsx';
import OlapBar from '../components/OlapBar.jsx';
import ChoroplethMap from '../components/ChoroplethMap.jsx';
import MapPickPanel from '../components/MapPickPanel.jsx';
import TimeSlider from '../components/TimeSlider.jsx';
import KpiCards from '../components/KpiCards.jsx';
import PressureGauge from '../components/PressureGauge.jsx';
import TimeSeriesChart from '../components/TimeSeriesChart.jsx';
import WindRose from '../components/WindRose.jsx';
import CompassPanel from '../components/CompassPanel.jsx';
import ConditionChart from '../components/ConditionChart.jsx';
import MultiMeasureChart from '../components/MultiMeasureChart.jsx';
import Heatmap, { heatmapMode } from '../components/Heatmap.jsx';
import ConditionTimeline from '../components/ConditionTimeline.jsx';
import YearOverYearChart from '../components/YearOverYearChart.jsx';
import TrendChart from '../components/TrendChart.jsx';
import PivotTable from '../components/PivotTable.jsx';
import ChartCard from '../components/ChartCard.jsx';
import LocationPicker from '../components/LocationPicker.jsx';
import CorrelationMatrix from '../components/CorrelationMatrix.jsx';
import DiurnalChart from '../components/DiurnalChart.jsx';
import { DroughtTab, SolarTab, WindTab } from './ThemeTabs.jsx';

/** A térkép alatti fülek. */
const TABS = [
  { key: 'measure', label: 'Paraméter elemzése' },
  { key: 'compare', label: 'Paraméterek összehasonlítása' },
  { key: 'solar', label: 'Napenergia' },
  { key: 'wind', label: 'Szélenergia' },
  { key: 'drought', label: 'Aszály' },
  { key: 'conditions', label: 'Időjárási viszonyok megoszlása' },
  { key: 'table', label: 'Aggregált táblázat' },
];

const NO_FEATURES = [];
const NO_SECONDARY = new Set(['rain', 'snowfall']);

/**
 * Az elsődleges paraméterhez illő kiegészítő ábra a „Paraméter elemzése” fülön:
 *  - panels: összetartozó paraméterek egymás alatti, közös időtengelyű idősorai,
 *  - diurnal: átlagos napi menet (a nap órái szerint),
 *  - rose: szélrózsa a napi menettel.
 */
function extraFor(measure) {
  const k = measure.key;
  if (k === 'windDirection') return null;
  if (measure.group === 'Csapadék') {
    return {
      kind: 'panels',
      title: 'Csapadék és csapadékvalószínűség',
      hint: 'A mennyiség oszlopokkal, a valószínűség külön diagramon (csak az előrejelzésekhez érhető el)',
      keys: [k === 'precipitationProbability' ? 'precipitation' : k, 'precipitationProbability'],
    };
  }
  if (measure.group === 'Szél') {
    return { kind: 'rose', title: 'Szélrózsa és a szélsebesség napi menete', hint: 'A szél gyakorisága égtájak és sebesség szerint · óránkénti átlagok a nap folyamán', keys: [k] };
  }
  if (measure.group === 'Napsugárzás') {
    return {
      kind: 'diurnal',
      title: 'A napsugárzás átlagos napi alakulása (W/m²)',
      hint: 'A kijelölt időszak óránkénti átlagai · globál-, direkt és szórt sugárzás',
      keys: ['shortwaveRadiation', 'directNormalIrradiance', 'diffuseHorizontalIrradiance'],
    };
  }
  if (k === 'relativeHumidity' || k === 'dewPoint') {
    return { kind: 'panels', title: 'Páratartalom és harmatpont', hint: 'Két összekapcsolt idősor közös időtengelyen és szálkereszttel', keys: ['relativeHumidity', 'dewPoint'] };
  }
  if (k === 'cloudCover') {
    return { kind: 'panels', title: 'Felhőzet és besugárzás', hint: 'Két összekapcsolt idősor közös időtengelyen és szálkereszttel', keys: ['cloudCover', 'shortwaveRadiation'] };
  }
  if (measure.group === 'Vízmérleg') {
    return { kind: 'panels', title: 'Csapadék, párolgás és telítési hiány', hint: 'Összekapcsolt idősorok közös időtengelyen', keys: ['precipitation', 'evapotranspiration', 'vapourPressureDeficit'] };
  }
  return { kind: 'diurnal', title: `${measure.label} (${measure.unit}) – átlagos napi menet`, hint: 'A kijelölt időszak óránkénti átlagai a nap órái szerint', keys: [k] };
}

export default function AnalysisView({ meta }) {
  const [state, dispatch] = useReducer(reducer, meta, createInitialState);
  const measuresByKey = useMemo(() => Object.fromEntries(meta.measures.map((m) => [m.key, m])), [meta.measures]);
  const measure = measuresByKey[state.measure];
  const [compareMeasures, setCompareMeasures] = useState(['temperature', 'precipitation', 'windSpeed', 'cloudCover']);
  const [tab, setTab] = useState('measure');

  // Kiemelés: a tagok (helyszín / régió / ország) nevére kattintva minden elemnél csak a kijelöltek adatai
  // maradnak kiemelve; több tag is kijelölhető, újabb kattintás kiveszi, a jelmagyarázat × gombja törli.
  const [focus, setFocus] = useState([]);
  const toggleFocus = useCallback((memberKey) => {
    if (memberKey == null) return setFocus([]);
    const key = String(memberKey);
    setFocus((f) => (f.includes(key) ? f.filter((k) => k !== key) : [...f, key]));
  }, []);
  useEffect(() => setFocus([]), [state.level]);
  const [selectMode, setSelectMode] = useState(false);
  // Új helyszín felvétele a térképre kattintva (a kijelölő móddal kölcsönösen kizárják egymást).
  const [pickMode, setPickMode] = useState(false);
  const [picked, setPicked] = useState(null);
  const [pickMessage, setPickMessage] = useState(null);
  const queue = useFetch((signal) => api.newLocations(signal), [pickMode], { enabled: pickMode });
  const takenNames = useMemo(
    () => new Set([
      ...meta.locations.map((l) => l.name),
      ...(queue.data ?? []).filter((q) => !['Failed', 'Error'].includes(q.status)).map((q) => q.cityName),
    ].filter(Boolean).map((n) => n.trim().toLocaleLowerCase('hu'))),
    [meta.locations, queue.data],
  );
  const togglePickMode = () => {
    setPickMode((m) => !m);
    setSelectMode(false);
    setPicked(null);
    setPickMessage(null);
  };
  const onPick = useCallback((c) => {
    setPicked(c);
    setPickMessage(null);
  }, []);

  // Másodlagos paraméter csak olyan lehet, amely vizuálisan nem takarja az elsődlegeset:
  // színezés (fill) mellé jel (glyph: irányvonal, buborék), jel mellé színezés. Eső és hóesés nem választható.
  const primaryEncoding = measure.mapEncodings.includes('fill') ? 'fill' : 'glyph';
  const secondaryOptions = [...meta.measures, ...meta.mapSymbols].filter(
    (m) => m.key !== measure.key && !NO_SECONDARY.has(m.key) && m.mapEncodings.includes(primaryEncoding === 'fill' ? 'glyph' : 'fill'),
  );
  const secondary = state.secondaryOn ? secondaryOptions.find((m) => m.key === state.secondary) ?? secondaryOptions[0] : null;

  useEffect(() => {
    if (state.secondaryOn && secondary && secondary.key !== state.secondary) {
      dispatch({ type: 'set', patch: { secondary: secondary.key } });
    }
  }, [state.secondaryOn, secondary, state.secondary]);

  // Szélsebesség (színskála) mellé a térkép magától irány-nyilakat rajzol, ha nincs más másodlagos paraméter.
  const mapSecondary = secondary ?? (measure.colorScheme === 'wind' ? measuresByKey.windDirection : null);
  const extra = extraFor(measure);

  const mapSymbol = mapSecondary?.chart === 'symbol' ? mapSecondary : null;
  const cubeMeasures = [measure.key, mapSymbol ? null : mapSecondary?.key].filter(Boolean);
  const kpiSecondary = mapSymbol ? null : secondary;
  const baseParams = cubeParams(state);
  const key = JSON.stringify(baseParams);

  const cube = useFetch((signal) => api.cube({ ...baseParams, measures: cubeMeasures }, signal), [key, cubeMeasures.join()]);
  const conditions = useFetch((signal) => api.conditions({ ...baseParams, conditions: [] }, signal), [key]);
  const needsWind = measure.key === 'windDirection';
  // A térképi széljelek az elemzés földrajzi szintjétől függetlenül mindig helyszínenként készülnek.
  const mapWind = useFetch(
    (signal) => api.cube({ ...baseParams, level: 'location', measures: ['windDirection', 'windSpeed'] }, signal),
    [key],
    { enabled: needsWind || mapSecondary?.key === 'windDirection' },
  );
  // Az időjárási szimbólumok is helyszínenként jelennek meg.
  const mapSymbols = useFetch(
    (signal) => api.cube({ ...baseParams, level: 'location', measures: [mapSymbol.key] }, signal),
    [key, mapSymbol?.key],
    { enabled: !!mapSymbol },
  );
  const windRose = useFetch((signal) => api.windRose(baseParams, signal), [key], { enabled: tab === 'measure' && (needsWind || extra?.kind === 'rose') });

  const tableKey = state.tableMeasures.join();
  const table = useFetch(
    (signal) =>
      state.tableMeasures.length
        ? Promise.all([
            api.cube({ ...baseParams, grain: 'all', measures: state.tableMeasures }, signal),
            api.cube({ ...baseParams, grain: 'all', level: 'all', measures: state.tableMeasures }, signal),
          ])
        : Promise.resolve(null),
    [key, tableKey],
  );

  // Csúszka: az aktuális részletességi szint periódusai között halad.
  const periods = useMemo(() => (cube.data?.periods ?? []).map(parsePeriod), [cube.data]);
  const [periodIdx, setPeriodIdx] = useState(0);
  useEffect(() => {
    if (!periods.length) return;
    const now = new Date();
    let idx = periods.findLastIndex((p) => p <= now);
    if (idx < 0) idx = periods.length - 1;
    setPeriodIdx(idx);
  }, [periods]);
  const currentPeriod = periods[Math.min(periodIdx, periods.length - 1)] ?? null;

  const order = useMemo(() => memberOrder(state.level, meta), [state.level, meta]);
  const forecastStart = meta.range.forecastMin ? parsePeriod(meta.range.historicalMax ?? meta.range.forecastMin) : null;

  const drillTime = (period, grain) =>
    dispatch({ type: 'drillTime', period, grain, min: meta.range.min?.slice(0, 10), max: meta.range.max?.slice(0, 10) });
  const drillGeo = (memberKey) => state.level !== 'all' && dispatch({ type: 'drillGeo', path: pathFor(state.level, memberKey, meta) });

  // A térképen csak a kiválasztott országok (lefúrás után csak a kiválasztott ország / régió) látszanak.
  const focusCountry = state.geoPath.find((p) => p.level === 'country')?.key;
  const focusRegion = state.geoPath.find((p) => p.level === 'region')?.key;
  // A régióhatárok országonként töltődnek be: csak a térképre felvett országoké.
  const mapGeo = useFetch(() => api.regionsGeoJson(state.mapCountries), [state.mapCountries.join()]);
  const geoFeatures = mapGeo.data?.features ?? NO_FEATURES;
  const visibleGeo = useMemo(() => {
    const show = (cc, rk) => (focusRegion ? String(rk) === focusRegion : focusCountry ? cc === focusCountry : state.mapCountries.includes(cc));
    return {
      geo: { type: 'FeatureCollection', features: geoFeatures.filter((f) => show(f.properties.countryCode, f.properties.regionKey)) },
      locations: meta.locations.filter((l) => show(l.countryCode, l.regionKey)),
    };
  }, [geoFeatures, meta.locations, state.mapCountries, focusCountry, focusRegion]);

  // Helyszínek kijelölése: a térkép kijelölő módjában és a grafikonok helyszínválasztójában ugyanaz a halmaz.
  const pickable = useMemo(() => [...visibleGeo.locations].sort((a, b) => a.locationKey - b.locationKey), [visibleGeo]);
  const toggleLocations = (keys) => dispatch({ type: 'toggleLocations', keys });
  const highlightedRegions = useMemo(
    () => [...new Set([...state.regions, ...meta.locations.filter((l) => state.locations.includes(l.locationKey)).map((l) => l.regionKey)])],
    [state.regions, state.locations, meta.locations],
  );

  const selectPeriod = (p) => {
    const i = periods.findIndex((x) => +x === +p);
    if (i >= 0) setPeriodIdx(i);
  };
  // A tematikus fülek (napenergia, szélenergia, aszály) közös környezete.
  const ctx = {
    params: baseParams,
    paramsKey: key,
    meta,
    byKey: measuresByKey,
    order,
    focus,
    onFocus: toggleFocus,
    grain: state.grain,
    drillTime,
    forecastStart,
    currentPeriod,
    onBrush: (start, end) => dispatch({ type: 'brushTime', start, end }),
    onPeriodSelect: selectPeriod,
    mapMeasure: measure.key,
    showOnMap: (measureKey) => dispatch({ type: 'set', patch: { measure: measureKey } }),
  };

  return (
    <div className="analysis">
      <div className="analysis-sticky">
        <FilterBar state={state} dispatch={dispatch} meta={meta} measure={measure} secondaryOptions={secondaryOptions} secondary={secondary} />
        <OlapBar state={state} dispatch={dispatch} meta={meta} />
      </div>

      {cube.error && <div className="alert error">{cube.error.message}</div>}
      {mapGeo.error && <div className="alert error">A térkép határainak betöltése sikertelen: {mapGeo.error.message}</div>}

      <section className="grid-top">
        <div className="card map-card">
          <div className="card-head">
            <h2>Térkép – {measure.label}{mapSecondary ? ` + ${mapSecondary.label}` : ''}</h2>
            <div className="card-tools">
              <span className="muted small">
                {pickMode
                  ? 'Kattintás a térkép egy pontjára: felvétel új helyszínként'
                  : selectMode
                  ? 'Kattintás egy megyére vagy helyszínre: kijelölés / kivétel'
                  : `Kattintás egy helyszínre: lefúrás a helyszínig · ${
                      !focusCountry && state.mapCountries.length > 1 ? 'országra: szűkítés' : 'megyére / tartományra: szűkítés'
                    }`}
              </span>
              {state.locations.length > 0 && selectMode && (
                <button className="btn small" onClick={() => dispatch({ type: 'clearLocations' })}>Kijelölés törlése</button>
              )}
              <button
                className={selectMode ? 'btn small toggle active' : 'btn small toggle'}
                aria-pressed={selectMode}
                title="Bekapcsolva a térkép elemeire kattintva jelölheted ki a vizsgált helyszíneket"
                onClick={() => {
                  setSelectMode((m) => !m);
                  setPickMode(false);
                  setPicked(null);
                }}
              >
                {selectMode ? '✓ Helyszínek kijelölése' : 'Helyszínek kijelölése'}
                {state.locations.length > 0 && selectMode ? ` (${state.locations.length})` : ''}
              </button>
              <button
                className={pickMode ? 'btn small toggle active' : 'btn small toggle'}
                aria-pressed={pickMode}
                title="Bekapcsolva a térkép egy pontjára kattintva új helyszínt vehetsz fel a betöltési sorba"
                onClick={togglePickMode}
              >
                {pickMode ? '✓ Új helyszín a térképről' : 'Új helyszín a térképről'}
              </button>
            </div>
          </div>
          {pickMode && picked && (
            <MapPickPanel
              point={picked}
              takenNames={takenNames}
              onResolved={(name) => setPicked((p) => (p && p.latitude === picked.latitude && p.longitude === picked.longitude ? { ...p, name } : p))}
              onCancel={() => setPicked(null)}
              onDone={(created) => {
                setPicked(null);
                queue.reload();
                setPickMessage(`${created.cityName} felvéve a betöltési sorba (#${created.queueId}). Az ETL a következő óra egészkor tölti be.`);
              }}
            />
          )}
          {pickMode && pickMessage && <div className="alert success">{pickMessage}</div>}
          <ChoroplethMap
            geo={visibleGeo.geo}
            locations={visibleGeo.locations}
            cube={cube.data}
            windCube={mapWind.data}
            symbolCube={mapSymbol ? mapSymbols.data : null}
            loading={cube.loading || mapGeo.loading || mapWind.loading || (!!mapSymbol && mapSymbols.loading)}
            level={state.level}
            period={currentPeriod}
            measure={measure}
            secondary={mapSecondary}
            selectedRegions={highlightedRegions}
            selectedLocations={state.locations}
            selectMode={selectMode}
            pickMode={pickMode}
            picked={picked}
            onPick={onPick}
            onRegionClick={(feature) =>
              selectMode
                ? toggleLocations(pickable.filter((l) => l.regionKey === feature.properties.regionKey).map((l) => l.locationKey))
                : dispatch({ type: 'mapClick', path: pathFor('region', feature.properties.regionKey, meta) })
            }
            onLocationClick={(loc) =>
              selectMode ? toggleLocations([loc.locationKey]) : dispatch({ type: 'mapClick', path: pathFor('location', loc.locationKey, meta) })
            }
          />
          <TimeSlider
            periods={periods}
            index={periodIdx}
            onChange={setPeriodIdx}
            grain={state.grain}
            forecastStart={forecastStart}
            focused={!!state.periodFocus}
            onFocusPeriod={(period) =>
              dispatch({ type: 'focusPeriod', period, grain: state.grain, min: meta.range.min?.slice(0, 10), max: meta.range.max?.slice(0, 10) })
            }
          />
        </div>

        <div className="side-col">
          {measure.colorScheme === 'pressure' ? (
            <PressureGauge cube={cube.data} period={currentPeriod} grain={state.grain} measure={measure} secondary={kpiSecondary} />
          ) : (
            <KpiCards cube={cube.data} period={currentPeriod} grain={state.grain} measure={measure} secondary={kpiSecondary} />
          )}
          <div className="card">
            <div className="card-head">
              <h2>Időjárási viszonyok</h2>
              <span className="muted small">Kattintás: szűrés</span>
            </div>
            <ConditionChart
              data={conditions.data}
              loading={conditions.loading}
              selected={state.conditions}
              onToggle={(k) => dispatch({ type: 'toggleCondition', key: k })}
              onToggleMany={(keys) => {
                const all = keys.every((k) => state.conditions.includes(k));
                const conditions = all ? state.conditions.filter((k) => !keys.includes(k)) : [...new Set([...state.conditions, ...keys])];
                dispatch({ type: 'set', patch: { conditions } });
              }}
            />
          </div>
        </div>
      </section>

      <div className="tab-bar">
        <div className="tabs" role="tablist" aria-label="Elemzési nézetek">
          {TABS.map((t) => (
            <button key={t.key} role="tab" aria-selected={tab === t.key} className={tab === t.key ? 'tab active' : 'tab'} onClick={() => setTab(t.key)}>
              {t.label}
            </button>
          ))}
        </div>
        <LocationPicker
          locations={pickable}
          selected={state.locations}
          colorOrder={state.level === 'location' ? order : null}
          onToggle={(k) => toggleLocations([k])}
          onClear={() => dispatch({ type: 'clearLocations' })}
        />
      </div>

      {tab === 'measure' && (
        <div role="tabpanel" aria-label="Paraméter elemzése">
          <section className="card">
            <div className="card-head">
              <h2>{needsWind ? 'Szélirány – szélrózsa és iránytű' : `${measure.label} (${measure.unit}) – idősor`}</h2>
              <span className="muted small">
                {needsWind
                  ? 'Az iránytű a csúszka aktuális periódusát mutatja'
                  : `${state.grain !== 'hour' ? 'Kattintás: lefúrás a periódusba · ' : ''}Húzás: időszak kijelölése`}
              </span>
            </div>
            {needsWind ? (
              <div className="wind-grid">
                <WindRose data={windRose.data} loading={windRose.loading} />
                <CompassPanel cube={cube.data} period={currentPeriod} grain={state.grain} order={order} focus={focus} onFocus={toggleFocus} />
              </div>
            ) : (
              <TimeSeriesChart
                cube={cube.data}
                loading={cube.loading}
                measure={measure}
                grain={state.grain}
                order={order}
                currentPeriod={currentPeriod}
                forecastStart={forecastStart}
                onDrill={(period) => drillTime(period)}
                onBrush={(start, end) => dispatch({ type: 'brushTime', start, end })}
                focus={focus}
                onFocus={toggleFocus}
                onPeriodSelect={selectPeriod}
              />
            )}
          </section>

          {extra && (
            <ChartCard title={extra.title} hint={extra.hint} pivotable={extra.kind !== 'panels' && extra.keys.length > 1}>
              {(pivot) => (<>
              {extra.kind === 'panels' && (
                <MultiMeasureChart
                  params={baseParams}
                  paramsKey={key}
                  measures={meta.measures}
                  selected={extra.keys}
                  order={order}
                  forecastStart={forecastStart}
                  onDrill={(period) => drillTime(period)}
                  focus={focus}
                  onFocus={toggleFocus}
                  fixed
                />
              )}
              {extra.kind === 'diurnal' && (
                <DiurnalChart params={baseParams} paramsKey={key} defs={extra.keys.map((k) => measuresByKey[k])} order={order} focus={focus} onFocus={toggleFocus} pivot={pivot} />
              )}
              {extra.kind === 'rose' && (
                <div className="wind-grid">
                  <WindRose data={windRose.data} loading={windRose.loading} />
                  <DiurnalChart params={baseParams} paramsKey={key} defs={extra.keys.map((k) => measuresByKey[k])} order={order} focus={focus} onFocus={toggleFocus} pivot={pivot} />
                </div>
              )}
              </>)}
            </ChartCard>
          )}

          <ChartCard
            title={`Hőtérkép – ${measure.label} (${measure.unit})`}
            hint={`A felbontás az időbeli szintet követi${heatmapMode(state.grain) !== 'hour' ? ' · Kattintás egy cellára: lefúrás' : ''}`}
            pivotable
          >
            {(pivot) => <Heatmap params={baseParams} paramsKey={key} measure={measure} order={order} onDrill={drillTime} focus={focus} onFocus={toggleFocus} pivot={pivot} />}
          </ChartCard>

          <ChartCard
            title={`Éves összehasonlítás – ${measure.label} (${measure.unit})`}
            hint="A teljes betöltött időszak, havi bontásban · Kattintás egy évre: kijelölés · Kattintás a grafikonra: lefúrás a hónapba"
            pivotable
          >
            {(pivot) => <YearOverYearChart params={baseParams} measure={measure} range={meta.range} order={order} onDrill={drillTime} focus={focus} onFocus={toggleFocus} pivot={pivot} />}
          </ChartCard>

          <section className="card">
            <div className="card-head">
              <h2>Éves trend – {measure.label} ({measure.unit})</h2>
              <span className="muted small">A teljes betöltött időszak, éves bontásban · Kattintás: lefúrás az évre</span>
            </div>
            <TrendChart params={baseParams} measure={measure} range={meta.range} order={order} onDrill={drillTime} focus={focus} onFocus={toggleFocus} />
          </section>
        </div>
      )}

      {tab === 'compare' && (
        <div role="tabpanel" aria-label="Paraméterek összehasonlítása">
          <section className="card">
            <div className="card-head">
              <h2>Paraméterek összehasonlítása</h2>
              <span className="muted small">
                Közös időtengely, paraméterenként külön értéktengely{state.grain !== 'hour' ? ' · Kattintás: lefúrás a periódusba' : ''}
              </span>
            </div>
            <MultiMeasureChart
              params={baseParams}
              paramsKey={key}
              measures={meta.measures}
              selected={compareMeasures}
              onSelectedChange={setCompareMeasures}
              order={order}
              forecastStart={forecastStart}
              onDrill={(period) => drillTime(period)}
              focus={focus}
              onFocus={toggleFocus}
            />
          </section>

          <section className="card">
            <div className="card-head">
              <h2>Korrelációs mátrix</h2>
              <span className="muted small">A fent kiválasztott paraméterek között, tagonként (helyszín / régió / ország)</span>
            </div>
            <CorrelationMatrix
              params={baseParams}
              paramsKey={key}
              measures={meta.measures}
              selected={compareMeasures}
              order={order}
              focus={focus}
              onFocus={toggleFocus}
            />
          </section>
        </div>
      )}

      {tab === 'solar' && <SolarTab ctx={ctx} />}
      {tab === 'wind' && <WindTab ctx={ctx} />}
      {tab === 'drought' && <DroughtTab ctx={ctx} />}

      {tab === 'conditions' && (
        <section className="card" role="tabpanel" aria-label="Időjárási viszonyok megoszlása">
          <div className="card-head">
            <h2>Időjárási viszonyok megoszlása</h2>
            <span className="muted small">Az órák aránya periódusonként · Súlyosság → viszony</span>
          </div>
          <ConditionTimeline
            params={baseParams}
            paramsKey={key}
            selected={state.conditions}
            onToggle={(k) => dispatch({ type: 'toggleCondition', key: k })}
          />
        </section>
      )}

      {tab === 'table' && (
        <section className="card" role="tabpanel" aria-label="Aggregált táblázat">
          <div className="card-head">
            <h2>Aggregált táblázat</h2>
            <span className="muted small">A teljes kijelölt időszakra, a választott földrajzi szinten</span>
          </div>
          <PivotTable
            measures={meta.measures}
            selected={state.tableMeasures}
            onSelectedChange={(tableMeasures) => dispatch({ type: 'set', patch: { tableMeasures } })}
            pivot={state.pivot}
            onPivot={() => dispatch({ type: 'set', patch: { pivot: !state.pivot } })}
            data={table.data}
            loading={table.loading}
            error={table.error}
            level={state.level}
            onMemberClick={(m) => drillGeo(m.key)}
          />
        </section>
      )}
    </div>
  );
}
