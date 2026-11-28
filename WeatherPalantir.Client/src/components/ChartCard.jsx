import { useState } from 'react';

/**
 * Vizuális elem kártyája címmel és rövid súgóval. Pivotálható elemnél a cím mellett megjelenik
 * a pivot gomb; ilyenkor a tartalom függvény, amely megkapja az aktuális pivot állapotot.
 */
export default function ChartCard({ title, hint, pivotable = false, children }) {
  const [pivot, setPivot] = useState(false);
  return (
    <section className="card">
      <div className="card-head">
        <div className="card-title">
          <h2>{title}</h2>
          {pivotable && (
            <button
              className={pivot ? 'pivot-btn active' : 'pivot-btn'}
              aria-pressed={pivot}
              title={pivot ? 'Pivot: vissza az eredeti elrendezéshez' : 'Pivot: a két dimenzió felcserélése'}
              onClick={() => setPivot((p) => !p)}
            >
              ⇄
            </button>
          )}
        </div>
        {hint && <span className="muted small">{hint}</span>}
      </div>
      {typeof children === 'function' ? children(pivot) : children}
    </section>
  );
}
