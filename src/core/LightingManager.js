import * as THREE from 'three';

export class LightingManager {
  constructor(scene) {
    this.scene = scene;
    this.hemi = new THREE.HemisphereLight(0xf7fafc, 0x66717a, 1.8);
    this.key = new THREE.DirectionalLight(0xfff4e7, 3.1);
    this.key.position.set(7, 12, 8);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.radius = 2;
    this.key.shadow.camera.left = -12;
    this.key.shadow.camera.right = 12;
    this.key.shadow.camera.top = 12;
    this.key.shadow.camera.bottom = -12;
    this.key.shadow.camera.near = 0.5;
    this.key.shadow.camera.far = 40;
    this.key.shadow.normalBias = 0.025;
    this.key.shadow.bias = -0.0001;
    this.fill = new THREE.DirectionalLight(0xaecfe0, 1.0);
    this.fill.position.set(-8, 5, -5);
    scene.add(this.hemi, this.key, this.fill);
  }
  setPreset(name) {
    const presets = {
      Estudio: [1.8, 3.1, 1.0],
      Exterior: [2.4, 3.8, 0.55],
      Tenue: [0.95, 1.7, 0.4],
    };
    const [hemi, key, fill] = presets[name] || presets.Estudio;
    this.hemi.intensity = hemi;
    this.key.intensity = key;
    this.fill.intensity = fill;
  }
}
