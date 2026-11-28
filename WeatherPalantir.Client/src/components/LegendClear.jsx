/** A jelmagyarázat végén álló gomb: törli a tagok kijelölését (kiemelését). */
export default function LegendClear({ active, onClear }) {
  if (!active) return null;
  return (
    <button className="legend-clear" onClick={onClear} title="Kijelölés törlése" aria-label="Kijelölés törlése">
      ×
    </button>
  );
}
