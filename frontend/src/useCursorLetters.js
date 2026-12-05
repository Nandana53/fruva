import { useEffect } from 'react';

// Same effect and values as Fruva.html. The easing comes from the CSS transition on .ch.
export default function useCursorLetters() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let queued = false, frame = 0;
    const ripple = (x, y) => {
      if (queued) return;
      queued = true;
      frame = requestAnimationFrame(() => {
        queued = false;
        const list = [...document.querySelectorAll('.ch')], rects = list.map((e) => e.getBoundingClientRect());
        list.forEach((e, i) => {
          const r = rects[i], dx = r.left + r.width / 2 - x, dy = r.top + r.height / 2 - y;
          const p = Math.max(0, 1 - Math.hypot(dx, dy) / 130);
          e.style.transform = p ? `translateY(${-p * 14}px) scale(${1 + p * 0.14}) rotate(${dx * p * 0.08}deg)` : '';
          e.style.color = p > 0.3 ? 'var(--acc)' : '';
          e.style.fontWeight = p > 0.45 ? 600 : '';
        });
      });
    };
    const move = (e) => ripple(e.clientX, e.clientY);
    const up = (e) => { if (e.pointerType !== 'mouse') ripple(-999, -999); };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      cancelAnimationFrame(frame);
    };
  }, []);
}
