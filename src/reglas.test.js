import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avanzar, BORDE, caer, CARRILES, carrilX, choca, crearTrafico, leerEstado, leerJugador, leerPiloto, META, MODELOS, MOTOS, nuevaPolicia, nuevoPiloto, pasarRadar, pasoCaida, pasoPolicia, V_MIN, V_TRAFICO } from './reglas.js';

test('misma semilla, mismo tráfico, aunque los jugadores vayan a distinto ritmo', () => {
  const a = crearTrafico(7), b = crearTrafico(7), vistosA = new Map(), vistosB = new Map();
  const id = (c) => c.fila + '-' + c.carril;
  for (let t = 0; t < 60; t += 0.1) {
    a(t * 60, t).forEach((c) => vistosA.set(id(c), c));
    b(t * 40, t).forEach((c) => vistosB.set(id(c), c));
  }
  assert.ok(vistosB.size > 20);
  for (const [k, c] of vistosB) assert.deepEqual(vistosA.get(k), c);
});

test('siempre queda un carril libre', () => {
  const filas = {};
  for (const c of crearTrafico(3)(20000, 0).concat(crearTrafico(3)(0, 0))) (filas[c.fila] ??= new Set()).add(c.carril);
  for (const f of Object.values(filas)) assert.ok(f.size < CARRILES);
});

test('todas las motos pueden terminar la carrera sin chocar', () => {
  for (const moto of MOTOS) for (let semilla = 1; semilla <= 15; semilla++) {
    const p = nuevoPiloto(), trafico = crearTrafico(semilla);
    let t = 0;
    for (; p.s < META; t += 1 / 60) {
      assert.ok(t < 200);
      const carros = trafico(p.s, t);
      const delante = carros.filter((c) => c.s0 + V_TRAFICO * t > p.s - 8);
      const fila = Math.min(...delante.map((c) => c.fila));
      const usados = delante.filter((c) => c.fila === fila);
      const libres = Array.from({ length: CARRILES }, (_, n) => n).filter((n) => !usados.some((c) => c.carril === n)).map(carrilX);
      const x = libres.sort((m, n) => Math.abs(m - p.x) - Math.abs(n - p.x))[0];
      const falta = Math.min(...usados.map((c) => c.s0)) + V_TRAFICO * t - p.s;
      const dir = Math.max(-1, Math.min(1, (x - p.x) * 2));
      avanzar(p, moto, dir, Math.abs(x - p.x) > 1 && falta < Math.max(45, (p.v - V_TRAFICO) * 1.6), 1 / 60);
      assert.ok(!choca(p, carros, t), `${moto.nombre}, semilla ${semilla}, ${Math.round(p.s)} m`);
    }
  }
});

// Piloto automático: busca el carril libre y frena si no alcanza. lento = no pasa de esa velocidad
function perseguir(moto, semilla, nivel, lento) {
  const p = { ...nuevoPiloto(), v: 40 }, trafico = crearTrafico(semilla), pol = { ...nuevaPolicia(), nivel: nivel - 1 };
  let t = 0, fin = null;
  pasarRadar(pol, { ...p, s: 2000 }, 1999);
  pol.unidades.forEach((u) => (u.s -= 2000));
  assert.equal(pol.unidades.length, nivel);
  for (; !fin && t < 150; t += 1 / 60) {
    const carros = trafico(p.s, t), delante = carros.filter((c) => c.s0 + V_TRAFICO * t > p.s - 8), fila = Math.min(...delante.map((c) => c.fila)), usados = delante.filter((c) => c.fila === fila);
    const x = Array.from({ length: CARRILES }, (_, n) => n).filter((n) => !usados.some((c) => c.carril === n)).map(carrilX).sort((m, n) => Math.abs(m - p.x) - Math.abs(n - p.x))[0];
    const falta = Math.min(...usados.map((c) => c.s0)) + V_TRAFICO * t - p.s;
    avanzar(p, moto, Math.max(-1, Math.min(1, (x - p.x) * 2)), (Math.abs(x - p.x) > 1 && falta < Math.max(45, (p.v - V_TRAFICO) * 1.6)) || p.v > (lento ?? 999), 1 / 60);
    fin = pasoPolicia(pol, p, carros, t, moto.vmax, 1 / 60);
    for (const u of pol.unidades) {
      assert.ok(Number.isFinite(u.s + u.x + u.v) && Math.abs(u.x) < BORDE + 0.5);
      for (const c of carros) assert.ok(Math.abs(c.x - u.x) > MODELOS[c.modelo].ancho / 2 || Math.abs(c.s0 + V_TRAFICO * t - u.s) > MODELOS[c.modelo].largo / 2, 'patrulla dentro de un carro');
    }
  }
  return fin;
}

