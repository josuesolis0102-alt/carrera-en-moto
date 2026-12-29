// Reglas del juego sin gráficos. Metros, segundos y m/s; s = avance por la carretera, x = posición lateral.
export const CARRIL = 3.5, CARRILES = 5; // por sentido
export const carrilX = (n) => (n - (CARRILES - 1) / 2) * CARRIL;
export const BORDE = 9.6;
export const META = 6000;
export const V_TRAFICO = 24;
export const V_MIN = 26; // frenar no baja de aquí: así ningún carro te alcanza por detrás

export const MOTOS = [
  { nombre: 'Yamaha MT-09', vmax: 78, acel: 9.6, manejo: 8.2, estilo: 'naked', pintura: '#5b6167', acento: '#12b5b8', aro: '#141618', linea: '#12c4c6', horquilla: '#d1931f', cilindros: 3, caballito: 0.2, cara: 'doble' },
  { nombre: 'Yamaha R1', vmax: 92, acel: 10.4, manejo: 6.8, estilo: 'deportiva', pintura: '#0b3fbf', acento: '#0a0d14', aro: '#1450d8', horquilla: '#c79a45', cilindros: 4 },
  { nombre: 'BMW S1000RR', vmax: 94, acel: 10.6, manejo: 7.0, estilo: 'deportiva', pintura: '#f1f3f5', acento: '#15171a', aro: '#1a1c1f', horquilla: '#c79a45', cilindros: 4, franjas: ['#6cb7e6', '#1f2f86', '#d3202a'], aletas: true },
  { nombre: 'Kawasaki Z900', vmax: 80, acel: 9.4, manejo: 7.7, estilo: 'naked', pintura: '#3fae1d', acento: '#15181a', aro: '#1b1e20', horquilla: '#2a2d30', cilindros: 4 },
  { nombre: 'Honda Africa Twin', vmax: 68, acel: 8.6, manejo: 9.2, estilo: 'aventura', pintura: '#c9181e', acento: '#f0f2f3', aro: '#c79a45', horquilla: '#c79a45', cilindros: 2 },
  // Las nuevas van al final: el número de cada moto queda guardado en los celulares
  { nombre: 'Yamaha MT-09 SP', vmax: 81, acel: 9.9, manejo: 8.3, estilo: 'naked', pintura: '#33373c', acento: '#d8352a', aro: '#1497d4', horquilla: '#17191b', cilindros: 3, caballito: 0.22, cara: 'ojo' },
  { nombre: 'Kawasaki Ninja ZX-10R', vmax: 93, acel: 10.5, manejo: 6.9, estilo: 'deportiva', pintura: '#35c41a', acento: '#111315', aro: '#15171a', horquilla: '#1c1e20', cilindros: 4, franjas: ['#f2f4f5', '#111315', '#f2f4f5'], sinLetras: true, aletas: true },
];
export const ESCAPES = ['De serie', 'Deportivo de carbono', 'Doble de titanio'];

// ---------- Ropero del piloto: cada opción se guarda como el número de su lugar en la lista ----------
export const COLORES = ['#f4f5f6', '#17191c', '#c9181e', '#f26b21', '#f2b705', '#3fae1d', '#00c8dc', '#1450d8', '#6b3fd4', '#ec5fa0', '#7d858c', '#5a3b28'];
export const PIEL = ['#f6d3ba', '#e8b48f', '#cf9568', '#a86f45', '#7c4c2c', '#4c2e1c'];
export const PELO = ['#17120f', '#4a2d1b', '#8a5a2f', '#d9b36a', '#b3432a', '#d9d9dc', '#ec5fa0', '#1450d8'];
export const ROPERO = [
  ['casco', 'Casco', COLORES], ['diseno', 'Diseño del casco', ['Liso', 'Franjas', 'Rayos', 'Estrellas']], ['casco2', 'Color del diseño', COLORES],
  ['visor', 'Visor', ['Transparente', 'Oscuro', 'Espejo', 'Levantado']], ['piel', 'Piel', PIEL],
  ['pelo', 'Pelo', ['Recogido', 'Cola', 'Suelto']], ['peloColor', 'Color del pelo', PELO], ['cuerpo', 'Contextura', ['Delgada', 'Media', 'Fuerte']],
  ['ropa', 'Arriba', ['Traje de cuero', 'Buzo', 'Camiseta']], ['ropaColor', 'Color de arriba', COLORES], ['detalle', 'Color de los detalles', COLORES],
  ['abajo', 'Abajo', ['Cuero', 'Jean', 'Short']], ['abajoColor', 'Color de abajo', COLORES], ['numero', 'Número', Array.from({ length: 100 }, (_, i) => String(i))],
];
const PILOTO = { casco: 1, diseno: 0, casco2: 10, visor: 1, piel: 2, pelo: 0, peloColor: 0, cuerpo: 1, ropa: 0, ropaColor: 1, detalle: 1, abajo: 0, abajoColor: 1, numero: 9 };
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

