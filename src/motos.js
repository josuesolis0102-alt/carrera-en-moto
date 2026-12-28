// Motos y piloto. La moto mira hacia -z; el eje delantero queda en z = -0.72 y el trasero en 0.71.
import * as THREE from 'three';
import { Armador, bola, caja, cilindro, cuerpo, luz, mat, palo, pintura, sombraPiso, tubo } from './formas.js';

const goma = mat('#0c0c0d', 0.88), negro = mat('#141517', 0.55, 0.3), mate = mat('#1b1c1e', 0.8);
const aluminio = mat('#9aa0a5', 0.32, 0.95), motor = mat('#2a2c2f', 0.42, 0.85), acero = mat('#c9ccd0', 0.18, 1);
const faro = luz('#fff6dd', 2.2), piloto = mat('#5a0000', 0.3, 0, { emissive: '#ff0800', emissiveIntensity: 1.5 }), giro = mat('#ff8a1c', 0.3);
const visor = mat('#0a1016', 0.05, 0.9), cuero = mat('#17181b', 0.62), placa = mat('#e8e8e2', 0.6);
const parabrisas = mat('#1d2a33', 0.05, 0.2, { transparent: true, opacity: 0.45 });
const R = 0.32;

function rueda(aro, trasera, aventura) {
  const a = new Armador(), ancho = trasera ? 0.076 : 0.054, r = aventura && !trasera ? 0.34 : R;
  const llanta = new THREE.TorusGeometry(r - ancho * 0.85, ancho * 0.85, 18, 56).scale(1, 1, 1.12);
  a.poner(goma, llanta, [0, 0, 0], [0, Math.PI / 2, 0]);
  for (const x of [-1, 1]) a.poner(aro, new THREE.TorusGeometry(r - ancho * 1.75, 0.011, 8, 48), [x * ancho * 0.62, 0, 0], [0, Math.PI / 2, 0]);
  a.poner(aro, new THREE.CylinderGeometry(r - ancho * 1.7, r - ancho * 1.7, ancho * 1.3, 40, 1, true), [0, 0, 0], [0, 0, Math.PI / 2]);
  const radios = aventura ? 18 : 10, largo = r - ancho * 1.7;
  for (let i = 0; i < radios; i++) {
    const g = (i / radios) * Math.PI * 2 + (i % 2) * (aventura ? 0 : 0.28);
    a.poner(aro, palo([(i % 2 ? 1 : -1) * 0.022, Math.cos(g) * 0.03, Math.sin(g) * 0.03], [0, Math.cos(g) * largo, Math.sin(g) * largo], aventura ? 0.004 : 0.013, aventura ? 0.004 : 0.009));
  }
  a.poner(negro, cilindro(0.045, 0.13), [0, 0, 0], [0, 0, Math.PI / 2]);
  for (const x of trasera ? [1] : [-1, 1]) {
    a.poner(acero, new THREE.RingGeometry(trasera ? 0.07 : 0.1, trasera ? 0.12 : 0.152, 40), [x * 0.075, 0, 0], [0, (x * Math.PI) / 2, 0]);
    a.poner(acero, new THREE.RingGeometry(trasera ? 0.07 : 0.1, trasera ? 0.12 : 0.152, 40), [x * 0.073, 0, 0], [0, (-x * Math.PI) / 2, 0]);
  }
  if (trasera) a.poner(aluminio, new THREE.TorusGeometry(0.1, 0.008, 6, 36), [-0.08, 0, 0], [0, Math.PI / 2, 0]);
  return a.armar();
}

