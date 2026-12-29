import { centro, crearMuneco, pasoMuneco } from './muneco.js';
// Reglas del juego sin gráficos. Metros, segundos y m/s; s = avance por la carretera, x = posición lateral.
export const CARRIL = 3.5, CARRILES = 5; // por sentido
export const carrilX = (n) => (n - (CARRILES - 1) / 2) * CARRIL;
export const BORDE = 9.85; // hasta aquí llega el centro de la moto: el manubrio toca la barrera
export const META = 6000;
export const V_TRAFICO = 24;
export const CONTRA = -21.4; // centro de la calzada de vuelta
const limitar = (n, a, b) => Math.min(b, Math.max(a, n)), mod = (a, n) => ((a % n) + n) % n;

// Orden del recorrido (más de 24 km antes de repetirse); cada número es una ficha de 240 m
// 0 campo, 1 bosque, 2 ciudad, 3 páramo, 4 puente colgante, 5 túnel, 6 costa, 7 puerto (8 y 9 son barreras), 10 desierto, 11 nieve, 12 campos con molinos de viento
export const FICHA = 240;
const RUTA = [[2, 5], [4, 4], [1, 3], [5, 3], [2, 5], [6, 5], [7, 4], [4, 3], [5, 2], [0, 4], [3, 3],
  [10, 8], [12, 7], [1, 4], [5, 2], [11, 9], [1, 3], [2, 5], [4, 4], [6, 6], [12, 5], [0, 4], [3, 4]].flatMap(([z, n]) => Array(n).fill(z));
export const zonaDe = (n) => RUTA[mod(n, RUTA.length)];
// Retornos: abertura en la barrera del medio para pasar a la otra calzada
export const RETORNO = [102, 138];
export const hayRetorno = (n) => mod(n, 2) === 1 && zonaDe(n) !== 4 && zonaDe(n) !== 5;
export function abierta(s) { const q = mod(s, FICHA); return q > RETORNO[0] && q < RETORNO[1] && hayRetorno(Math.floor(s / FICHA)); }
// Mantiene algo dentro de la vía. Devuelve true si tocó una barrera
export function enVia(b, margen = 0) {
  const x = b.x, B = BORDE - margen;
  b.x = limitar(b.x, CONTRA - B, B);
  if (b.x < -B && b.x > CONTRA + B && !abierta(b.s)) b.x = b.x > CONTRA / 2 ? -B : CONTRA + B;
  return b.x !== x;
}

export const MOTOS = [
  { nombre: 'Yamaha MT-09', voz: 'cp3', vmax: 78, acel: 9.6, manejo: 8.2, estilo: 'naked', pintura: '#5b6167', acento: '#12b5b8', aro: '#141618', linea: '#12c4c6', horquilla: '#d1931f', cilindros: 3, caballito: 0.2, cara: 'doble' },
  { nombre: 'Yamaha R1', voz: 'cruzado', vmax: 92, acel: 10.4, manejo: 6.8, estilo: 'deportiva', pintura: '#0b3fbf', acento: '#0a0d14', aro: '#1450d8', horquilla: '#c79a45', cilindros: 4 },
  { nombre: 'BMW S1000RR', voz: 'bmw', vmax: 94, acel: 10.6, manejo: 7.0, estilo: 'deportiva', pintura: '#f1f3f5', acento: '#15171a', aro: '#1a1c1f', horquilla: '#c79a45', cilindros: 4, franjas: ['#6cb7e6', '#1f2f86', '#d3202a'], aletas: true },
  { nombre: 'Kawasaki Z900', voz: 'z900', vmax: 80, acel: 9.4, manejo: 7.7, estilo: 'naked', pintura: '#3fae1d', acento: '#15181a', aro: '#1b1e20', horquilla: '#2a2d30', cilindros: 4 },
  { nombre: 'Honda Africa Twin', voz: 'bicilindrico', vmax: 68, acel: 8.6, manejo: 9.2, estilo: 'aventura', pintura: '#c9181e', acento: '#f0f2f3', aro: '#c79a45', horquilla: '#c79a45', cilindros: 2 },
  // Las nuevas van al final: el número de cada moto queda guardado en los celulares
  { nombre: 'Yamaha MT-09 SP', voz: 'cp3', vmax: 81, acel: 9.9, manejo: 8.3, estilo: 'naked', pintura: '#33373c', acento: '#d8352a', aro: '#1497d4', horquilla: '#17191b', cilindros: 3, caballito: 0.22, cara: 'ojo' },
  { nombre: 'Kawasaki Ninja ZX-10R', voz: 'zx10', vmax: 93, acel: 10.5, manejo: 6.9, estilo: 'deportiva', pintura: '#35c41a', acento: '#111315', aro: '#15171a', horquilla: '#1c1e20', cilindros: 4, franjas: ['#f2f4f5', '#111315', '#f2f4f5'], sinLetras: true, aletas: true },
];
export const ESCAPES = ['De serie', 'Deportivo de carbono', 'Doble de titanio'];

