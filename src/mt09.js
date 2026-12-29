// Yamaha MT-09 pieza por pieza. m.cara: 'doble' (2018, dos faros) u 'ojo' (2021 en adelante, un proyector).
import * as THREE from 'three';
import { bola, caja, cilindro, cuerpo, lienzo, luz, mat, palo, tubo } from './formas.js';

const goma = mat('#0f1011', 0.9), negro = mat('#1f2124', 0.4, 0.45), mate = mat('#1d1e20', 0.82), motor = mat('#4a4e53', 0.42, 0.75);
const aluminio = mat('#8d9398', 0.34, 0.9), acero = mat('#d0d3d6', 0.16, 1), bronce = mat('#6d5f4e', 0.36, 0.85), colector = mat('#8a6a4c', 0.26, 0.95), carbono = mat('#121316', 0.26, 0.3), titanio = mat('#9a9188', 0.28, 0.95);
const asiento = mat('#151617', 0.95), blanca = luz('#f4f8ff', 3), roja = mat('#5a0000', 0.3, 0, { emissive: '#ff0800', emissiveIntensity: 1.5 }), naranja = mat('#ff8a1c', 0.3), cristal = mat('#0a0d10', 0.04, 0.6), placa = mat('#e8e8e2', 0.6);

const textura = (w, h, dibujo) => { const t = new THREE.CanvasTexture(lienzo(w, h, dibujo)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
let panal; // rejilla del radiador
const radiador = () => (panal ??= mat('#ffffff', 0.6, 0.5, { map: textura(256, 256, (c) => { c.fillStyle = '#0c0d0e'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#565b60'; c.lineWidth = 2; for (let y = 0; y < 256; y += 9) { c.beginPath(); for (let x = 0; x <= 256; x += 6) c.lineTo(x, y + (x % 12 ? 5 : 0)); c.stroke(); } c.fillStyle = '#34383c'; for (let y = 8; y < 256; y += 27) c.fillRect(0, y, 256, 4); }) }));
const rotulos = {};
const rotulo = (texto, color) => (rotulos[texto + color] ??= mat('#ffffff', 0.35, 0, { transparent: true, polygonOffset: true, polygonOffsetFactor: -4, map: textura(512, 128, (c) => { c.fillStyle = color; c.font = 'italic 900 112px "Arial Black", system-ui, sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText(texto, 256, 68, 490); }) }));

// Lámina con perfil dibujado de costado: puntos [z, y], grosor hacia afuera, y panza(z, y) para abombarla
export function lamina(lado, x, grosor, puntos, panza, bisel = 0.006) {
  const f = new THREE.Shape(puntos.map(([z, y]) => new THREE.Vector2(-z, y)));
  const g = new THREE.ExtrudeGeometry(f, { depth: grosor, bevelThickness: bisel, bevelSize: bisel, bevelSegments: 2, curveSegments: 8 }).rotateY(Math.PI / 2).translate(lado > 0 ? x : -x - grosor, 0, 0);
  if (panza) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + lado * panza(p.getZ(i), p.getY(i))); g.computeVertexNormals(); }
  return g;
}
const giraX = [0, 0, Math.PI / 2]; // cilindros acostados, a lo ancho

export function chasisMT(a, m, col, det, tipo) {
  const horq = mat(m.horquilla, 0.24, 0.9), marco = m.cara === 'ojo' ? negro : mate;
  // ---------- Horquilla invertida, pinzas radiales y guardabarros ----------
  for (const x of [-1, 1]) {
    const q = x * 0.108;
    a.poner(acero, palo([q, 0.33, -0.715], [q, 0.62, -0.6], 0.0205));
    a.poner(horq, palo([q, 0.59, -0.612], [q, 1.035, -0.434], 0.0285));
    a.poner(horq, palo([q, 0.585, -0.614], [q, 0.625, -0.598], 0.032));
    a.poner(negro, palo([q, 1.03, -0.436], [q, 1.052, -0.427], 0.026)); // tapas con reguladores
    a.poner(acero, palo([q, 1.05, -0.428], [q, 1.062, -0.423], 0.011));
    a.poner(negro, lamina(x, 0.088, 0.042, [[-0.76, 0.3], [-0.68, 0.29], [-0.655, 0.35], [-0.668, 0.44], [-0.7, 0.45], [-0.74, 0.37]])); // pie de horquilla
    a.poner(acero, cilindro(0.017, 0.29, 20), [0, 0.32, -0.72], giraX);
    a.poner(negro, lamina(x, 0.066, 0.036, [[-0.66, 0.34], [-0.6, 0.335], [-0.575, 0.4], [-0.59, 0.46], [-0.635, 0.45], [-0.655, 0.4]])); // pinza
    for (const [z, y] of [[-0.633, 0.375], [-0.61, 0.425]]) a.poner(aluminio, cilindro(0.016, 0.012, 16), [x * 0.108, y, z], giraX);
    a.poner(goma, tubo([[x * 0.1, 0.45, -0.6], [x * 0.135, 0.62, -0.62], [x * 0.13, 0.82, -0.57], [x * 0.09, 1.0, -0.5]], 0.005, 6));
    a.poner(naranja, caja(0.01, 0.05, 0.022), [x * 0.139, 0.53, -0.635], [0.36, 0, 0]); // reflector
    a.poner(col, lamina(x, 0.072, 0.012, [[-0.8, 0.6], [-0.66, 0.645], [-0.585, 0.6], [-0.6, 0.5], [-0.655, 0.52], [-0.72, 0.585]])); // costado del guardabarros
  }
  const arco = (r, w, desde, largo, alto = 0.022) => new THREE.LatheGeometry([[r - alto, w], [r - 0.004, w * 0.82], [r + 0.004, w * 0.4], [r + 0.006, 0], [r + 0.004, -w * 0.4], [r - 0.004, -w * 0.82], [r - alto, -w]].map(([p, q]) => new THREE.Vector2(p, q)), 26, desde, largo).rotateZ(Math.PI / 2);
  // Sobre la rueda: el ángulo 0 mira hacia atrás y crece hacia arriba
  for (const [mt, dr] of [[col, 0], [mate, -0.004]]) { const g = arco(0.336 + dr, 0.066, 0.85, 1.08); if (dr) g.index.array.reverse(), g.computeVertexNormals(); a.poner(mt, g, [0, 0.325, -0.72]); }
  for (const [y, z] of [[0.86, -0.505], [1.02, -0.442]]) a.poner(negro, lamina(1, -0.142, 0.284, [[z - 0.036, y - 0.012], [z + 0.03, y - 0.03], [z + 0.045, y], [z - 0.022, y + 0.022]]));

  // ---------- Bastidor, subchasis y basculante ----------
  for (const x of [-1, 1]) {
    const abre = (z) => 0.1 * Math.min(1, Math.max(0, (z + 0.44) / 0.32)) ** 0.7;
    a.poner(marco, lamina(x, 0.052, 0.034, [[-0.46, 0.98], [-0.38, 1.0], [-0.24, 0.9], [-0.06, 0.8], [0.1, 0.7], [0.17, 0.56], [0.16, 0.41], [0.09, 0.4], [0.06, 0.55], [-0.02, 0.655], [-0.18, 0.735], [-0.3, 0.8], [-0.43, 0.84]], (z) => abre(z)));
    for (const [z, y] of [[-0.02, 0.73], [0.07, 0.655], [0.105, 0.56]]) a.poner(negro, cilindro(0.024, 0.008, 20), [x * 0.187, y, z], giraX);
    a.poner(aluminio, cilindro(0.03, 0.02, 6), [x * 0.19, 0.465, 0.12], giraX); // eje del basculante
    a.poner(negro, palo([x * 0.13, 0.72, 0.1], [x * 0.075, 0.875, 0.56], 0.0145)); a.poner(negro, palo([x * 0.14, 0.58, 0.16], [x * 0.085, 0.84, 0.42], 0.012));
    a.poner(marco, lamina(x, 0.098, 0.036, [[0.08, 0.5], [0.2, 0.52], [0.36, 0.475], [0.56, 0.385], [0.74, 0.362], [0.775, 0.32], [0.74, 0.282], [0.56, 0.3], [0.36, 0.375], [0.2, 0.41], [0.08, 0.42]], null, 0.01));
    a.poner(aluminio, lamina(x, 0.128, 0.012, [[0.66, 0.352], [0.765, 0.35], [0.765, 0.29], [0.66, 0.292]], null, 0.003)); a.poner(acero, cilindro(0.021, 0.026, 6), [x * 0.15, 0.32, 0.71], giraX);
    // Estriberas, talonera y pedales
    a.poner(aluminio, lamina(x, 0.168, 0.012, [[0.12, 0.56], [0.2, 0.565], [0.31, 0.44], [0.3, 0.4], [0.24, 0.4], [0.17, 0.46]]));
    a.poner(negro, palo([x * 0.175, 0.42, 0.26], [x * 0.265, 0.425, 0.265], 0.011)); for (let i = 0; i < 5; i++) a.poner(goma, cilindro(0.014, 0.007, 12), [x * (0.196 + i * 0.015), 0.424, 0.2625], giraX);
    a.poner(aluminio, palo([x * 0.188, 0.415, 0.24], [x * 0.196, 0.4, 0.09], 0.007)); a.poner(goma, palo([x * 0.185, 0.4, 0.09], [x * 0.235, 0.402, 0.09], 0.009));
    a.poner(negro, palo([x * 0.15, 0.63, 0.44], [x * 0.21, 0.632, 0.5], 0.008));
  }
  a.poner(marco, caja(0.2, 0.09, 0.09), [0, 0.45, 0.22]);
  a.poner(negro, palo([0, 0.47, 0.3], [0.01, 0.69, 0.13], 0.026)); // amortiguador con resorte
  for (let i = 0; i < 7; i++) a.poner(det, new THREE.TorusGeometry(0.038, 0.0065, 8, 20), [0.001 * i, 0.5 + i * 0.026, 0.278 - i * 0.0205], [Math.PI / 2 - 0.66, 0, 0]);
  // Cadena, corona a la izquierda y guardacadena
  for (const y of [0.425, 0.232]) a.poner(motor, caja(0.014, 0.017, 0.57), [-0.085, y + (y > 0.4 ? 0.02 : 0.04), 0.42], [y > 0.4 ? 0.06 : -0.2, 0, 0]);
  a.poner(mate, lamina(-1, 0.077, 0.02, [[0.2, 0.52], [0.5, 0.475], [0.64, 0.44], [0.64, 0.42], [0.48, 0.45], [0.2, 0.5]]));

  // ---------- Motor de tres cilindros ----------
  a.poner(motor, cuerpo([{ z: -0.27, b: 0.33, t: 0.47, w: 0.13, e: 6 }, { z: -0.2, b: 0.27, t: 0.53, w: 0.165, e: 6 }, { z: 0.02, b: 0.25, t: 0.56, w: 0.17, e: 6 }, { z: 0.14, b: 0.3, t: 0.58, w: 0.15, e: 6 }, { z: 0.2, b: 0.38, t: 0.54, w: 0.12, e: 6 }]));
  a.poner(motor, cuerpo([{ z: -0.17, b: 0.24, t: 0.32, w: 0.09, e: 5 }, { z: -0.02, b: 0.2, t: 0.32, w: 0.12, e: 5 }, { z: 0.1, b: 0.23, t: 0.32, w: 0.09, e: 5 }])); // cárter
  const inc = -0.42, sube = (d, dz = 0) => [0, 0.53 + d * Math.cos(inc) - dz * Math.sin(inc) * 0, -0.13 + d * Math.sin(inc) + dz]; // cilindros echados adelante
  a.poner(motor, caja(0.33, 0.15, 0.17), sube(0.05), [inc, 0, 0]);
  for (let i = 0; i < 6; i++) a.poner(negro, caja(0.342, 0.0055, 0.182), sube(0.0 + i * 0.02), [inc, 0, 0]);
  a.poner(negro, caja(0.35, 0.085, 0.19), sube(0.165), [inc, 0, 0]); a.poner(motor, caja(0.335, 0.045, 0.16), sube(0.225), [inc, 0, 0]);
  for (const x of [-0.1, 0, 0.1]) { const [, y, z] = sube(0.255); a.poner(negro, cilindro(0.02, 0.05, 12), [x, y, z], [inc, 0, 0]); }
  for (const x of [-1, 1]) for (const [d, dz] of [[0.14, -0.07], [0.14, 0.07], [0.19, -0.06], [0.19, 0.06]]) { const [, y, z] = sube(d, dz); a.poner(aluminio, cilindro(0.008, 0.008, 6), [x * 0.177, y, z], giraX); }
  const tapa = (lado, z, y, r, mt, saca) => { // tapa redonda con aro, pernos y botón
    const x = lado * (0.163 + saca / 2);
    a.poner(mt, cilindro(r, saca, 36, r), [x, y, z], giraX); a.poner(mt, new THREE.TorusGeometry(r - 0.006, 0.0085, 10, 40), [x + (lado * saca) / 2, y, z], [0, Math.PI / 2, 0]);
    a.poner(motor, cilindro(r * 0.62, saca + 0.012, 32), [x, y, z], giraX); a.poner(mt, cilindro(r * 0.3, saca + 0.02, 24), [x, y, z], giraX);
    const n = Math.round(r * 80); for (let i = 0; i < n; i++) { const g = (i / n) * Math.PI * 2; a.poner(aluminio, cilindro(0.0062, 0.012, 6), [x + lado * (saca / 2), y + Math.sin(g) * (r + 0.006), z + Math.cos(g) * (r + 0.006)], giraX); }
  };
  tapa(1, 0.055, 0.43, 0.098, negro, 0.04); tapa(1, -0.135, 0.395, 0.06, bronce, 0.036); tapa(-1, -0.12, 0.4, 0.085, negro, 0.04); tapa(-1, 0.09, 0.42, 0.055, motor, 0.028);
  a.poner(motor, lamina(1, 0.15, 0.022, [[-0.23, 0.36], [-0.14, 0.31], [0.06, 0.31], [0.17, 0.4], [0.15, 0.52], [0.02, 0.545], [-0.1, 0.49], [-0.21, 0.46]]));
  a.poner(motor, lamina(-1, 0.15, 0.022, [[-0.22, 0.34], [-0.1, 0.3], [0.08, 0.34], [0.16, 0.42], [0.1, 0.5], [-0.1, 0.5], [-0.21, 0.46]]));
  // Cuerpos de admisión y mangueras
  for (const x of [-0.095, 0, 0.095]) a.poner(negro, palo([x, 0.72, -0.13], [x, 0.76, -0.02], 0.03));
  a.poner(goma, tubo([[0.16, 0.41, -0.2], [0.185, 0.44, -0.3], [0.17, 0.54, -0.37], [0.13, 0.56, -0.39]], 0.0135)); a.poner(goma, tubo([[-0.12, 0.72, -0.24], [-0.17, 0.74, -0.32], [-0.15, 0.74, -0.38]], 0.0135));
  // Radiador
  a.poner(radiador(), caja(0.29, 0.25, 0.03), [0, 0.655, -0.405], [-0.2, 0, 0]);
  for (const x of [-1, 1]) a.poner(negro, caja(0.035, 0.27, 0.045), [x * 0.158, 0.655, -0.4], [-0.2, 0, 0]);
  for (const y of [0.525, 0.785]) a.poner(negro, caja(0.3, 0.022, 0.042), [0, y, -0.405 - (y - 0.655) * 0.2], [-0.2, 0, 0]);

  // ---------- Escape: tres colectores que se juntan debajo ----------
  for (const [x, f] of [[-0.1, -0.035], [0, 0], [0.1, 0.035]]) { a.poner(colector, tubo([[x, 0.6, -0.285], [x * 1.05, 0.565, -0.345], [x * 1.05, 0.44, -0.372], [x * 0.95, 0.31, -0.33], [x * 0.7 + 0.01, 0.235, -0.22], [f + 0.02, 0.215, -0.08]], 0.0195, 14)); a.poner(aluminio, new THREE.TorusGeometry(0.024, 0.006, 8, 20), [x, 0.6, -0.285], [0.2, 0, 0]); }
  a.poner(titanio, cuerpo([{ z: -0.12, b: 0.185, t: 0.245, w: 0.07, e: 3 }, { z: 0.02, b: 0.175, t: 0.25, w: 0.06, e: 3 }, { z: 0.1, b: 0.18, t: 0.245, w: 0.045 }]).translate(0.02, 0, 0));
  if (tipo === 0) {
    a.poner(mate, cuerpo([{ z: 0.05, b: 0.17, t: 0.27, w: 0.08, e: 4 }, { z: 0.14, b: 0.165, t: 0.31, w: 0.105, e: 4 }, { z: 0.36, b: 0.21, t: 0.35, w: 0.095, e: 4 }, { z: 0.42, b: 0.25, t: 0.35, w: 0.07, e: 4 }]).translate(0.075, 0, 0));
    a.poner(acero, palo([0.13, 0.31, 0.39], [0.15, 0.335, 0.47], 0.027)); a.poner(goma, palo([0.15, 0.335, 0.47], [0.1502, 0.3352, 0.4706], 0.022));
  } else if (tipo === 1) { // corto, con funda de titanio y remate de carbono
    a.poner(titanio, tubo([[0.03, 0.212, 0.08], [0.1, 0.225, 0.17], [0.165, 0.27, 0.27], [0.19, 0.31, 0.34]], 0.034, 16));
    a.poner(titanio, palo([0.17, 0.275, 0.27], [0.21, 0.375, 0.45], 0.046, 0.066)); a.poner(aluminio, palo([0.2085, 0.371, 0.444], [0.2105, 0.376, 0.453], 0.0685));
    a.poner(carbono, palo([0.21, 0.375, 0.45], [0.226, 0.43, 0.565], 0.067, 0.058)); a.poner(goma, palo([0.226, 0.43, 0.565], [0.2263, 0.431, 0.567], 0.042));
    a.poner(negro, palo([0.2, 0.4, 0.41], [0.165, 0.56, 0.34], 0.008));
  }

  // ---------- Tanque, tomas de aire y costados ----------
  a.poner(col, cuerpo([
    { z: -0.415, b: 0.9, t: 0.99, w: 0.06, e: 3 }, { z: -0.36, b: 0.84, t: 1.055, w: 0.125, e: 2.8, k: 0.25 }, { z: -0.27, b: 0.82, t: 1.092, w: 0.165, e: 2.8, k: 0.32 }, { z: -0.16, b: 0.8, t: 1.098, w: 0.176, e: 2.8, k: 0.34 },
    { z: -0.05, b: 0.79, t: 1.066, w: 0.165, e: 2.8, k: 0.35 }, { z: 0.04, b: 0.79, t: 1.0, w: 0.13, e: 2.8, k: 0.3 }, { z: 0.11, b: 0.79, t: 0.92, w: 0.1, e: 2.8, k: 0.2 }], 44));
  a.poner(mate, cuerpo([{ z: -0.4, b: 1.0, t: 1.045, w: 0.045, e: 3 }, { z: -0.3, b: 1.06, t: 1.1, w: 0.055, e: 3 }, { z: -0.2, b: 1.07, t: 1.106, w: 0.05, e: 3 }, { z: -0.12, b: 1.05, t: 1.092, w: 0.02, e: 3 }]));
  a.poner(negro, cilindro(0.041, 0.014, 32), [0, 1.108, -0.2], [0.02, 0, 0]); a.poner(acero, cilindro(0.017, 0.017, 20), [0, 1.109, -0.2], [0.02, 0, 0]);
  for (const x of [-1, 1]) {
    // Panel grande con filo que cubre el costado del tanque y baja hasta el radiador
    const panza = (z, y) => 0.045 * Math.exp(-(((z + 0.3) / 0.16) ** 2)) - 0.05 * Math.max(0, (y - 0.93) / 0.1);
    a.poner(col, lamina(x, 0.158, 0.016, [[-0.47, 0.93], [-0.42, 0.985], [-0.3, 1.0], [-0.13, 0.94], [0.02, 0.865], [0.06, 0.81], [-0.05, 0.815], [-0.17, 0.84], [-0.28, 0.79], [-0.35, 0.72], [-0.41, 0.77], [-0.45, 0.85]], panza, 0.008));
    a.poner(mate, lamina(x, 0.17, 0.014, [[-0.505, 0.9], [-0.46, 0.945], [-0.37, 0.93], [-0.31, 0.85], [-0.35, 0.735], [-0.41, 0.68], [-0.45, 0.77], [-0.49, 0.84]], (z) => 0.04 * Math.exp(-(((z + 0.33) / 0.15) ** 2)), 0.007)); // boca de la toma
    for (let i = 0; i < 4; i++) a.poner(negro, caja(0.012, 0.006, 0.09), [x * 0.218, 0.79 + i * 0.03, -0.41 + i * 0.003], [0.35, 0, 0]);
    a.poner(m.linea ? det : franja(m.cinta ?? m.acento), lamina(x, 0.178, 0.004, m.linea ? [[-0.05, 0.9], [-0.02, 0.89], [0.03, 0.835], [-0.005, 0.83]] : [[-0.36, 0.97], [-0.32, 0.975], [-0.2, 0.87], [-0.235, 0.868]], panza, 0.002));
    if (!m.linea) a.poner(franja('#1aa9b8'), lamina(x, 0.178, 0.004, [[-0.31, 0.975], [-0.285, 0.975], [-0.17, 0.87], [-0.193, 0.87]], panza, 0.002));
    const g = new THREE.PlaneGeometry(0.2, 0.05).rotateY((x * Math.PI) / 2); // rótulo pegado al panel
    a.poner(rotulo(m.linea ? 'MT-09' : 'MT-09 SP', m.linea ? '#19c7c9' : '#d5d9dc'), g, [x * (m.linea ? 0.222 : 0.198), m.linea ? 0.9 : 0.853, m.linea ? -0.2 : -0.085], [m.linea ? 0.3 : 0.42, 0, 0]);
    // Tapas laterales bajo el asiento y colín filoso
    a.poner(mate, lamina(x, 0.108, 0.02, [[0.03, 0.8], [0.14, 0.815], [0.26, 0.8], [0.2, 0.72], [0.1, 0.66], [0.05, 0.72]]));
    a.poner(col, lamina(x, 0.075, 0.03, [[0.2, 0.795], [0.34, 0.845], [0.56, 0.925], [0.82, 0.985], [0.86, 0.972], [0.8, 0.925], [0.58, 0.86], [0.36, 0.785], [0.24, 0.765]], (z) => 0.03 - 0.07 * Math.max(0, (z - 0.25) / 0.6), 0.007));
    a.poner(negro, palo([0, 0.61, 0.99], [x * 0.13, 0.63, 0.98], 0.006)); a.poner(naranja, bola(0.019, 14).scale(0.9, 0.9, 1.3), [x * 0.142, 0.632, 0.98]);
  }
  a.poner(asiento, cuerpo([{ z: 0.0, b: 0.82, t: 0.92, w: 0.07, e: 3 }, { z: 0.07, b: 0.8, t: 0.882, w: 0.1, e: 3 }, { z: 0.2, b: 0.8, t: 0.868, w: 0.135, e: 3.4 }, { z: 0.36, b: 0.82, t: 0.885, w: 0.138, e: 3.4 }, { z: 0.43, b: 0.84, t: 0.93, w: 0.118, e: 3 }], 36));
  a.poner(asiento, cuerpo([{ z: 0.42, b: 0.87, t: 0.955, w: 0.105, e: 3 }, { z: 0.55, b: 0.9, t: 0.985, w: 0.1, e: 3 }, { z: 0.76, b: 0.94, t: 1.0, w: 0.062, e: 3 }], 36));
  a.poner(mate, cuerpo([{ z: 0.3, b: 0.76, t: 0.84, w: 0.1, e: 4 }, { z: 0.6, b: 0.85, t: 0.92, w: 0.07, e: 4 }, { z: 0.82, b: 0.925, t: 0.965, w: 0.04, e: 4 }]));
  a.poner(roja, cuerpo([{ z: 0.79, b: 0.93, t: 0.972, w: 0.05, e: 4 }, { z: 0.868, b: 0.955, t: 0.98, w: 0.036, e: 4 }]));
  // Guardabarros trasero y portaplaca sujetos al basculante
  { const g = arco(0.336, 0.094, 0.75, 0.95, 0.02); a.poner(mate, g, [0, 0.32, 0.71]); }
  for (const x of [-1, 1]) a.poner(negro, palo([x * 0.115, 0.36, 0.72], [x * 0.09, 0.55, 0.96], 0.012));
  a.poner(mate, lamina(1, -0.075, 0.15, [[0.9, 0.56], [1.0, 0.655], [1.03, 0.64], [1.045, 0.53], [1.03, 0.52], [1.0, 0.58], [0.93, 0.53]]));
  a.poner(placa, caja(0.17, 0.11, 0.005), [0, 0.545, 1.05], [0.12, 0, 0]);

  // ---------- Cara ----------
  if (m.cara === 'ojo') {
    a.poner(negro, cuerpo([{ z: -0.71, b: 0.84, t: 0.93, w: 0.052, e: 4 }, { z: -0.66, b: 0.81, t: 0.98, w: 0.082, e: 4, k: 0.1 }, { z: -0.56, b: 0.83, t: 1.03, w: 0.098, e: 4, k: 0.15 }, { z: -0.5, b: 0.87, t: 1.03, w: 0.085, e: 4 }]));
    a.poner(acero, new THREE.TorusGeometry(0.035, 0.005, 10, 32), [0, 0.88, -0.712]); a.poner(cristal, cilindro(0.034, 0.03, 32), [0, 0.88, -0.702], [Math.PI / 2, 0, 0]); a.poner(blanca, bola(0.024, 20).scale(1, 1, 0.5), [0, 0.88, -0.716]);
    for (const x of [-1, 1]) { a.poner(blanca, palo([x * 0.05, 0.955, -0.687], [x * 0.07, 0.885, -0.688], 0.006)); a.poner(blanca, palo([x * 0.07, 0.885, -0.688], [x * 0.05, 0.835, -0.69], 0.006)); a.poner(col, lamina(x, 0.09, 0.012, [[-0.67, 0.93], [-0.58, 1.03], [-0.48, 1.04], [-0.5, 0.92], [-0.58, 0.86]])); }
  } else {
    a.poner(negro, cuerpo([{ z: -0.72, b: 0.85, t: 0.885, w: 0.045, e: 4 }, { z: -0.66, b: 0.81, t: 0.95, w: 0.1, e: 4, k: 0.12 }, { z: -0.57, b: 0.82, t: 1.01, w: 0.122, e: 4, k: 0.2 }, { z: -0.5, b: 0.87, t: 1.02, w: 0.1, e: 4 }]));
    for (const x of [-1, 1]) {
      a.poner(cristal, bola(0.036, 18).scale(1.25, 0.62, 0.55), [x * 0.062, 0.9, -0.678], [0, x * -0.5, x * 0.38]);
      a.poner(blanca, caja(0.05, 0.0075, 0.01), [x * 0.062, 0.915, -0.694], [0, x * -0.5, x * 0.38]); a.poner(blanca, caja(0.036, 0.0075, 0.01), [x * 0.058, 0.893, -0.7], [0, x * -0.5, x * 0.38]);
      a.poner(col, lamina(x, 0.112, 0.012, [[-0.68, 0.9], [-0.6, 0.985], [-0.49, 1.03], [-0.47, 0.96], [-0.54, 0.87], [-0.62, 0.84]], (z) => -0.16 * Math.max(0, -0.56 - z)));
    }
    a.poner(mate, cuerpo([{ z: -0.66, b: 0.945, t: 0.965, w: 0.07, e: 3 }, { z: -0.57, b: 1.0, t: 1.05, w: 0.1, e: 3 }, { z: -0.51, b: 1.01, t: 1.085, w: 0.09, e: 3 }]));
  }
}
const cintas = {}, franja = (c) => (cintas[c] ??= mat(c, 0.35, 0.1));
