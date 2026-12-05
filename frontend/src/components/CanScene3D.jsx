import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createStudio } from '../three/studioEnv.js';
import { createCan } from '../three/realisticCan.js';
import { createFruitSet, makeArt } from '../three/realisticFruits.js';
import { createSnapshotter } from '../three/snapshot.js';
import { applyPhotos } from '../three/photoFruits.js';
import { makeLabel } from '../three/labelGenerator.js';
import { PALETTES } from '../palettes.js';

function createScene(canvas, flavors) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  camera.position.set(0, 0, 8.4);
  const studio = createStudio(renderer, scene);
  const can = createCan();
  const rig = new THREE.Group(); rig.add(can.group); scene.add(rig);
  can.group.rotation.order = 'XYZ'; // pitch (screen X axis) applied over yaw (can axis)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.ShadowMaterial({ opacity: 0.22 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1.75; floor.receiveShadow = true; scene.add(floor);

  // Soft ambient contact shadow under the floating can.
  const blot = document.createElement('canvas'); blot.width = blot.height = 256;
  const bg2d = blot.getContext('2d');
  const fall = bg2d.createRadialGradient(128, 128, 0, 128, 128, 128);
  fall.addColorStop(0, 'rgba(0,0,0,.7)'); fall.addColorStop(0.45, 'rgba(0,0,0,.35)'); fall.addColorStop(1, 'rgba(0,0,0,0)');
  bg2d.fillStyle = fall; bg2d.fillRect(0, 0, 256, 256);
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.7),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(blot), transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = -1.72; scene.add(contact);

  const labels = new Map(), sets = new Map();
  const studioShot = createSnapshotter();
  const label = (f) => {
    if (!labels.has(f.slug)) labels.set(f.slug, makeLabel(f, studioShot.shoot(makeArt(f.slug), 900)));
    return labels.get(f.slug);
  };

  const bubbleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, roughness: 0.03, clearcoat: 1 });
  const bubbleGeo = new THREE.SphereGeometry(1, 16, 12);
  const fizz = Array.from({ length: 110 }, () => {
    const m = new THREE.Mesh(bubbleGeo, bubbleMat); m.visible = false; scene.add(m);
    return { m, v: new THREE.Vector3(), life: 0, size: 0 };
  });

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mouse = new THREE.Vector2();
  let view = 0, current = null, spin = 0, spinV = 0, spinGoal = 0, turn = 0, lift = 0, active = false;
  // Drag state: angles plus velocity (radians per second) for momentum.
  let yaw = 0, pitch = 0, vYaw = 0, vPitch = 0, dragging = null, lastX = 0, lastY = 0, lastT = 0, idleFrom = 0, snap = false;
  const IDLE_AFTER = 3000;

  const move = (e) => {
    mouse.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    active = true;
    if (e.pointerId !== dragging) return;
    const dt = Math.max(8, e.timeStamp - lastT) / 1000;
    const dx = (e.clientX - lastX) * 0.01 * (Math.cos(pitch) < 0 ? -1 : 1); // keep direction natural when upside down
    const dy = (e.clientY - lastY) * 0.01;
    yaw += dx; pitch += dy;
    vYaw = THREE.MathUtils.clamp(dx / dt, -14, 14); vPitch = THREE.MathUtils.clamp(dy / dt, -14, 14);
    lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp;
  };
  // Pointer events cover mouse, pen and touch.
  const down = (e) => {
    if (dragging !== null || e.button > 0) return;
    dragging = e.pointerId; lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp;
    vYaw = vPitch = 0; snap = false;
    canvas.setPointerCapture(e.pointerId);
  };
  const up = (e) => {
    if (e.pointerId !== dragging) return;
    dragging = null;
    if (e.timeStamp - lastT > 100) vYaw = vPitch = 0; // held still before letting go
    idleFrom = performance.now() + IDLE_AFTER;
    if (e.pointerType !== 'mouse') active = false;
  };
  const leave = () => { active = false; mouse.set(0, 0); };
  document.documentElement.addEventListener('pointerleave', leave);
  window.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  let width = 1;
  const resize = () => {
    width = canvas.clientWidth; const h = canvas.clientHeight || 1;
    renderer.setSize(width, h, false); camera.aspect = width / h; camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize); observer.observe(canvas); resize();

  const clock = new THREE.Clock(), look = new THREE.Vector3(), goal = new THREE.Vector3(), target = new THREE.Vector3();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.033), t = calm ? 0 : clock.elapsedTime, k = 1 - Math.exp(-dt * 4);
    const narrow = width < 760, far = narrow ? 12.5 : 8.4;
    goal.set(mouse.x * 0.35 + (view === 0 ? 1.1 : 0), -mouse.y * 0.25 + (view === 1 ? 0.5 : view === 0 ? 0.6 : 0), view === 1 ? far * 0.62 : far);
    camera.position.lerp(goal, k);
    target.set(0, view === 1 ? 0.3 : narrow ? -0.2 : 0, 0); look.lerp(target, k); camera.lookAt(look);
    rig.position.y += ((narrow && view > 0 ? 0.55 : 0) - rig.position.y) * k;
    turn += ((view === 2 ? Math.PI : view === 1 ? -0.35 : 0.1) - turn) * k;
    spinV += ((spinGoal - spin) * 30 - spinV * 8) * dt; spin += spinV * dt;
    if (dragging === null) {
      yaw += vYaw * dt; pitch += vPitch * dt;
      const friction = Math.exp(-dt * 2.2);
      vYaw *= friction; vPitch *= friction;
      const idle = performance.now() > idleFrom;
      if (snap || (idle && view !== 2)) {
        // Ease back upright so the idle spin is horizontal.
        pitch += (Math.round(pitch / (Math.PI * 2)) * Math.PI * 2 - pitch) * (1 - Math.exp(-dt * 1.5));
      }
      if (snap) yaw += (Math.round(yaw / (Math.PI * 2)) * Math.PI * 2 - yaw) * k;
      else if (idle && view !== 2 && !calm) yaw += dt * 0.25; // the nutrition view stays put
    }
    can.group.rotation.set(pitch, turn + spin + yaw, 0);
    rig.rotation.set(mouse.y * 0.08, 0, view === 2 ? 0 : -0.07 - mouse.x * 0.04);
    can.update(dt);
    contact.position.y = -1.72 + rig.position.y;
    lift *= Math.exp(-dt * 2); can.tab.rotation.x = lift * 0.7;

    for (const [slug, set] of sets) {
      const u = set.userData, on = slug === current?.slug ? 1 : 0;
      u.v += ((on - u.s) * 90 - u.v * 11) * dt; u.s = Math.max(0, u.s + u.v * dt);
      set.visible = u.s > 0.01;
      if (!set.visible) continue;
      for (const h of set.children) {
        const d = h.userData, size = u.s * (narrow ? 0.65 : 1);
        const bob = d.grounded ? 0 : Math.sin(t * d.speed + d.p) * 0.1;
        const par = calm || d.grounded ? 0 : (d.z + 1.5) * 0.07; // nearer pieces move more
        h.position.set(
          d.x * (narrow ? 0.52 : 1) - mouse.x * par,
          (d.grounded ? -1.5 + d.half * size : d.y) + bob + mouse.y * par,
          d.z);
        h.scale.setScalar(size);
        if (!calm && !d.grounded) {
          d.piece.rotation.y = d.ry + Math.sin(t * 0.35 * d.speed + d.p) * 0.6;
          d.piece.rotation.z = d.rz + Math.sin(t * 0.27 + d.p) * 0.18;
        }
      }
    }
    for (const f of fizz) {
      f.m.visible = f.life > 0;
      if (!f.m.visible) continue;
      f.life -= dt; f.v.y -= dt * 0.5; f.m.position.addScaledVector(f.v, dt);
      f.m.scale.setScalar(f.size * Math.max(0, Math.min(1, f.life * 2)));
    }
    renderer.render(scene, camera);
  });

  // Build the other fruit sets ahead of time so switching doesn't stall a spin.
  const timers = flavors.map((f, i) => setTimeout(() => {
    label(f);
    if (sets.has(f.slug)) return;
    const s = createFruitSet(f.slug, studioShot); sets.set(f.slug, s); scene.add(s); applyPhotos(s, f.slug);
    renderer.compile(s, camera, scene);
  }, 700 + i * 350));

  return {
    setFlavor(slug) {
      const f = flavors.find((x) => x.slug === slug);
      if (!f || f.slug === current?.slug) return;
      const first = !current; current = f;
      if (!sets.has(slug)) { const s = createFruitSet(slug, studioShot); sets.set(slug, s); scene.add(s); applyPhotos(s, slug); }
      can.setLabel(label(f), first); studio.set(PALETTES[flavors.indexOf(f) % PALETTES.length]);
      if (!first && !calm) spinGoal += Math.PI * 2;
    },
    setView(v) {
      if (v !== view) { snap = true; vYaw = vPitch = 0; idleFrom = performance.now() + IDLE_AFTER; }
      view = v; 
    },
    pop() {
      lift = 1;
      const base = rig.localToWorld(new THREE.Vector3(0, 1.55, 0));
      for (const f of fizz) {
        f.life = 1 + Math.random() * 1.4; f.size = 0.015 + Math.random() * 0.045; f.m.position.copy(base);
        f.v.set((Math.random() - 0.5) * 0.9, 0.5 + Math.random() * 1.6, (Math.random() - 0.5) * 0.9);
      }
    },
    dispose() {
      renderer.setAnimationLoop(null); observer.disconnect(); timers.forEach(clearTimeout);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      scene.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat().filter(Boolean)) {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
          m.dispose();
        }
      });
      for (const l of labels.values()) { l.map.dispose(); l.orm.dispose(); }
      studio.dispose(); studioShot.dispose(); renderer.dispose();
    },
  };
}

