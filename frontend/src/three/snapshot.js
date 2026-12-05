import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// A small offscreen studio that turns a 3D object into a transparent cut-out image.
export function createSnapshotter() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xfff2e0, 2.2); key.position.set(-3, 4, 5);
  const rim = new THREE.DirectionalLight(0xffffff, 2); rim.position.set(3, 1, -3);
  scene.add(key, rim);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40);

  return {
    shoot(object, size, blur = 0) {
      renderer.setSize(size, size, false);
      scene.add(object);
      const sphere = new THREE.Box3().setFromObject(object).getBoundingSphere(new THREE.Sphere());
      camera.position.copy(sphere.center);
      camera.position.z += (sphere.radius / Math.sin(THREE.MathUtils.degToRad(12))) * 0.98;
      camera.lookAt(sphere.center);
      renderer.render(scene, camera);
      scene.remove(object);
      const out = document.createElement('canvas');
      out.width = out.height = size;
      const g = out.getContext('2d');
      // Canvas filters are ignored by some browsers, which then show a sharp image.
      if (blur) g.filter = `blur(${blur}px)`;
      const pad = blur * 2;
      g.drawImage(renderer.domElement, pad, pad, size - pad * 2, size - pad * 2);
      object.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat().filter(Boolean)) {
          for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
          m.dispose();
        }
      });
      return out;
    },
    dispose() { env.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
