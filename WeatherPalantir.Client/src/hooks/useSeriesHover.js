import { useEffect, useRef } from 'react';

/**
 * Sorozat kiemelése: ha a kurzor (vagy billentyűzetes fókusz) egy data-series jelölésű elemen áll (pl. a jelmagyarázat
 * egy tételén), az ábra azonos kulcsú elemei kiemelődnek, a többi elhalványul. Az ábra nem rajzolódik újra,
 * csak osztályok váltanak, így sok sorozatnál is azonnali. A rajzoló effektek után kell meghívni.
 */
export function useSeriesHover(wrapRef) {
  const current = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;

    const apply = () => {
      const items = [...wrap.querySelectorAll('[data-series]')];
      if (!items.some((el) => el.dataset.series === current.current)) current.current = null;
      for (const el of items) {
        const lit = el.dataset.series === current.current;
        el.classList.toggle('lit', lit);
        el.classList.toggle('faded', current.current != null && !lit);
      }
    };
    const set = (key) => {
      if (key === current.current) return;
      current.current = key;
      apply();
    };
    const keyOf = (el) => el.closest('[data-series]')?.dataset.series ?? null;
    const over = (event) => set(keyOf(event.target));
    const focus = (event) => { if (event.target.matches(':focus-visible')) set(keyOf(event.target)); };
    const clear = () => set(null);

    apply();
    wrap.addEventListener('pointerover', over);
    wrap.addEventListener('pointerleave', clear);
    wrap.addEventListener('focusin', focus);
    wrap.addEventListener('focusout', clear);
    return () => {
      wrap.removeEventListener('pointerover', over);
      wrap.removeEventListener('pointerleave', clear);
      wrap.removeEventListener('focusin', focus);
      wrap.removeEventListener('focusout', clear);
    };
  });
}