// La misma semilla da el mismo tráfico en todos los celulares. Cada fila deja un carril libre como mínimo.
export function crearTrafico(semilla) {
  const r = azar(semilla);
  let carros = [], fila = 0, ultimo = 170, libre = 2;
  return (s, t) => {
    const corrido = V_TRAFICO * t;
    while (ultimo + corrido < s + 620) {
      libre = Math.max(0, Math.min(CARRILES - 1, libre + Math.floor(r() * 5) - 2)); // a lo mucho dos carriles más allá: a 300 km/h no da para más
      for (let carril = 0; carril < CARRILES; carril++) {
        if (carril === libre || r() < 0.42) continue;
        const d = r();
        const modelo = d < 0.4 ? 0 : d < 0.7 ? 1 : d < 0.88 ? 2 : 3;
        carros.push({ fila, carril, modelo, color: Math.floor(r() * 5), x: carrilX(carril) + (r() - 0.5) * 0.5, s0: ultimo + (r() - 0.5) * 5 });
      }
      ultimo += Math.max(62, 105 - fila * 0.4) + r() * 18;
      fila++;
    }
    carros = carros.filter((c) => c.s0 + corrido > s - 25);
    return carros;
  };
}

export const curva = (s) => (Math.sin(s / 260) * 0.6 + Math.sin(s / 113 + 1) * 0.4) / 520;

export const nuevoPiloto = () => ({ s: 0, x: 0, v: 0, vx: 0, giro: 0, inmune: 0 });

// dir: -1 izquierda, 1 derecha
export function avanzar(p, moto, dir, freno, dt) {
  if (freno && p.v > V_MIN) p.v = Math.max(V_MIN, p.v - 16 * dt);
  else p.v += moto.acel * (1 - (p.v / moto.vmax) ** 2) * dt;
  const empuje = curva(p.s) * p.v * p.v * 0.12; // la curva te saca hacia afuera
  // Primero se inclina la moto y después cambia de rumbo, como en una de verdad
  p.giro += (dir - p.giro) * Math.min(1, 11 * dt);
  p.vx += (p.giro * moto.manejo * Math.min(1, p.v / 12) - p.vx) * Math.min(1, 9 * dt);
  p.x += (p.vx - empuje) * dt;
  if (Math.abs(p.x) > BORDE) {
    p.x = Math.sign(p.x) * BORDE;
    if (p.v > V_MIN) p.v -= p.v * 0.6 * dt;
  }
  p.s += p.v * dt;
  p.inmune = Math.max(0, p.inmune - dt);
}

export const choca = (p, carros, t) => p.inmune === 0 && carros.some((c) => {
  const m = MODELOS[c.modelo];
  return Math.abs(c.x - p.x) < m.ancho / 2 + 0.28 && Math.abs(c.s0 + V_TRAFICO * t - p.s) < m.largo / 2 + 0.9;
});

export function motorDe(v, moto) {
  const f = Math.min(0.999, v / moto.vmax) ** 0.75 * 6, marcha = Math.floor(f);
  return { marcha: marcha + 1, rpm: 0.35 + 0.65 * (f - marcha) };
}

