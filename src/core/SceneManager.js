import * as THREE from 'three';
import BeamGenerator from '../geometry/BeamGenerator.js';
import ColumnGenerator from '../geometry/ColumnGenerator.js';
import JointGenerator from '../geometry/JointGenerator.js';
import FrameGenerator from '../geometry/FrameGenerator.js';
import BuildingGenerator from '../geometry/BuildingGenerator.js';

export class SceneManager {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xe7eef2);
    this.modelRoot = new THREE.Group();
    this.modelRoot.name = 'Modelo';
    this.scene.add(this.modelRoot);
    this.ground = new THREE.Mesh(
      new THREE.PlaneGeometry(200, 200),
      new THREE.MeshStandardMaterial({ color: 0xe8eef1, roughness: 1, depthWrite: true }),
    );
    this.ground.name = 'Plano de referencia';
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.receiveShadow = true;
    this.ground.visible = false;
    this.scene.add(this.ground);
    this.grid = new THREE.GridHelper(100, 100, 0xaab9c2, 0xd1dce2);
    this.grid.position.y = 0.004;
    this.scene.add(this.grid);
    const axes = new THREE.AxesHelper(3);
    axes.name = 'Ejes';
    axes.position.y = 0.01;
    this.axes = axes;
    this.scene.add(axes);
  }
  clearModel() {
    this.modelRoot.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach((material) => material.dispose());
      }
    });
    this.modelRoot.clear();
    this.ground.visible = false;
  }
  fitObject(object, controls) {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const radius = Math.max(size.length() * 0.5, 0.1);
    object.position.sub(center);
    object.updateWorldMatrix(true, true);
    const centeredBox = new THREE.Box3().setFromObject(object);
    const floorY = centeredBox.min.y - 0.025;
    this.ground.position.y = floorY;
    this.ground.visible = true;
    this.grid.position.y = floorY + 0.004;
    this.axes.position.y = floorY + 0.01;
    if (controls) {
      controls.target.set(0, 0, 0);
      controls.update();
    }
    return { size, radius };
  }
  createExample() {
    return this.createStructural('joint');
  }
  createStructural(type = 'joint', parameters = {}) {
    const assembly = this.buildStructural(type, parameters);
    this.clearModel();
    this.modelRoot.add(assembly);
    return assembly;
  }
  buildStructural(type, parameters) {
    let assembly;
    if (type === 'beam') assembly = new BeamGenerator().generate(parameters);
    else if (type === 'column') assembly = new ColumnGenerator().generate(parameters);
    else if (type === 'frame') assembly = new FrameGenerator().generate(parameters);
    else if (type === 'building') assembly = new BuildingGenerator().generate(parameters);
    else assembly = new JointGenerator().generate(parameters);
    assembly.traverse((object) => {
      if (object.isMesh) {
        const concrete = object.userData.entity?.kind === 'concrete';
        object.castShadow = concrete && !object.userData.noShadow;
        object.receiveShadow = concrete;
      }
    });
    return assembly;
  }
}
