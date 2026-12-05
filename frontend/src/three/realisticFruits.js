import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';

const V = THREE.Vector3;
const noise = (x, y, z) => (Math.sin(x * 7.1 + y * 3.3) + Math.sin(y * 8.7 + z * 4.1) + Math.sin(z * 6.3 + x * 5.2)) / 3;

// Push vertices along their radius to break up perfect primitives.
function displace(geo, amount, freq = 1) {
  const p = geo.attributes.position, v = new V(), seed = Math.random() * 10; // every piece differs
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    v.multiplyScalar(1 + noise(v.x * freq * 4 + seed, v.y * freq * 4 + seed, v.z * freq * 4 + seed) * amount);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
function tex(draw, srgb) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const speckle = (n, size, base = '#808080') => tex((g) => {
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < n; i++) {
    const v = Math.random() * 255; g.fillStyle = `rgba(${v},${v},${v},.6)`;
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, size * (0.4 + Math.random()), 0, 7); g.fill();
  }
});
const stripes = () => tex((g) => {
  g.fillStyle = '#4f9a35'; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#123f17'; g.lineWidth = 15;
  for (let x = 10; x < 256; x += 42) {
    g.beginPath();
    for (let y = 0; y <= 256; y += 12) g.lineTo(x + Math.sin(y * 0.2 + x) * 7, y);
    g.stroke();
  }
}, true);
const mat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.5, ...o });
const ice = (color) => mat(color, { transmission: 0.95, ior: 1.31, thickness: 0.4, roughness: 0.12 });
function mesh(parent, geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o;
}
// Evenly spread n points over a sphere.
const fib = (n, fn) => {
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996;
    fn(new V(Math.cos(a) * q, y, Math.sin(a) * q), i);
  }
};

// Icy Fresnel rim: brightens surfaces seen at a grazing angle.
function frost(material, color, strength) {
  const tint = { value: new THREE.Color(color).multiplyScalar(strength) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimTint = tint;
    shader.fragmentShader = 'uniform vec3 rimTint;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n totalEmissiveRadiance += rimTint * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);');
  };
  material.customProgramCacheKey = () => 'frost';
  return material;
}

function makeBerry() {
  const g = new THREE.Group();
  const bumps = speckle(1600, 2);
  const skin = (color, o = {}) => frost(mat(color, {
    roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12, bumpMap: bumps, bumpScale: 0.8,
    sheen: 0.6, sheenColor: new THREE.Color(0x88d8ff), ...o,
  }), 0xcfeeff, 0.55);
  const skins = [skin(0x1258d6), skin(0x0b2f9c), skin(0x1796f0, { transmission: 0.35, thickness: 0.15 })];
  const drupes = [0, 1, 2].map(() => displace(new THREE.SphereGeometry(0.058, 20, 16), 0.07, 6));
  const hairs = [];
  mesh(g, new THREE.SphereGeometry(0.13, 24, 18), skins[1]).scale.y = 1.2; // dark core behind the crevices
  fib(78, (d, i) => {
    const p = d.clone().multiply(new V(0.17, 0.21, 0.17)).multiplyScalar(0.93 + Math.random() * 0.14);
    const o = mesh(g, drupes[i % 3], skins[Math.floor(Math.random() * 3)], p.x, p.y, p.z);
    o.scale.setScalar(0.78 + Math.random() * 0.45);
    o.rotation.set(Math.random() * 3, Math.random() * 3, 0);
    if (i % 2) {
      const tip = p.clone().addScaledVector(d, 0.055);
      hairs.push(tip, tip.clone().addScaledVector(d, 0.03));
    }
  });
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(hairs),
    new THREE.LineBasicMaterial({ color: 0xe4f5ff, transparent: true, opacity: 0.45 })));
  return g;
}

