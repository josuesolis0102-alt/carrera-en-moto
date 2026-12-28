// Piloto con cara, ropa a elección y movimiento propio. Brazos y piernas buscan solos el manubrio y las estriberas,
// así el cuerpo puede moverse libre: se inclina, respira, mira la curva, apoya el pie y saluda.
import * as THREE from 'three';
import { Armador, bola, caja, cilindro, cuerpo, lienzo, mat, palo, tubo } from './formas.js';
import { COLORES, PELO, PIEL } from './reglas.js';

export const CADERA = [0, 1.02, 0.16], DE_PIE = 1.07; // altura de la cadera sentado y parado
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ARRIBA = V(0, 1, 0);
const negro = mat('#141517', 0.6), suela = mat('#e9e9e6', 0.8), blancoOjo = mat('#f7f5f0', 0.25), pupila = mat('#1a0f08', 0.1);

let telas;
function texturaTela() {
  if (telas) return telas;
  telas = new THREE.CanvasTexture(lienzo(256, 256, (c) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 46; i++) { // pliegues suaves
      const x = Math.random() * 256, y = Math.random() * 256, l = 30 + Math.random() * 80, a = (Math.random() - 0.5) * 0.9;
      for (const [d, col] of [[0, 'rgba(255,255,255,.16)'], [5, 'rgba(0,0,0,.2)']]) {
        c.strokeStyle = col; c.lineWidth = 5; c.lineCap = 'round';
        c.beginPath(); c.moveTo(x, y + d); c.quadraticCurveTo(x + l / 2, y + d + a * 40, x + l, y + d + a * 20); c.stroke();
      }
    }
    for (let i = 0; i < 9000; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.08)'; c.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5); }
  }));
  telas.wrapS = telas.wrapT = THREE.RepeatWrapping;
  return telas;
}
const tela = (color, cuero, extra) => mat(color, cuero ? 0.42 : 0.92, cuero ? 0.05 : 0, { bumpMap: texturaTela(), bumpScale: cuero ? 1.2 : 2.4, ...extra });
const imagen = (ancho, alto, dibujo) => { const t = new THREE.CanvasTexture(lienzo(ancho, alto, dibujo)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

function dibujoCasco(diseno, c1, c2) {
  return imagen(1024, 512, (c) => {
    c.fillStyle = c1; c.fillRect(0, 0, 1024, 512);
    c.fillStyle = c2;
    if (diseno === 1) for (const u of [256, 768]) { c.fillRect(u - 62, 0, 48, 512); c.fillRect(u + 14, 0, 48, 512); }
    if (diseno === 2) for (const [u, s] of [[512, 1], [0, -1], [1024, -1]]) for (let i = 0; i < 4; i++) { // tajos hacia atrás a cada lado
      const y = 95 + i * 74;
      c.fillStyle = i % 2 ? '#0d0e10' : c2;
      c.beginPath(); c.moveTo(u + s * 215, y); c.lineTo(u - s * 60, y + 26); c.lineTo(u - s * 235, y - 32); c.lineTo(u - s * 90, y + 58); c.lineTo(u + s * 120, y + 40); c.fill();
    }
    if (diseno === 3) for (let i = 0; i < 34; i++) {
      const x = (i * 197) % 1024, y = 60 + ((i * 131) % 330), r = 12 + ((i * 7) % 20);
      c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, d = k % 2 ? r * 0.42 : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.fill();
    }
  });
}
function dibujoTorso(cfg, c1, c2) { // u: 0.25 pecho, 0.75 espalda
  return imagen(1024, 512, (c) => {
    const cuero = cfg.ropa === 0;
    c.fillStyle = c1; c.fillRect(0, 0, 1024, 512);
    c.fillStyle = c2;
    if (cuero) {
      for (const u of [0, 512, 1024]) { c.beginPath(); c.moveTo(u - 74, 0); c.lineTo(u + 74, 0); c.lineTo(u + 36, 512); c.lineTo(u - 36, 512); c.fill(); }
      c.fillRect(130, 150, 252, 26);
    } else if (cfg.ropa === 1) { c.fillRect(0, 474, 1024, 38); c.fillRect(156, 170, 200, 58); }
    else { c.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5 - Math.PI / 2, d = k % 2 ? 22 : 52; c.lineTo(256 + Math.cos(a) * d, 200 + Math.sin(a) * d); } c.fill(); }
    if (cuero) { c.fillStyle = '#b9bdc1'; c.fillRect(253, 0, 6, 512); }
    c.fillStyle = c2; c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 8; c.textAlign = 'center';
    c.font = '900 250px "Arial Narrow", system-ui, sans-serif';
    c.strokeText(String(cfg.numero), 768, 330); c.fillText(String(cfg.numero), 768, 330);
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 3;
    for (const u of [110, 402, 622, 914]) { c.beginPath(); c.moveTo(u, 0); c.lineTo(u, 512); c.stroke(); }
  });
}

// Casco: esfera con la ventana del visor recortada
function cascaron(r) {
  const g = new THREE.SphereGeometry(r, 64, 40), idx = [], p = g.attributes.position, i0 = g.index.array;
  for (let i = 0; i < i0.length; i += 3) {
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 3; k++) { x += p.getX(i0[i + k]) / 3; y += p.getY(i0[i + k]) / 3; z += p.getZ(i0[i + k]) / 3; }
    const lado = Math.atan2(Math.abs(x), -z), alto = y / r;
    if ((lado < 1.05 && alto > -0.3 && alto < 0.42) || alto < -0.86) continue;
    idx.push(i0[i], i0[i + 1], i0[i + 2]);
  }
  g.setIndex(idx);
  return g;
}

