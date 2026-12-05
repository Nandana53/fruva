import * as THREE from 'three';

function canvasTex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
// Concentric brushing: used for both roughness and bump.
const brushed = () => canvasTex(512, (g, s) => {
  g.fillStyle = '#b8b8b8'; g.fillRect(0, 0, s, s);
  for (let r = 2; r < s * 0.72; r += 1.3) {
    const v = 140 + Math.random() * 110;
    g.strokeStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(s / 2, s / 2, r, 0, 7); g.stroke();
  }
});

function lathe(points) {
  const geo = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), 128);
  // Planar UVs so the brushing reads as radial on the end caps.
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.5 + 0.5, p.getZ(i) / 1.5 + 0.5);
  return geo;
}

// Slim 250ml silhouette: diameter 1.40, height 3.02. [radius, height] pairs.
const PAINTED = [[0.7, -1.32], [0.7, -0.7], [0.7, 0], [0.7, 0.7], [0.7, 1.12], [0.692, 1.18], [0.668, 1.23], [0.625, 1.31]];
const Y0 = -1.32, Y1 = 1.31;
const radiusAt = (y) => {
  const i = Math.max(1, PAINTED.findIndex(([, py]) => py >= y));
  const [r0, y0] = PAINTED[i - 1], [r1, y1] = PAINTED[i];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
};
const onWall = (a, y, lift = 0.001) => {
  const r = radiusAt(y) + lift;
  return new THREE.Vector3(Math.sin(a) * r, y, Math.cos(a) * r);
};

function condensation(group) {
  const wet = new THREE.MeshPhysicalMaterial({
    transmission: 0.95, ior: 1.333, thickness: 0.12, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.05,
    specularIntensity: 1, envMapIntensity: 2.4,
  });
  // Teardrop: narrow at the top, heavier at the bottom.
  const bead = new THREE.SphereGeometry(1, 20, 14);
  const p = bead.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), w = 1 - Math.max(0, y) * 0.28;
    p.setX(i, p.getX(i) * w); p.setZ(i, p.getZ(i) * w * (1 - y * 0.12));
  }
  bead.computeVertexNormals();
  const dot = (stops) => canvasTex(64, (g) => {
    const s = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    for (const [at, c] of stops) s.addColorStop(at, c);
    g.fillStyle = s; g.fillRect(0, 0, 64, 64);
  });
  const decal = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const shadowMat = decal(dot([[0, 'rgba(0,0,0,.6)'], [0.5, 'rgba(0,0,0,.35)'], [1, 'rgba(0,0,0,0)']]));
  const glintMat = decal(dot([[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.8)'], [1, 'rgba(255,255,255,0)']]));
  const plane = new THREE.PlaneGeometry(1, 1);
  const d = new THREE.Object3D();
  const place = (inst, i, a, y, lift, sx, sy, sz) => {
    d.position.copy(onWall(a, y, lift)); d.rotation.set(0, a, 0); d.scale.set(sx, sy, sz);
    d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
  };
  const tier = (count, min, max, detailed) => {
    const drop = new THREE.InstancedMesh(bead, wet, count);
    const shade = new THREE.InstancedMesh(plane, shadowMat, count);
    const glint = new THREE.InstancedMesh(plane, glintMat, count);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      // Mostly on the body, thinning out over the shoulder.
      const y = Math.random() < 0.95 ? Y0 + 0.03 + Math.random() * 2.48 : 1.19 + Math.random() * 0.09;
      const r = min + Math.random() ** 2.5 * (max - min), tall = r * (1 + Math.random() * 0.5), depth = r * 0.5;
      place(drop, i, a, y, 0, r * (0.8 + Math.random() * 0.35), tall, depth);
      place(shade, i, a + (r * 0.25) / 0.7, y - tall * 0.55, 0.0012, r * 2.6, tall * 2.2, 1);
      place(glint, i, a - (r * 0.35) / 0.7, y + tall * 0.38, depth + 0.001, r * 0.55, r * 0.55, 1);
    }
    group.add(drop, shade);
    if (detailed) group.add(glint);
  };
  tier(3200, 0.003, 0.008, false); // micro-mist
  tier(380, 0.011, 0.022, true);   // medium beads
  tier(100, 0.024, 0.056, true);     // large domed beads

  // Drip trails.
  for (const [a0, top, length] of [[0.62, 1.05, 1.1], [-0.95, 0.7, 0.75], [2.4, 1.1, 1.5]]) {
    const pts = Array.from({ length: 14 }, (_, i) => {
      const t = i / 13;
      return onWall(a0 + Math.sin(t * 9 + a0) * 0.02 + Math.sin(t * 23) * 0.006, top - t * length);
    });
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.008, 8), wet));
    const end = new THREE.Mesh(bead, wet);
    end.position.copy(pts[13]); end.rotation.y = a0; end.scale.set(0.028, 0.045, 0.022);
    group.add(end);
  }
}