// One hexagonal crystal with a pointed, off-centre tip.
function crystal(radius, height) {
  const geo = new THREE.LatheGeometry([[0, 0], [radius * 0.8, 0.005], [radius, height * 0.68], [0, height]].map(([x, y]) => new THREE.Vector2(x, y)), 6);
  const flat = geo.toNonIndexed();
  flat.computeVertexNormals();
  geo.dispose();
  return flat;
}
// Rock candy: a tight cluster of faceted blue and clear crystals.
function makeRockCandy() {
  const g = new THREE.Group();
  const glassy = (color, deep) => frost(mat(color, {
    transmission: 0.9, ior: 1.5, thickness: 0.35, roughness: 0.06, clearcoat: 1, flatShading: true,
    attenuationColor: new THREE.Color(deep), attenuationDistance: 0.6, specularIntensity: 1, envMapIntensity: 2.2,
  }), 0xe8f8ff, 0.5);
  const blue = glassy(0x74cfff, 0x0a6fe0), clear = glassy(0xf4fcff, 0xbfe6ff);
  fib(17, (d, i) => {
    const o = mesh(g, crystal(0.05 + Math.random() * 0.04, 0.16 + Math.random() * 0.14), i % 3 ? blue : clear);
    o.quaternion.setFromUnitVectors(new V(0, 1, 0), d);
    o.rotateY(Math.random() * 6);
  });
  return g;
}
const makeIce = makeRockCandy;

function sector(r, depth) {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.absarc(0, 0, r, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9, false); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelSize: 0.012, bevelThickness: 0.012, curveSegments: 40 });
  geo.translate(0, r / 2, -depth / 2);
  return geo;
}
function makeWatermelon() {
  const g = new THREE.Group();
  const rind = stripes(); rind.repeat.set(2, 2);
  const pores = speckle(900, 3); pores.repeat.set(3, 3);
  // Three nested slabs: rind, pith, flesh. Inner layers are slightly thicker so their faces show.
  const layer = (r, depth, m) => { const geo = sector(r, depth); geo.translate(0, (0.44 - r) / 2, 0); mesh(g, geo, m); };
  layer(0.44, 0.14, mat(0xffffff, { map: rind, bumpMap: rind, bumpScale: 0.6 }));
  layer(0.402, 0.15, mat(0xdcefc0, { roughness: 0.5 }));
  layer(0.368, 0.162, mat(0xe8213f, { bumpMap: pores, bumpScale: 1.5, roughness: 0.35, clearcoat: 0.8 }));
  const seed = new THREE.LatheGeometry([[0, -0.03], [0.015, -0.018], [0.016, 0], [0.006, 0.022], [0, 0.032]].map(([x, y]) => new THREE.Vector2(x, y)), 12);
  const black = mat(0x1c0c08, { roughness: 0.15 });
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * 0.23, r = i % 2 ? 0.27 : 0.19;
    for (const z of [-0.094, 0.094]) {
      const s = mesh(g, seed, black, Math.sin(a) * r, 0.22 - Math.cos(a) * r, z);
      s.rotation.z = a; s.scale.z = 0.5;
    }
  }
  return g;
}
function makeBubble() {
  const g = new THREE.Group();
  mesh(g, new THREE.SphereGeometry(0.12, 32, 24), ice(0xffffff)).material.roughness = 0.02;
  return g;
}

