// Reglas del juego sin gráficos. Metros, segundos y m/s; s = avance por la carretera, x = posición lateral.
export const CARRIL = 3.5;
export const BORDE = 6.1;
export const META = 3000;
export const V_TRAFICO = 24;
export const V_MIN = 26; // frenar no baja de aquí: así ningún carro te alcanza por detrás

export const MOTOS = [
  { nombre: 'Yamaha MT-09', vmax: 62, acel: 8.8, manejo: 8.2, estilo: 'naked', pintura: '#32383e', acento: '#00c8dc', aro: '#00c8dc', horquilla: '#b98a3c' },
  { nombre: 'Yamaha R1', vmax: 74, acel: 9.4, manejo: 6.8, estilo: 'deportiva', pintura: '#0b3fbf', acento: '#0a0d14', aro: '#1450d8', horquilla: '#c79a45' },
  { nombre: 'Kawasaki Z900', vmax: 65, acel: 8.4, manejo: 7.7, estilo: 'naked', pintura: '#3fae1d', acento: '#15181a', aro: '#1b1e20', horquilla: '#2a2d30' },
  { nombre: 'Honda Africa Twin', vmax: 56, acel: 7.6, manejo: 9.2, estilo: 'aventura', pintura: '#c9181e', acento: '#f0f2f3', aro: '#c79a45', horquilla: '#c79a45' },
];

export const MODELOS = [
  { tipo: 'sedan', ancho: 1.8, largo: 4.5 },
  { tipo: 'suv', ancho: 1.9, largo: 4.6 },
  { tipo: 'camioneta', ancho: 1.95, largo: 5.3 },
  { tipo: 'bus', ancho: 2.5, largo: 11 },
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
  let carros = [], fila = 0, ultimo = 150;
  return (s, t) => {
    const corrido = V_TRAFICO * t;
    while (ultimo + corrido < s + 480) {
      const libre = Math.floor(r() * 3);
      const otro = r() < 0.5 ? (libre + 1 + Math.floor(r() * 2)) % 3 : -1;
      for (let carril = 0; carril < 3; carril++) {
        if (carril === libre || carril === otro) continue;
        const d = r();
        const modelo = d < 0.4 ? 0 : d < 0.7 ? 1 : d < 0.88 ? 2 : 3;
        carros.push({ fila, carril, modelo, color: Math.floor(r() * 5), x: (carril - 1) * CARRIL + (r() - 0.5) * 0.5, s0: ultimo + (r() - 0.5) * 5 });
      }
      ultimo += Math.max(48, 85 - fila * 0.5) + r() * 14;
      fila++;
    }
    carros = carros.filter((c) => c.s0 + corrido > s - 25);
    return carros;
  };
}

export const curva = (s) => (Math.sin(s / 260) * 0.6 + Math.sin(s / 113 + 1) * 0.4) / 520;

export const nuevoPiloto = () => ({ s: 0, x: 0, v: 0, vx: 0, inmune: 0 });

// dir: -1 izquierda, 1 derecha
export function avanzar(p, moto, dir, freno, dt) {
  if (freno && p.v > V_MIN) p.v = Math.max(V_MIN, p.v - 16 * dt);
  else p.v += moto.acel * (1 - (p.v / moto.vmax) ** 2) * dt;
  const empuje = curva(p.s) * p.v * p.v * 0.12; // la curva te saca hacia afuera
  p.vx += (dir * moto.manejo * Math.min(1, p.v / 12) - p.vx) * Math.min(1, 6 * dt);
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

// Lo que llega de otros jugadores no es de fiar: se revisa antes de usarlo.
export function leerEstado(d) {
  if (!d || ![d.s, d.x, d.v].every(Number.isFinite)) return null;
  const entre = (n, a, b) => Math.min(b, Math.max(a, n));
  return { s: entre(d.s, 0, META + 500), x: entre(d.x, -BORDE, BORDE), v: entre(d.v, 0, 90) };
}
export function leerJugador(d) {
  return {
    nombre: String(d?.nombre ?? '').trim().slice(0, 12) || 'Piloto',
    moto: MOTOS[d?.moto] ? Number(d.moto) : 0,
    corriendo: d?.corriendo === true,
  };
}
