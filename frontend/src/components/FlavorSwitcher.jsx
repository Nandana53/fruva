import { PALETTES } from '../palettes.js';

export default function FlavorSwitcher({ flavors, index, onChange }) {
  const step = (d) => onChange((index + d + flavors.length) % flavors.length);
  return (
    <div className="switcher">
      <button onClick={() => step(-1)} aria-label="Previous flavour">←</button>
      {flavors.map((f, i) => (
        <button key={f.slug} className="swatch" style={{ background: PALETTES[i % PALETTES.length].b }} title={f.name} aria-label={f.name}
          aria-pressed={i === index} onClick={() => onChange(i)} />
      ))}
      <button onClick={() => step(1)} aria-label="Next flavour">→</button>
    </div>
  );
}