function makePeach() {
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.3, 96, 64, 0, Math.PI); // z >= 0 half
  const p = geo.attributes.position, colors = [], v = new V();
  const a = new THREE.Color(0xffb04a), b = new THREE.Color(0xd8452f), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const crease = 1 - 0.16 * Math.exp(-((v.x / 0.045) ** 2)) * (v.z / 0.3);
    v.multiplyScalar(crease * (1 + noise(v.x * 9, v.y * 9, v.z * 9) * 0.025));
    p.setXYZ(i, v.x, v.y, v.z);
    c.lerpColors(a, b, THREE.MathUtils.clamp(0.5 + noise(v.x * 4, v.y * 4, v.z * 4), 0, 1));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  mesh(g, geo, mat(0xffffff, { vertexColors: true, roughness: 0.75, clearcoat: 0, sheen: 0.8, sheenColor: new THREE.Color(0xffd9b0), bumpMap: speckle(2500, 1), bumpScale: 0.3 }));
  const face = tex((x) => {
    const gr = x.createRadialGradient(128, 128, 20, 128, 128, 128);
    gr.addColorStop(0, '#a52a1e'); gr.addColorStop(0.3, '#e8662c'); gr.addColorStop(0.55, '#ffc14d'); gr.addColorStop(1, '#ffab3d');
    x.fillStyle = gr; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(170,40,20,.35)';
    for (let i = 0; i < 70; i++) { const t = i * 0.09; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(t) * (50 + (i % 5) * 9), 128 + Math.sin(t) * (50 + (i % 5) * 9)); x.stroke(); }
  }, true);
  mesh(g, new THREE.CircleGeometry(0.297, 64), mat(0xffffff, { map: face, side: THREE.DoubleSide, roughness: 0.25 }));
  // Hollow-looking pit cavity
  const pit = mesh(g, displace(new THREE.SphereGeometry(0.085, 48, 32), 0.2, 4), mat(0x7a2414, { roughness: 0.5 }));
  pit.scale.set(0.85, 1.15, 0.3);
  return g;
}
function roundedCube(size, radius) {
  const geo = new THREE.BoxGeometry(size, size, size, 14, 14, 14), p = geo.attributes.position;
  const half = size / 2 - radius, v = new V(), inner = new V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    inner.copy(v).clampScalar(-half, half);
    v.sub(inner).normalize().multiplyScalar(radius).add(inner);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
function makeMango() {
  const g = new THREE.Group();
  mesh(g, displace(roundedCube(0.28, 0.05), 0.035, 3), mat(0xffa800, { roughness: 0.18, clearcoat: 1, bumpMap: speckle(500, 4), bumpScale: 0.6 }));
  return g;
}

function makeGrapes() {
  const g = new THREE.Group();
  const bloom = mat(0x4a1680, { roughness: 0.35, clearcoat: 0.4, sheen: 0.6, sheenColor: new THREE.Color(0xb7a6ff), roughnessMap: speckle(300, 14, '#b0b0b0') });
  const grape = displace(new THREE.SphereGeometry(0.095, 40, 32), 0.02, 3);
  [[0.17, 6], [0.13, 5], [0.08, 4], [0, 1]].forEach(([r, n], row) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + row;
      const o = mesh(g, grape, bloom, Math.cos(a) * r, 0.14 - row * 0.13 + Math.random() * 0.04, Math.sin(a) * r);
      o.scale.set(1, 1.1 + Math.random() * 0.15, 1);
    }
  });
  const curve = new THREE.CatmullRomCurve3([new V(0, 0.12, 0), new V(0.02, 0.27, 0), new V(0.09, 0.36, 0.02)]);
  mesh(g, new THREE.TubeGeometry(curve, 20, 0.022, 10), mat(0x6b4a26, { roughness: 0.85, clearcoat: 0 }));
  return g;
}

function leaflet() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (const [x, y] of [[0.03, 0.04], [0.025, 0.06], [0.045, 0.1], [0.025, 0.11], [0.02, 0.15], [0, 0.2], [-0.02, 0.15], [-0.025, 0.11], [-0.045, 0.1], [-0.025, 0.06], [-0.03, 0.04]]) s.lineTo(x, y);
  const geo = new THREE.ShapeGeometry(s), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, -(p.getY(i) ** 2) * 1.6); // curl
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}
function makeStrawberry() {
  const g = new THREE.Group();
  const dirs = [];
  fib(70, (d) => dirs.push(d));
  // Heart taper: narrow towards the tip.
  const shape = (d, r) => {
    const taper = 0.55 + 0.45 * THREE.MathUtils.smoothstep(d.y, -1, 0.5);
    return new V(d.x * 0.25 * taper * r, d.y * 0.29 * r, d.z * 0.25 * taper * r);
  };
  const geo = new THREE.SphereGeometry(1, 128, 96), p = geo.attributes.position, v = new V();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let near = 9;
    for (const d of dirs) near = Math.min(near, v.distanceToSquared(d));
    const q = shape(v, 1 - 0.07 * Math.exp(-near / 0.008));
    p.setXYZ(i, q.x, q.y, q.z);
  }
  geo.computeVertexNormals();
  mesh(g, geo, mat(0xd90f24, { roughness: 0.25, clearcoat: 0.9 }));
  const seed = new THREE.SphereGeometry(0.011, 8, 6), yellow = mat(0xf2d15c, { roughness: 0.4 });
  for (const d of dirs) if (d.y < 0.85) { const q = shape(d, 0.945); mesh(g, seed, yellow, q.x, q.y, q.z); }
  const leaf = leaflet(), green = mat(0x2f8f35, { side: THREE.DoubleSide, roughness: 0.6, clearcoat: 0 });
  for (let i = 0; i < 8; i++) { const l = mesh(g, leaf, green, 0, 0.283, 0); l.rotation.y = (i / 8) * Math.PI * 2; }
  mesh(g, new THREE.CylinderGeometry(0.012, 0.018, 0.09, 8), green, 0, 0.32, 0);
  return g;
}
function makeLemon() {
  const g = new THREE.Group();
  const face = tex((x) => {
    x.fillStyle = '#fff4c2'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      x.fillStyle = '#ffd92e'; x.beginPath(); x.moveTo(128, 128); x.arc(128, 128, 108, a + 0.05, a + 0.65); x.fill();
      for (let j = 0; j < 45; j++) { // pulp vesicles
        const t = a + 0.1 + Math.random() * 0.5, r = 25 + Math.random() * 78;
        x.fillStyle = `rgba(255,250,190,${0.3 + Math.random() * 0.4})`;
        x.beginPath(); x.ellipse(128 + Math.cos(t) * r, 128 + Math.sin(t) * r, 8, 2.5, t, 0, 7); x.fill();
      }
    }
  }, true);
  const peel = speckle(1200, 2); peel.repeat.set(8, 1);
  const flesh = mat(0xffffff, { map: face, transmission: 0.25, thickness: 0.1, emissive: 0x332a00, roughness: 0.15 });
  const skin = mat(0xffcf12, { bumpMap: peel, bumpScale: 2, roughness: 0.4 });
  mesh(g, new THREE.CylinderGeometry(0.32, 0.32, 0.075, 72), [skin, flesh, flesh]).rotation.x = Math.PI / 2;
  return g;
}