export default function CanScene3D({ flavors, slug, view, popCount }) {
  const ref = useRef(null), api = useRef(null);
  const [ready, setReady] = useState(0), [failed, setFailed] = useState(false);
  const key = flavors.map((f) => f.slug).join();

  useEffect(() => {
    let dead = false;
    // Wait for fonts so canvas labels are drawn with the right typefaces.
    Promise.allSettled(["100px Pacifico", "700 100px 'Dancing Script'", "700 100px 'Cormorant Garamond'", "italic 600 100px 'Cormorant Garamond'", '400 50px Jost'].map((f) => document.fonts.load(f)))
      .then(() => {
        if (dead) return;
        try { api.current = createScene(ref.current, flavors); setReady((n) => n + 1); }
        catch (e) { console.error(e); setFailed(true); }
      });
    return () => { dead = true; api.current?.dispose(); api.current = null; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { api.current?.setFlavor(slug); }, [slug, ready]);
  useEffect(() => { api.current?.setView(view); }, [view, ready]);
  useEffect(() => { if (popCount) api.current?.pop(); }, [popCount]);

  return (
    <>
      <canvas ref={ref} className="gl" aria-label="3D FRUVA can. Drag to rotate." />
      {failed && <p className="notice">The 3D can couldn’t load on this device. Shopping still works.</p>}
    </>
  );
}
