// Dibujo del traje de cuero y del jean. u da la vuelta (0.25 frente, 0.5 lado de afuera, 0.75 atrás); y va en metros desde la articulación.
import * as THREE from 'three';
import { lienzo } from './formas.js';
import { azar } from './reglas.js';

const PARTES = {
  brazo: { w: 512, h: 1280, y0: -0.6, alto: 0.7 }, pierna: { w: 640, h: 1360, y0: -0.92, alto: 1.02 }, torso: { w: 1536, h: 896, y0: -0.06, alto: 0.555 },
};
const esp = (l) => l.map(([u, y]) => [0.5 - u, y]); // el otro lado del pecho
const doble = (...l) => l.flatMap((t) => [t, { ...t, p: esp(t.p) }]);
// c: 1 color de los detalles, 2 línea clara. a: ancho en metros
const DISENO = {
  brazo: {
    franjas: [{ c: 1, a: 0.03, p: [[0.2, -0.125], [0.36, -0.098], [0.64, -0.098], [0.82, -0.125]] }, { c: 2, a: 0.011, p: [[0.3, -0.17], [0.44, -0.138], [0.57, -0.15], [0.61, -0.2], [0.61, -0.25]] },
      { c: 2, a: 0.011, p: [[0.6, -0.345], [0.44, -0.37], [0.42, -0.455], [0.5, -0.52]] }, { c: 1, a: 0.036, p: [[0.62, -0.37], [0.535, -0.4], [0.53, -0.45], [0.57, -0.52]] }, { c: 1, a: 0.012, p: [[0.36, -0.4], [0.35, -0.5]] }],
    costuras: [[[0.02, 0.1], [0.02, -0.6]], [[0.27, 0.05], [0.24, -0.25]], [[0, -0.075], [1, -0.075]], [[0, -0.22], [1, -0.22]], [[0, -0.345], [1, -0.345]], [[0.74, -0.35], [0.72, -0.56]]],
    fuelles: [[0.04, 0.46, -0.245, -0.33], [0.92, 1, -0.245, -0.33]],
  },
  pierna: {
    franjas: [{ c: 1, a: 0.04, p: [[0.5, -0.03], [0.43, -0.1], [0.415, -0.2], [0.44, -0.3]] }, { c: 2, a: 0.012, p: [[0.455, -0.03], [0.375, -0.1], [0.358, -0.2], [0.385, -0.3]] }],
    costuras: [[[0.02, 0.1], [0.02, -0.92]], [[0.3, 0.02], [0.26, -0.3]], [[0.66, 0.05], [0.62, -0.5]], [[0, -0.295], [1, -0.295]], [[0, -0.5], [1, -0.5]]],
    fuelles: [[0.03, 0.55, -0.3, -0.362, 1], [0.6, 0.95, -0.4, -0.49]],
  },
  torso: {
    franjas: [...doble({ c: 1, a: 0.028, p: [[0.5, 0.375], [0.42, 0.365], [0.365, 0.325]] }, { c: 2, a: 0.012, p: [[0.47, 0.325], [0.4, 0.31], [0.355, 0.265], [0.355, 0.17], [0.385, 0.1]] }, { c: 1, a: 0.022, p: [[0.39, 0.285], [0.376, 0.255], [0.376, 0.175], [0.402, 0.1]] }),
      { c: 1, a: 0.022, p: [[0.53, 0.385], [0.62, 0.35], [0.88, 0.35], [0.97, 0.385]] }, ...[1, -1].flatMap((l) => [{ c: 1, a: 0.034, p: [[0.75 + l * 0.125, 0.34], [0.75 + l * 0.115, 0.27], [0.75 + l * 0.085, 0.19]] }, { c: 1, a: 0.012, p: [[0.75 + l * 0.085, 0.32], [0.75 + l * 0.06, 0.21]] }])],
    costuras: [...doble({ p: [[0.31, 0.5], [0.325, 0.3], [0.31, -0.06]] }, { p: [[0.5, 0.36], [0.5, -0.06]] }).map((t) => t.p), [[0, 0.065], [1, 0.065]], [[0.57, 0.45], [0.6, 0.1], [0.62, -0.06]], [[0.93, 0.45], [0.9, 0.1], [0.88, -0.06]], [[0.6, 0.41], [0.9, 0.41]]],
    fuelles: [[0.44, 0.56, 0.08, 0.24], [0, 0.06, 0.08, 0.24], [0.94, 1, 0.08, 0.24], [0.6, 0.9, 0.0, 0.066, 1]],
  },
  jean: { franjas: [], costuras: [[[0.5, 0.1], [0.5, -0.92]], [[0.02, 0.1], [0.02, -0.92]], [[0, -0.875], [1, -0.875]], [[0.3, -0.03], [0.42, -0.09], [0.5, -0.1]]], fuelles: [] },
};
let grano;
const cuero = () => (grano ??= lienzo(256, 256, (c) => { // poros: celdas irregulares
  c.fillStyle = '#8a8a8a'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const x = Math.random() * 256, y = Math.random() * 256, r = 0.8 + Math.random() * 1.5; c.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.065)'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, 7); c.fill(); }
}));
const claro = (hex) => new THREE.Color(hex).getHSL({}).l > 0.7;