// Coarse sparkling sugar: many tiny crystals placed on a surface by `place`.
function sugar(parent, count, place, color = 0xffffff, size = 0.011) {
  const inst = new THREE.InstancedMesh(new THREE.OctahedronGeometry(size),
    mat(color, { roughness: 0.05, clearcoat: 1, flatShading: true, emissive: 0x222222 }), count);
  const d = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    d.position.copy(place(i));
    d.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    d.scale.setScalar(0.5 + Math.random());
    d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
  }
  parent.add(inst);
}
const crystalMat = (color) => mat(color, { transmission: 0.9, ior: 1.54, thickness: 0.3, roughness: 0.08, clearcoat: 1, flatShading: true });

function makeMelonChunk() {
  const g = new THREE.Group();
  const pores = speckle(900, 3);
  mesh(g, displace(roundedCube(0.27, 0.045), 0.07, 3), mat(0xe51d3d, { bumpMap: pores, bumpScale: 2, roughness: 0.3, clearcoat: 0.9, transmission: 0.2, thickness: 0.25 }));
  const black = mat(0x1c0c08, { roughness: 0.12 });
  for (const [x, y] of [[-0.05, 0.03], [0.06, -0.04]]) {
    mesh(g, new THREE.SphereGeometry(0.018, 12, 10), black, x, y, 0.138).scale.set(0.7, 1.3, 0.4);
  }
  return g;
}
function gummy(color) {
  return mat(color, { transmission: 0.55, thickness: 0.2, ior: 1.4, roughness: 0.35, emissive: color, emissiveIntensity: 0.12 });
}
function makeGummyRing() {
  const g = new THREE.Group();
  mesh(g, new THREE.TorusGeometry(0.17, 0.062, 24, 64), gummy(0xff2f92));
  sugar(g, 520, () => {
    const u = Math.random() * Math.PI * 2, v = Math.random() * Math.PI * 2, r = 0.17 + 0.064 * Math.cos(v);
    return new V(Math.cos(u) * r, Math.sin(u) * r, 0.064 * Math.sin(v));
  });
  return g;
}
function makeGummyBelt() {
  const g = new THREE.Group();
  const wave = (x) => Math.sin(x * 11) * 0.07;
  const geo = new THREE.BoxGeometry(0.62, 0.035, 0.13, 48, 1, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + wave(p.getX(i)));
  geo.computeVertexNormals();
  mesh(g, geo, gummy(0x4ce01f));
  sugar(g, 420, (i) => {
    const x = (Math.random() - 0.5) * 0.62;
    return new V(x, wave(x) + (i % 2 ? 0.02 : -0.02), (Math.random() - 0.5) * 0.13);
  });
  return g;
}

// A flat-faced crescent slice with a coloured skin along its outer curve.
function crescent(parent, outer, flesh, skin) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, 0.35, Math.PI - 0.35, false);
  shape.quadraticCurveTo(0, outer * 0.15, Math.cos(0.35) * outer, Math.sin(0.35) * outer);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.1, bevelSize: 0.018, bevelThickness: 0.025, bevelSegments: 4, curveSegments: 40 });
  geo.translate(0, -outer * 0.62, -0.05);
  mesh(parent, geo, flesh);
  const rind = mesh(parent, new THREE.TorusGeometry(outer + 0.016, 0.028, 12, 48, Math.PI - 0.7), skin, 0, -outer * 0.62);
  rind.rotation.z = 0.35; rind.scale.z = 2.4;
}
const fibres = (base, line) => tex((x) => {
  x.fillStyle = base; x.fillRect(0, 0, 256, 256);
  x.strokeStyle = line;
  for (let i = 0; i < 240; i++) {
    const px = Math.random() * 256, py = Math.random() * 256;
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + 6, py + 26 + Math.random() * 20); x.stroke();
  }
}, true);