// ---------- Ropero del piloto: cada opción se guarda como el número de su lugar en la lista ----------
export const COLORES = ['#f4f5f6', '#17191c', '#c9181e', '#f26b21', '#f2b705', '#3fae1d', '#00c8dc', '#1450d8', '#6b3fd4', '#ec5fa0', '#7d858c', '#5a3b28', '#c4f01c', '#cdb894', '#1b2b4a', '#3b3f44'];
export const PIEL = ['#f6d3ba', '#e8b48f', '#cf9568', '#a86f45', '#7c4c2c', '#4c2e1c'];
export const PELO = ['#17120f', '#4a2d1b', '#8a5a2f', '#d9b36a', '#b3432a', '#d9d9dc', '#ec5fa0', '#1450d8'];
export const ROPERO = [
  ['casco', 'Casco', COLORES], ['diseno', 'Diseño del casco', ['Liso', 'Franjas', 'Rayos', 'Estrellas', 'Tornasol', 'Grafiti', 'Rombos']], ['casco2', 'Color del diseño', COLORES],
  ['visor', 'Visor', ['Transparente', 'Oscuro', 'Espejo', 'Levantado', 'Tornasol']], ['piel', 'Piel', PIEL],
  ['pelo', 'Pelo', ['Recogido', 'Cola', 'Suelto']], ['peloColor', 'Color del pelo', PELO], ['cuerpo', 'Contextura', ['Delgada', 'Media', 'Fuerte']],
  ['ropa', 'Arriba', ['Traje de cuero', 'Buzo', 'Camiseta', 'Cortavientos', 'Chaqueta reflectiva', 'Camiseta de fútbol', 'Buzo con grafiti', 'Chaqueta universitaria', 'Jersey de motocross']], ['ropaColor', 'Color de arriba', COLORES], ['detalle', 'Color de los detalles', COLORES],
  ['abajo', 'Abajo', ['Cuero', 'Jean', 'Bermuda', 'Deportivo', 'Cargo', 'Bermuda estampada']], ['abajoColor', 'Color de abajo', COLORES],
  ['calzado', 'Calzado', ['Botas', 'Zapatillas', 'Sandalias con medias', 'Sandalias']], ['calzadoColor', 'Color del calzado', COLORES], ['mediaColor', 'Color de las medias', COLORES],
  ['guantes', 'Guantes', ['Negros', 'De color', 'Sin guantes']], ['bolso', 'Bolso', ['Ninguno', 'Cruzado', 'Chaleco']], ['protege', 'Protecciones', ['Ninguna', 'Rodilleras', 'Rodilleras y coderas']], ['numero', 'Número', Array.from({ length: 100 }, (_, i) => String(i))],
];
const PILOTO = { casco: 1, diseno: 0, casco2: 10, visor: 1, piel: 2, pelo: 0, peloColor: 0, cuerpo: 1, ropa: 0, ropaColor: 1, detalle: 2, abajo: 0, abajoColor: 1, calzado: 0, calzadoColor: 0, mediaColor: 0, guantes: 0, bolso: 0, protege: 0, numero: 9 };
// Combinaciones listas; lo que no dicen (piel, pelo, contextura, número) se queda como lo tenga cada quien
export const COMBINACIONES = [
  ['Pista', { casco: 1, diseno: 0, casco2: 10, visor: 1, ropa: 0, ropaColor: 1, detalle: 2, abajo: 0, abajoColor: 1, calzado: 0, guantes: 0, bolso: 0, protege: 0 }],
  ['Cortavientos', { casco: 6, diseno: 4, casco2: 9, visor: 4, ropa: 3, ropaColor: 6, detalle: 9, abajo: 3, abajoColor: 1, calzado: 1, calzadoColor: 6, mediaColor: 1, guantes: 1, bolso: 1, protege: 0 }],
  ['Grau', { casco: 5, diseno: 6, casco2: 4, visor: 4, ropa: 5, ropaColor: 4, detalle: 5, abajo: 2, abajoColor: 1, calzado: 1, calzadoColor: 0, mediaColor: 0, guantes: 1, bolso: 1, protege: 2 }],
  ['Reflectiva', { casco: 1, diseno: 0, casco2: 10, visor: 4, ropa: 4, ropaColor: 1, detalle: 12, abajo: 4, abajoColor: 1, calzado: 1, calzadoColor: 1, mediaColor: 1, guantes: 0, bolso: 2, protege: 0 }],
  ['Grafiti', { casco: 1, diseno: 5, casco2: 6, visor: 4, ropa: 6, ropaColor: 15, detalle: 6, abajo: 5, abajoColor: 1, calzado: 1, calzadoColor: 2, mediaColor: 1, guantes: 0, bolso: 1, protege: 1 }],
  ['Sandalias', { casco: 1, diseno: 0, casco2: 10, visor: 2, ropa: 2, ropaColor: 0, detalle: 2, abajo: 2, abajoColor: 1, calzado: 2, calzadoColor: 1, mediaColor: 0, guantes: 0, bolso: 1, protege: 0 }],
  ['Universitaria', { casco: 14, diseno: 1, casco2: 0, visor: 1, ropa: 7, ropaColor: 14, detalle: 2, abajo: 4, abajoColor: 1, calzado: 1, calzadoColor: 0, mediaColor: 0, guantes: 0, bolso: 0, protege: 0 }],
  ['Motocross', { casco: 1, diseno: 2, casco2: 2, visor: 2, ropa: 8, ropaColor: 1, detalle: 2, abajo: 3, abajoColor: 1, calzado: 0, calzadoColor: 1, mediaColor: 1, guantes: 1, bolso: 0, protege: 1 }],
];
export const leerPiloto = (d) => Object.fromEntries(ROPERO.map(([k, , lista]) => [k, Number.isInteger(d?.[k]) && lista[d[k]] ? d[k] : PILOTO[k]]));