function pintar(parte, diseno, escala, dibujo) {
  const P = PARTES[parte], w = Math.round(P.w * escala), h = Math.round(P.h * escala), k = h / P.alto; // k: pixeles por metro
  const punto = ([u, y]) => [u * w, h - (y - P.y0) * k];
  const t = new THREE.CanvasTexture(lienzo(w, h, (c) => {
    c.lineJoin = 'miter'; c.lineCap = 'butt';
    const traza = (p, ancho, color, corre = 0, raya = []) => { c.strokeStyle = color; c.lineWidth = Math.max(1, ancho * k); c.setLineDash(raya.map((r) => r * k)); c.beginPath(); p.map(punto).forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + corre * k, y + corre * k)); c.stroke(); c.setLineDash([]); };
    dibujo(c, w, h, k, traza, punto, DISENO[diseno]);
  }));
  t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping;
  return t;
}
const relieves = {};
export function relieve(parte, diseno, escala) {
  return (relieves[diseno + escala] ??= pintar(parte, diseno, escala, (c, w, h, k, traza, punto, D) => {
    c.fillStyle = c.createPattern(cuero(), 'repeat'); c.fillRect(0, 0, w, h);
    for (const [u0, u1, y0, y1, rojo] of D.fuelles) { // pliegues elásticos
      const [a, b] = punto([u0, y1 > y0 ? y1 : y0]), [d, e] = punto([u1, y1 > y0 ? y0 : y1]), paso = 0.0095 * k;
      for (let y = b; y < e; y += paso) { const g = c.createLinearGradient(0, y, 0, y + paso); g.addColorStop(0, '#2a2a2a'); g.addColorStop(0.5, '#e8e8e8'); g.addColorStop(1, '#2a2a2a'); c.fillStyle = g; c.fillRect(a, y, d - a, paso); }
    }
    for (const f of D.franjas) { traza(f.p, f.a + 0.004, '#3c3c3c'); traza(f.p, f.a, '#b4b4b4'); }
    for (const p of D.costuras) { traza(p, 0.0065, '#b0b0b0'); traza(p, 0.0022, '#1c1c1c'); }
  }));
}
export function colores(parte, diseno, escala, c1, c2, numero) {
  const linea = claro(c1) ? '#1a1c1f' : '#e6e4de', t = pintar(parte, diseno, escala, (c, w, h, k, traza, punto, D) => {
    c.fillStyle = c1; c.fillRect(0, 0, w, h);
    const jean = diseno === 'jean';
    if (jean) for (const [u, y, r] of [[0.27, -0.2, 0.13], [0.27, -0.42, 0.08], [0.75, -0.15, 0.12]]) { const [x, q] = punto([u, y]), g = c.createRadialGradient(x, q, 0, x, q, r * k); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
    for (const [u0, u1, y0, y1, rojo] of D.fuelles) { const [a, b] = punto([u0, Math.max(y0, y1)]), [d, e] = punto([u1, Math.min(y0, y1)]); c.fillStyle = rojo ? c2 : '#101113'; c.fillRect(a, b, d - a, e - b); if (rojo) { c.fillStyle = 'rgba(0,0,0,.38)'; for (let y = b; y < e; y += 0.0095 * k) c.fillRect(a, y, d - a, 0.0028 * k); } }
    for (const f of D.franjas) traza(f.p, f.a, f.c === 1 ? c2 : linea);
    for (const p of D.costuras) { traza(p, 0.0022, 'rgba(0,0,0,.6)'); for (const l of [-0.0035, 0.0035]) traza(p, 0.0008, jean ? 'rgba(214,150,70,.9)' : claro(c1) ? 'rgba(0,0,0,.35)' : 'rgba(255,255,255,.3)', l, [0.0035, 0.002]); }
    if (parte === 'torso') { // cierre, y número en la espalda
      traza([[0.25, 0.5], [0.25, -0.06]], 0.009, '#0c0d0e'); traza([[0.25, 0.5], [0.25, -0.06]], 0.0036, '#b9bdc1', 0, [0.0016, 0.0012]);
      const [x, y] = punto([0.75, 0.088]); c.font = `900 ${Math.round(0.085 * k)}px "Arial Narrow", system-ui, sans-serif`; c.textAlign = 'center'; c.lineWidth = 0.004 * k; c.strokeStyle = claro(c1) ? '#fff' : '#0b0c0d'; c.fillStyle = linea; c.strokeText(String(numero), x, y); c.fillText(String(numero), x, y);
    }
  });
  t.colorSpace = THREE.SRGBColorSpace; t.userData.propia = true;
  return t;
}
let poros;
export function cueroLiso() { if (!poros) { poros = new THREE.CanvasTexture(cuero()); poros.wrapS = poros.wrapT = THREE.RepeatWrapping; poros.repeat.set(1.8, 1.8); } return poros; }

// ---------- Ropa de calle ----------
const NEGRO = '#15171a', CLARO = '#ecebe5', TINTAS = ['#19c3e6', '#ff3d9a', '#ffd21f', '#7be04a', '#ff7a1a', '#f4f4f0'];
const fuente = (px, extra = '') => `${extra} 900 ${Math.round(px)}px "Arial Black", Impact, system-ui, sans-serif`;
const oscuro = (hex, f = 0.7) => '#' + new THREE.Color(hex).multiplyScalar(f).getHexString();
// Garabatos de pintura dentro de un rectángulo de pixeles
function garabatos(c, x, y, w, h, n, semilla, tintas = TINTAS) {
  const r = azar(semilla); c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.lineCap = c.lineJoin = 'round';
  for (let i = 0; i < n; i++) {
    const px = x + r() * w, py = y + r() * h, t = Math.min(w, h) * (0.12 + r() * 0.2), tinta = tintas[Math.floor(r() * tintas.length)];
    c.save(); c.translate(px, py); c.rotate((r() - 0.5) * 1.2);
    if (i % 3 === 0) { c.font = fuente(t * 1.3, 'italic'); c.textAlign = 'center'; c.lineWidth = t * 0.22; c.strokeStyle = NEGRO; c.fillStyle = tinta; const p = ['RUTA', 'GAS', '09', 'MOTO', 'KM', 'YA'][Math.floor(r() * 6)]; c.strokeText(p, 0, 0); c.fillText(p, 0, 0); }
    else if (i % 3 === 1) { c.strokeStyle = tinta; c.lineWidth = t * 0.13; c.beginPath(); c.moveTo(-t, 0); for (let k = 0; k < 5; k++) c.lineTo(-t + (k + 1) * t * 0.4, (k % 2 ? 1 : -1) * t * 0.4); c.stroke(); }
    else { c.fillStyle = tinta; for (let k = 0; k < 9; k++) { const a = r() * 7, d = r() * t * 0.8, q = t * (0.04 + r() * 0.12); c.beginPath(); c.arc(Math.cos(a) * d, Math.sin(a) * d, q, 0, 7); c.fill(); } }
    c.restore();
  }
  c.restore();
}
const CALLE = {
  torso: {
    buzo(q) { q.costados(); q.canale(-0.06, -0.012); q.linea([[0.13, 0.0], [0.13, 0.05], [0.165, 0.13], [0.335, 0.13], [0.37, 0.05], [0.37, 0.0]]); q.numero(0.75, 0.3, 0.15); q.texto(0.25, 0.27, 0.05, 'MOTO', q.c2); },
    camiseta(q) { // lisa adelante, estampado grande atrás
      q.costados(); q.linea([[0, -0.045], [1, -0.045]]); q.texto(0.315, 0.315, 0.017, 'RUTA', q.tinta); q.rect(0.293, 0.337, 0.303, 0.307, q.c2);
      q.rect(0.64, 0.86, 0.335, 0.343, q.c2); q.numero(0.75, 0.3, 0.17, q.tinta); q.rect(0.64, 0.86, 0.135, 0.143, q.c2); q.texto(0.75, 0.1, 0.022, 'RUTA LIBRE', q.tinta);
    },
    cortavientos(q) {
      q.rect(0, 1, -0.06, 0.27, NEGRO);
      for (const [a, b] of [[0, 0.5], [0.5, 1]]) { const m = (a + b) / 2; q.zona([[a, 0.31], [m, 0.215], [b, 0.31], [b, 0.5], [a, 0.5]], q.c1); q.traza([[a - 0.01, 0.325], [m, 0.226], [b + 0.01, 0.325]], 0.034, q.c2); q.linea([[a, 0.302], [m, 0.205], [b, 0.302]]); }
      q.costados(); q.canale(-0.06, -0.02); q.cierre(q.c2); for (const s of [-1, 1]) q.traza([[0.25 + s * 0.075, 0.12], [0.25 + s * 0.1, 0.03]], 0.005, q.c2); q.texto(0.75, 0.36, 0.04, 'RUTA', NEGRO);
    },
    reflectiva(q) {
      for (const s of [-1, 1]) { q.banda([[0.25 + s * 0.085, 0.5], [0.25 + s * 0.085, 0.24], [0.25 + s * 0.085, 0.13]]); q.banda([[0.25 + s * 0.06, 0.115], [0.25 + s * 0.115, 0.03]], 0.018); q.banda([[0.75 + s * 0.085, 0.5], [0.75 + s * 0.085, 0.2]]); }
      q.banda([[0.55, 0.19], [0.95, 0.19]]); q.costados(); q.canale(-0.06, -0.025); q.cierre(q.c2); q.linea([[0, 0.345], [1, 0.345]]);
    },
    futbol(q) {
      for (let i = 0; i < 26; i += 2) q.rect(i / 26, (i + 1) / 26, -0.06, 0.5, 'rgba(255,255,255,.07)');
      q.costados(); q.rect(0, 1, -0.06, -0.03, q.c2); for (const u of [0, 0.5, 1]) q.traza([[u, 0.5], [u, -0.06]], 0.02, q.c2); q.rect(0, 1, 0.462, 0.5, q.c2);
      q.numero(0.25, 0.235, 0.09, q.c2); q.numero(0.75, 0.32, 0.19, q.c2); q.texto(0.75, 0.345, 0.04, 'PILOTO', q.c2);
      q.zona([[0.31, 0.35], [0.355, 0.35], [0.355, 0.315], [0.3325, 0.29], [0.31, 0.315]], q.c2); q.texto(0.3325, 0.311, 0.026, String(q.n), q.c1); // escudo propio
    },
    grafiti(q) {
      q.canale(-0.06, -0.012); q.costados(); q.linea([[0.13, 0.0], [0.13, 0.05], [0.165, 0.115], [0.335, 0.115], [0.37, 0.05], [0.37, 0.0]]);
      for (const [u, palabra, alto] of [[0.25, 'RUTA', 0.088], [0.75, String(q.n), 0.17]]) {
        const [x, y] = q.punto([u, 0.235]), { c, k } = q;
        q.spray(u - 0.06, 0.27, 0.075, q.c2); q.spray(u + 0.07, 0.225, 0.065, '#ff3d9a');
        c.save(); c.translate(x, y + (u > 0.5 ? 0.04 * k : 0)); c.rotate(-0.08); c.font = fuente(alto * k, 'italic'); c.textAlign = 'center'; c.lineJoin = 'round';
        for (const [g, col] of [[0.034, NEGRO], [0.016, CLARO]]) { c.lineWidth = g * k; c.strokeStyle = col; c.strokeText(palabra, 0, 0); }
        const g = c.createLinearGradient(0, -alto * k * 0.8, 0, 0); g.addColorStop(0, q.c2); g.addColorStop(1, oscuro(q.c2, 0.35)); c.fillStyle = g; c.fillText(palabra, 0, 0); c.restore();
        for (const [d, l] of [[-0.05, 0.05], [-0.012, 0.03], [0.045, 0.06]]) { q.traza([[u + d, 0.22], [u + d, 0.22 - l]], 0.004, q.c2); }
      }
    },
    universitaria(q) {
      q.rayas(-0.06, -0.012); q.costados(); q.linea([[0.265, 0.5], [0.265, -0.06]]); for (let y = 0.4; y > 0; y -= 0.075) q.punta(0.25, y);
      for (const s of [-1, 1]) q.traza([[0.25 + s * 0.085, 0.11], [0.25 + s * 0.115, 0.03]], 0.012, CLARO);
      q.texto(0.33, 0.265, 0.075, 'R', q.c2, CLARO); q.texto(0.75, 0.315, 0.062, 'RUTA', CLARO, q.c2); q.numero(0.75, 0.28, 0.15, CLARO);
    },
    jersey(q) {
      for (const a of [0, 0.5]) { q.zona([[a - 0.02, 0.2], [a + 0.27, 0.02], [a + 0.27, -0.06], [a - 0.02, -0.06]], q.c2); q.zona([[a + 0.52, 0.3], [a + 0.25, 0.12], [a + 0.25, 0.05], [a + 0.52, 0.2]], oscuro(q.c2, 0.55)); q.traza([[a - 0.02, 0.215], [a + 0.27, 0.035]], 0.009, CLARO); q.traza([[a + 0.52, 0.315], [a + 0.25, 0.135]], 0.006, CLARO); q.zona([[a, 0.5], [a + 0.13, 0.5], [a, 0.36]], q.c2); q.zona([[a + 0.5, 0.5], [a + 0.37, 0.5], [a + 0.5, 0.36]], q.c2); }
      q.costados(); q.texto(0.25, 0.335, 0.034, 'RUTA', CLARO); q.numero(0.25, 0.305, 0.1, CLARO); q.texto(0.75, 0.365, 0.034, 'PILOTO', CLARO); q.numero(0.75, 0.335, 0.18, CLARO);
    },
  },
  brazo: {
    buzo(q) { q.canale(-0.6, -0.5); }, camiseta(q) { q.linea([[0, -0.215], [1, -0.215]]); },
    universitaria(q) { q.rect(0, 1, -0.6, 0.1, '#e4e1d6'); q.linea([[0.02, 0.1], [0.02, -0.6]]); q.rayas(-0.6, -0.51); },
    jersey(q) { q.zona([[0.2, -0.05], [0.8, -0.05], [0.62, -0.3], [0.38, -0.3]], q.c2); q.traza([[0.18, -0.05], [0.37, -0.31], [0.63, -0.31], [0.82, -0.05]], 0.007, CLARO); q.zona([[0.3, -0.38], [0.7, -0.38], [0.58, -0.52], [0.42, -0.52]], oscuro(q.c2, 0.55)); q.canale(-0.6, -0.53); },
    cortavientos(q) { q.rect(0, 1, -0.6, -0.13, NEGRO); q.traza([[0, -0.13], [0.5, -0.09], [1, -0.13]], 0.036, q.c2); q.canale(-0.6, -0.51); },
    reflectiva(q) { for (const y of [-0.13, -0.4]) q.banda([[0, y], [1, y]], 0.034); q.canale(-0.6, -0.52); },
    futbol(q) { q.rect(0, 1, -0.26, -0.2, q.c2); },
    grafiti(q) { // brochazos por el lado de afuera
      q.spray(0.45, -0.2, 0.05, q.c2); q.spray(0.55, -0.38, 0.05, '#ff3d9a'); for (const [y, col, a] of [[-0.14, CLARO, 0.012], [-0.17, q.c2, 0.022], [-0.33, '#ff3d9a', 0.022], [-0.36, CLARO, 0.01]]) q.traza([[0.3, y - 0.035], [0.5, y + 0.02], [0.7, y - 0.035]], a, col); q.canale(-0.6, -0.5);
    },
  },
  pierna: {
    bermuda(q) { q.linea([[0, -0.342], [1, -0.342]]); q.linea([[0.5, 0.1], [0.5, -0.45]]); q.linea([[0.3, -0.02], [0.42, -0.1]]); },
    deportivo(q) { q.rect(0.455, 0.545, -0.92, 0.1, q.c2); q.traza([[0.5, 0.1], [0.5, -0.92]], 0.007, claro(q.c2) ? NEGRO : CLARO); q.linea([[0.02, 0.1], [0.02, -0.92]]); q.canale(-0.9, -0.845); },
    cargo(q) { q.linea([[0.5, 0.1], [0.5, -0.92]]); q.linea([[0.02, 0.1], [0.02, -0.92]]); q.linea([[0, -0.41], [0.48, -0.4]]); q.linea([[0, -0.53], [0.48, -0.54]]); q.canale(-0.9, -0.845); },
    estampada(q) {
      q.zona([[0.3, 0.1], [0.7, 0.1], [0.84, -0.37], [0.4, -0.37]], '#3b3f44'); q.zona([[0.56, 0.1], [0.7, 0.1], [0.84, -0.37], [0.7, -0.37]], q.c2);
      q.traza([[0.3, 0.1], [0.4, -0.37]], 0.006, CLARO); q.traza([[0.56, 0.1], [0.7, -0.37]], 0.006, CLARO); q.linea([[0, -0.342], [1, -0.342]]);
    },
  },
};
export function tejido(parte, diseno, escala, c1, c2, n) {
  const t = pintar(parte, diseno, escala, (c, w, h, k, traza, punto) => {
    c.fillStyle = c1; c.fillRect(0, 0, w, h);
    const linea = (p) => { traza(p, 0.0022, 'rgba(0,0,0,.5)'); traza(p, 0.0009, 'rgba(255,255,255,.28)', 0.0035, [0.004, 0.0025]); };
    const rect = (u0, u1, y0, y1, color) => { const [x, y] = punto([u0, y1]), [a, b] = punto([u1, y0]); c.fillStyle = color; c.fillRect(x, y, a - x, b - y); };
    const texto = (u, y, alto, s, color, borde) => { const [x, z] = punto([u, y]); c.font = fuente(alto * k); c.textAlign = 'center'; if (borde) { c.lineJoin = 'round'; c.lineWidth = alto * k * 0.12; c.strokeStyle = borde; c.strokeText(s, x, z); } c.fillStyle = color; c.fillText(s, x, z); };
    const tinta = claro(c1) ? NEGRO : CLARO;
    CALLE[parte][diseno]({
      c, w, k, punto, traza, linea, rect, texto, c1, c2, n, tinta,
      zona(p, color) { c.fillStyle = color; c.beginPath(); for (const q of p) c.lineTo(...punto(q)); c.fill(); },
      costados() { for (const u of [0.5, 0.001, 0.999]) linea([[u, 0.5], [u, -0.06]]); },
      canale(y0, y1) { rect(0, 1, y0, y1, 'rgba(0,0,0,.16)'); const paso = 0.007 * k; c.fillStyle = 'rgba(0,0,0,.3)'; for (let x = 0; x < w; x += paso) c.fillRect(x, punto([0, y1])[1], paso * 0.4, (y1 - y0) * k); linea([[0, y1], [1, y1]]); },
      cierre(color) { traza([[0.25, 0.5], [0.25, -0.06]], 0.014, color); traza([[0.25, 0.5], [0.25, -0.06]], 0.004, '#c9cdd1', 0, [0.0018, 0.0014]); },
      rayas(y0, y1) { rect(0, 1, y0, y1, c1); const a = (y1 - y0) / 5; rect(0, 1, y0 + a, y0 + 2 * a, CLARO); rect(0, 1, y0 + 3 * a, y0 + 4 * a, c2); this.canale(y0, y1); },
      punta(u, y) { const [x, z] = punto([u, y]); c.fillStyle = '#d9dcdf'; c.beginPath(); c.arc(x, z, 0.007 * k, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1.5; c.stroke(); },
      spray(u, y, a, color) { const [x, z] = punto([u, y]), R = a * k, g = c.createRadialGradient(x, z, 0, x, z, R), r = azar(Math.round(u * 1000)); g.addColorStop(0, color); g.addColorStop(1, color + '00'); c.globalAlpha = 0.75; c.fillStyle = g; c.fillRect(x - R, z - R, 2 * R, 2 * R); c.globalAlpha = 1; c.fillStyle = color; for (let i = 0; i < 40; i++) { const an = r() * 6.3, d = R * (0.5 + r() * 0.7); c.beginPath(); c.arc(x + Math.cos(an) * d, z + Math.sin(an) * d, (0.0007 + r() * 0.002) * k, 0, 7); c.fill(); } },
      numero(u, y, alto, color = c2) { texto(u, y - alto * 0.75, alto, String(n), color, claro(color) ? NEGRO : CLARO); },
      banda(p, a = 0.026) { traza(p, a + 0.018, c2); traza(p, a, '#dfe3e2'); traza(p, a, 'rgba(120,130,135,.35)', 0, [0.0015, 0.0015]); },
    });
  });
  t.colorSpace = THREE.SRGBColorSpace; t.userData.propia = true;
  return t;
}
// Zapatilla y suela, vistas de perfil: la misma imagen para adentro y para afuera
export function dibujoZapatilla(color, suela) {
  const t = new THREE.CanvasTexture(lienzo(1024, 320, (c) => {
    const blanco = claro(color), P = ([z, y]) => [((z + 0.22) / 0.32) * 512, 320 - ((y + 0.12) / 0.2) * 320];
    for (const lado of [0, 512]) {
      c.save(); c.beginPath(); c.rect(lado, 0, 512, 320); c.clip(); c.translate(lado, 0);
      const zona = (p, col) => { c.fillStyle = col; c.beginPath(); for (const q of p) c.lineTo(...P(q)); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.5; c.stroke(); };
      if (suela) { c.fillStyle = '#f0efea'; c.fillRect(0, 0, 512, 320); zona([[-0.23, -0.103], [0.11, -0.103], [0.11, -0.13], [-0.23, -0.13]], blanco ? '#8f979d' : color); zona([[0.02, -0.07], [0.11, -0.07], [0.11, -0.092], [0.045, -0.092]], blanco ? '#b9c0c5' : color); }
      else {
        c.fillStyle = color; c.fillRect(0, 0, 512, 320); c.fillStyle = 'rgba(0,0,0,.16)'; for (let x = 0; x < 512; x += 7) for (let y = 0; y < 320; y += 7) c.fillRect(x + ((y / 7) % 2) * 3.5, y, 2.4, 2.4); // malla
        const hondo = blanco ? '#d5d8da' : oscuro(color, 0.45);
        zona([[-0.23, -0.12], [-0.23, -0.055], [-0.168, -0.052], [-0.14, -0.082], [-0.1, -0.088], [-0.1, -0.12]], hondo); zona([[0.028, -0.12], [0.036, -0.03], [0.05, 0.0], [0.11, 0.0], [0.11, -0.12]], hondo);
        zona([[-0.112, -0.05], [-0.098, -0.028], [-0.042, 0.022], [-0.026, 0.012], [-0.075, -0.04]], hondo);
        for (const d of [0, 0.022, 0.044]) zona([[-0.078 + d, -0.095], [-0.066 + d, -0.095], [-0.034 + d, -0.028], [-0.046 + d, -0.028]], blanco ? '#2a6fd6' : CLARO);
        zona([[-0.035, 0.026], [0.07, 0.026], [0.07, 0.05], [-0.035, 0.05]], NEGRO);
      }
      c.restore();
    }
  }));
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.propia = true; return t;
}
export function pintarCasco(c, diseno, c2) { // 1024 x 512; el frente está en x = 256
  if (diseno === 4) { const g = c.createLinearGradient(0, 60, 0, 440); ['#ff5fb0', '#8a5cff', '#22c7f0', '#3fe0b0', '#ffc24a', '#ff5fb0'].forEach((x, i) => g.addColorStop(i / 5, x)); c.fillStyle = g; c.fillRect(0, 0, 1024, 512); for (const x of [256, 768]) { c.fillStyle = NEGRO; c.beginPath(); c.moveTo(x - 26, 0); c.lineTo(x, 190); c.lineTo(x + 26, 0); c.fill(); } }
  if (diseno === 5) garabatos(c, 0, 40, 1024, 440, 60, 21);
  if (diseno === 6) for (const x of [0, 512, 1024]) { // rombo con círculo a cada lado, y cintas
    c.strokeStyle = c2; c.lineWidth = 26; for (const y of [70, 400]) { c.beginPath(); c.moveTo(x - 250, y + 30); c.quadraticCurveTo(x, y - 60, x + 250, y + 30); c.stroke(); }
    c.fillStyle = c2; c.beginPath(); c.moveTo(x - 150, 225); c.lineTo(x, 130); c.lineTo(x + 150, 225); c.lineTo(x, 320); c.fill(); c.fillStyle = '#1450d8'; c.beginPath(); c.arc(x, 225, 56, 0, 7); c.fill(); c.strokeStyle = CLARO; c.lineWidth = 9; c.beginPath(); c.arc(x, 300, 92, -2.2, -0.95); c.stroke();
  }
}
