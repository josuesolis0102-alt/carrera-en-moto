// Motos y piloto. La moto mira hacia -z; el eje delantero queda en z = -0.72 y el trasero en 0.71.
import * as THREE from 'three';
import { Armador, bola, caja, cilindro, cuerpo, lienzo, luz, mat, palo, toro, pintura, sombraPiso, tubo, rapido } from './formas.js';
import { chasisMT } from './mt09.js';
import { compactar } from './ligero.js';
import { CADERA, crearPiloto, DE_PIE } from './piloto.js';

const goma = mat('#0c0c0d', 0.88), negro = mat('#141517', 0.55, 0.3), mate = mat('#1b1c1e', 0.8);
const aluminio = mat('#9aa0a5', 0.32, 0.95), motor = mat('#2a2c2f', 0.42, 0.85), acero = mat('#c9ccd0', 0.18, 1);
const faro = luz('#fff6dd', 2.2), piloto = mat('#5a0000', 0.3, 0, { emissive: '#ff0800', emissiveIntensity: 1.5 }), giro = mat('#ff8a1c', 0.3);
const visor = mat('#0a1016', 0.05, 0.9), placa = mat('#e8e8e2', 0.6);
const parabrisas = mat('#1d2a33', 0.05, 0.2, { transparent: true, opacity: 0.45 });
const titanio = mat('#b3aca2', 0.24, 0.95), azulado = mat('#5a63a8', 0.22, 0.95), carbono = mat('#101114', 0.28, 0.25), disco = mat('#a4a9ad', 0.36, 0.75);
const R = 0.32;
const franjas = {}, franja = (c) => (franjas[c] ??= mat(c, 0.35, 0.1));
let letras;
function letrero(texto) {
  if (letras) return letras;
  const t = new THREE.CanvasTexture(lienzo(256, 128, (c) => { c.fillStyle = '#101114'; c.font = 'italic 900 118px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText(texto, 124, 106); }));
  t.colorSpace = THREE.SRGBColorSpace;
  return (letras = mat('#ffffff', 0.4, 0, { map: t, alphaTest: 0.5 }));
}

// Tablero de la moto: muestra la velocidad y la marcha de verdad
let matPantalla, dibPantalla, ultimo = '';
function pantalla() {
  if (matPantalla) return matPantalla;
  const c = lienzo(256, 144, (d) => { dibPantalla = d; });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return (matPantalla = new THREE.MeshBasicMaterial({ map, toneMapped: false }));
}
export function ponerTablero(kmh, marcha, rpm) {
  const ahora = kmh + '|' + marcha + '|' + Math.round(rpm * 20);
  if (!dibPantalla || ahora === ultimo) return;
  ultimo = ahora;
  const d = dibPantalla;
  d.fillStyle = '#0a0d10'; d.fillRect(0, 0, 256, 144);
  d.fillStyle = '#243038'; d.fillRect(12, 12, 232, 16);
  d.fillStyle = rpm > 0.9 ? '#ff3b30' : '#00d0e4'; d.fillRect(12, 12, 232 * rpm, 16);
  d.fillStyle = '#fff'; d.textAlign = 'right'; d.font = '800 92px "Arial Narrow", system-ui, sans-serif'; d.fillText(kmh, 168, 122);
  d.textAlign = 'center'; d.fillStyle = '#00d0e4'; d.font = '800 64px "Arial Narrow", system-ui, sans-serif'; d.fillText(marcha, 214, 98);
  d.fillStyle = '#9fb0ba'; d.font = '600 20px system-ui, sans-serif'; d.fillText('km/h', 214, 124);
  matPantalla.map.needsUpdate = true;
}

function ruedaRadios(aro, trasera) {
  const aventura = true;
  const a = new Armador(), ancho = trasera ? 0.076 : 0.054, r = aventura && !trasera ? 0.34 : R;
  const llanta = toro(r - ancho * 0.85, ancho * 0.85, 18, 56).scale(1, 1, 1.12);
  a.poner(goma, llanta, [0, 0, 0], [0, Math.PI / 2, 0]);
  for (const x of [-1, 1]) a.poner(aro, toro(r - ancho * 1.75, 0.011, 8, 48), [x * ancho * 0.62, 0, 0], [0, Math.PI / 2, 0]);
  a.poner(aro, new THREE.CylinderGeometry(r - ancho * 1.7, r - ancho * 1.7, ancho * 1.3, 40, 1, true), [0, 0, 0], [0, 0, Math.PI / 2]);
  const radios = aventura ? 18 : 10, largo = r - ancho * 1.7;
  for (let i = 0; i < radios; i++) {
    const g = (i / radios) * Math.PI * 2 + (i % 2) * (aventura ? 0 : 0.28);
    a.poner(aro, palo([(i % 2 ? 1 : -1) * 0.022, Math.cos(g) * 0.03, Math.sin(g) * 0.03], [0, Math.cos(g) * largo, Math.sin(g) * largo], aventura ? 0.004 : 0.013, aventura ? 0.004 : 0.009));
  }
  a.poner(negro, cilindro(0.045, 0.13), [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const x of trasera ? [1] : [-1, 1]) {
    a.poner(disco, new THREE.RingGeometry(trasera ? 0.07 : 0.1, trasera ? 0.12 : 0.152, 40), [x * 0.075, 0, 0], [0, (x * Math.PI) / 2, 0]);
    a.poner(disco, new THREE.RingGeometry(trasera ? 0.07 : 0.1, trasera ? 0.12 : 0.152, 40), [x * 0.073, 0, 0], [0, (-x * Math.PI) / 2, 0]);
  }
  if (trasera) a.poner(aluminio, toro(0.1, 0.008, 6, 36), [-0.08, 0, 0], [0, Math.PI / 2, 0]);
  return a.armar();
}

let huella;
const gomaPista = () => (huella ??= mat('#101011', 0.86, 0, { bumpScale: 3, bumpMap: (() => {
  const t = new THREE.CanvasTexture(lienzo(1024, 256, (c) => { // u: vuelta, v: de un flanco al otro
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 256); c.strokeStyle = '#000'; c.lineCap = 'round';
    for (let i = 0; i < 16; i++) for (const l of [-1, 1]) { const x = i * 64 + (l > 0 ? 32 : 0); c.lineWidth = 7; c.beginPath(); c.moveTo(x, 128 + l * 8); c.quadraticCurveTo(x + 26, 128 + l * 34, x + 40, 128 + l * 64); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(x + 46, 128 + l * 30); c.lineTo(x + 58, 128 + l * 52); c.stroke(); }
  }));
  t.wrapS = THREE.RepeatWrapping; return t;
})() }));
const torno = (p, n = 72) => new THREE.LatheGeometry(p.map(([r, x]) => new THREE.Vector2(r, x)), n).rotateZ(Math.PI / 2);
const espejado = (p) => [...p, ...p.slice(0, -1).reverse().map(([r, x]) => [r, -x])];
function rueda(aro, trasera, aventura, linea) {
  if (aventura) return ruedaRadios(aro, trasera);
  const a = new Armador(), w = trasera ? 0.092 : 0.061, k = w / 0.061;
  a.poner(gomaPista(), torno(espejado([[0.219, 0.043 * k], [0.232, 0.056 * k], [0.255, 0.061 * k], [0.28, 0.057 * k], [0.3, 0.042 * k], [0.313, 0.022 * k], [R, 0]].map(([r, x]) => [r, -x]))));
  a.poner(aro, torno(espejado([[0.226, 0.045 * k], [0.222, 0.051 * k], [0.214, 0.05 * k], [0.206, 0.042 * k], [0.2, 0.024 * k], [0.198, 0]].map(([r, x]) => [r, -x])).reverse()));
  a.poner(aro, torno(espejado([[0.226, 0.045 * k], [0.222, 0.051 * k], [0.214, 0.05 * k], [0.206, 0.042 * k], [0.2, 0.024 * k], [0.198, 0]].map(([r, x]) => [r, -x]))));
  if (linea) for (const x of [-1, 1]) a.poner(linea, toro(0.2225, 0.0036, 8, 72), [x * 0.0515 * k, 0, 0], [0, Math.PI / 2, 0]);
  for (let i = 0; i < 5; i++) for (const l of [-1, 1]) { // rayo doble en Y
    const g = (i / 5) * Math.PI * 2, f = new THREE.Shape([[-0.013, 0.034], [0.013, 0.034], [0.0085, 0.12], [0.0115, 0.204], [-0.0115, 0.204], [-0.0085, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)));
    const y = new THREE.ExtrudeGeometry(f, { depth: 0.02, bevelThickness: 0.005, bevelSize: 0.003, bevelSegments: 2 }).translate(0, 0, -0.01).rotateZ(l * 0.2).rotateY(Math.PI / 2).rotateX(g);
    a.poner(aro, y);
  }
  a.poner(aro, cilindro(0.047, 0.1 * (trasera ? 1.25 : 1), 30), [0, 0, 0], [0, 0, Math.PI / 2]); a.poner(aluminio, cilindro(0.026, 0.125 * (trasera ? 1.25 : 1), 24), [0, 0, 0], [0, 0, Math.PI / 2]);
  const [re, ri] = trasera ? [0.122, 0.082] : [0.149, 0.112], cara = new THREE.Shape(new THREE.Path().absarc(0, 0, re, 0, Math.PI * 2).getPoints(72)), centro = new THREE.Path(), n = trasera ? 24 : 36;
  centro.setFromPoints(new THREE.Path().absarc(0, 0, ri, 0, Math.PI * 2, true).getPoints(48)); cara.holes.push(centro);
  for (let i = 0; i < n; i++) { const g = (i / n) * Math.PI * 2, q = ri + (re - ri) * [0.25, 0.52, 0.78][i % 3], h = new THREE.Path(); h.absarc(Math.cos(g) * q, Math.sin(g) * q, 0.0042, 0, Math.PI * 2, true); cara.holes.push(h); }
  for (const x of trasera ? [1] : [-1, 1]) {
    a.poner(disco, new THREE.ExtrudeGeometry(cara, { depth: 0.005, bevelEnabled: false, curveSegments: 4 }), [x * (trasera ? 0.078 : 0.07) - 0.0025, 0, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 5; i++) { const g = ((i + 0.5) / 5) * Math.PI * 2; for (const d of [-0.16, 0.16]) a.poner(negro, palo([x * 0.062, Math.cos(g) * 0.04, Math.sin(g) * 0.04], [x * (trasera ? 0.078 : 0.07), Math.cos(g + d) * (ri + 0.004), Math.sin(g + d) * (ri + 0.004)], 0.007, 0.006)); }
  }
  if (trasera) { // corona con dientes
    const f = new THREE.Shape(), h = new THREE.Path(); for (let i = 0; i < 90; i++) { const g = (i / 90) * Math.PI * 2, q = i % 2 ? 0.108 : 0.1; f.lineTo(Math.cos(g) * q, Math.sin(g) * q); } h.absarc(0, 0, 0.07, 0, Math.PI * 2, true); f.holes.push(h);
    a.poner(acero, new THREE.ExtrudeGeometry(f, { depth: 0.006, bevelEnabled: false }), [-0.088, 0, 0], [0, Math.PI / 2, 0]); a.poner(negro, cilindro(0.074, 0.03, 30), [-0.07, 0, 0], [0, 0, Math.PI / 2]);
  }
  return a.armar();
}

function escape(a, m, tipo) {
  const adv = m.estilo === 'aventura';
  if (tipo === 1) { // silenciador corto de carbono, levantado, con punta de titanio
    const z = adv ? 0.92 : 0.7, y = adv ? 0.5 : 0.62;
    a.poner(titanio, tubo([[0.03, 0.24, 0], [0.13, 0.26, 0.18], [0.19, 0.36, 0.34], [0.205, 0.42, 0.42]], 0.027));
    a.poner(carbono, palo([0.205, 0.42, 0.41], [0.225, y, z], 0.052, 0.064));
    a.poner(titanio, palo([0.225, y, z], [0.228, y + 0.03, z + 0.05], 0.064, 0.044));
    a.poner(mate, palo([0.228, y + 0.03, z + 0.05], [0.2281, y + 0.031, z + 0.052], 0.036));
    a.poner(aluminio, palo([0.205, 0.47, 0.5], [0.12, 0.74, 0.46], 0.009));
  } else if (tipo === 2) { // dos salidas de titanio, con el azul que deja el calor
    for (const x of [-1, 1]) {
      const y = adv ? 0.44 : 0.7, z = adv ? 0.95 : 0.84;
      a.poner(azulado, tubo([[x * 0.03, 0.24, 0], [x * 0.14, 0.27, 0.18], [x * 0.19, 0.38, 0.36], [x * 0.19, 0.42, 0.44]], 0.027));
      a.poner(titanio, palo([x * 0.19, 0.42, 0.43], [x * 0.2, y, z], 0.045, 0.057));
      a.poner(azulado, palo([x * 0.2, y, z], [x * 0.202, y + 0.03, z + 0.045], 0.058, 0.047));
      a.poner(mate, palo([x * 0.202, y + 0.03, z + 0.045], [x * 0.2021, y + 0.031, z + 0.047], 0.039));
    }
  } else if (m.estilo !== 'naked') {
    a.poner(negro, tubo([[0.03, 0.24, 0], [0.13, 0.27, 0.2], [0.17, 0.4, 0.4]], 0.026));
    a.poner(aluminio, palo([0.18, 0.4, 0.38], [0.2, adv ? 0.72 : 0.56, adv ? 0.86 : 0.76], 0.044, 0.056));
    a.poner(negro, palo([0.2, adv ? 0.72 : 0.56, adv ? 0.86 : 0.76], [0.201, adv ? 0.728 : 0.565, adv ? 0.88 : 0.782], 0.057, 0.04));
  } else {
    a.poner(motor, cuerpo([{ z: -0.05, b: 0.18, t: 0.29, w: 0.1, e: 4 }, { z: 0.12, b: 0.17, t: 0.33, w: 0.14, e: 4 }, { z: 0.32, b: 0.2, t: 0.32, w: 0.12, e: 4 }]));
    for (const x of [-1, 1]) a.poner(aluminio, palo([x * 0.1, 0.25, 0.3], [x * 0.14, 0.27, 0.42], 0.022));
  }
}

function mandos(a, m) {
  const dep = m.estilo === 'deportiva', adv = m.estilo === 'aventura';
  // Manubrio, espejos y tablero
  const altoM = dep ? 0.98 : adv ? 1.16 : 1.08;
  if (dep) for (const x of [-1, 1]) a.poner(negro, palo([x * 0.1, altoM, -0.43], [x * 0.34, altoM - 0.03, -0.35], 0.014));
  else a.poner(negro, tubo([[-0.4, altoM, -0.3], [-0.2, altoM + 0.02, -0.39], [-0.07, 1.02, -0.43], [0.07, 1.02, -0.43], [0.2, altoM + 0.02, -0.39], [0.4, altoM, -0.3]], 0.012));
  for (const x of [-1, 1]) {
    const px = dep ? 0.31 : 0.36, py = dep ? altoM - 0.025 : altoM + 0.003, pz = dep ? -0.36 : -0.32;
    a.poner(goma, palo([x * (px - 0.05), py, pz - 0.02], [x * (px + 0.06), py, pz + 0.02], 0.019));
    a.poner(aluminio, palo([x * (px - 0.07), py - 0.005, pz - 0.06], [x * (px + 0.06), py - 0.015, pz - 0.06], 0.006)); // maneta
    a.poner(negro, palo([x * (px - 0.08), py, pz - 0.03], [x * (px + 0.04), py + 0.19, pz - 0.1], 0.006));
    const espejo = (k) => new THREE.Shape(new THREE.CatmullRomCurve3([[-0.05, -0.022], [0.03, -0.034], [0.078, -0.012], [0.082, 0.018], [0.05, 0.034], [-0.04, 0.03], [-0.062, 0.006]].map(([u, v]) => new THREE.Vector3(x * u * k, v * k)), true, 'catmullrom', 0.6).getPoints(44).map((p) => new THREE.Vector2(p.x, p.y)));
    a.poner(negro, new THREE.ExtrudeGeometry(espejo(1), { depth: 0.012, bevelThickness: 0.014, bevelSize: 0.007, bevelSegments: 5 }), [x * (px + 0.05), py + 0.2, pz - 0.108], [0, x * 0.12, 0]);
    a.poner(visor, new THREE.ShapeGeometry(espejo(0.92)), [x * (px + 0.05), py + 0.2, pz - 0.0865], [0, x * 0.12, 0]);
    if (adv) a.poner(mate, bola(0.085, 14).scale(1, 0.9, 0.45), [x * 0.37, altoM + 0.01, -0.4]);
  }
  for (const x of [-1, 1]) {
    a.poner(goma, tubo([[x * 0.12, altoM, -0.42], [x * 0.17, 0.92, -0.56], [x * 0.14, 0.62, -0.63], [x * 0.105, R + 0.07, -0.6]], 0.006, 6));
  }
  a.poner(negro, cilindro(0.024, 0.045, 14), [0.2, altoM + 0.045, -0.4]);
  a.poner(negro, caja(0.14, 0.085, 0.015), [0, 1.08, -0.5], [-0.9, 0, 0]);
  a.poner(pantalla(), new THREE.PlaneGeometry(0.125, 0.07), [0, 1.0865, -0.4935], [-0.9, 0, 0]);
}

function chasis(m, col, det, tipo) {
  const a = new Armador(), dep = m.estilo === 'deportiva', adv = m.estilo === 'aventura';
  if (m.cara) { chasisMT(a, m, col, det, tipo); if (tipo === 2) escape(a, m, tipo); mandos(a, m); return a.armar(); }
  const horq = mat(m.horquilla, 0.28, 0.9);
  // Horquilla, pinzas y guardabarros
  for (const x of [-1, 1]) {
    a.poner(acero, palo([x * 0.105, R, -0.72], [x * 0.105, 0.6, -0.6], 0.021));
    a.poner(horq, palo([x * 0.105, 0.56, -0.62], [x * 0.105, 0.98, -0.45], 0.029));
    a.poner(negro, caja(0.035, 0.12, 0.06), [x * 0.1, R + 0.02, -0.6], [0.35, 0, 0]);
    a.poner(aluminio, palo([x * 0.11, 0.46, 0.05], [x * 0.115, R, 0.71], 0.03, 0.022)); // basculante
    a.poner(negro, palo([x * 0.12, 0.42, 0.22], [x * 0.2, 0.41, 0.22], 0.011)); // estribera
    a.poner(aluminio, palo([x * 0.055, 0.93, -0.42], [x * 0.15, 0.56, 0.06], 0.026, 0.034)); // chasis
    a.poner(aluminio, palo([x * 0.1, 0.62, 0.02], [x * 0.07, 0.86, 0.5], 0.016));
  }
  a.poner(negro, caja(0.27, 0.035, 0.07), [0, 0.86, -0.5], [0.4, 0, 0]);
  a.poner(negro, caja(0.25, 0.03, 0.07), [0, 0.98, -0.45], [0.4, 0, 0]);
  const guarda = new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.13, 24, 1, true, -0.65, 1.7);
  a.poner(adv || dep ? col : mate, guarda, [0, R + (adv ? 0.1 : 0.005), -0.72], [0, 0, Math.PI / 2]);
  // Motor de tres o cuatro cilindros, radiador y escape
  a.poner(motor, cuerpo([{ z: -0.3, b: 0.36, t: 0.62, w: 0.15, e: 5 }, { z: -0.1, b: 0.27, t: 0.66, w: 0.19, e: 5 }, { z: 0.14, b: 0.3, t: 0.6, w: 0.17, e: 4 }, { z: 0.2, b: 0.36, t: 0.52, w: 0.13, e: 4 }]));
  for (let i = 0; i < 5; i++) a.poner(motor, caja(0.37, 0.009, 0.2), [0, 0.6 + i * 0.024, -0.17], [-0.35, 0, 0]);
  a.poner(motor, caja(0.36, 0.09, 0.2), [0, 0.76, -0.14], [-0.35, 0, 0]);
  for (const x of [-1, 1]) {
    a.poner(aluminio, cilindro(0.095, 0.03, 28), [x * 0.195, 0.45, 0.02], [0, 0, Math.PI / 2]);
    a.poner(negro, cilindro(0.065, 0.045, 24), [x * 0.195, 0.45, 0.02], [0, 0, Math.PI / 2]);
    a.poner(aluminio, cilindro(0.06, 0.03, 24), [x * 0.185, 0.42, -0.19], [0, 0, Math.PI / 2]);
  }
  a.poner(negro, caja(0.36, 0.25, 0.035), [0, 0.63, -0.37], [-0.16, 0, 0]);
  for (let i = 0; i < 9; i++) a.poner(motor, caja(0.33, 0.006, 0.01), [0, 0.53 + i * 0.024, -0.392 + i * 0.004]);
  for (const x of [-0.09, 0, 0.09]) a.poner(aluminio, tubo([[x, 0.62, -0.29], [x, 0.48, -0.37], [x * 0.8, 0.3, -0.27], [x * 0.35, 0.235, -0.04]], 0.019));
  escape(a, m, tipo);
  a.poner(negro, palo([0, 0.45, 0.32], [0, 0.72, 0.18], 0.035));
  a.poner(det, toro(0.045, 0.009, 8, 24).scale(1, 1, 12), [0, 0.58, 0.25], [Math.PI / 2 - 0.5, 0, 0]);
  a.poner(mate, caja(0.02, 0.035, 0.62), [-0.095, 0.44, 0.4], [0.18, 0, 0]); // cadena

  // Tanque esculpido con hombros anchos y cintura angosta para las rodillas
  a.poner(col, cuerpo([
    { z: -0.44, b: 0.86, t: 0.98, w: 0.07 }, { z: -0.38, b: 0.8, t: 1.05, w: 0.16, k: 0.25 }, { z: -0.24, b: 0.78, t: 1.1, w: dep ? 0.19 : 0.215, k: 0.3 },
    { z: -0.08, b: 0.78, t: 1.08, w: 0.2, k: 0.35 }, { z: 0.06, b: 0.79, t: 0.98, w: 0.13, k: 0.3 }, { z: 0.14, b: 0.8, t: 0.9, w: 0.08 }]));
  a.poner(acero, cilindro(0.042, 0.012, 24), [0, 1.105, -0.2], [-0.05, 0, 0]);
  // Asiento y colín
  a.poner(mate, cuerpo([
    { z: 0.02, b: 0.82, t: 0.9, w: 0.08 }, { z: 0.14, b: 0.78, t: 0.865, w: 0.13, e: 3 }, { z: 0.36, b: 0.79, t: 0.875, w: 0.155, e: 3 },
    { z: 0.44, b: 0.84, t: 0.95, w: 0.13, e: 3 }, { z: 0.72, b: 0.9, t: 0.985, w: 0.09, e: 3 }]));
  a.poner(col, cuerpo([
    { z: 0.22, b: 0.7, t: 0.81, w: 0.1, e: 3 }, { z: 0.46, b: 0.76, t: 0.88, w: 0.135, e: 3, k: -0.2 }, { z: 0.7, b: 0.84, t: 0.94, w: 0.1, e: 3 }, { z: 0.86, b: 0.91, t: 0.965, w: 0.045, e: 3 }]));
  a.poner(piloto, cuerpo([{ z: 0.8, b: 0.87, t: 0.93, w: 0.075, e: 4 }, { z: 0.865, b: 0.885, t: 0.925, w: 0.06, e: 4 }]));
  // Portaplaca y direccionales
  a.poner(mate, palo([0, 0.84, 0.74], [0, 0.64, 0.92], 0.016));
  a.poner(mate, caja(0.19, 0.13, 0.012), [0, 0.63, 0.925], [-0.25, 0, 0]);
  a.poner(placa, caja(0.17, 0.11, 0.006), [0, 0.63, 0.935], [-0.25, 0, 0]);
  for (const x of [-1, 1]) {
    a.poner(mate, palo([0, 0.75, 0.83], [x * 0.15, 0.75, 0.84], 0.006));
    a.poner(giro, bola(0.02, 10), [x * 0.16, 0.75, 0.84]);
  }

  for (const x of [-1, 1]) {
    a.poner(aluminio, cilindro(0.022, 0.03, 6), [x * 0.115, R, -0.72], [0, 0, Math.PI / 2]);
    a.poner(aluminio, cilindro(0.026, 0.04, 6), [x * 0.135, R, 0.71], [0, 0, Math.PI / 2]);
  }
  mandos(a, m);

  if (dep) {
    // Carenado: cara afilada, costados con salida de aire, quilla y alerones
    a.poner(col, cuerpo([
      { z: -0.92, b: 0.84, t: 0.885, w: 0.05, e: 3 }, { z: -0.84, b: 0.76, t: 0.94, w: 0.135, e: 3, k: 0.15 }, { z: -0.7, b: 0.69, t: 1.005, w: 0.2, e: 3, k: 0.25 },
      { z: -0.56, b: 0.65, t: 1.04, w: 0.238, e: 3, k: 0.32 }, { z: -0.44, b: 0.68, t: 1.0, w: 0.245, e: 3, k: 0.34 }]));
    a.poner(negro, cuerpo([{ z: -0.915, b: 0.775, t: 0.835, w: 0.045, e: 4 }, { z: -0.8, b: 0.7, t: 0.8, w: 0.1, e: 4 }])); // toma de aire central
    a.poner(negro, cuerpo([{ z: -0.4, b: 0.22, t: 0.34, w: 0.1 }, { z: -0.2, b: 0.165, t: 0.36, w: 0.2, e: 3, k: -0.1 }, { z: 0.16, b: 0.165, t: 0.34, w: 0.19, e: 3, k: -0.1 }, { z: 0.36, b: 0.2, t: 0.29, w: 0.09 }]));
    for (const x of [-1, 1]) {
      a.poner(col, cuerpo([{ z: -0.66, b: 0.74, t: 0.92, w: 0.01 }, { z: -0.56, b: 0.5, t: 0.95, w: 0.03 }, { z: -0.4, b: 0.36, t: 0.94, w: 0.038 }, { z: -0.22, b: 0.29, t: 0.86, w: 0.038 }, { z: -0.02, b: 0.27, t: 0.7, w: 0.034 }, { z: 0.14, b: 0.27, t: 0.48, w: 0.024 }, { z: 0.27, b: 0.29, t: 0.35, w: 0.008 }]), [x * 0.222, 0, 0]);
      for (let i = 0; i < 3; i++) a.poner(mate, caja(0.012, 0.016, 0.17 - i * 0.025), [x * 0.257, 0.62 - i * 0.045, -0.24 + i * 0.02], [0.55, 0, 0]); // salidas de aire
      a.poner(faro, bola(0.03, 16).scale(1.9, 0.42, 1), [x * 0.1, 0.875, -0.85], [0, x * -0.35, x * 0.22]);
      a.poner(negro, bola(0.036, 16).scale(2, 0.55, 0.9), [x * 0.1, 0.872, -0.842], [0, x * -0.35, x * 0.22]);
      (m.franjas ?? [m.acento]).forEach((f, i) => a.poner(franja(f), caja(0.006, 0.05, 0.34 - i * 0.05), [x * 0.258, 0.42 - i * 0.052, -0.1 + i * 0.045], [0.42, 0, 0]));
      if (m.aletas) {
        a.poner(col, caja(0.15, 0.012, 0.13), [x * 0.3, 0.7, -0.62], [0.12, x * -0.35, x * -0.3]);
        m.franjas.forEach((f, i) => a.poner(franja(f), caja(0.15, 0.004, 0.03), [x * (0.3 + i * 0.008), 0.708 - i * 0.003, -0.655 + i * 0.034], [0.12, x * -0.35, x * -0.3]));
      }
      if (m.franjas && !m.sinLetras) a.poner(letrero('RR'), new THREE.PlaneGeometry(0.27, 0.15), [x * 0.2635, 0.79, -0.37], [0, (x * Math.PI) / 2, 0]);
    }
    a.poner(parabrisas, cuerpo([{ z: -0.78, b: 0.95, t: 1.0, w: 0.11 }, { z: -0.64, b: 1.0, t: 1.12, w: 0.155, k: 0.3 }, { z: -0.5, b: 1.02, t: 1.19, w: 0.15, k: 0.4 }]));
  } else {
    // Tomas de aire a los lados del tanque
    for (const x of [-1, 1]) a.poner(col, cuerpo([{ z: -0.48, b: 0.85, t: 0.95, w: 0.02, e: 3 }, { z: -0.34, b: 0.76, t: 0.98, w: 0.032, e: 3 }, { z: -0.12, b: 0.8, t: 0.89, w: 0.012, e: 3 }]), [x * 0.19, 0, 0]);
    if (adv) {
      a.poner(col, cuerpo([{ z: -0.98, b: 0.8, t: 0.82, w: 0.04 }, { z: -0.7, b: 0.82, t: 0.9, w: 0.12, e: 3 }, { z: -0.5, b: 0.78, t: 1.04, w: 0.2, e: 3, k: 0.2 }]));
      for (const x of [-1, 1]) a.poner(faro, bola(0.045, 16), [x * 0.075, 0.95, -0.64]);
      a.poner(negro, caja(0.27, 0.13, 0.08), [0, 0.95, -0.6], [-0.2, 0, 0]);
      a.poner(parabrisas, cuerpo([{ z: -0.66, b: 1.0, t: 1.08, w: 0.15 }, { z: -0.58, b: 1.02, t: 1.3, w: 0.17, k: 0.2 }, { z: -0.53, b: 1.04, t: 1.42, w: 0.16, k: 0.3 }]));
      for (const x of [-1, 1]) {
        a.poner(aluminio, new THREE.BoxGeometry(0.2, 0.34, 0.42), [x * 0.33, 0.68, 0.62]);
        a.poner(negro, new THREE.BoxGeometry(0.21, 0.035, 0.43), [x * 0.33, 0.8, 0.62]);
      }
    } else {
      // Cara compacta con proyector central y dos luces de posición
      a.poner(negro, cuerpo([{ z: -0.69, b: 0.83, t: 0.91, w: 0.07, e: 3 }, { z: -0.62, b: 0.79, t: 0.99, w: 0.12, e: 3 }, { z: -0.5, b: 0.82, t: 1.05, w: 0.11, e: 3 }]));
      a.poner(faro, bola(0.034, 18), [0, 0.86, -0.68]);
      for (const x of [-1, 1]) a.poner(faro, caja(0.05, 0.012, 0.02), [x * 0.065, 0.935, -0.655], [0, x * -0.35, x * 0.35]);
    }
  }
  return a.armar();
}

export function crearMoto(m, tipo, ropa) {
  const col = pintura(m.pintura), det = pintura(m.acento), aro = mat(m.aro, 0.35, 0.4), linea = m.linea && luz(m.linea, 0.25);
  // inclina gira sobre las llantas; cabeceo gira sobre el eje trasero (caballito al acelerar, hundida al frenar)
  const raiz = new THREE.Group(), inclina = new THREE.Group(), cabeceo = new THREE.Group(), todo = new THREE.Group();
  const adelante = rueda(aro, false, m.estilo === 'aventura', linea), atras = rueda(aro, true, m.estilo === 'aventura', linea);
  const piloto = crearPiloto(ropa, m.estilo), { raiz: grupo } = piloto;
  adelante.position.set(0, R, -0.72); atras.position.set(0, R, 0.71);
  cabeceo.position.z = 0.71; todo.position.z = -0.71;
  todo.add(chasis(m, col, det, tipo), grupo, adelante, atras);
  cabeceo.add(todo); inclina.add(cabeceo);
  raiz.add(inclina, sombraPiso(0.95, 2.5));
  if (rapido) { compactar(todo, [grupo, adelante, atras]); compactar(adelante); compactar(atras); }
  let vAntes = 0, acel = 0, vxAntes = 0, lateral = 0;
  return {
    raiz, inclina, piloto,
    mover(dt, v, vx, { caido = false, freno = false, quieto = false, mirar = 0, dePie = false, rumbo = null, incl = null } = {}) {
      adelante.rotation.x -= (v * dt) / R; atras.rotation.x -= (v * dt) / R;
      if (dt) acel += (Math.max(-20, Math.min(12, (v - vAntes) / dt)) - acel) * Math.min(1, 8 * dt);
      vAntes = v;
      const levanta = acel > 3 && v > 3 && v < 30 ? (m.caballito ?? 0.07) * Math.sin(((v - 3) / 27) * Math.PI) : 0;
      cabeceo.rotation.x += (levanta + acel * 0.0012 + (quieto ? 0 : Math.sin(performance.now() / 47) * 0.0008) - cabeceo.rotation.x) * Math.min(1, 6 * dt);
      // Se acuesta lo que pide la fuerza de costado; si no viene calculada se saca de cómo cambia la velocidad lateral
      if (dt) lateral += (Math.max(-9, Math.min(9, (vx - vxAntes) / dt)) - lateral) * Math.min(1, 5 * dt);
      vxAntes = vx;
      const acuesta = incl ?? Math.atan(lateral / 9.8);
      inclina.rotation.z += ((caido ? 1.4 : quieto ? 0.045 : -acuesta) - inclina.rotation.z) * Math.min(1, 14 * dt);
      raiz.rotation.y = rumbo === null ? (Math.abs(v) > 2 ? -Math.atan2(vx, Math.abs(v)) : raiz.rotation.y) : -rumbo;
      piloto.animar(dt, { v: Math.abs(v), vx: acuesta * 9, freno, quieto, mirar, dePie });
    },
    dibujarCaida(c, s, dt) {
      const { moto, piloto: p } = c;
      if (grupo.parent === todo) raiz.parent.add(grupo); // se separa de la moto
      cabeceo.rotation.x = 0;
      raiz.position.set(moto.x, moto.y + 0.17 * moto.acostada, s - moto.s);
      raiz.rotation.y = moto.giro;
      inclina.rotation.z = -c.lado * 1.42 * moto.acostada;
      adelante.rotation.x -= moto.v * dt; atras.rotation.x -= moto.v * 2 * dt;
      grupo.position.set(p.x, p.y, s - p.s);
      grupo.rotation.set(0, 0, 0);
      piloto.animar(dt, { v: p.v, caida: c });
    },
    // En el garaje el piloto espera parado junto a la moto
    bajar(x, z, giro) {
      if (grupo.parent === todo) raiz.parent.add(grupo);
      grupo.position.set(x, DE_PIE, z); grupo.rotation.set(0, giro, 0, 'XYZ');
    },
    levantar() {
      todo.add(grupo);
      grupo.position.set(...CADERA); grupo.rotation.set(0, 0, 0, 'XYZ');
      raiz.position.set(0, 0, 0); raiz.rotation.y = 0; inclina.rotation.z = 0; vAntes = acel = vxAntes = lateral = 0;
    },
  };
}
