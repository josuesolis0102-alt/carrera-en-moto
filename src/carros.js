import * as THREE from 'three';
import { Armador, bola, caja, cilindro, cuerpo, lienzo, luz, mat, pintura, sombraPiso, rapido } from './formas.js';
import { compactar } from './ligero.js';
import { MODELOS } from './reglas.js';

const goma = mat('#0d0d0e', 0.9), aro = mat('#a9afb4', 0.3, 0.9), negro = mat('#131416', 0.6), vidrio = mat('#0b1217', 0.06, 0.6);
const cromo = mat('#c5c9cc', 0.2, 1), placa = mat('#e9e9e4', 0.6), freno = mat('#5a0000', 0.25, 0, { emissive: '#ff0800', emissiveIntensity: 0.9 }), blanca = luz('#fff4d8', 0.8), giro = mat('#ff8a1c', 0.4);
const colores = ['#dfe3e6', '#f2b705', '#a31217', '#2b3036', '#27517f'];

function ruedas(a, x, r, ejes) {
  for (const z of ejes) for (const l of [-1, 1]) {
    a.poner(goma, cilindro(r, 0.24, 30), [l * (x - 0.11), r, z], [0, 0, Math.PI / 2]);
    a.poner(aro, cilindro(r * 0.64, 0.25, 24), [l * (x - 0.11), r, z], [0, 0, Math.PI / 2]);
    a.poner(negro, cilindro(r * 0.22, 0.26, 16), [l * (x - 0.11), r, z], [0, 0, Math.PI / 2]);
    a.poner(negro, cilindro(r * 1.17, 0.26, 30), [l * (x - 0.135), r * 1.03, z], [0, 0, Math.PI / 2]); // paso de rueda
  }
}

function auto(col, suv) {
  const a = new Armador(), h = suv ? 0.16 : 0, techo = suv ? 1.68 : 1.44, fin = suv ? 2.1 : 1.65;
  a.poner(col, cuerpo([
    { z: 2.25, b: 0.42 + h / 2, t: 0.88 + h, w: 0.8, e: 6 }, { z: 2.1, b: 0.3 + h / 2, t: 0.97 + h, w: 0.87, e: 6, k: 0.05 }, { z: 1.2, b: 0.26 + h / 2, t: 0.98 + h, w: 0.9, e: 6, k: 0.07 },
    { z: -0.9, b: 0.26 + h / 2, t: 0.93 + h, w: 0.9, e: 6, k: 0.07 }, { z: -1.9, b: 0.28 + h / 2, t: 0.78 + h, w: 0.86, e: 5, k: 0.08 }, { z: -2.25, b: 0.36 + h / 2, t: 0.62 + h, w: 0.7, e: 4 }], 40));
  a.poner(vidrio, cuerpo([
    { z: fin, b: 0.85, t: 0.98 + h, w: 0.74, e: 6 }, { z: suv ? 1.95 : 0.95, b: 0.85, t: techo - 0.03, w: 0.78, e: 6, k: 0.22 }, { z: -0.2, b: 0.85, t: techo - 0.02, w: 0.79, e: 6, k: 0.22 }, { z: -1.15, b: 0.8, t: 0.94 + h, w: 0.76, e: 6 }], 40));
  a.poner(col, cuerpo([{ z: suv ? 1.98 : 0.98, b: techo - 0.07, t: techo - 0.01, w: 0.6, e: 4 }, { z: 0.5, b: techo - 0.06, t: techo + 0.02, w: 0.635, e: 4 }, { z: -0.3, b: techo - 0.08, t: techo - 0.005, w: 0.61, e: 4 }], 32));
  for (const x of [-1, 1]) {
    for (const [z1, z2] of [[fin - 0.05, suv ? 1.93 : 0.95], [0.25, 0.25], [-1.12, -0.22]]) { // parantes
      const d = Math.hypot(techo - 0.95 - h, z2 - z1);
      a.poner(col, caja(0.05, d, 0.09), [x * 0.7, (techo + 0.93 + h) / 2, (z1 + z2) / 2], [Math.atan2(z2 - z1, techo - 0.95 - h), 0, x * 0.23]);
    }
    a.poner(col, bola(0.1, 12).scale(1, 0.75, 0.6), [x * 0.98, 1.0 + h, -0.72]);
    if (suv) a.poner(freno, caja(0.12, 0.34, 0.06), [x * 0.76, 0.95 + h, 2.2]);
    else a.poner(freno, caja(0.36, 0.12, 0.06), [x * 0.62, 0.77 + h, 2.235]);
    a.poner(giro, caja(0.1, 0.06, 0.05), [x * 0.7, 0.68 + h, 2.245]);
    a.poner(blanca, caja(0.3, 0.1, 0.1), [x * 0.6, 0.62 + h, -2.13]);
    a.poner(cromo, cilindro(0.04, 0.12, 14), [x * 0.5, 0.33 + h / 2, 2.22], [Math.PI / 2, 0, 0]);
  }
  a.poner(negro, cuerpo([{ z: 2.1, b: 0.3 + h / 2, t: 0.5 + h / 2, w: 0.84, e: 6 }, { z: 2.3, b: 0.33 + h / 2, t: 0.5 + h / 2, w: 0.78, e: 6 }]));
  a.poner(placa, caja(0.42, 0.14, 0.02), [0, 0.68 + h, 2.262]);
  ruedas(a, 0.9, 0.33 + h / 4, [1.35, -1.38]);
  return a.armar();
}

