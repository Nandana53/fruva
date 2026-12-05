import { useState } from 'react';
import { PALETTES } from '../palettes.js';
import Fx from './Fx.jsx';

const background = ({ a, b }) =>
  `radial-gradient(ellipse at 50% 45%, transparent 35%, rgba(0,0,0,.45)), radial-gradient(circle at 50% 45%, ${b}, ${a} 78%)`;

// Same structure and timing as Fruva.html: two crossfading gradients and a sliding track of words.
export default function Backdrop({ index, view }) {
  const [layers, setLayers] = useState({ index, top: 0, colors: [index, index] });
  if (layers.index !== index) {
    const top = 1 - layers.top, colors = [...layers.colors];
    colors[top] = index;
    setLayers({ index, top, colors });
  }
  return (
    <div className="backdrop" aria-hidden="true">
      {layers.colors.map((c, i) => (
        <div key={i} className="bg" style={{ background: background(PALETTES[c % PALETTES.length]), opacity: layers.top === i ? 1 : 0 }} />
      ))}
      <div className="track" style={{ transform: `translateX(${(-view * 100) / 3}%)` }}>
        {['FRUVA', 'FIZZ', '360°'].map((w) => <div className="page" key={w}><div className="giant"><Fx>{w}</Fx></div></div>)}
      </div>
    </div>
  );
}