export function createCan() {
  const group = new THREE.Group();
  const grain = brushed();
  const alu = new THREE.MeshPhysicalMaterial({
    color: 0xe6e9ec, metalness: 0.95, roughness: 0.2, // x brushed map (~0.74) = 0.15 roughnessMap: grain, bumpMap: grain, bumpScale: 0.4, side: THREE.DoubleSide,
  });
  const add = (geo, mat = alu, y = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.y = y; o.castShadow = o.receiveShadow = true; group.add(o); return o;
  };
  // Inward-bevelled base ring with a domed underside
  add(lathe([[0, -1.33], [0.3, -1.36], [0.47, -1.47], [0.54, -1.51], [0.59, -1.5], [0.62, -1.47], [0.7, -1.32]]));
  // Bare neck, rolled lip, recessed lid
  add(lathe([[0.625, 1.31], [0.6, 1.37], [0.572, 1.42], [0.555, 1.455], [0.556, 1.475], [0.58, 1.488], [0.582, 1.512],
    [0.566, 1.53], [0.548, 1.532], [0.536, 1.518], [0.528, 1.47], [0.508, 1.445], [0.48, 1.462], [0, 1.462]]));

  // Vertical brush grain as a tangent-space normal map.
  const grooves = canvasTex(1024, (g, s) => {
    for (let x = 0; x < s; x++) {
      const v = Math.round(128 + (Math.random() - 0.5) * 70);
      g.fillStyle = `rgb(${v},128,255)`; g.fillRect(x, 0, 1, s);
    }
  });
  // Roughness (0.22) and metalness (0.85) come from the label's mask texture.
  const body = new THREE.MeshPhysicalMaterial({
    roughness: 1, metalness: 1, clearcoat: 0.6, clearcoatRoughness: 0.15,
    anisotropy: 0.6, anisotropyRotation: Math.PI / 2,
    normalMap: grooves, normalScale: new THREE.Vector2(0.12, 0.12),
  });
  // Painted body and shoulder; the label's front centre (u = 0.5) faces the camera.
  const wrapGeo = new THREE.LatheGeometry(PAINTED.map(([r, y]) => new THREE.Vector2(r, y)), 128, Math.PI);
  const pos = wrapGeo.attributes.position, uvs = wrapGeo.attributes.uv;
  for (let i = 0; i < pos.count; i++) uvs.setY(i, (pos.getY(i) - Y0) / (Y1 - Y0));
  add(wrapGeo, body);
  const fadeMat = body.clone(); fadeMat.transparent = true; fadeMat.polygonOffset = true; fadeMat.polygonOffsetFactor = -1;
  const fade = add(wrapGeo, fadeMat);
  fade.visible = false;

  // Scored tear panel, rivet, pull tab
  const score = add(new THREE.TorusGeometry(0.15, 0.007, 8, 64), alu, 1.466);
  score.rotation.x = Math.PI / 2; score.scale.y = 1.35; score.position.z = 0.24;
  add(new THREE.SphereGeometry(0.042, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), alu, 1.495);
  const shape = new THREE.Shape(); shape.absellipse(0, 0, 0.115, 0.2, 0, Math.PI * 2);
  const hole = new THREE.Path(); hole.absellipse(0, -0.075, 0.062, 0.08, 0, Math.PI * 2, true); shape.holes.push(hole);
  const tabGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.016, bevelSize: 0.012, bevelThickness: 0.008, bevelSegments: 3, curveSegments: 48 });
  const tab = new THREE.Group(); tab.position.y = 1.482;
  const tabMesh = new THREE.Mesh(tabGeo, alu); tabMesh.rotation.x = -Math.PI / 2; tabMesh.position.z = -0.14;
  tab.add(tabMesh); group.add(tab);

  condensation(group);

  let mix = 1;
  const apply = (mat, l) => { mat.map = l.map; mat.roughnessMap = mat.metalnessMap = l.orm; mat.needsUpdate = true; };
  return {
    group, tab,
    setLabel(label, instant) {
      if (instant || !body.map) { apply(body, label); fade.visible = false; mix = 1; return; }
      if (fade.visible) apply(body, { map: fadeMat.map, orm: fadeMat.roughnessMap });
      apply(fadeMat, label); fadeMat.opacity = 0; fade.visible = true; mix = 0;
    },
    update(dt) {
      if (!fade.visible) return;
      mix = Math.min(1, mix + dt * 1.8); fadeMat.opacity = mix;
      if (mix === 1) { apply(body, { map: fadeMat.map, orm: fadeMat.roughnessMap }); fade.visible = false; }
    },
  };
}