function camioneta(col) {
  const a = new Armador();
  a.poner(col, cuerpo([{ z: 2.6, b: 0.55, t: 1.12, w: 0.88, e: 8 }, { z: 0.6, b: 0.45, t: 1.13, w: 0.95, e: 8 }, { z: -1.4, b: 0.45, t: 1.12, w: 0.95, e: 7 }, { z: -2.3, b: 0.48, t: 1.04, w: 0.92, e: 6 }, { z: -2.62, b: 0.55, t: 0.9, w: 0.82, e: 5 }], 40));
  a.poner(negro, caja(1.62, 0.03, 1.75), [0, 1.125, 1.65]); // balde
  for (const x of [-1, 1]) a.poner(col, caja(0.1, 0.12, 1.95), [x * 0.86, 1.15, 1.6]);
  a.poner(col, caja(1.8, 0.12, 0.08), [0, 1.15, 2.55]);
  a.poner(vidrio, cuerpo([{ z: 0.72, b: 1.0, t: 1.12, w: 0.84, e: 6 }, { z: 0.6, b: 1, t: 1.75, w: 0.84, e: 6, k: 0.18 }, { z: -0.6, b: 1, t: 1.76, w: 0.84, e: 6, k: 0.18 }, { z: -1.4, b: 1, t: 1.1, w: 0.82, e: 6 }], 40));
  a.poner(col, cuerpo([{ z: 0.64, b: 1.7, t: 1.78, w: 0.69, e: 4 }, { z: 0, b: 1.7, t: 1.82, w: 0.71, e: 4 }, { z: -0.65, b: 1.7, t: 1.78, w: 0.68, e: 4 }], 32));
  for (const x of [-1, 1]) {
    a.poner(freno, caja(0.13, 0.36, 0.06), [x * 0.8, 0.93, 2.6]);
    a.poner(blanca, caja(0.28, 0.14, 0.1), [x * 0.66, 0.82, -2.52]);
    a.poner(negro, bola(0.13, 12).scale(1, 0.9, 0.5), [x * 1.04, 1.18, -0.95]);
  }
  a.poner(cromo, caja(1.75, 0.16, 0.14), [0, 0.55, 2.62]);
  a.poner(placa, caja(0.42, 0.14, 0.02), [0, 0.56, 2.7]);
  ruedas(a, 0.96, 0.4, [1.6, -1.65]);
  return a.armar();
}

function bus(col) {
  const a = new Armador();
  a.poner(col, cuerpo([{ z: 5.5, b: 0.5, t: 3.05, w: 1.16, e: 9 }, { z: 5.3, b: 0.38, t: 3.2, w: 1.24, e: 9 }, { z: -5.1, b: 0.38, t: 3.2, w: 1.24, e: 9 }, { z: -5.5, b: 0.45, t: 3.0, w: 1.14, e: 8 }], 48));
  for (const x of [-1, 1]) {
    a.poner(vidrio, caja(0.03, 0.95, 9.6), [x * 1.24, 2.15, 0]);
    for (let i = 0; i < 6; i++) a.poner(col, caja(0.05, 0.96, 0.09), [x * 1.24, 2.15, -4 + i * 1.6]);
    a.poner(cromo, caja(0.03, 0.06, 9.8), [x * 1.245, 1.25, 0]);
    a.poner(freno, caja(0.2, 0.42, 0.05), [x * 0.96, 1.05, 5.5]);
    a.poner(giro, caja(0.2, 0.14, 0.05), [x * 0.96, 1.36, 5.5]);
    a.poner(freno, caja(0.16, 0.06, 0.05), [x * 0.85, 2.95, 5.48]);
    a.poner(blanca, caja(0.34, 0.2, 0.06), [x * 0.85, 0.85, -5.48]);
    a.poner(negro, caja(0.1, 0.45, 0.2), [x * 1.42, 2.2, -5.3]);
  }
  a.poner(vidrio, caja(1.95, 0.85, 0.05), [0, 2.3, 5.49]);
  a.poner(vidrio, caja(2.1, 1.3, 0.06), [0, 2.05, -5.47]);
  for (let i = 0; i < 7; i++) a.poner(negro, caja(1.3, 0.04, 0.04), [0, 0.95 + i * 0.09, 5.5]);
  a.poner(negro, caja(2.3, 0.26, 0.14), [0, 0.52, 5.48]);
  a.poner(placa, caja(0.42, 0.14, 0.02), [0, 0.68, 5.56]);
  ruedas(a, 1.24, 0.5, [3.2, -3.4]);
  return a.armar();
}