function makeMangoSlice() {
  const g = new THREE.Group();
  const map = fibres('#ffab0f', 'rgba(255,228,120,.7)'); map.repeat.set(3, 3);
  crescent(g, 0.34, mat(0xffffff, { map, roughness: 0.18, clearcoat: 1, transmission: 0.2, thickness: 0.2 }),
    mat(0xd9481c, { roughness: 0.45, bumpMap: speckle(900, 2), bumpScale: 0.6 }));
  return g;
}
function makePeachWedge() {
  const g = new THREE.Group();
  const map = fibres('#ffb066', 'rgba(222,70,70,.45)'); map.repeat.set(3, 3);
  crescent(g, 0.32, mat(0xffffff, { map, roughness: 0.15, clearcoat: 1, transmission: 0.2, thickness: 0.2 }),
    mat(0xdb5a38, { roughness: 0.85, clearcoat: 0, sheen: 1, sheenColor: new THREE.Color(0xffd2b0), bumpMap: speckle(2500, 1), bumpScale: 0.4 }));
  return g;
}
const honey = () => mat(0xffa918, { transmission: 0.85, thickness: 0.35, ior: 1.49, roughness: 0.04, clearcoat: 1, attenuationColor: new THREE.Color(0xd96a00), attenuationDistance: 0.5, emissive: 0x3a1c00 });
function makeHoneyDrop() {
  const g = new THREE.Group();
  const pts = [[0, -0.15], [0.07, -0.135], [0.105, -0.07], [0.09, 0.01], [0.045, 0.09], [0.018, 0.16], [0, 0.2]];
  mesh(g, new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), honey());
  return g;
}
function makeHoneyRibbon() {
  const g = new THREE.Group();
  const pts = Array.from({ length: 40 }, (_, i) => {
    const t = i / 39;
    return new V(Math.cos(t * 9) * (0.08 + t * 0.07), 0.3 - t * 0.6, Math.sin(t * 9) * (0.08 + t * 0.07));
  });
  mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.022, 10), honey());
  for (const p of [pts[0], pts[39]]) mesh(g, new THREE.SphereGeometry(0.036, 20, 16), honey(), p.x, p.y, p.z);
  return g;
}

function makeHalfGrape() {
  const g = new THREE.Group();
  const dome = new THREE.SphereGeometry(0.17, 48, 32, 0, Math.PI);
  mesh(g, displace(dome, 0.02, 3), mat(0x42106e, { roughness: 0.4, sheen: 1, sheenColor: new THREE.Color(0xcfc4ff), roughnessMap: speckle(300, 14, '#b0b0b0') }));
  const pulp = tex((x) => {
    const r = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    r.addColorStop(0, '#eef7c8'); r.addColorStop(0.7, '#c5dc86'); r.addColorStop(0.9, '#8f9a55'); r.addColorStop(1, '#4a156f');
    x.fillStyle = r; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(255,255,230,.55)'; x.lineWidth = 3;
    for (let i = 0; i < 14; i++) { x.beginPath(); x.moveTo(128, 128); x.quadraticCurveTo(128 + Math.cos(i) * 40, 128 + Math.sin(i) * 90, 128 + Math.cos(i * 0.45) * 100, 128 + Math.sin(i * 0.45) * 100); x.stroke(); }
  }, true);
  mesh(g, new THREE.CircleGeometry(0.169, 64), mat(0xffffff, { map: pulp, side: THREE.DoubleSide, roughness: 0.1, clearcoat: 1, emissive: 0x1c2408 }));
  for (const x of [-0.025, 0.025]) mesh(g, new THREE.SphereGeometry(0.016, 12, 10), mat(0x8a7a42), x, 0, 0.004).scale.set(0.7, 1.5, 0.4);
  return g;
}
function makeHardCandy() {
  const g = new THREE.Group();
  mesh(g, new THREE.IcosahedronGeometry(0.17, 0), crystalMat(0xa855f7)).scale.set(1, 1.25, 0.85);
  return g;
}
function makePastille() {
  const g = new THREE.Group();
  mesh(g, displace(new THREE.SphereGeometry(0.15, 48, 32), 0.03, 4), mat(0xc9a6f5, { roughness: 0.55, transmission: 0.25, thickness: 0.2 })).scale.y = 0.55;
  sugar(g, 220, () => {
    const d = new V().randomDirection();
    return d.multiply(new V(0.153, 0.085, 0.153));
  }, 0xffffff, 0.007);
  return g;
}

