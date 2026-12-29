// Cuerpo suelto del piloto al caer: puntos unidos por huesos que no se estiran, con topes en cada articulación.
// Coordenadas de la vía: x a la derecha, y arriba, s hacia adelante. Sin gráficos, para poder probarlo.
export const HUESOS = { brazo: 0.29, ante: 0.275, muslo: 0.44, canilla: 0.45, hombro: 0.192, cadera: 0.095, talle: 0.455 };
// Orden de los puntos: cabeza y luego pares izquierda, derecha
export const P = { cabeza: 0, hombro: 1, codo: 3, mano: 5, cadera: 7, rodilla: 9, pie: 11 };
const RADIO = [0.15, 0.09, 0.09, 0.055, 0.055, 0.045, 0.045, 0.11, 0.11, 0.07, 0.07, 0.055, 0.055], N = RADIO.length;
// Sentado en la moto: [a la derecha, alto, adelante]
const PAR = (x, y, f) => [[-x, y, f], [x, y, f]];
const SENTADO = [[0, 1.6, -0.03], ...PAR(HUESOS.hombro, 1.355, -0.14), ...PAR(0.42, 1.14, 0.06), ...PAR(0.36, 1.1, 0.31), ...PAR(HUESOS.cadera, 0.94, -0.3), ...PAR(0.3, 0.86, 0.1), ...PAR(0.185, 0.5, -0.24)];
// [a, b, mínimo, máximo]: iguales = hueso rígido; distintos = tope de una articulación
const H = HUESOS, U = [], diag = Math.hypot(H.talle, H.hombro + H.cadera), recto = Math.hypot(H.talle, H.hombro - H.cadera);
const une = (a, b, min, max = min) => U.push([a, b, min, max]);
une(1, 2, 2 * H.hombro); une(7, 8, 2 * H.cadera); une(1, 7, recto); une(2, 8, recto); une(1, 8, diag); une(2, 7, diag);
for (const l of [0, 1]) {
  une(1 + l, 3 + l, H.brazo); une(3 + l, 5 + l, H.ante); une(7 + l, 9 + l, H.muslo); une(9 + l, 11 + l, H.canilla);
  une(0, 1 + l, Math.hypot(0.25, H.hombro)); une(0, 7 + l, 0.62, 0.72); // el cuello cede poco
  une(1 + l, 5 + l, 0.2, 0.555); une(7 + l, 11 + l, 0.3, 0.88); une(1 + l, 9 + l, 0.34, 0.95); // codo, rodilla y cadera no se cierran del todo
  une(5 + l, 7, 0.17, 9); une(5 + l, 8, 0.17, 9); une(3 + l, 7 + l, 0.18, 9); une(0, 5 + l, 0.2, 9); une(0, 9 + l, 0.32, 9);
}
une(9, 10, 0.15, 0.8); une(11, 12, 0.13, 1.15); une(3, 4, 0.3, 9); une(5, 6, 0.1, 9);

