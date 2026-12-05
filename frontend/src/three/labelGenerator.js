import * as THREE from 'three';

const S = 2048;
const MATTE = 'rgb(0,56,217)';  // roughness 0.22, metalness 0.85
const PAPER = 'rgb(0,128,40)';  // keeps the nutrition panel white and readable
const FOIL = 'rgb(0,45,225)';
const LOGO = "Pacifico, 'Brush Script MT', cursive";
const SCRIPT = "'Dancing Script', cursive";
const BODY = { 'blue-raspberry': '#0789c4', 'grape-rush': '#4b1a9e' }; // others use the database colour
const SANS = 'Jost, sans-serif';

export function makeLabel(f, art) {
  const color = document.createElement('canvas'), mask = document.createElement('canvas');
  color.width = color.height = mask.width = mask.height = S;
  const c = color.getContext('2d'), m = mask.getContext('2d');
  m.fillStyle = MATTE; m.fillRect(0, 0, S, S);
  for (let x = 0; x < S; x += 2) { // brushed variation in roughness
    m.fillStyle = `rgb(0,${44 + Math.round(Math.random() * 26)},217)`; m.fillRect(x, 0, 2, S);
  }
  c.fillStyle = BODY[f.slug] || f.label; c.fillRect(0, 0, S, S);

  const both = (fill, draw) => { c.fillStyle = fill; draw(c); m.fillStyle = FOIL; draw(m); };
  // The wrap is wider than it is tall, so artwork is squeezed to look true on the can.
  const SQ = 0.6;
  const text = (g, s, x, y, font, max) => {
    g.save(); g.translate(x, y); g.scale(SQ, 1); g.font = font; g.fillText(s, 0, 0, max / SQ); g.restore();
  };
  c.textAlign = m.textAlign = 'center';

  // Two leaves above the logo
  for (const [x, angle] of [[990, -0.7], [1058, 0.55]]) {
    c.save(); c.translate(x, 385); c.scale(SQ, 1); c.rotate(angle);
    c.fillStyle = '#6cc63b'; c.beginPath(); c.moveTo(0, 55);
    c.quadraticCurveTo(-55, 0, 0, -70); c.quadraticCurveTo(55, 0, 0, 55); c.fill();
    c.strokeStyle = '#2f7d1e'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 55); c.lineTo(0, -50); c.stroke();
    c.restore();
  }
  // Slanted script logo
  c.save(); c.translate(1024, 620); c.rotate(-0.07); c.scale(SQ, 1);
  c.font = `270px ${LOGO}`;
  c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 14; c.shadowOffsetY = 12;
  c.fillStyle = '#fff'; c.fillText('Fruva', 0, 0, 1200);
  c.restore();
  c.fillStyle = '#fff';
  c.letterSpacing = '12px';
  text(c, 'FEEL THE FIZZ', 1024, 745, `500 54px ${SANS}`, 640);
  c.letterSpacing = '0px';
  const flavour = f.name.replace(/^Electric | Pop$| Rush$| Twist$/g, '').toLowerCase();
  text(c, flavour, 1024, 890, `700 130px ${SCRIPT}`, 720);

  // Fruit artwork, rendered from the 3D models
  if (art) c.drawImage(art, 1024 - (900 * SQ) / 2, 900, 900 * SQ, 900);

  // Spec bar
  c.fillRect(780, 1830, 488, 3);
  c.beginPath(); c.moveTo(800, 1865); c.quadraticCurveTo(825, 1910, 800, 1925); c.quadraticCurveTo(775, 1910, 800, 1865); c.fill();
  text(c, 'REFRESHING & DELICIOUS', 1000, 1912, `500 38px ${SANS}`, 330);
  c.fillRect(1176, 1865, 2, 64);
  text(c, '250 ml ℮', 1228, 1912, `500 44px ${SANS}`, 90);

  // Back panel is centred on the wrap seam, so draw it at both edges.
  const n = f.nutrition;
  const rows = [['Calories', n.calories], ['Total Fat', n.fat], ['Sodium', n.sodium], ['Total Carbs', n.carbs], ['Total Sugars', n.sugars], ['Protein', n.protein]];
  for (const o of [0, S]) {
    c.fillStyle = '#fff'; c.fillRect(o - 300, 400, 600, 1240);
    m.fillStyle = PAPER; m.fillRect(o - 300, 400, 600, 1240);
    c.fillStyle = '#111'; c.textAlign = 'center';
    text(c, 'Nutrition Facts', o, 500, `600 90px ${SANS}`, 540);
    text(c, 'Per 250ml can', o, 565, `400 46px ${SANS}`, 540);
    c.fillRect(o - 270, 595, 540, 18);
    rows.forEach(([a, b], i) => {
      const y = 690 + i * 100;
      c.textAlign = 'left'; text(c, a, o - 265, y, `400 56px ${SANS}`, 370);
      c.textAlign = 'right'; text(c, String(b), o + 265, y, `600 56px ${SANS}`, 150);
      c.fillRect(o - 270, y + 28, 540, 4);
    });
    let x = o - 220;
    for (let i = 0; x < o + 210; i++) { const w = 4 + ((i * 7) % 3) * 4; c.fillRect(x, 1330, w, 210); x += w + 6 + (i % 2) * 4; }
    c.textAlign = 'center'; text(c, 'SAMPLE BARCODE', o, 1600, `400 44px ${SANS}`, 540);
  }
  const map = new THREE.CanvasTexture(color);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const orm = new THREE.CanvasTexture(mask);
  orm.anisotropy = 8;
  return { map, orm };
}
