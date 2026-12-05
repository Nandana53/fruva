import * as THREE from 'three';

// Optional real photography. A transparent PNG at
//   public/fruits/<flavour-slug>/<slot 1-8>.png
// replaces the 3D model in that slot. Slots without a file keep the model.
export function applyPhotos(set, slug) {
  const loader = new THREE.TextureLoader();
  set.children.forEach((holder, i) => {
    loader.load(`/fruits/${slug}/${i + 1}.png`, (map) => {
      map.colorSpace = THREE.SRGBColorSpace;
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false, toneMapped: false }));
      const d = holder.userData;
      const size = Math.max(0.3, d.half * 2.2);
      const ratio = map.image.width / map.image.height;
      sprite.scale.set(ratio > 1 ? size : size * ratio, ratio > 1 ? size / ratio : size, 1);
      holder.remove(d.piece);
      holder.add(sprite);
      d.piece = sprite;
    }, undefined, () => {}); // no photo for this slot
  });
}
