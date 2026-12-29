// Herramientas para modelar: cada vehículo se arma con piezas y se une por material, para dibujar rápido en celulares.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// En celulares se elige la calidad en el menú; las computadoras usan todo
export const tactil = matchMedia('(pointer: coarse)').matches;
export const rapido = tactil && (() => { try { return localStorage.getItem('moto:calidad') !== 'buena'; } catch { return true; } })();
const lados = (n) => (rapido && n > 8 ? Math.max(8, Math.round(n * 0.5)) : n); // menos caras donde no se nota

// Cuerpo suave a partir de cortes a lo largo de z: {z, b: abajo, t: arriba, w: medio ancho, e: qué tan cuadrado, k: cuánto se angosta arriba}
export function cuerpo(cortes, cuantos = 28) {
  const lados = rapido ? Math.max(8, Math.round(cuantos * 0.07) * 8) : cuantos; // múltiplo de 8: así conserva las esquinas
  const pos = [], idx = [], uv = [], n = lados + 1, z0 = cortes[0].z, largo = cortes.at(-1).z - z0;
  const anillo = ({ z, b, t, w, e = 2.5, k = 0 }) => {
    for (let i = 0; i < n; i++) {
      const a = ((i % lados) / lados) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const y = Math.sign(s) * Math.abs(s) ** (2 / e);
      pos.push(w * Math.sign(c) * Math.abs(c) ** (2 / e) * (1 - (k * (y + 1)) / 2), (b + t) / 2 + ((t - b) / 2) * y, z);
      uv.push(i / lados, (z - z0) / largo);
    }
  };
  cortes.forEach(anillo);
  for (let j = 0; j < cortes.length - 1; j++) for (let i = 0; i < lados; i++) {
    const a = j * n + i;
    idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n);
  }
  for (const punta of [0, cortes.length - 1]) { // tapas con sus propios vértices, para que el borde se vea nítido
    const inicio = pos.length / 3;
    anillo(cortes[punta]);
    pos.push(0, (cortes[punta].b + cortes[punta].t) / 2, cortes[punta].z); uv.push(0.5, punta ? 1 : 0);
    for (let i = 0; i < lados; i++) idx.push(...(punta ? [inicio + i, inicio + i + 1, inicio + n] : [inicio + i + 1, inicio + i, inicio + n]));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  // Los cortes pueden ir hacia adelante o hacia atrás; las caras siempre miran hacia afuera.
  if (largo < 0) for (let i = 0; i < idx.length; i += 3) g.index.array.set([idx[i + 1], idx[i]], i);
  g.computeVertexNormals();
  const N = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3();
  for (let j = 0; j < cortes.length; j++) { // une la costura para que no se note
    const a = j * n, b = a + lados;
    v.fromBufferAttribute(N, a).add(w.fromBufferAttribute(N, b)).normalize();
    N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

export const caja = (x, y, z) => new THREE.BoxGeometry(x, y, z);
export const cilindro = (r, h, n = 20, r2 = r) => new THREE.CylinderGeometry(r, r2, h, lados(n));
export const toro = (r, t, n, m, arco) => new THREE.TorusGeometry(r, t, rapido ? Math.max(5, Math.round(n * 0.5)) : n, rapido ? Math.round(m * 0.65) : m, arco);
export const bola = (r, n = 20) => new THREE.SphereGeometry(r, lados(n), lados(n));
export const tubo = (puntos, r, n = 10) => new THREE.TubeGeometry(
  new THREE.CatmullRomCurve3(puntos.map((p) => new THREE.Vector3(...p))), puntos.length * (rapido ? 3 : 6), r, rapido ? 6 : n);
export function palo(a, b, r, r2 = r) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const g = new THREE.CylinderGeometry(r2, r, d.length(), lados(14));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(...A.add(B).multiplyScalar(0.5).toArray());
}

export class Armador {
  piezas = new Map();
  sueltas = []; // mallas ya listas, como las de Blender
  poner(material, geo, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]) {
    geo.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    if (!this.piezas.has(material)) this.piezas.set(material, []);
    this.piezas.get(material).push(geo.index ? geo : geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i)));
    return this;
  }
  armar() {
    const g = new THREE.Group();
    if (this.sueltas.length) g.add(...this.sueltas);
    for (const [material, geos] of this.piezas) {
      const m = new THREE.Mesh(mergeGeometries(geos), material);
      m.castShadow = !material.transparent;
      m.receiveShadow = true;
      g.add(m);
    }
    return g;
  }
}

export const mat = (color, roughness = 0.5, metalness = 0, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
export const luz = (color, fuerza) => mat(color, 0.4, 0, { emissive: color, emissiveIntensity: fuerza });
export const pintura = (color) => rapido ? mat(color, 0.26, 0.35) : new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.06 });

export function lienzo(ancho, alto, dibujar) {
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  dibujar(c.getContext('2d'));
  return c;
}

// Sombra suave pegada al piso: asienta los vehículos aunque el celular no pueda con sombras reales.
let texSombra;
export function sombraPiso(ancho, largo) {
  texSombra ??= new THREE.CanvasTexture(lienzo(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 10, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(0.55, 'rgba(0,0,0,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  }));
  const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, largo), new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}