test('la policía atrapa a quien va lento y se puede escapar yendo rápido', () => {
  for (let nivel = 1; nivel <= 3; nivel++) {
    let escapa = 0;
    for (let semilla = 1; semilla <= 12; semilla++) {
      assert.equal(perseguir(MOTOS[0], semilla, nivel, 27), 'atrapado');
      if (perseguir(MOTOS[0], semilla, nivel) === 'escapaste') escapa++;
    }
    assert.ok(escapa >= 7, `nivel ${nivel}: solo escapa ${escapa} de 12`);
  }
});

test('el radar solo multa por encima del límite y una vez cada dos kilómetros', () => {
  const pol = nuevaPolicia();
  assert.equal(pasarRadar(pol, { s: 1900, v: 60 }, 1890), null);
  assert.equal(pasarRadar(pol, { s: 2001, v: 30 }, 1999).rapido, false);
  assert.equal(pol.unidades.length, 0);
  assert.equal(pasarRadar(pol, { s: 4001, v: 60, x: 0 }, 3999).rapido, true);
  assert.equal(pol.unidades.length, 1);
  assert.equal(pasarRadar(pol, { s: 4003, v: 60, x: 0 }, 4001), null);
});

test('en una caída, moto y piloto se detienen, dentro de la vía y sin quedar metidos en un carro', () => {
  for (let semilla = 1; semilla <= 200; semilla++) {
    const p = { ...nuevoPiloto(), v: 26 + (semilla % 50) }, trafico = crearTrafico(semilla);
    let t = 0;
    while (!choca(p, trafico(p.s, t), t)) { p.s += p.v / 90; p.x = carrilX(semilla % CARRILES); t += 1 / 90; assert.ok(t < 400); }
    const c = caer(p, semilla % 2 ? 1 : -1);
    for (let i = 0; i < 900; i++) {
      const f = Math.max(0, 1 - c.edad / 2);
      t += f / 90;
      pasoCaida(c, trafico(c.piloto.s, t), t, V_TRAFICO * f, 1 / 90);
    }
    for (const b of [c.moto, c.piloto]) {
      assert.ok(Object.values(b).every((n) => typeof n === 'boolean' || Number.isFinite(n)));
      assert.ok(b.v < 0.01 && Math.abs(b.x) <= BORDE && b.piso, `semilla ${semilla}: ${JSON.stringify(b)}`);
      for (const k of trafico(c.piloto.s, t)) {
        const m = MODELOS[k.modelo];
        assert.ok(Math.abs(k.x - b.x) > m.ancho / 2 || Math.abs(k.s0 + V_TRAFICO * t - b.s) > m.largo / 2, `semilla ${semilla}: dentro de un carro`);
      }
    }
  }
});

test('frenar no baja de la velocidad mínima', () => {
  const p = { ...nuevoPiloto(), v: 50 };
  for (let i = 0; i < 600; i++) avanzar(p, MOTOS[0], 0, true, 1 / 60);
  assert.ok(p.v >= V_MIN && p.v < V_MIN + 1);
});

test('los datos raros de otros jugadores se descartan o se corrigen', () => {
  assert.equal(leerEstado({ s: 'x', x: 0, v: 1 }), null);
  assert.equal(leerEstado(null), null);
  assert.equal(leerEstado({ s: 1e9, x: 99, v: 1 }).x, BORDE);
  assert.equal(leerPiloto({ casco: 99, piel: 'x', numero: 46 }).numero, 46);
  assert.deepEqual(leerPiloto({ casco: 99, piel: 'x' }), leerPiloto(null));
  assert.deepEqual(leerJugador({ nombre: ' ', moto: 99 }), { nombre: 'Piloto', moto: 0, escape: 0, piloto: leerPiloto(null), corriendo: false });
});
