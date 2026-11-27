import * as THREE from 'three';

// A small, repeatable aggregate pattern. It is generated once and shared by
// every concrete member, so changing parameters never downloads an asset.
const SIZE = 128;
const hash = (x, y, seed) => {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + seed;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
};
const smooth = t => t * t * (3 - 2 * t);
const noise = (x, y, scale, seed) => {
  const px = x / scale;
  const py = y / scale;
  const ix = Math.floor(px);
  const iy = Math.floor(py);
  const u = smooth(px - ix);
  const v = smooth(py - iy);
  const a = hash(ix, iy, seed) * (1 - u) + hash(ix + 1, iy, seed) * u;
  const b = hash(ix, iy + 1, seed) * (1 - u) + hash(ix + 1, iy + 1, seed) * u;
  return a * (1 - v) + b * v;
};

function makeTexture(pixels, colorSpace = THREE.NoColorSpace) {
  const texture = new THREE.DataTexture(pixels, SIZE, SIZE, THREE.RGBAFormat);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.colorSpace = colorSpace;
  texture.needsUpdate = true;
  return texture;
}

let textures;
export function concreteTextures() {
  if (textures) return textures;
  const color = new Uint8Array(SIZE * SIZE * 4);
  const height = new Uint8Array(color.length);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const broad = noise(x, y, 32, 17);
      const grain = noise(x, y, 6, 29);
      const speck = hash(x, y, 43);
      const shade = Math.round(223 + broad * 18 + grain * 10 + speck * 4);
      const relief = Math.round(80 + broad * 65 + grain * 70 + speck * 35);
      const i = (y * SIZE + x) * 4;
      color[i] = shade;
      color[i + 1] = Math.min(255, shade + 2);
      color[i + 2] = Math.min(255, shade + 3);
      color[i + 3] = 255;
      height[i] = height[i + 1] = height[i + 2] = relief;
      height[i + 3] = 255;
    }
  }
  textures = {
    color: makeTexture(color, THREE.SRGBColorSpace),
    bump: makeTexture(height),
  };
  return textures;
}

// BoxGeometry uses one UV square per face. Scale those squares in metres so
// the texture keeps the same grain size on a long beam and a short column.
export function tileBoxUVs(geometry, width, height, depth) {
  const uv = geometry.getAttribute('uv');
  const faces = [
    [depth, height], [depth, height],
    [width, depth], [width, depth],
    [width, height], [width, height],
  ];
  faces.forEach(([uSize, vSize], face) => {
    for (let corner = 0; corner < 4; corner++) {
      const index = face * 4 + corner;
      uv.setXY(index, uv.getX(index) * uSize * 3, uv.getY(index) * vSize * 3);
    }
  });
  uv.needsUpdate = true;
  return geometry;
}