// ---------- Caída: la moto se arrastra de lado y el piloto sale volando por su cuenta ----------
export const caer = (p, lado) => ({
  edad: 0, lado,
  moto: { s: p.s, x: p.x, y: 0, v: p.v * 0.8, vx: p.vx * 0.5, vy: 1.2, giro: 0, w: lado * 4, acostada: 0 },
  piloto: { s: p.s, x: p.x, y: 1.3, v: p.v * 0.8, vx: p.vx * 0.6 + lado * 0.8, vy: 3 + p.v * 0.045, rx: 0, rz: 0 },
});
export function pasoCaida(c, carros, t, vCarros, dt) {
  c.edad += dt;
  for (const [b, suelo, roce, medio, sube] of [[c.moto, 0, 7, 0.95, 0], [c.piloto, 0.2, 9, 0.5, 0.25]]) {
    b.s += b.v * dt; b.x += b.vx * dt; b.vy -= 9.8 * dt; b.y += b.vy * dt;
    b.piso = b.y <= suelo;
    if (b.piso) {
      b.y = suelo;
      if (b.vy < -2) { b.vy *= -0.35; b.v *= 0.9; } else b.vy = 0;
      b.v = Math.max(0, b.v - roce * dt);
      b.vx *= Math.exp(-2 * dt);
    }
    if (Math.abs(b.x) > BORDE) { b.x = Math.sign(b.x) * BORDE; b.vx *= -0.4; }
    for (const k of carros) {
      const m = MODELOS[k.modelo], ds = k.s0 + V_TRAFICO * t - b.s, dx = k.x - b.x;
      const ps = m.largo / 2 + medio - Math.abs(ds), px = m.ancho / 2 + 0.35 - Math.abs(dx);
      if (ps <= 0 || px <= 0 || b.y >= m.alto - sube) continue;
      if (ps < px * 2) { // contra la parte de atrás o de adelante
        b.s -= Math.sign(ds) * ps;
        b.v = ds > 0 ? Math.min(b.v, vCarros * 0.7) : Math.max(b.v, vCarros);
      } else { b.x -= Math.sign(dx) * px; b.vx *= -0.3; }
    }
  }
  const { moto, piloto } = c;
  moto.acostada = Math.min(1, moto.acostada + 4 * dt);
  moto.w *= Math.exp(-(moto.v > 1 ? 0.9 : 6) * dt);
  moto.giro += moto.w * dt;
  if (piloto.piso && piloto.v < 2.5) { // termina acostado, boca arriba o boca abajo
    const fin = (Math.round(piloto.rx / Math.PI - 0.5) + 0.5) * Math.PI;
    piloto.rx += (fin - piloto.rx) * Math.min(1, 6 * dt);
  } else piloto.rx -= (piloto.piso ? piloto.v * 0.45 : 6.5) * dt;
  piloto.rz += c.lado * Math.min(1, piloto.v / 10) * 1.6 * dt;
}