function crearCabeza(cfg, piel) {
  const g = new THREE.Group(), a = new Armador(), cara = new THREE.Group(), pelo = mat(PELO[cfg.peloColor], 0.7);
  const material = new THREE.MeshPhysicalMaterial({ map: dibujoCasco(cfg.diseno, COLORES[cfg.casco], COLORES[cfg.casco2]), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  const E = [0.93, 1.04, 1.12];
  a.poner(material, cascaron(0.145).scale(...E));
  const liso = mat(COLORES[cfg.casco], 0.3), extra = mat(COLORES[cfg.casco2], 0.3);
  a.poner(liso, cuerpo([{ z: -0.19, b: -0.12, t: -0.05, w: 0.045, e: 3 }, { z: -0.155, b: -0.135, t: -0.04, w: 0.088, e: 3 }, { z: -0.08, b: -0.142, t: -0.045, w: 0.125 }, { z: 0, b: -0.14, t: -0.06, w: 0.13 }]));
  a.poner(negro, caja(0.05, 0.022, 0.012), [0, -0.083, -0.19]);
  a.poner(extra, cuerpo([{ z: 0.06, b: 0.085, t: 0.14, w: 0.04, e: 3 }, { z: 0.13, b: 0.04, t: 0.112, w: 0.055, e: 3 }, { z: 0.185, b: 0.035, t: 0.075, w: 0.045, e: 3 }]));
  a.poner(negro, new THREE.TorusGeometry(0.1, 0.016, 8, 28).rotateX(Math.PI / 2), [0, -0.128, 0.005]);
  // Cara
  a.poner(piel, bola(0.12, 28).scale(0.86, 1.06, 0.98), [0, 0, -0.012]);
  a.poner(piel, cuerpo([{ z: -0.152, b: -0.028, t: -0.01, w: 0.011 }, { z: -0.128, b: -0.03, t: 0.02, w: 0.012 }, { z: -0.1, b: -0.02, t: 0.035, w: 0.008 }]));
  for (const x of [-1, 1]) a.poner(pelo, caja(0.036, 0.007, 0.012), [x * 0.04, 0.041, -0.124], [0, x * -0.35, x * -0.12]);
  if (cfg.pelo === 2) a.poner(pelo, cuerpo([{ z: 0.075, b: -0.2, t: -0.07, w: 0.09 }, { z: 0.125, b: -0.29, t: -0.05, w: 0.105 }, { z: 0.165, b: -0.26, t: -0.08, w: 0.075 }]));
  g.add(a.armar());
  const ojos = new Armador();
  for (const x of [-1, 1]) {
    ojos.poner(blancoOjo, bola(0.0185, 16).scale(1.15, 0.8, 0.6), [x * 0.04, 0, -0.113]);
    ojos.poner(pupila, bola(0.0092, 12).scale(1, 1, 0.6), [x * 0.039, 0, -0.1225]);
  }
  cara.add(ojos.armar()); cara.position.y = 0.012;
  g.add(cara);
  const tipos = [{ color: '#bcd0da', opacity: 0.16 }, { color: '#07090c', opacity: 0.93 }, { color: COLORES[cfg.casco2], opacity: 0.96, metalness: 1 }, { color: '#bcd0da', opacity: 0.25 }];
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.1475, 40, 14, Math.PI * 1.5 - 1.12, 2.24, 1.08, 0.82).scale(...E), new THREE.MeshStandardMaterial({ roughness: 0.04, metalness: 0.3, transparent: true, side: THREE.DoubleSide, ...tipos[cfg.visor] }));
  if (cfg.visor === 3) visor.rotation.x = 0.85;
  g.add(visor);
  let cola = null;
  if (cfg.pelo === 1) {
    cola = new THREE.Group();
    cola.add(new Armador().poner(pelo, cuerpo([{ z: 0, b: -0.02, t: 0.02, w: 0.02 }, { z: 0.1, b: -0.035, t: 0.03, w: 0.034 }, { z: 0.24, b: -0.03, t: 0.02, w: 0.028 }, { z: 0.36, b: -0.01, t: 0.0, w: 0.006 }])).armar());
    cola.position.set(0, -0.09, 0.12);
    g.add(cola);
  }
  return { g, cara, cola };
}