function makeHalfStrawberry() {
  const g = new THREE.Group();
  const outline = new THREE.Shape();
  outline.moveTo(0, -0.29);
  outline.bezierCurveTo(0.12, -0.24, 0.27, -0.02, 0.24, 0.14);
  outline.bezierCurveTo(0.2, 0.29, -0.2, 0.29, -0.24, 0.14);
  outline.bezierCurveTo(-0.27, -0.02, -0.12, -0.24, 0, -0.29);
  const skin = new THREE.ExtrudeGeometry(outline, { depth: 0.07, bevelSize: 0.015, bevelThickness: 0.05, bevelSegments: 6, curveSegments: 48 });
  mesh(g, skin, mat(0xd90f24, { roughness: 0.2, clearcoat: 1 }), 0, 0, -0.12);
  const inside = tex((x) => {
    const r = x.createRadialGradient(128, 128, 8, 128, 128, 128);
    r.addColorStop(0, '#fff0e8'); r.addColorStop(0.35, '#ff9a96'); r.addColorStop(0.75, '#ee3448'); r.addColorStop(1, '#c80d22');
    x.fillStyle = r; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = 'rgba(255,235,225,.6)'; x.lineWidth = 2;
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2; x.beginPath(); x.moveTo(128 + Math.cos(a) * 20, 128 + Math.sin(a) * 45); x.lineTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 100); x.stroke(); }
  }, true);
  inside.repeat.set(1.9, 1.7); inside.offset.set(0.5, 0.5); // shape UVs are in object units
  mesh(g, new THREE.ShapeGeometry(outline, 48), mat(0xffffff, { map: inside, roughness: 0.12, clearcoat: 1 }), 0, 0, 0.003);
  const seed = new THREE.SphereGeometry(0.011, 8, 6), yellow = mat(0xf2d15c);
  fib(36, (d) => {
    if (d.z < 0) mesh(g, seed, yellow, d.x * 0.21, d.y * 0.22, -0.12 + d.z * 0.052);
  });
  const leaf = leaflet(), green = mat(0x2f8f35, { side: THREE.DoubleSide, roughness: 0.6, clearcoat: 0 });
  for (let i = 0; i < 6; i++) { const l = mesh(g, leaf, green, 0, 0.23, -0.05); l.rotation.y = (i / 6) * Math.PI * 2; }
  return g;
}
function makeZest() {
  const g = new THREE.Group();
  const turns = 2.3, n = 120, width = 0.075, pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = t * turns * Math.PI * 2, r = 0.11 + t * 0.03, w = width * Math.sin(Math.PI * (0.08 + t * 0.84));
    for (const side of [-1, 1]) {
      pos.push(Math.cos(a) * r, (t - 0.5) * 0.5 + side * w / 2, Math.sin(a) * r);
      uv.push(t * 5, (side + 1) / 2);
    }
    if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx); geo.computeVertexNormals();
  mesh(g, geo, mat(0xffd30f, { side: THREE.DoubleSide, bumpMap: speckle(1400, 2), bumpScale: 2.5, roughness: 0.3, emissive: 0x241a00 }));
  return g;
}