// Lo que llega de otros jugadores no es de fiar: se revisa antes de usarlo.
export function leerEstado(d) {
  if (!d || ![d.s, d.x, d.v].every(Number.isFinite)) return null;
  const entre = (n, a, b) => Math.min(b, Math.max(a, n));
  return { s: entre(d.s, 0, META + 500), x: entre(d.x, -BORDE, BORDE), v: entre(d.v, 0, 110), caido: d.c === 1 };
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
export const nuevaPolicia = () => ({ nivel: 0, unidades: [], resta: 0, atrapado: 0, escapes: 0 });

// Al cruzar un radar devuelve la velocidad medida; si vas rápido empieza (o empeora) la persecución
export function pasarRadar(pol, p, sAntes) {
  const n = Math.floor(p.s / CADA_RADAR);
  if (n < 1 || n === Math.floor(sAntes / CADA_RADAR)) return null;
  const kmh = Math.round(p.v * 3.6), rapido = kmh > LIMITE_KMH;
  if (rapido) {
    pol.nivel = Math.min(3, pol.nivel + 1);
    pol.resta = 20 + pol.nivel * 5;
    PATRULLAS[pol.nivel - 1].forEach((tipo, i) => {
      pol.unidades[i] ??= { tipo, s: p.s - 65 - i * 16, x: (i - 1) * CARRIL, v: p.v, vx: 0, lado: i % 2 ? 1 : -1 };
    });
  }
  return { kmh, rapido };
}

// Devuelve 'atrapado', 'escapaste' o null
export function pasoPolicia(pol, p, carros, t, vmax, dt) {
  if (!pol.unidades.length) return null;
  let cerca = false, menor = Infinity;
  const tope = vmax * (0.88 + pol.nivel * 0.015); // a fondo te alejas de a poco; si frenas, te alcanzan
  pol.unidades.forEach((u, i) => {
    const moto = u.tipo === 'moto', ancho = moto ? 0.45 : 0.95, medio = moto ? 1.1 : 2.3;
    const dif = p.s - 1.5 - i * 4 - u.s;
    let v = Math.min(tope, Math.max(0, p.v + Math.max(-12, Math.min(10, dif * 0.22))));
    // Se te pone al lado cuando te alcanza; antes, busca el hueco entre los carros
    let x = dif < 25 ? Math.max(0.9 - BORDE, Math.min(BORDE - 0.9, p.x + u.lado * (moto ? 1.5 : 2.3))) : u.x;
    const delante = carros.map((c) => ({ x: c.x, m: MODELOS[c.modelo], ds: c.s0 + V_TRAFICO * t - u.s }))
      .filter((c) => c.ds > -c.m.largo / 2 - medio - 1 && c.ds < 18 + Math.max(0, u.v - V_TRAFICO) * 1.7);
    const tapa = (q) => delante.some((c) => Math.abs(c.x - q) < c.m.ancho / 2 + ancho + 0.25);
    if (tapa(x)) x = Array.from({ length: CARRILES }, (_, n) => carrilX(n)).filter((q) => !tapa(q)).sort((a, b) => Math.abs(a - u.x) - Math.abs(b - u.x))[0] ?? u.x;
    for (const c of delante) if (c.ds > 0 && Math.abs(c.x - u.x) < c.m.ancho / 2 + ancho) v = Math.min(v, V_TRAFICO - 1 + Math.max(0, c.ds - c.m.largo / 2 - medio - 3) * 1.1);
    u.v += Math.max(-20 * dt, Math.min(9 * dt, v - u.v));
    u.vx += (Math.max(-7, Math.min(7, (x - u.x) * 2.6)) - u.vx) * Math.min(1, 8 * dt);
    u.x += u.vx * dt; u.s += Math.max(0, u.v) * dt;
    for (const c of carros) { // nunca atraviesa un carro
      const m = MODELOS[c.modelo], ds = c.s0 + V_TRAFICO * t - u.s, dx = c.x - u.x, px = m.ancho / 2 + ancho - Math.abs(dx), ps = m.largo / 2 + medio - Math.abs(ds);
      if (px <= 0 || ps <= 0) continue;
      if (px < ps) { u.x -= Math.sign(dx) * px; u.vx = 0; } else { u.s -= Math.sign(ds) * ps; u.v = Math.min(u.v, V_TRAFICO); }
    }
    const atras = p.s - u.s;
    menor = Math.min(menor, atras);
    if (atras < 7 && atras > -5 && Math.abs(p.x - u.x) < 3) cerca = true;
  });
  pol.distancia = Math.max(0, menor);
  pol.atrapado = Math.max(0, Math.min(1, pol.atrapado + (cerca ? dt / 2.4 : -dt / 2)));
  if (menor > 25) pol.resta -= dt;
  if (pol.atrapado >= 1) return 'atrapado';
  if (pol.resta <= 0) { pol.unidades = []; pol.atrapado = 0; pol.escapes++; return 'escapaste'; }
  return null;
}