export const MODELOS = [
  { tipo: 'sedan', ancho: 1.8, largo: 4.5, alto: 1.45 },
  { tipo: 'suv', ancho: 1.9, largo: 4.6, alto: 1.7 },
  { tipo: 'camioneta', ancho: 1.95, largo: 5.3, alto: 1.8 },
  { tipo: 'bus', ancho: 2.5, largo: 11, alto: 3.2 },
];

export function azar(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// La misma semilla da el mismo tráfico en todos los celulares: las filas viajan a V_TRAFICO y cada una deja un carril libre.
// Cada carro además reacciona: frena detrás de lo que tenga adelante y, si no avanza, cambia de carril.
function calzada(semilla, sentido) {
  const r = azar(semilla), atras = azar(semilla ^ 0x2f6e2b1), filas = [], centro = sentido > 0 ? 0 : CONTRA;
  let libre = 2, ultimo = 170, primero = -150, n = 0, m = 0;
  const armar = (r, fila, u) => {
    libre = limitar(libre + Math.floor(r() * 5) - 2, 0, CARRILES - 1); // a lo mucho dos carriles más allá: a 300 km/h no da para más
    const coches = [];
    for (let carril = 0; carril < CARRILES; carril++) {
      if (carril === libre || r() < (sentido > 0 ? 0.42 : 0.6)) continue;
      const d = r();
      coches.push({ fila, carril, sentido, modelo: d < 0.4 ? 0 : d < 0.7 ? 1 : d < 0.88 ? 2 : 3, color: Math.floor(r() * 5), x: centro + sentido * carrilX(carril) + (r() - 0.5) * 0.5, s0: sentido * (u + (r() - 0.5) * 5) });
    }
    filas.push({ u, coches, dentro: false });
  };
  // desde, hasta: tramo visible medido en el sentido de la marcha
  return (carros, desde, hasta, t) => {
    const corrido = V_TRAFICO * t;
    // Cada sentido usa su propio azar para que el tráfico no dependa de hacia dónde se mira primero
    while (ultimo + corrido < hasta) { armar(r, n, ultimo); ultimo += Math.max(62, 105 - n * 0.4) + r() * 18; n++; }
    if (primero + corrido > desde) { const l = libre; while (primero + corrido > desde) { libre = 2; armar(atras, --m, primero); primero -= 95 + atras() * 25; } libre = l; }
    for (const f of filas) {
      const q = f.u + corrido;
      if (q < desde || q > hasta) { if (f.dentro && !carros.some((c) => c.de === f)) f.dentro = false; continue; }
      if (f.dentro) continue;
      f.dentro = true;
      for (const c of f.coches) carros.push({ ...c, de: f, s: c.s0 + sentido * corrido, v: V_TRAFICO, xm: c.x, espera: 0 });
    }
  };
}
export function crearTrafico(semilla) {
  const ida = calzada(semilla, 1), vuelta = calzada(semilla ^ 0x5bd1e995, -1);
  const trafico = {
    carros: [],
    // mira: 1 si se mira hacia adelante, -1 hacia atrás, 0 de lado. ritmo: 0 detiene a todos
    paso(p, t, dt = 0, { mira = 1, ritmo = 1 } = {}) {
      const adelante = mira < 0 ? 200 : 620, detras = mira > 0 ? 200 : 620;
      trafico.carros = trafico.carros.filter((c) => c.s > p.s - detras - 60 && c.s < p.s + adelante + 60);
      ida(trafico.carros, p.s - detras, p.s + adelante, t); vuelta(trafico.carros, -p.s - adelante, -p.s + detras, t);
      if (dt) for (const c of trafico.carros) conducir(c, trafico.carros, p, dt, ritmo);
      return trafico.carros;
    },
  };
  return trafico;
}
function conducir(c, carros, p, dt, ritmo) {
  const d = c.sentido, m = MODELOS[c.modelo], ve = [];
  let tope = V_TRAFICO * ritmo;
  const mirar = (s, x, v, ancho, largo) => {
    const ds = (s - c.s) * d, dx = Math.abs(x - c.x);
    if (Math.abs(ds) > 90) return;
    ve.push({ ds, x, medio: (largo + m.largo) / 2 });
    if (ds <= 0 || dx > (ancho + m.ancho) / 2 + 0.3) return;
    const hueco = Math.max(0, ds - (largo + m.largo) / 2 - 2.5), suya = Math.max(0, v * d);
    tope = Math.min(tope, Math.sqrt(suya * suya + 13 * hueco));
  };
  for (const o of carros) if (o !== c && o.sentido === d) mirar(o.s, o.x, o.v * o.sentido, MODELOS[o.modelo].ancho, MODELOS[o.modelo].largo);
  mirar(p.s, p.x, p.vs ?? p.v, 0.9, 2.2);
  c.v += limitar(tope - c.v, -12 * dt, 3 * dt);
  c.espera = ritmo === 1 && tope < 12 ? c.espera + dt : 0;
  if (c.espera > 1.2) { // lo de adelante no avanza: busca un carril libre al lado
    c.espera = 0;
    const centro = d > 0 ? 0 : CONTRA, libres = [-1, 1].map((k) => c.xm + k * CARRIL).filter((x) => Math.abs(x - centro) < 7.6 && !ve.some((o) => o.ds > -o.medio - 9 && o.ds < o.medio + 14 && Math.abs(o.x - x) < 2.4));
    if (libres.length) c.xm = libres[0];
  }
  c.x += limitar(c.xm - c.x, -1, 1) * Math.min(1.6, c.v * 0.3 + 0.15) * dt;
  c.s += c.v * d * dt;
}

// Tramos rectos y curvas amplias, como en una autopista
export function curva(s) {
  const o = Math.sin(s / 310) * 0.65 + Math.sin(s / 137 + 1) * 0.35;
  return (Math.sign(o) * Math.max(0, Math.abs(o) - 0.3)) / 480;
}

// rumbo: hacia dónde apunta la moto (0 adelante, positivo a la derecha, pi de regreso); incl: cuánto se acuesta
export const nuevoPiloto = () => ({ s: 0, x: 0, v: 0, vx: 0, vs: 0, rumbo: 0, giro: 0, w: 0, firme: 0, incl: 0, golpe: 0, roza: 0, sacude: 0, quieta: 0, recorrido: 0, inmune: 0 });

// dir de -1 (izquierda) a 1 (derecha), gas de 0 a 1
export function avanzar(p, moto, { dir = 0, gas = 0, freno = false }, dt) {
  if (freno) {
    p.quieta = Math.abs(p.v) < 0.05 && !gas ? p.quieta + dt : 0; // con freno y gas a la vez se acelera en neutro
    if (p.v > 0) p.v = Math.max(0, p.v - 13 * dt);
    else if (p.quieta > 0.35 || p.v < 0) p.v = gas ? Math.min(0, p.v + 4 * dt) : Math.max(-3, p.v - 2 * dt); // ya detenida, retrocede
  } else {
    p.quieta = 0;
    if (gas) p.v += moto.acel * gas * (1 - (Math.max(0, p.v) / moto.vmax) ** 2) * dt;
    else p.v = Math.sign(p.v) * Math.max(0, Math.abs(p.v) - (1.1 + 3 * (p.v / moto.vmax) ** 2) * dt); // sin gas pierde velocidad de a poco
  }
  const v = Math.abs(p.v);
  // El giro sale de la fuerza que aguantan las llantas: despacio dobla cerrado, rápido apenas cambia de rumbo
  const lateral = (v < 8 ? 3.4 : 2.5 + limitar((v - 27) / 33, 0, 1) * 6.5) * (moto.manejo / 8), maximo = Math.min(v / 2.6, lateral / Math.max(1, v));
  p.giro += (dir - p.giro) * Math.min(1, 9 * dt);
  let quiere = p.giro * maximo;
  const via = Math.cos(p.rumbo) >= 0 ? 0 : Math.PI, chueco = Math.atan2(Math.sin(p.rumbo - via), Math.cos(p.rumbo - via));
  if (Math.abs(dir) < 0.05 && Math.abs(chueco) < 0.6) quiere += limitar(-chueco * 3, -maximo, maximo); // al soltar, la moto se endereza con la vía
  const deLado = moto.manejo * (0.36 + limitar((v - 20) / 40, 0, 1) * 0.64), abre = v > moto.manejo ? Math.asin(deLado / v) : 9; // rápido no se puede atravesar
  if (quiere * chueco < 0) quiere = limitar(quiere * 1.4, -maximo * 1.4, maximo * 1.4); // enderezarse cuesta menos que doblar
  else if (quiere * chueco > 0) quiere = Math.sign(chueco) * Math.min(Math.abs(quiere), Math.max(-maximo, (abre - Math.abs(chueco)) * 5));
  // Primero se acuesta y la curva sale de lo acostada que está: por eso el giro entra y sale de a poco. Recta, va siempre parada
  const rapidez = (2.6 * 9.8 * (1 + ((p.w * v) / 9.8) ** 2)) / Math.max(4, v); // nadie acuesta una moto de golpe
  p.w += limitar((quiere - p.w) * 9, -rapidez, rapidez) * dt;
  // Un toque corto la mueve casi parada; se acuesta de verdad al mantener el giro
  p.firme = limitar(p.firme + (Math.abs(dir) > 0.25 && dir * p.w > 0 ? Math.abs(dir) / 1.1 : -2.2) * dt, 0, 1);
  p.incl = Math.atan((p.w * v) / 9.8) * (0.22 + 0.5 * p.firme);
  p.rumbo += p.w * Math.sign(p.v) * dt;
  p.vx = p.v * Math.sin(p.rumbo); p.vs = p.v * Math.cos(p.rumbo);
  p.x += p.vx * dt; p.s += p.vs * dt; p.recorrido += v * dt;
  p.golpe = 0; p.roza = Math.max(0, p.roza - dt); p.sacude *= Math.exp(-2.6 * dt);
  if (enVia(p)) {
    const lado = Math.abs(p.vx), nuevo = !p.roza;
    p.roza = 0.15;
    if (nuevo && lado > 0.5) { // pega de costado: pierde lo que iba contra la barrera, rebota y se sacude
      p.golpe = lado;
      if (!duro(p)) {
        p.v *= Math.max(0.1, Math.abs(Math.cos(chueco)) - 0.03 * lado); p.sacude = Math.min(1, p.sacude + lado / 3);
        if (Math.abs(chueco) < 0.6) { p.rumbo = via - chueco * 0.35; p.w = 0; }
      }
    } else { // va raspando
      p.v -= Math.sign(p.v) * Math.min(v, 5 * dt); p.sacude = Math.max(p.sacude, Math.min(0.25, v / 80));
      p.rumbo -= limitar(chueco, -1, 1) * Math.min(1, 5 * dt); p.w *= Math.exp(-8 * dt);
    }
  }
  p.inmune = Math.max(0, p.inmune - dt);
}

// Contra la barrera: de refilón se aguanta; con fuerza te bota
const duro = (p) => p.golpe > 6 || (p.golpe > 3.2 && Math.abs(p.v) > 12);
// Media vuelta sola: frena, dobla hacia donde hay más espacio y termina mirando al otro lado. Devuelve null al completarla
export function mediaVuelta(p, meta) {
  if (Math.cos(p.rumbo - meta) > 0.985) return null;
  const centro = p.x < CONTRA / 2 ? CONTRA : 0;
  p.ladoVuelta ??= -(Math.sign(p.x - centro) || 1) * (Math.cos(meta) < 0 ? 1 : -1);
  return { dir: p.v > 4.5 ? 0 : p.ladoVuelta, gas: p.v < 2.8 ? 0.5 : 0, freno: p.v > 3.8 };
}
// Devuelve true si es un golpe para caerse; a paso de persona solo empuja
export function choca(p, carros) {
  if (p.inmune > 0) return false;
  if (duro(p)) return true;
  const C = Math.abs(Math.cos(p.rumbo)), S = Math.abs(Math.sin(p.rumbo));
  for (const c of carros) {
    const m = MODELOS[c.modelo], ds = c.s - p.s, dx = c.x - p.x, ps = m.largo / 2 + 0.9 * C + 0.28 * S - Math.abs(ds), px = m.ancho / 2 + 0.28 * C + 0.9 * S - Math.abs(dx);
    if (ps <= 0 || px <= 0) continue;
    if (Math.abs(p.v) > 6 || Math.abs(c.v) > 6) return true;
    if (ps < px) p.s -= Math.sign(ds) * ps; else p.x -= Math.sign(dx) * px;
    p.v = 0; enVia(p);
  }
  return false;
}

export function motorDe(v, moto) {
  const f = Math.min(0.999, Math.abs(v) / moto.vmax) ** 0.75 * 6, marcha = Math.floor(f);
  return { marcha: marcha + 1, rpm: 0.35 + 0.65 * (f - marcha) };
}

// ---------- Caída: la moto se arrastra de lado y el piloto sale volando por su cuenta ----------
export const caer = (p, lado) => ({
  edad: 0, lado, muneco: crearMuneco(p, lado), antes: new Map(),
  rumbo: p.rumbo,
  moto: { s: p.s, x: p.x, y: 0, v: p.vs * 0.8, vx: p.golpe ? p.vx * -0.35 : p.vx * 0.5, vy: 1.2, giro: -p.rumbo, w: lado * 4, acostada: 0 },
  piloto: { s: p.s, x: p.x, y: 1.3, v: p.vs * 0.8 },
});
export function pasoCaida(c, carros, dt) {
  c.edad += dt;
  { const b = c.moto, suelo = 0, roce = 7, medio = 0.95;
    b.s += b.v * dt; b.x += b.vx * dt; b.vy -= 9.8 * dt; b.y += b.vy * dt;
    b.piso = b.y <= suelo;
    if (b.piso) {
      b.y = suelo;
      if (b.vy < -2) { b.vy *= -0.35; b.v *= 0.9; } else b.vy = 0;
      b.v = Math.sign(b.v) * Math.max(0, Math.abs(b.v) - roce * dt);
      b.vx *= Math.exp(-2 * dt);
    }
    if (enVia(b)) b.vx *= -0.4;
    for (const k of carros) {
      const m = MODELOS[k.modelo], ds = k.s - b.s, dx = k.x - b.x;
      const ps = m.largo / 2 + medio - Math.abs(ds), px = m.ancho / 2 + 0.35 - Math.abs(dx);
      if (ps <= 0 || px <= 0 || b.y >= m.alto) continue;
      if (ps < px * 2) { // contra la parte de atrás o de adelante
        b.s -= Math.sign(ds) * ps;
        const suya = k.v * k.sentido;
        b.v = ds > 0 ? Math.min(b.v, suya * 0.7) : Math.max(b.v, suya);
      } else { b.x -= Math.sign(dx) * px; b.vx *= -0.3; }
    }
  }
  const { moto, piloto } = c;
  moto.acostada = Math.min(1, moto.acostada + 4 * dt);
  moto.w *= Math.exp(-(Math.abs(moto.v) > 1 ? 0.9 : 6) * dt);
  moto.giro += moto.w * dt;
// El cuerpo se calcula en pasos más cortos para que no atraviese nada
  const cajas = carros.filter((k) => Math.abs(k.s - piloto.s) < 25).map((k) => ({ ...MODELOS[k.modelo], s: k.s, x: k.x, v: c.antes.has(k) ? (k.s - c.antes.get(k)) / dt : k.v * k.sentido })) /* lo que avanzó de verdad: los carros frenan al ver la caída */, n = Math.max(1, Math.ceil(dt * 170));
  c.antes = new Map(carros.map((k) => [k, k.s]));
  for (let i = 0; i < n; i++) pasoMuneco(c.muneco, cajas, enVia, dt / n);
  Object.assign(piloto, centro(c.muneco), { v: c.muneco.vs, piso: c.muneco.apoyos > 2 });
}

// Lo que llega de otros jugadores no es de fiar: se revisa antes de usarlo.
export function leerEstado(d) {
  if (!d || ![d.s, d.x, d.v].every(Number.isFinite)) return null;
  const entre = (n, a, b) => Math.min(b, Math.max(a, n));
  return { s: entre(d.s, -2000, META + 500), x: entre(d.x, CONTRA - BORDE, BORDE), v: entre(d.v, -2, 110), rumbo: Number.isFinite(d.r) ? d.r % (2 * Math.PI) : 0, caido: d.c === 1 };
}
export function leerJugador(d) {
  return {
    nombre: String(d?.nombre ?? '').trim().slice(0, 12) || 'Piloto',
    moto: MOTOS[d?.moto] ? Number(d.moto) : 0,
    escape: ESCAPES[d?.escape] ? Number(d.escape) : 0,
    piloto: leerPiloto(d?.piloto),
    corriendo: d?.corriendo === true,
  };
}

// ---------- Radares y policía (solo jugando solo) ----------
export const LIMITE_KMH = 120, CADA_RADAR = 2000;
const PATRULLAS = [['moto'], ['moto', 'carro'], ['moto', 'carro', 'moto']];
export const nuevaPolicia = () => ({ nivel: 0, unidades: [], resta: 0, atrapado: 0, escapes: 0, tiempo: 0 });
export const NIVELES = 5, SUBE_CADA = 25, LEJOS_POLI = 60; // sube un nivel por cada 25 s que te sigan; a más de 60 m te empiezan a perder
const buscan = (nivel) => 5 + nivel * 1.5; // segundos lejos de ellos para que te pierdan
const refuerzos = (pol, s, x, v, hacia) => PATRULLAS[Math.min(3, pol.nivel) - 1].forEach((tipo, i) => {
  pol.unidades[i] ??= { tipo, s: s - hacia * (45 + i * 16), x: (x < CONTRA / 2 ? CONTRA : 0) + (i - 1) * CARRIL, v, vx: 0, lado: i % 2 ? 1 : -1 };
});

// Al cruzar un radar devuelve la velocidad medida; si vas rápido empieza (o empeora) la persecución
export function pasarRadar(pol, p, sAntes) {
  const n = Math.floor(p.s / CADA_RADAR), a = Math.floor(sAntes / CADA_RADAR), hacia = Math.cos(p.rumbo ?? 0) < 0 ? -1 : 1;
  if (n === a || Math.max(n, a) < 1) return null;
  const kmh = Math.round(p.v * 3.6), rapido = kmh > LIMITE_KMH;
  if (rapido) {
    if (!pol.unidades.length) pol.tiempo = 0;
    pol.nivel = pol.unidades.length ? Math.min(NIVELES, pol.nivel + 1) : Math.min(3, pol.escapes + 1); // cada vez que te escapas, la próxima empieza más fuerte
    pol.resta = buscan(pol.nivel);
    refuerzos(pol, p.s, p.x, p.vs ?? p.v, hacia);
  }
  return { kmh, rapido };
}

// Devuelve 'atrapado', 'escapaste' o null
export function pasoPolicia(pol, p, carros, vmax, dt) {
  if (!pol.unidades.length) return null;
  let cerca = false, menor = Infinity;
  const tope = Math.min(vmax, 80) * (0.69 + pol.nivel * 0.04), vs = p.vs ?? p.v, hacia = Math.cos(p.rumbo ?? 0) < 0 ? -1 : 1; // de 210 a 256 km/h (menos con motos más lentas): a fondo se los puede dejar, pero cada nivel cuesta más
  pol.unidades.forEach((u, i) => {
    const moto = u.tipo === 'moto', ancho = moto ? 0.45 : 0.95, medio = moto ? 1.1 : 2.3;
    const dif = p.s - hacia * (1.5 + i * 4) - u.s;
    let v = limitar(vs + limitar(dif * 0.22, hacia > 0 ? -12 : -10, hacia > 0 ? 10 : 12), -tope, tope);
    const marcha = Math.abs(u.v) > 1 ? Math.sign(u.v) : Math.sign(dif) || 1, centro = u.x < CONTRA / 2 ? CONTRA : 0;
    // Se te pone al lado cuando te alcanza; antes, busca el hueco entre los carros
    let x = Math.abs(dif) < 25 ? p.x + u.lado * (moto ? 1.5 : 2.3) : u.x;
    const delante = carros.map((c) => ({ x: c.x, m: MODELOS[c.modelo], ds: (c.s - u.s) * marcha, v: c.v * c.sentido * marcha }))
      .filter((c) => c.ds > -c.m.largo / 2 - medio - 1 && c.ds < 18 + Math.max(0, Math.abs(u.v) - c.v) * 1.7);
    const tapa = (q) => delante.some((c) => Math.abs(c.x - q) < c.m.ancho / 2 + ancho + 0.25);
    if (tapa(x)) x = Array.from({ length: CARRILES }, (_, n) => centro + carrilX(n)).filter((q) => !tapa(q)).sort((a, b) => Math.abs(a - u.x) - Math.abs(b - u.x))[0] ?? u.x;
    for (const c of delante) if (c.ds > 0 && Math.abs(c.x - u.x) < c.m.ancho / 2 + ancho) v = marcha * Math.min(v * marcha, Math.max(0, c.v - 1) + Math.max(0, c.ds - c.m.largo / 2 - medio - 3) * 1.1);
    u.v += limitar(v - u.v, -20 * dt, (v * u.v < 0 ? 20 : 9) * dt);
    u.vx += (limitar((x - u.x) * 2.6, -7, 7) * Math.min(1, Math.abs(u.v) / 6) - u.vx) * Math.min(1, 8 * dt);
    u.x += u.vx * dt; u.s += u.v * dt;
    for (const c of carros) { // nunca atraviesa un carro
      const m = MODELOS[c.modelo], ds = c.s - u.s, dx = c.x - u.x, px = m.ancho / 2 + ancho - Math.abs(dx), ps = m.largo / 2 + medio - Math.abs(ds);
      if (px <= 0 || ps <= 0) continue;
      if (px < ps) { u.x -= Math.sign(dx) * px; u.vx = 0; } else { u.s -= Math.sign(ds) * ps; u.v = c.v * c.sentido; }
    }
    enVia(u, moto ? 0.4 : 0.9);
    const atras = Math.abs(p.s - u.s), otroLado = Math.abs(p.x - u.x) > 12;
    menor = Math.min(menor, atras + (otroLado ? 30 : 0));
    if (atras < 7 && Math.abs(p.x - u.x) < 3) cerca = true;
  });
  pol.distancia = menor;
  pol.atrapado = Math.max(0, Math.min(1, pol.atrapado + (cerca ? dt / (2.8 - pol.nivel * 0.25) : -dt / 2)));
  if (menor > LEJOS_POLI) pol.resta -= dt; else pol.resta = Math.min(buscan(pol.nivel), pol.resta + dt * 2);
  if (menor < 150) pol.tiempo += dt;
  if (pol.tiempo >= SUBE_CADA && pol.nivel < NIVELES) { // llegan refuerzos detrás de los que ya te siguen
    pol.tiempo = 0; pol.nivel++;
    const u = pol.unidades[0]; refuerzos(pol, u.s, u.x, u.v, hacia);
  }
  if (pol.atrapado >= 1) return 'atrapado';
  if (pol.resta <= 0) { pol.unidades = []; pol.atrapado = 0; pol.escapes++; return 'escapaste'; }
  return null;
}