// Balizas rojas y azules con destello
let brillo;
export function balizas(puntos) {
  brillo ??= new THREE.CanvasTexture(lienzo(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }));
  const g = new THREE.Group(), luces = puntos.map(([x, y, z, roja, w = 0.12]) => {
    const color = roja ? '#ff1e14' : '#1e5bff', m = new THREE.Mesh(caja(w, 0.08, 0.1), mat(color, 0.25, 0, { emissive: color, emissiveIntensity: 0 }));
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo, color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    s.scale.setScalar(w * 9); m.position.set(x, y, z); m.add(s); g.add(m);
    return { m, s, roja };
  });
  return { g, parpadear(t) { for (const { m, s, roja } of luces) { const si = Math.floor(t * 14) % 2 === 0 && Math.floor(t * 2.6) % 2 === (roja ? 0 : 1); m.material.emissiveIntensity = si ? 5 : 0.25; s.visible = si; } } };
}
export function letreroPolicia(ancho, alto, color = '#0d2f7a') {
  const t = new THREE.CanvasTexture(lienzo(256, 64, (c) => { c.fillStyle = color; c.font = '900 58px "Arial Narrow", system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('POLICÍA', 128, 54, 250); }));
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), mat('#ffffff', 0.5, 0, { map: t, transparent: true }));
}
export function crearPatrulla() {
  const raiz = auto(pintura('#101215'), true), blanco = pintura('#f3f5f6'), a = new Armador();
  for (const x of [-1, 1]) {
    a.poner(blanco, caja(0.02, 0.5, 1.95), [x * 0.905, 0.73, 0.1]);
    const l = letreroPolicia(1.5, 0.32); l.position.set(x * 0.918, 0.76, 0.1); l.rotation.y = (x * Math.PI) / 2; raiz.add(l);
  }
  a.poner(negro, caja(1.16, 0.05, 0.3), [0, 1.72, 0.1]);
  a.poner(negro, cuerpo([{ z: -2.42, b: 0.38, t: 0.72, w: 0.5, e: 5 }, { z: -2.24, b: 0.36, t: 0.76, w: 0.62, e: 5 }])); // defensa
  raiz.add(a.armar(), sombraPiso(2.75, 5.6));
  const capo = letreroPolicia(1.1, 0.26, '#f3f5f6'); capo.position.set(0, 1.068, -1.45); capo.rotation.set(-Math.PI / 2 + 0.13, 0, Math.PI); raiz.add(capo);
  const luces = balizas([[-0.42, 1.785, 0.1, true, 0.3], [0.42, 1.785, 0.1, false, 0.3], [-0.25, 0.8, -2.42, false], [0.25, 0.8, -2.42, true]]);
  raiz.add(luces.g);
  return { raiz, luces };
}

const crear = { sedan: (c) => auto(c, false), suv: (c) => auto(c, true), camioneta, bus };
const TOPE = 48, tonos = colores.map((c) => new THREE.Color(c)), blanco = pintura('#ffffff'), enUso = new Set();
let flota;

// Una sola copia de cada pieza para todos los carros del mismo modelo; el color va aparte en cada uno.
export function crearFlota(escena) {
  flota = MODELOS.map((m) => {
    const g = rapido ? compactar(crear[m.tipo](blanco), [], [blanco]) : crear[m.tipo](blanco), sombra = sombraPiso(m.ancho * 1.45, m.largo * 1.22);
    sombra.updateMatrix(); sombra.geometry.applyMatrix4(sombra.matrix);
    return [...g.children, sombra].map((p) => {
      const q = new THREE.InstancedMesh(p.geometry, p.material, TOPE);
      q.castShadow = p.castShadow; q.receiveShadow = p.receiveShadow; q.frustumCulled = false; q.count = 0;
      if (p.material === blanco) q.setColorAt(0, tonos[0]);
      escena.add(q);
      return q;
    });
  });
}
export function pedirCarro({ modelo, color }) {
  const c = new THREE.Object3D();
  Object.assign(c.userData, { modelo, color }); enUso.add(c);
  return c;
}
export const devolverCarro = (c) => enUso.delete(c);
export function dibujarFlota() {
  for (const piezas of flota) for (const q of piezas) q.count = 0;
  for (const c of enUso) if (c.visible) {
    c.updateMatrix();
    for (const q of flota[c.userData.modelo]) {
      if (q.count >= TOPE) continue;
      q.setMatrixAt(q.count, c.matrix); if (q.instanceColor) q.setColorAt(q.count, tonos[c.userData.color]);
      q.count++;
    }
  }
  for (const piezas of flota) for (const q of piezas) { q.instanceMatrix.needsUpdate = true; if (q.instanceColor) q.instanceColor.needsUpdate = true; }
}