export function crearMuneco(p, lado) {
  const C = Math.cos(p.rumbo), S = Math.sin(p.rumbo), rapido = Math.abs(p.v), giro = 2.2 + Math.min(4.5, rapido * 0.08);
  const puntos = SENTADO.map(([r, y, f], i) => {
    const alza = y - 1.1, azar = Math.sin(i * 12.9 + p.s * 7.1); // sale por delante, dando vuelta y torcido hacia un lado
    const vf = giro * alza + azar * 0.6, vr = lado * (0.8 + f * 2.5 + alza * 1.5);
    return {
      x: p.x + r * C + f * S, y, s: p.s + f * C - r * S,
      vx: p.vx * 0.6 + vr * C + vf * S, vs: p.vs * 0.8 + vf * C - vr * S, vy: 3 + rapido * 0.045 - giro * f * 0.7,
    };
  });
  const m = { puntos, quieto: 0 };
  for (let i = 0; i < 30; i++) unir(puntos, 1);
  return m;
}
function unir(q) {
  for (const [a, b, min, max] of U) {
    const A = q[a], B = q[b], x = B.x - A.x, y = B.y - A.y, s = B.s - A.s, d = Math.hypot(x, y, s) || 1e-6, meta = d < min ? min : d > max ? max : d;
    if (meta === d) continue;
    const k = ((d - meta) / d) * 0.5;
    A.x += x * k; A.y += y * k; A.s += s * k; B.x -= x * k; B.y -= y * k; B.s -= s * k;
  }
}
// Hacia dónde mira el pecho
export function frente(q) {
  const ux = q[1].x + q[2].x - q[7].x - q[8].x, uy = q[1].y + q[2].y - q[7].y - q[8].y, us = q[1].s + q[2].s - q[7].s - q[8].s, rx = q[2].x - q[1].x, ry = q[2].y - q[1].y, rs = q[2].s - q[1].s;
  const f = [uy * rs - us * ry, us * rx - ux * rs, ux * ry - uy * rx], d = Math.hypot(...f) || 1; // con s hacia adelante la mano cambia
  return f.map((n) => -n / d);
}
function bisagras(q) { // rodilla hacia adelante, codo hacia atrás, y el muslo casi no va hacia atrás
  const f = frente(q), empuja = (a, m, b, signo, tope) => {
    const A = q[a], M = q[m], B = q[b], d = signo * ((M.x - (A.x + B.x) / 2) * f[0] + (M.y - (A.y + B.y) / 2) * f[1] + (M.s - (A.s + B.s) / 2) * f[2]) - tope;
    if (d >= 0) return;
    const k = signo * -d * 0.3; M.x += f[0] * k; M.y += f[1] * k; M.s += f[2] * k;
    for (const o of [A, B]) { o.x -= f[0] * k * 0.5; o.y -= f[1] * k * 0.5; o.s -= f[2] * k * 0.5; }
  };
  for (const l of [0, 1]) {
    empuja(7 + l, 9 + l, 11 + l, 1, 0.01); empuja(1 + l, 3 + l, 5 + l, -1, 0.005);
    const A = q[7 + l], M = q[9 + l], d = (M.x - A.x) * f[0] + (M.y - A.y) * f[1] + (M.s - A.s) * f[2] + 0.12;
    if (d < 0) { M.x -= f[0] * d * 0.5; M.y -= f[1] * d * 0.5; M.s -= f[2] * d * 0.5; }
  }
}
// cajas: [{ s, x, largo, ancho, alto, v }]; via(punto, margen) lo mantiene entre las barreras
export function pasoMuneco(m, cajas, via, dt) {
  const q = m.puntos, media = (e) => q.reduce((n, p) => n + p[e], 0) / N, ax = media('vx'), ay = media('vy'), as = media('vs');
  let menor = Math.min(0, as), mayor = Math.max(0, as); // un golpe no puede dar más velocidad que la que traía el cuerpo o el carro
  for (const p of q) {
    p.vy -= 9.8 * dt; p.x0 = p.x; p.y0 = p.y; p.s0 = p.s; p.cae = p.vy; p.toca = null;
    p.x += p.vx * dt; p.y += p.vy * dt; p.s += p.vs * dt;
  }
  for (let i = 0; i < 8; i++) {
    unir(q); bisagras(q);
    for (let n = 0; n < N; n++) {
      const p = q[n], r = RADIO[n];
      for (const c of cajas) {
        const ds = p.s - c.s, dx = p.x - c.x, ps = c.largo / 2 + r - Math.abs(ds), px = c.ancho / 2 + r - Math.abs(dx), py = c.alto + r - p.y;
        if (ps <= 0 || px <= 0 || py <= 0) continue;
        if (py < 0.3 && py < px) { p.y += py; p.x += Math.sign(dx || 1) * 0.004; p.toca = p.toca ?? 'techo'; } // del techo resbala hacia un lado
        else if (ps < px * 2) { p.s += Math.sign(ds) * ps; p.toca = c; } else { p.x += Math.sign(dx) * px; p.toca = 'lado'; }
      }
      if (via(p, r)) p.toca = p.toca ?? 'lado';
      if (p.y < r) { p.y = r; p.piso = true; } else if (p.y > r + 0.02) p.piso = false;
    }
  }
  const apoyos = q.filter((p) => p.piso).length, techo = q.some((p) => p.toca === 'techo');
  let vx = 0, vy = 0, vs = 0;
  for (const p of q) {
    const golpe = p.toca && typeof p.toca === 'object';
    if (golpe) { menor = Math.min(menor, p.toca.v); mayor = Math.max(mayor, p.toca.v); }
    p.vs = golpe ? p.toca.v : (p.s - p.s0) / dt; p.vx = p.toca === 'lado' ? -p.vx * 0.25 : (p.x - p.x0) / dt; p.vy = (p.y - p.y0) / dt;
    if (p.piso) { // rebota un poco y el roce frena lo que toca el asfalto; lo demás sigue de largo y da la vuelta
      if (p.cae < -2) p.vy = Math.max(p.vy, -p.cae * 0.22);
      const v = Math.hypot(p.vx, p.vs), frena = Math.min(v, (9 * N * dt) / apoyos + Math.max(0, -p.cae - 0.3) * 0.35);
      if (v > 1e-6) { p.vx -= (p.vx / v) * frena; p.vs -= (p.vs / v) * frena; }
    }
    vx += p.vx / N; vy += p.vy / N; vs += p.vs / N;
  }
  const tope = Math.max(3, Math.abs(ax)), cx = Math.max(-tope, Math.min(tope, vx)) - vx, cy = Math.min(vy, Math.max(ay, 2.2)) - vy, cs = Math.max(menor, Math.min(mayor, vs)) - vs;
  for (const p of q) { p.vx += cx; p.vy += cy; p.vs += cs; }
  vx += cx; vy += cy; vs += cs;
  const lento = Math.hypot(vx, vs) < 1.2 && apoyos > 3, calma = Math.exp(-(lento ? 9 : apoyos ? 2.6 : 0.5) * dt);
  for (const p of q) { // ningún miembro va disparado respecto del cuerpo
    let x = (p.vx - vx) * calma, y = (p.vy - vy) * calma, s = (p.vs - vs) * calma; const d = Math.hypot(x, y, s), k = d > 9 ? 9 / d : 1;
    p.vx = vx + x * k; p.vy = vy + y * k; p.vs = vs + s * k;
    if (lento) { const g = Math.exp(-5 * dt); p.vx *= g; p.vs *= g; }
  }
  m.quieto = lento && !techo ? m.quieto + dt : 0;
  m.apoyos = apoyos; m.vx = vx; m.vs = vs;
  if (m.quieto > 1.2) for (const p of q) p.vx = p.vs = p.vy = 0;
}
// Centro del tronco
export const centro = (m) => { const q = m.puntos, k = (e) => (q[1][e] + q[2][e] + q[7][e] + q[8][e]) / 4; return { x: k('x'), y: k('y'), s: k('s') }; };