const hueso = (arm) => arm.armar();
const q = new THREE.Quaternion(), d = V();
function apuntar(o, a, b) { o.position.copy(a); o.quaternion.copy(q.setFromUnitVectors(ARRIBA, d.copy(b).sub(a).normalize())); }
// Codo o rodilla: dónde queda la articulación para que la punta llegue a su destino
function doblar(a, b, l1, l2, hacia, medio, punta) {
  const u = V().copy(b).sub(a), largo = Math.min(l1 + l2 - 0.002, Math.max(0.12, u.length())), k = (l1 * l1 - l2 * l2 + largo * largo) / (2 * largo);
  u.normalize();
  const p = V().copy(hacia).addScaledVector(u, -hacia.dot(u)).normalize();
  medio.copy(a).addScaledVector(u, k).addScaledVector(p, Math.sqrt(Math.max(0, l1 * l1 - k * k)));
  punta.copy(a).addScaledVector(u, largo);
}

export function crearPiloto(cfg, estilo) {
  const dep = estilo === 'deportiva', adv = estilo === 'aventura', ancho = [0.9, 1, 1.13][cfg.cuerpo];
  const inclinado = dep ? 0.75 : adv ? 0.12 : 0.4, talle = 0.44;
  const manubrio = dep ? [0.31, 0.985, -0.36] : adv ? [0.36, 1.17, -0.32] : [0.36, 1.09, -0.32];
  const piel = mat(PIEL[cfg.piel], 0.62), c1 = COLORES[cfg.ropaColor], c2 = COLORES[cfg.detalle], cuero = cfg.ropa === 0, abajoCuero = cfg.abajo === 0;
  const manga = tela(c1, cuero), detalle = tela(c2, cuero), pant = tela(COLORES[cfg.abajoColor], abajoCuero), guante = mat('#16171a', 0.6), rodillera = tela(c2, true);
  const raiz = new THREE.Group(), torso = new THREE.Group();

  // Torso (parado; el frente mira a -z)
  const t = new Armador(), W = ancho;
  t.poner(mat('#ffffff', cuero ? 0.42 : 0.92, 0, { map: dibujoTorso(cfg, c1, c2), bumpMap: texturaTela(), bumpScale: cuero ? 1.2 : 2.6 }), cuerpo([
    { z: -0.06, b: -0.115, t: 0.1, w: 0.158 * W }, { z: 0.04, b: -0.11, t: 0.105, w: 0.152 * W, e: 2.6 }, { z: 0.16, b: -0.105, t: 0.112, w: 0.158 * W, e: 2.7 }, { z: 0.29, b: -0.122, t: 0.128, w: 0.19 * W, e: 2.7 },
    { z: 0.39, b: -0.118, t: 0.112, w: 0.196 * W, e: 2.5 }, { z: 0.455, b: -0.09, t: 0.075, w: 0.145 * W }, { z: 0.495, b: -0.058, t: 0.05, w: 0.068 }], 36).rotateX(-Math.PI / 2));
  t.poner(piel, cilindro(0.052, 0.12, 18), [0, 0.52, 0.0]);
  if (cuero) { t.poner(detalle, new THREE.TorusGeometry(0.063, 0.017, 8, 24).rotateX(Math.PI / 2), [0, 0.497, 0.002]); t.poner(manga, bola(0.07, 14).scale(1, 1.7, 0.55), [0, 0.4, 0.115]); }
  if (cfg.ropa === 1) t.poner(manga, bola(0.115, 18).scale(1.05, 0.62, 0.72), [0, 0.45, 0.095]); // capucha
  t.poner(pant, cuerpo([{ z: -0.13, b: -0.12, t: 0.08, w: 0.13 * W }, { z: -0.06, b: -0.128, t: 0.106, w: 0.168 * W }, { z: 0.0, b: -0.115, t: 0.106, w: 0.16 * W }], 28).rotateX(-Math.PI / 2));
  torso.add(t.armar());
  const { g: cabeza, cara, cola } = crearCabeza(cfg, piel);
  cabeza.position.set(0, 0.665, -0.015);
  torso.add(cabeza);
  raiz.add(torso);

  const L = { brazo: 0.29, ante: 0.275, muslo: 0.44, canilla: 0.45 }, lados = [-1, 1].map((x) => {
    const b = new Armador(), an = new Armador(), m = new Armador(), ca = new Armador(), ma = new Armador(), z = new Armador(), corta = cfg.ropa === 2, short = cfg.abajo === 2;
    const alzar = (cortes) => cuerpo(cortes, 20).rotateX(-Math.PI / 2);
    // Brazo
    b.poner(manga, bola(0.074 * W, 16).scale(1, 1.05, 1));
    if (corta) { b.poner(manga, alzar([{ z: 0, b: -0.07, t: 0.07, w: 0.07 * W }, { z: 0.15, b: -0.07, t: 0.07, w: 0.07 * W }, { z: 0.17, b: -0.066, t: 0.066, w: 0.066 * W }])); b.poner(piel, alzar([{ z: 0.1, b: -0.05, t: 0.055, w: 0.05 * W }, { z: L.brazo, b: -0.042, t: 0.042, w: 0.041 }])); }
    else b.poner(manga, alzar([{ z: 0, b: -0.068, t: 0.068, w: 0.068 * W }, { z: 0.13, b: -0.06, t: 0.064, w: 0.062 * W }, { z: L.brazo, b: -0.052, t: 0.052, w: 0.052 }]));
    if (cuero) b.poner(detalle, bola(0.08 * W, 16).scale(0.85, 0.75, 0.95), [x * 0.014, 0.015, 0]);
    const antebrazo = corta ? piel : manga, g = corta ? 0.8 : 1;
    an.poner(antebrazo, bola(0.052 * g, 14));
    an.poner(antebrazo, alzar([{ z: 0, b: -0.05 * g, t: 0.05 * g, w: 0.05 * g }, { z: 0.08, b: -0.05 * g, t: 0.052 * g, w: 0.05 * g }, { z: L.ante - 0.03, b: -0.036, t: 0.036, w: 0.036 }]));
    if (cuero) an.poner(detalle, bola(0.05, 12).scale(0.9, 1.3, 0.7), [0, 0.02, 0.022]);
    an.poner(guante, alzar([{ z: L.ante - 0.075, b: -0.042, t: 0.042, w: 0.042 }, { z: L.ante - 0.01, b: -0.036, t: 0.036, w: 0.036 }]));
    // Mano cerrada sobre el puño del manubrio, con dedos
    ma.poner(guante, bola(0.036, 14).scale(1.15, 0.72, 1.15), [0, 0.018, 0.012]);
    for (let i = 0; i < 4; i++) { const dx = x * (-0.03 + i * 0.0195); ma.poner(guante, tubo([[dx, 0.024, 0.0], [dx, 0.022, -0.034], [dx, -0.008, -0.043], [dx, -0.026, -0.018]], 0.0102, 8)); }
    ma.poner(guante, tubo([[x * -0.034, 0.012, 0.012], [x * -0.05, -0.008, -0.006], [x * -0.036, -0.026, -0.016]], 0.0112, 8));
    if (cuero) ma.poner(rodillera, bola(0.024, 10).scale(1.3, 0.5, 0.8), [0, 0.043, -0.012]);
    // Pierna
    m.poner(pant, bola(0.1 * W, 16));
    m.poner(pant, alzar([{ z: 0, b: -0.096, t: 0.098, w: 0.096 * W }, { z: 0.2, b: -0.086, t: 0.086, w: 0.084 * W }, { z: L.muslo - (short ? 0.07 : 0), b: short ? -0.082 : -0.066, t: short ? 0.082 : 0.068, w: short ? 0.082 : 0.066 }]));
    if (short) m.poner(piel, alzar([{ z: 0.25, b: -0.062, t: 0.062, w: 0.06 }, { z: L.muslo, b: -0.055, t: 0.057, w: 0.055 }]));
    const baja = short ? piel : pant;
    ca.poner(baja, bola(short ? 0.056 : 0.068, 14));
    ca.poner(baja, alzar(short ? [{ z: 0, b: -0.054, t: 0.055, w: 0.053 }, { z: 0.13, b: -0.066, t: 0.045, w: 0.052 }, { z: 0.36, b: -0.034, t: 0.034, w: 0.032 }, { z: L.canilla, b: -0.036, t: 0.036, w: 0.034 }]
      : [{ z: 0, b: -0.066, t: 0.067, w: 0.066 }, { z: 0.15, b: -0.072, t: 0.058, w: 0.06 }, { z: L.canilla, b: -0.052, t: 0.05, w: 0.05 }]));
    if (abajoCuero) { ca.poner(rodillera, bola(0.062, 14).scale(0.9, 1.3, 0.62), [0, 0.01, -0.038]); ca.poner(negro, alzar([{ z: 0.2, b: -0.07, t: 0.058, w: 0.06 }, { z: L.canilla, b: -0.056, t: 0.052, w: 0.052 }])); }
    else if (short) ca.poner(suela, alzar([{ z: 0.32, b: -0.042, t: 0.042, w: 0.04 }, { z: L.canilla, b: -0.041, t: 0.041, w: 0.039 }]));
    // Zapato con suela
    const bota = abajoCuero ? negro : detalle;
    z.poner(bota, cuerpo([{ z: 0.075, b: -0.085, t: 0.03, w: 0.036, e: 3 }, { z: 0.02, b: -0.09, t: 0.045, w: 0.046, e: 3 }, { z: -0.07, b: -0.09, t: -0.01, w: 0.05, e: 3 }, { z: -0.16, b: -0.088, t: -0.04, w: 0.045, e: 3 }, { z: -0.19, b: -0.08, t: -0.055, w: 0.028, e: 3 }]));
    z.poner(abajoCuero ? negro : suela, cuerpo([{ z: 0.085, b: -0.108, t: -0.08, w: 0.038, e: 4 }, { z: -0.07, b: -0.108, t: -0.08, w: 0.054, e: 4 }, { z: -0.195, b: -0.1, t: -0.076, w: 0.034, e: 4 }]));
    const o = { x, brazo: hueso(b), ante: hueso(an), mano: hueso(ma), muslo: hueso(m), canilla: hueso(ca), pie: hueso(z) };
    for (const k of ['brazo', 'ante', 'mano', 'muslo', 'canilla', 'pie']) raiz.add(o[k]);
    return o;
  });

  raiz.position.set(...CADERA);
  const s = { t: Math.random() * 10, incl: 0, agacha: 0, pie: 1, parpadeo: 2, mira: 0, saludo: 0, suelto: 0 }, a = V(), b = V(), c = V(), codo = V(), punta = V(), hacia = V(), resto = V(...CADERA);
  const suave = (k, meta, f) => { s[k] += (meta - s[k]) * Math.min(1, f); };
  return {
    raiz,
    saludar() { s.saludo = 1.7; },
    soloBrazos(si) { torso.visible = !si; },
    // quieto: moto parada; mirar: hacia dónde voltea la cabeza; caida: datos de la caída o null
    animar(dt, { v = 0, vx = 0, freno = false, quieto = false, mirar = 0, caida = null, dePie = false }) {
      s.t += dt; s.saludo = Math.max(0, s.saludo - dt);
      suave('incl', vx / 8, 7 * dt); suave('agacha', Math.min(1, v / 60) ** 2 - (freno ? 0.6 : 0), 4 * dt);
      suave('pie', quieto ? 1 : 0, 5 * dt); suave('mira', mirar, 3 * dt); s.suelto = caida ? Math.min(1, s.suelto + 5 * dt) : 0;
      const respira = Math.sin(s.t * 2.1), f = 1 - s.suelto, i = s.incl * f;
      const pecho = dePie ? respira * 0.012 : (inclinado + s.agacha * (dep ? 0.2 : 0.24) - s.pie * (dep ? 0.12 : 0.1)) * f + 0.15 * s.suelto + respira * 0.012;
      torso.rotation.set(-pecho, -i * 0.12, -i * 0.3);
      torso.position.set(i * 0.075, -0.02 + respira * 0.002, dePie ? 0 : 0.13);
      cabeza.rotation.set(pecho * 0.93 + s.agacha * 0.04 + (s.pie ? Math.sin(s.t * 0.7) * 0.05 * s.pie : 0), THREE.MathUtils.clamp(-i * 0.55 + s.mira, -1.15, 1.15) * f, i * 0.42);
      if (cola) cola.rotation.x = 1.15 - Math.min(1, v / 25) * 1.05 + Math.sin(s.t * 13) * 0.05 * Math.min(1, v / 20);
      if ((s.parpadeo -= dt) < 0) s.parpadeo = 1.5 + Math.random() * 3.5;
      cara.scale.y = s.parpadeo < 0.12 ? 0.12 : 1;
      torso.updateMatrix();
      for (const o of lados) {
        const { x } = o, onda = (n) => Math.sin(s.t * 9 + n + x * 1.3) * Math.min(1, v / 10);
        // Brazo: del hombro al puño (o al aire si se cayó o saluda)
        a.set(x * 0.186 * W, talle - 0.055, 0).applyMatrix4(torso.matrix);
        b.set(x * manubrio[0], manubrio[1] + 0.012, manubrio[2] + 0.012).sub(resto);
        c.set(x * (0.42 + onda(0) * 0.12), 0.42 + onda(1) * 0.35, -0.12 + onda(2) * 0.3);
        b.lerp(c, s.suelto);
        if (dePie) b.set(x * 0.29, -0.13 + respira * 0.003, -0.05);
        const alza = x < 0 ? Math.min(1, s.saludo * 3) * f : 0;
        if (alza) b.lerp(c.set(-0.42 + Math.sin(s.t * 11) * 0.09, 0.78, -0.2), alza);
        doblar(a, b, L.brazo, L.ante, hacia.set(x * 1, dep ? 0.1 : -0.35, 0.55), codo, punta);
        apuntar(o.brazo, a, codo); apuntar(o.ante, codo, punta); o.mano.position.copy(punta); o.mano.rotation.set(alza ? alza * 1.5 : dePie ? -1.35 : 0, 0, 0);
        // Pierna: de la cadera a la estribera; al estar parado apoya el pie izquierdo
        a.set(x * 0.095 * W, -0.07, 0.01).applyMatrix4(torso.matrix); a.y = Math.max(a.y, -0.16);
        b.set(x * 0.185, dep ? 0.52 : 0.5, dep ? 0.3 : 0.26).sub(resto);
        if (x < 0) b.lerp(c.set(-0.4, 0.11, 0.06).sub(resto), s.pie * f);
        b.lerp(c.set(x * (0.2 + onda(3) * 0.1), -0.72 + onda(4) * 0.2, -0.1 + onda(5) * 0.35), s.suelto);
        if (dePie) b.set(x * 0.15, 0.11 - DE_PIE, x * 0.05 + 0.02);
        doblar(a, b, L.muslo, L.canilla, hacia.set(dePie ? x * 0.2 : x * (0.42 + Math.max(0, i * x) * 0.9), 0.35, -1), codo, punta);
        apuntar(o.muslo, a, codo); apuntar(o.canilla, codo, punta); o.pie.position.copy(punta); o.pie.rotation.set(0, x * (dePie ? -0.3 : -0.12), 0);
      }
    },
  };
}