// Curved, veined leaf. teeth = serration depth, lobes = grape-leaf lobing.
function makeLeaf({ color = '#2f8a2e', teeth = 0.07, lobes = 0, wide = 0.15 } = {}) {
  const g = new THREE.Group();
  const veins = (base, line) => (x) => {
    x.fillStyle = base; x.fillRect(0, 0, 256, 256);
    x.strokeStyle = line; x.lineWidth = 4;
    x.beginPath(); x.moveTo(128, 256); x.lineTo(128, 6); x.stroke();
    x.lineWidth = 1.8;
    for (let i = 0; i < 8; i++) for (const s of [-1, 1]) {
      x.beginPath(); x.moveTo(128, 235 - i * 27); x.quadraticCurveTo(128 + s * 50, 220 - i * 27, 128 + s * 120, 180 - i * 27); x.stroke();
    }
  };
  const geo = new THREE.PlaneGeometry(1, 1, 24, 48), p = geo.attributes.position, bend = 0.4 + Math.random() * 0.5;
  for (let i = 0; i < p.count; i++) {
    const s = p.getX(i) * 2, t = p.getY(i) + 0.5;
    const saw = 1 - teeth * 3 * ((t * 14) % 1) * Math.abs(s);
    const lobe = 1 + lobes * Math.abs(Math.sin(t * Math.PI * 3));
    const x = s * wide * Math.sin(Math.PI * Math.min(0.98, t * 0.92 + 0.04)) ** 0.8 * saw * lobe;
    const y = (t - 0.5) * 0.55;
    p.setXYZ(i, x, y, Math.abs(x) * 0.45 - y * y * bend);
  }
  geo.computeVertexNormals();
  mesh(g, geo, mat(0xffffff, {
    map: tex(veins(color, 'rgba(200,240,150,.75)'), true), bumpMap: tex(veins('#808080', '#c0c0c0')), bumpScale: 1.5,
    side: THREE.DoubleSide, roughness: 0.45, clearcoat: 0.35, sheen: 0.4, sheenColor: new THREE.Color(0xc8ffb0),
  }));
  mesh(g, new THREE.CylinderGeometry(0.008, 0.012, 0.1, 8), mat(0x477a28), 0, -0.31, -0.03);
  return g;
}
const berryLeaf = () => makeLeaf({ teeth: 0.09 });
const mintLeaf = () => makeLeaf({ color: '#3da348', teeth: 0.06, wide: 0.17 });
const smoothLeaf = () => makeLeaf({ color: '#2e7d32', teeth: 0, wide: 0.12 });
const grapeLeaf = () => makeLeaf({ color: '#4b8f2a', teeth: 0.08, lobes: 0.35, wide: 0.22 });

// Tiny refractive condensation beads scattered over a fruit's surfaces.
function chill(piece, total = 60) {
  const hosts = [];
  piece.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) hosts.push(o); });
  if (!hosts.length) return piece;
  // Largest surfaces first, so droplets don't end up on seeds.
  const area = (o) => { o.geometry.computeBoundingSphere(); return o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y); };
  const chosen = hosts.sort((a, b) => area(b) - area(a)).slice(0, 16);
  const each = Math.ceil(total / chosen.length);
  const bead = new THREE.SphereGeometry(1, 10, 8);
  const water = new THREE.MeshPhysicalMaterial({ transmission: 0.95, ior: 1.333, thickness: 0.05, roughness: 0.03, clearcoat: 1, envMapIntensity: 2.5 });
  const d = new THREE.Object3D(), p = new V(), n = new V(), z = new V(0, 0, 1);
  for (const host of chosen) {
    const sampler = new MeshSurfaceSampler(host).build();
    const drops = new THREE.InstancedMesh(bead, water, each);
    for (let i = 0; i < each; i++) {
      sampler.sample(p, n);
      d.position.copy(p); d.quaternion.setFromUnitVectors(z, n.normalize());
      const r = 0.004 + Math.random() ** 3 * 0.013;
      d.scale.set(r, r, r * 0.55);
      d.updateMatrix(); drops.setMatrixAt(i, d.matrix);
    }
    host.add(drops);
  }
  return piece;
}
const FRESH = new Set([makeBerry, makeWatermelon, makeMelonChunk, makeMango, makeMangoSlice, makePeach, makePeachWedge,
  makeGrapes, makeHalfGrape, makeStrawberry, makeHalfStrawberry, makeLemon]);
function build(make) {
  const piece = make();
  return FRESH.has(make) ? chill(piece) : piece;
}

// Eight pieces per flavour, each built separately. Slots 6 and 7 rest at the base.
const KINDS = {
  'blue-raspberry': [makeBerry, makeRockCandy, berryLeaf, makeIce, makeBerry, berryLeaf, makeBerry, makeRockCandy],
  'watermelon-fizz': [makeWatermelon, makeGummyRing, mintLeaf, makeGummyBelt, makeMelonChunk, mintLeaf, makeWatermelon, makeMelonChunk],
  'mango-peach': [makeMangoSlice, makeHoneyDrop, smoothLeaf, makePeachWedge, makeHoneyRibbon, smoothLeaf, makeMango, makePeach],
  'grape-rush': [makeGrapes, makeHardCandy, grapeLeaf, makeHalfGrape, makePastille, grapeLeaf, makeGrapes, makeHalfGrape],
  'strawberry-lemonade': [makeStrawberry, makeLemon, berryLeaf, makeZest, makeHalfStrawberry, mintLeaf, makeStrawberry, makeLemon],
};
const ART = {
  'blue-raspberry': [makeBerry, berryLeaf], 'watermelon-fizz': [makeWatermelon, mintLeaf], 'mango-peach': [makePeach, smoothLeaf],
  'grape-rush': [makeGrapes, grapeLeaf], 'strawberry-lemonade': [makeStrawberry, berryLeaf],
};

