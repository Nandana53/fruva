import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function createStudio(renderer, scene) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // Room environment plus tall softboxes, so vertical light strips run down the can.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const strip = new THREE.PlaneGeometry(1, 1);
  for (const [x, z, w, power] of [[-4, 2.5, 0.7, 9], [-1.9, 4, 0.45, 7], [4.2, 1.5, 0.35, 12], [-2, -4, 0.5, 6], [1.6, 4.5, 0.25, 4]]) {
    const m = new THREE.Mesh(strip, new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide }));
    m.position.set(x, 1.5, z); m.scale.set(w, 7, 1); m.lookAt(0, 1.5, 0); room.add(m);
  }
  const env = pmrem.fromScene(room, 0.02);
  scene.environment = env.texture;
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xfff0dc, 1.8);
  key.position.set(3.5, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 4;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3 });
  const rimL = new THREE.DirectionalLight(0xffffff, 3);
  rimL.position.set(-4, 1.5, -3);
  const rimR = new THREE.DirectionalLight(0xffffff, 2);
  rimR.position.set(4, 0.5, -3.5);
  scene.add(key, rimL, rimR);

  // The background and lettering are HTML (Backdrop.jsx); this only lights the 3D objects.
  return {
    set(palette) {
      rimL.color.set(palette.b); rimR.color.set(palette.c);
    },
    dispose() {
      env.dispose(); strip.dispose();
      room.traverse((o) => o.material?.dispose?.());
    },
  };
}