function chasis(m, col, det) {
  const a = new Armador(), dep = m.estilo === 'deportiva', adv = m.estilo === 'aventura';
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
  if (dep || adv) {
    a.poner(negro, tubo([[0.03, 0.24, 0], [0.13, 0.27, 0.2], [0.17, 0.4, 0.4]], 0.026));
    a.poner(aluminio, palo([0.18, 0.4, 0.38], [0.2, adv ? 0.72 : 0.56, adv ? 0.86 : 0.76], 0.044, 0.056));
    a.poner(negro, palo([0.2, adv ? 0.72 : 0.56, adv ? 0.86 : 0.76], [0.201, adv ? 0.728 : 0.565, adv ? 0.88 : 0.782], 0.057, 0.04));
  } else {
    a.poner(motor, cuerpo([{ z: -0.05, b: 0.18, t: 0.29, w: 0.1, e: 4 }, { z: 0.12, b: 0.17, t: 0.33, w: 0.14, e: 4 }, { z: 0.32, b: 0.2, t: 0.32, w: 0.12, e: 4 }]));
    for (const x of [-1, 1]) a.poner(aluminio, palo([x * 0.1, 0.25, 0.3], [x * 0.14, 0.27, 0.42], 0.022));
  }
  a.poner(negro, palo([0, 0.45, 0.32], [0, 0.72, 0.18], 0.035));
  a.poner(det, new THREE.TorusGeometry(0.045, 0.009, 8, 24).scale(1, 1, 12), [0, 0.58, 0.25], [Math.PI / 2 - 0.5, 0, 0]);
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

  // Manubrio, espejos y tablero
  const altoM = dep ? 0.98 : adv ? 1.16 : 1.08;
  if (dep) for (const x of [-1, 1]) a.poner(negro, palo([x * 0.1, altoM, -0.43], [x * 0.34, altoM - 0.03, -0.35], 0.014));
  else a.poner(negro, tubo([[-0.4, altoM, -0.3], [-0.2, altoM + 0.02, -0.39], [-0.07, 1.02, -0.43], [0.07, 1.02, -0.43], [0.2, altoM + 0.02, -0.39], [0.4, altoM, -0.3]], 0.012));
  for (const x of [-1, 1]) {
    const px = dep ? 0.31 : 0.36, py = dep ? altoM - 0.025 : altoM + 0.003, pz = dep ? -0.36 : -0.32;
    a.poner(goma, palo([x * (px - 0.05), py, pz - 0.02], [x * (px + 0.06), py, pz + 0.02], 0.019));
    a.poner(aluminio, palo([x * (px - 0.07), py - 0.005, pz - 0.06], [x * (px + 0.06), py - 0.015, pz - 0.06], 0.006)); // maneta
    a.poner(negro, palo([x * (px - 0.08), py, pz - 0.03], [x * (px + 0.04), py + 0.19, pz - 0.1], 0.006));
    a.poner(negro, bola(0.06, 16).scale(1.15, 0.65, 0.25), [x * (px + 0.05), py + 0.2, pz - 0.1]);
    a.poner(visor, new THREE.CircleGeometry(0.055, 20).scale(1.15, 0.62, 1), [x * (px + 0.05), py + 0.2, pz - 0.084]);
    if (adv) a.poner(mate, bola(0.085, 14).scale(1, 0.9, 0.45), [x * 0.37, altoM + 0.01, -0.4]);
  }
  a.poner(negro, caja(0.14, 0.085, 0.015), [0, 1.08, -0.5], [-0.9, 0, 0]);
  a.poner(luz('#9fdcff', 0.5), caja(0.12, 0.065, 0.004), [0, 1.088, -0.494], [-0.9, 0, 0]);

  if (dep) {
    a.poner(col, cuerpo([
      { z: -0.86, b: 0.82, t: 0.9, w: 0.07, e: 3 }, { z: -0.74, b: 0.72, t: 1.0, w: 0.19, e: 3, k: 0.2 }, { z: -0.56, b: 0.66, t: 1.03, w: 0.235, e: 3, k: 0.3 }, { z: -0.46, b: 0.68, t: 0.98, w: 0.24, e: 3, k: 0.3 }]));
    for (const x of [-1, 1]) {
      a.poner(col, cuerpo([{ z: -0.6, b: 0.72, t: 0.92, w: 0.012 }, { z: -0.52, b: 0.5, t: 0.93, w: 0.028 }, { z: -0.32, b: 0.27, t: 0.86, w: 0.036 }, { z: -0.08, b: 0.2, t: 0.7, w: 0.032 }, { z: 0.14, b: 0.2, t: 0.46, w: 0.022 }, { z: 0.27, b: 0.24, t: 0.33, w: 0.008 }]), [x * 0.225, 0, 0]);
      a.poner(faro, bola(0.03, 14).scale(1.6, 0.6, 1), [x * 0.095, 0.86, -0.795]);
      a.poner(det, caja(0.004, 0.05, 0.4), [x * 0.262, 0.52, -0.2], [0.5, 0, 0]);
    }
    a.poner(parabrisas, cuerpo([{ z: -0.74, b: 0.95, t: 1.02, w: 0.13 }, { z: -0.6, b: 1.0, t: 1.13, w: 0.16, k: 0.3 }, { z: -0.5, b: 1.02, t: 1.17, w: 0.15, k: 0.4 }]));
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

function cuerpoPiloto(m, det) {
  const a = new Armador(), dep = m.estilo === 'deportiva', adv = m.estilo === 'aventura';
  const ch = dep ? { h: 1.27, z: -0.13 } : adv ? { h: 1.46, z: 0.1 } : { h: 1.38, z: 0.0 }; // hombros
  const cad = { h: 0.96, z: 0.3 };
  const inc = Math.atan2(cad.z - ch.z, ch.h - cad.h), largo = Math.hypot(ch.h - cad.h, cad.z - ch.z);
  // Torso: se modela acostado y luego se inclina
  const torso = (cortes) => cuerpo(cortes).rotateX(-Math.PI / 2 ).rotateX(-inc).translate(0, cad.h, cad.z);
  a.poner(cuero, torso([
    { z: -0.1, b: -0.11, t: 0.12, w: 0.15 }, { z: 0, b: -0.12, t: 0.13, w: 0.185, e: 2.8 }, { z: largo * 0.4, b: -0.11, t: 0.11, w: 0.165, e: 2.8 },
    { z: largo * 0.8, b: -0.13, t: 0.13, w: 0.215, e: 2.8 }, { z: largo + 0.03, b: -0.1, t: 0.1, w: 0.18 }, { z: largo + 0.09, b: -0.06, t: 0.06, w: 0.07 }]));
  a.poner(det, torso([{ z: largo * 0.62, b: -0.128, t: 0.128, w: 0.2, e: 2.8 }, { z: largo * 0.74, b: -0.137, t: 0.137, w: 0.218, e: 2.8 }]));
  // Casco con visor
  const cy = ch.h + 0.24, cz = ch.z - (dep ? 0.14 : 0.07);
  a.poner(cuero, palo([0, ch.h, ch.z], [0, cy - 0.05, cz], 0.06));
  a.poner(det, bola(0.142, 32).scale(0.9, 1, 1.12), [0, cy, cz]);
  a.poner(visor, new THREE.SphereGeometry(0.1445, 40, 16, 0.55, Math.PI - 1.1, 1.18, 0.6).rotateY(Math.PI).scale(0.9, 1, 1.12), [0, cy, cz]);
  a.poner(det, cuerpo([{ z: -0.185, b: -0.115, t: -0.045, w: 0.045 }, { z: -0.12, b: -0.14, t: -0.035, w: 0.1 }, { z: 0.02, b: -0.135, t: 0, w: 0.122 }]), [0, cy, cz]);
  a.poner(det, cuerpo([{ z: 0.03, b: 0.09, t: 0.143, w: 0.045 }, { z: 0.11, b: 0.03, t: 0.11, w: 0.06, e: 3 }, { z: 0.168, b: 0.02, t: 0.06, w: 0.05, e: 3 }]), [0, cy, cz]);
  a.poner(negro, new THREE.TorusGeometry(0.108, 0.014, 8, 28).rotateX(Math.PI / 2), [0, cy - 0.105, cz]);
  const man = dep ? [0.31, 0.985, -0.36] : adv ? [0.36, 1.17, -0.32] : [0.36, 1.09, -0.32];
  const codo = dep ? [0.35, 1.02, -0.06] : [0.41, 1.16, -0.02];
  for (const x of [-1, 1]) {
    const e = ([px, py, pz]) => [x * px, py, pz];
    a.poner(cuero, bola(0.082, 16), [x * 0.195, ch.h, ch.z]);
    a.poner(cuero, palo(e([0.2, ch.h, ch.z]), e(codo), 0.066, 0.052));
    a.poner(cuero, bola(0.054, 14), e(codo));
    a.poner(cuero, palo(e(codo), e(man), 0.053, 0.037));
    a.poner(mate, bola(0.05, 14).scale(0.95, 0.85, 1.15), e(man));
    a.poner(cuero, palo(e([0.1, 0.94, 0.28]), e([0.235, 0.84, -0.12]), 0.105, 0.072));
    a.poner(cuero, bola(0.078, 16), e([0.235, 0.84, -0.12]));
    a.poner(det, bola(0.06, 14).scale(0.9, 1.2, 0.7), e([0.245, 0.84, -0.16]));
    a.poner(cuero, palo(e([0.235, 0.84, -0.12]), e([0.185, 0.48, 0.26]), 0.074, 0.05));
    a.poner(mate, cuerpo([{ z: 0.33, b: 0.4, t: 0.52, w: 0.042 }, { z: 0.24, b: 0.4, t: 0.56, w: 0.05 }, { z: 0.14, b: 0.4, t: 0.47, w: 0.045 }, { z: 0.06, b: 0.4, t: 0.44, w: 0.03 }]), [x * 0.18, 0, 0]);
  }
  return a.armar();
}

export function crearMoto(m) {
  const col = pintura(m.pintura), det = pintura(m.acento), aro = mat(m.aro, 0.35, 0.4);
  const raiz = new THREE.Group(), inclina = new THREE.Group(); // inclina gira sobre el punto de apoyo de las llantas
  const adelante = rueda(aro, false, m.estilo === 'aventura'), atras = rueda(aro, true, m.estilo === 'aventura');
  adelante.position.set(0, R, -0.72); atras.position.set(0, R, 0.71);
  inclina.add(chasis(m, col, det), cuerpoPiloto(m, det), adelante, atras);
  raiz.add(inclina, sombraPiso(0.95, 2.5));
  return {
    raiz, inclina,
    mover(dt, v, vx) {
      adelante.rotation.x -= (v * dt) / R; atras.rotation.x -= (v * dt) / R;
      inclina.rotation.z += (-vx * 0.075 - inclina.rotation.z) * Math.min(1, 9 * dt);
      raiz.rotation.y = -vx * 0.012;
    },
  };
}