// Cluster that gets photographed and printed on the label.
export function makeArt(slug) {
  const [fruit, leaf] = ART[slug] || ART['blue-raspberry'];
  const g = new THREE.Group();
  for (const [x, y, angle] of [[-0.32, 0.12, 1], [0.34, 0.16, -1.1], [0.02, 0.36, 0.1]]) {
    const l = leaf(); l.position.set(x, y, -0.25); l.rotation.z = angle; l.scale.setScalar(1.25); g.add(l);
  }
  for (const [x, y, z, s, tilt] of [[-0.2, -0.05, 0, 1, 0.35], [0.22, -0.02, -0.05, 0.9, -0.4], [0.03, -0.2, 0.22, 1.1, 0.08]]) {
    const o = build(fruit); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.set(0.2, x, tilt); g.add(o);
  }
  return g;
}

// x, y, z, scale, tiltX, rotY, rotZ. Pieces 2 and 5 are far back or close up.
const LAYOUT = [
  [-1.65, 0.85, 0.2, 1.15, 0.2, 0.4, 0.35], [1.6, 1.1, -0.1, 0.9, -0.15, -0.5, -0.4],
  [-1.5, 1.35, -2.2, 0.8, 0.3, 0.2, 0.9], [1.75, 0.1, 0.4, 1.0, 0.1, 0.7, 0.2],
  [-1.7, -0.25, -0.3, 0.8, -0.3, -0.2, -0.25], [1.3, -0.85, 1.7, 1.05, 0.35, -0.4, -0.9],
  [-1.05, 0, 0.75, 1.0, 0.05, 0.35, 0.25], [-1.6, 0, 0.35, 0.75, -0.05, -0.6, -0.3],
];

function contactShadow() {
  const map = tex((x) => {
    const r = x.createRadialGradient(128, 128, 10, 128, 128, 128);
    r.addColorStop(0, 'rgba(0,0,0,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = r; x.fillRect(0, 0, 256, 256);
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  o.rotation.x = -Math.PI / 2;
  return o;
}

export function createFruitSet(slug, studioShot) {
  const kinds = KINDS[slug] || KINDS['blue-raspberry'];
  const set = new THREE.Group();
  LAYOUT.forEach(([x, y, z, s, tx, ry, rz], i) => {
    let piece = build(kinds[i]);
    piece.rotation.set(tx, ry, rz);
    piece.scale.set(s * (0.92 + Math.random() * 0.16), s * (0.92 + Math.random() * 0.16), s);
    const half = new THREE.Box3().setFromObject(piece).getSize(new V()).y / 2;

    // Far-back and extreme-foreground pieces become pre-blurred cut-outs (depth of field).
    if ((i === 2 || i === 5) && studioShot) {
      const size = new THREE.Box3().setFromObject(piece).getSize(new V()).length();
      const map = new THREE.CanvasTexture(studioShot.shoot(piece, 256, i === 2 ? 4 : 6));
      map.colorSpace = THREE.SRGBColorSpace;
      piece = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, toneMapped: false }));
      piece.scale.setScalar(size * 1.1);
    }

    // The page behind the canvas is HTML, so floating glass uses plain transparency.
    piece.traverse((o) => {
      for (const m of [o.material].flat()) {
        if (m?.transmission > 0 && !o.isInstancedMesh) {
          m.opacity = 1 - m.transmission * 0.35; m.transparent = true; m.transmission = 0;
        }
      }
    });

    const holder = new THREE.Group();
    holder.add(piece);
    const grounded = i >= 6;
    if (grounded) { const shadow = contactShadow(); shadow.position.y = -half + 0.01; holder.add(shadow); }
    holder.userData = { x, y, z, half, grounded, piece, ry, rz: piece.rotation.z, p: i * 1.7, speed: 0.6 + Math.random() * 0.6 };
    set.add(holder);
  });
  set.userData = { s: 0, v: 0 };
  return set;
}
