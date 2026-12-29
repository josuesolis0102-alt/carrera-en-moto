// Piezas hechas en Blender (carpeta blender/). Cada una trae forma, luz de contacto y, si se dobla, a qué hueso sigue.
import * as THREE from 'three';
import { rapido } from './formas.js';
import brazos from '../blender/partes/piloto-brazos-ligera.bin';
import moto from '../blender/partes/moto-ligera.bin';
import calle from '../blender/partes/piloto-calle-ligera.bin';
import casco from '../blender/partes/piloto-casco-ligera.bin';
import duras from '../blender/partes/piloto-duras-ligera.bin';
import piernas from '../blender/partes/piloto-piernas-ligera.bin';
import ropa from '../blender/partes/piloto-ropa-ligera.bin';
import torso from '../blender/partes/piloto-torso-ligera.bin';

// Las piezas ligeras vienen dentro de la página. Las completas (piezas.bin) solo se bajan en computadoras y en calidad buena;
// si no llegan, se juega con las ligeras.
const indice = new Map(), listas = new Map();
function leer(b) {
  const largo = new DataView(b.buffer, b.byteOffset).getUint32(0, true), datos = b.slice(4 + largo).buffer;
  for (const [k, e] of Object.entries(JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + largo))))) indice.set(k, { e, datos });
}
[brazos, moto, calle, casco, duras, piernas, ropa, torso].forEach(leer);
if (!rapido) try {
  const r = await fetch('piezas.bin', { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw Error(r.status);
  const todo = new Uint8Array(await r.arrayBuffer());
  for (let i = 0; i < todo.length;) { const largo = new DataView(todo.buffer).getUint32(i, true); leer(todo.subarray(i + 4, i + 4 + largo)); i += 4 + largo; }
} catch (e) { console.warn('Sin piezas completas:', e.message); }

export function pieza(nombre) {
  if (listas.has(nombre)) return listas.get(nombre);
  const { e, datos } = indice.get(nombre), g = new THREE.BufferGeometry(), n = e.v;
  const q = new Uint16Array(datos, e.p, n * 3), pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), sombra = new Uint8Array(datos, e.s, n), color = new Uint8Array(n * 3);
  for (let i = 0; i < n * 3; i++) { pos[i] = e.min[i % 3] + (q[i] / 65535) * e.tam[i % 3]; color[i] = sombra[Math.floor(i / 3)]; }
  const u = e.u !== undefined && new Uint16Array(datos, e.u, n * 2);
  for (let i = 0; i < n * 2; i++) uv[i] = u ? (u[i] / 65535 - 0.25) * 2 : i % 2 ? pos[(i >> 1) * 3 + 1] * 4 : (pos[(i >> 1) * 3] - pos[(i >> 1) * 3 + 2]) * 4;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(datos, e.n, n * 3), 3, true));
  g.setAttribute('color', new THREE.BufferAttribute(color, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (e.w !== undefined) {
    const w = new Uint8Array(datos, e.w, n * 3), peso = new Uint8Array(n * 4), hueso = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { peso[i * 4 + k] = w[i * 3 + k]; hueso[i * 4 + k] = k; }
    g.setAttribute('skinWeight', new THREE.BufferAttribute(peso, 4, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(hueso, 4));
  }
  g.setIndex(new THREE.BufferAttribute(new (e.ancho === 2 ? Uint16Array : Uint32Array)(datos, e.t, e.i), 1));
  listas.set(nombre, g);
  return g;
}
const listo = (m) => { m.castShadow = !m.material.transparent; m.receiveShadow = true; return m; };
export const malla = (nombre, material) => listo(new THREE.Mesh(pieza(nombre), material));
// Manga o pierna que se dobla. huesos: [cuerpo, parte de arriba, parte de abajo]; largo: hasta el codo o la rodilla
// Están modeladas para el lado izquierdo; `espejo` hace la del derecho
export function doblable(nombre, material, huesos, largo, grueso, espejo) {
  const g = pieza(nombre).clone().scale(espejo ? -grueso : grueso, 1, grueso);
  if (espejo) { const t = g.index.array; for (let i = 0; i < t.length; i += 3) [t[i], t[i + 1]] = [t[i + 1], t[i]]; g.index.needsUpdate = true; }
  const m = listo(new THREE.SkinnedMesh(g, material));
  m.bind(new THREE.Skeleton(huesos, [0, 0, largo].map((y) => new THREE.Matrix4().makeTranslation(0, y, 0))), new THREE.Matrix4());
  m.frustumCulled = false;
  return m;
}
// La pieza del lado derecho y su espejo; al espejo de un rótulo se le da vuelta el texto para que se lea
export const parejas = (nombre, material, texto = false) => [1, -1].map((x) => {
  const m = malla(nombre, material);
  if (x < 0) {
    m.scale.x = -1;
    if (texto) { m.geometry = m.geometry.clone(); const u = m.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); }
  }
  return m;
});
